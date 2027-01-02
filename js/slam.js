// Only the host decides which part struck a surface and sends the resulting ops.
import { Vector3 as V3 } from '../vendor/three.module.js';
import { GROUP, groups } from './physics.js';
import { v, arr } from './apesim.js';

/** Normal speeds in m/s. Ordinary grabs need a hard impact. SLAM also
 * damages at lower speeds and boosts the throw when the hand opens. */
export const SLAM = { min: 4.2, bloody: 5, crack: 6.5, burst: 7.1, fist: 10, after: 2.5, wait: .3, throw: 1.9, most: 17, leap: .6 };
const pick = L => L[Math.floor(Math.random() * L.length)];
const targets = groups(7, GROUP.WORLD | GROUP.APE | GROUP.SELF);
const solid = B => B && !B.gib && !B.item && !B.flags.flap && !B.flags.smashed;

export class Slam {
  constructor(sim, safe, killed) { this.sim = sim; this.safe = safe; this.killed = killed; this.on = new Map(); }
  protected(a) { return a.owner !== undefined && (a.owner === this.safe() || this.sim.ward(a.owner) || this.sim.safe(a.owner)); }
  mark(a, who, h, secs, held = 0, boost = true, hurt = false) {
    if (!solid(a.model.body(held))) return;
    const prev = this.on.get(a);
    const same = prev && prev.who === who && (prev.held === held || a.model.connected(held).has(prev.held));
    const o = same ? prev : { was: new Map(), wait: 0 };
    Object.assign(o, { who, h, held, boost, hurt, until: this.sim.time + secs });
    this.on.set(a, o);
  }
  /** Lets an ape go, in the direction of that hand. */
  fling(a, id, vel) {
    if (vel.length() < 1.5) return; const to = vel.clone().multiplyScalar(SLAM.throw).clampLength(0, SLAM.most); for (const b of a.model.connected(id)) { const rb = a.rb.get(b); if (rb?.isDynamic()) rb.setLinvel(to, true); } a.stun = Math.max(a.stun, 1.5);
  }
  /** Sweep the actual part through the last step and one step ahead. Rapier
   * stops dynamic bodies at walls, while worn player bodies can pass through. */
  contact(a, id, rb, o, dt) {
    const { sim } = this, p = v(rb.translation()), s = o.was.get(id);
    if (!s) { o.was.set(id, { p, vel: new V3() }); return; }
    const start = s.p, delta = p.clone().sub(start); s.p = p;
    if (delta.length() > SLAM.leap) { s.vel.set(0, 0, 0); return; }
    s.vel.lerp(delta.clone().divideScalar(dt), .55);
    const min = o.boost ? SLAM.min : SLAM.burst;
    if (o.wait > 0 || s.vel.length() < min) return;
    const accept = collider => {
      const target = sim.byCollider.get(collider.handle);
      if (!target) return true;
      const [other, b] = target;
      return other !== a && other.owner !== o.who && solid(other.model.body(b));
    };
    delta.addScaledVector(s.vel, dt);
    const hit = sim.phys.world.castShape(start, rb.rotation(), delta, rb.collider(0).shape, 0, 1, true, undefined, targets, undefined, rb, accept);
    if (!hit) return;
    const target = sim.byCollider.get(hit.collider.handle), n = v(hit.normal1).normalize();
    const relative = s.vel.clone();
    if (target) relative.sub(v(target[0].rb.get(target[1]).linvel()));
    const hard = Math.min(-relative.dot(n), -s.vel.dot(n));
    if (!(hard >= min)) return;
    const at = start.clone().addScaledVector(delta, hit.time_of_impact);
    const pr = hit.collider.projectPoint(at, false);
    return { id, hard, n, p: pr ? v(pr.point) : at, dir: s.vel.clone().normalize(), target };
  }
  step(dt) {
    const { sim } = this;
    for (const [a, o] of this.on) {
      if (sim.time > o.until || sim.get(a.model.id) !== a || this.protected(a) || !solid(a.model.body(o.held))) { this.on.delete(a); continue; }
      o.wait -= dt;
      let worst = null;
      for (const id of a.model.connected(o.held)) {
        const rb = a.rb.get(id);
        if (!rb || !solid(a.model.body(id))) continue;
        const hit = this.contact(a, id, rb, o, dt);
        if (hit && (!worst || hit.hard > worst.hard)) worst = hit;
      }
      if (worst) { o.wait = SLAM.wait; this.impact(a, o, worst); }
    }
  }
  breakPart(a, id, dir, who, h, n) {
    if (this.protected(a)) return false;
    const standing = a.owner !== undefined && !a.limp;
    if (!this.sim.smash(a, id, dir, who, h, n)) return false;
    if (standing && a.limp) this.killed(a.owner);
    return true;
  }
  impact(a, { who, h, boost, hurt }, { id, hard, n, p, dir, target }) {
    const { sim } = this, m = a.model, say = { who, h }, rb = a.rb.get(id), pr = rb.collider(0)?.projectPoint(p, false), at = pr ? v(pr.point) : p, linked = m.connected(0);
    sim.op(a, { t: 'wound', b: id, p: arr(sim.toRest(a, id, at)), r: Math.min(.08, .035 + hard * .004), k: hard > SLAM.bloody ? 1 : 0 });
    sim.onfx({ k: 'slam', p: arr(p), d: arr(dir), n: arr(n), s: Math.round(hard * 10) / 10, ...say });
    // A bystander is a solid surface. Player damage still needs HURT PLAYERS.
    if (hard >= SLAM.burst && target && (target[0].owner === undefined || hurt)) {
      this.breakPart(target[0], target[1], dir, who, h, n.clone().negate());
    }
    if (boost && linked.has(id) && a.owner === undefined && m.alive) { sim.ouch(a, 'scream', 1); sim.hurt(a, 999, 3); }
    const burst = hard >= SLAM.burst && this.breakPart(a, id, dir, who, h, n);
    // Preserve the moderator SLAM knockout on lesser hits as well.
    if (boost && a.owner !== undefined && !a.limp && linked.has(id)) this.breakPart(a, 1, dir, who, h, n);
    if (burst || !linked.has(id)) return;
    sim.fracture(a, id, at, hard);
    const J = m.joints.filter(j => linked.has(j.a) && linked.has(j.b) && j.i !== 0), near = J.filter(j => j.a === id || j.b === id);
    if (hard >= SLAM.burst) {
      const j = pick((near.length ? near : J).filter(j => j.state < 2)); if (!j) return; const w = sim.toWorld(a, j.b, j.anchor); if (sim.op(a, { t: 'tear', j: j.i })) sim.onfx({ k: 'rip', p: arr(w), d: arr(n), ...say, a: m.id, b: [j.a, j.b], r: j.anchor });
    } else if (hard > SLAM.crack) { const j = pick((near.length ? near : J).filter(j => !j.state)); if (j && sim.op(a, { t: 'dis', j: j.i })) sim.onfx({ k: 'crack', p: arr(sim.toWorld(a, j.b, j.anchor)), ...say }); }
  }
}
