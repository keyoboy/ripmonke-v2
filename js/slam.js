// SLAM: apes and players that somebody throws, or swings in their hand, die when they hit a wall or the ground. The harder, the messier. Only whoever runs the room works this out.
import { Vector3 as V3 } from '../vendor/three.module.js';
import { v, arr } from './apesim.js';

/** Metres per second straight into the surface: from when on it kills, bleeds, dislocates, and takes limbs off or bursts heads. A player's head always bursts: that is how players die. after: for how long after letting go it still counts. throw, most: how much faster than the hand things fly off, and how fast at most. */
export const SLAM = { min: 4.2, bloody: 5, crack: 6.5, burst: 9, after: 2.5, wait: .3, throw: 1.9, most: 17, leap: .6 };
const pick = L => L[Math.floor(Math.random() * L.length)];

export class Slam {
  constructor(sim, safe, killed) { this.sim = sim; this.safe = safe; this.killed = killed; this.on = new Map(); /* a body -> who threw it, until when it counts, and where its pieces just were */ }
  mark(a, who, h, secs) { const o = this.on.get(a); if (o) { o.who = who; o.h = h; o.until = Math.max(o.until, this.sim.time + secs); } else this.on.set(a, { who, h, until: this.sim.time + secs, was: new Map(), wait: 0 }); }
  /** Lets an ape go, in the direction of that hand. */
  fling(a, id, vel) {
    if (vel.length() < 1.5) return; const to = vel.clone().multiplyScalar(SLAM.throw).clampLength(0, SLAM.most); for (const b of a.model.connected(id)) { const rb = a.rb.get(b); if (rb?.isDynamic()) rb.setLinvel(to, true); } a.stun = Math.max(a.stun, 1.5);
  }
  step(dt) {
    const { sim } = this; for (const [a, o] of this.on) {
      if (sim.time > o.until || sim.get(a.model.id) !== a || (a.owner !== undefined && (a.owner === this.safe() || sim.ward(a.owner)))) { this.on.delete(a); continue; } o.wait -= dt; let worst = null;
      for (const [id, rb] of a.rb) {
        const B = a.model.body(id); if (!B || B.gib || (rb.isKinematic() && id > 1)) continue; const p = v(rb.translation()), s = o.was.get(id); if (!s) { o.was.set(id, { p, vel: new V3() }); continue; }
        const d = p.clone().sub(s.p); s.p = p; if (d.length() > SLAM.leap) { s.vel.set(0, 0, 0); continue; } /* put somewhere else */ s.vel.lerp(d.divideScalar(dt), .5); const speed = s.vel.length(); if (o.wait > 0 || speed < SLAM.min) continue;
        const dir = s.vel.clone().divideScalar(speed), hit = sim.phys.look(p, dir, (id ? .13 : .22) + speed * dt * 1.5), hard = hit ? -s.vel.dot(hit.n) : 0; if (hard >= SLAM.min && (!worst || hard > worst.hard)) worst = { id, hard, n: hit.n, p: p.clone().addScaledVector(dir, hit.d), dir };
      }
      if (worst) { o.wait = SLAM.wait; this.impact(a, o, worst); }
    }
  }
  impact(a, { who, h }, { id, hard, n, p, dir }) {
    const { sim } = this, m = a.model, say = { who, h }, rb = a.rb.get(id), pr = rb.collider(0)?.projectPoint(p, false), at = pr ? v(pr.point) : p, linked = m.connected(0);
    if (!m.body(id).item) sim.op(a, { t: 'wound', b: id, p: arr(sim.toRest(a, id, at)), r: Math.min(.08, .035 + hard * .004), k: hard > SLAM.bloody ? 1 : 0 });
    sim.onfx({ k: 'slam', p: arr(p), d: arr(dir), n: arr(n), s: Math.round(hard * 10) / 10, ...say }); if (a.owner !== undefined) { if (linked.has(1) && sim.smash(a, 1, dir, who, h)) this.killed(a.owner); } else if (linked.has(id) && m.alive) { sim.ouch(a, 'scream', 1); sim.hurt(a, 999, 3); }
    const J = m.joints.filter(j => linked.has(j.a) && linked.has(j.b) && j.i !== 0), near = J.filter(j => j.a === id || j.b === id), head = a.rb.get(1), low = head && linked.has(1) && Math.abs(v(head.translation()).sub(p).dot(n)) < .5;
    if (hard > SLAM.burst) {
      if (a.owner === undefined && (id === 1 || (low && Math.random() < .5)) && sim.smash(a, 1, dir, who, h)) return;
      const j = pick((near.length ? near : J).filter(j => j.state < 2)); if (!j) return; const w = sim.toWorld(a, j.b, j.anchor); if (sim.op(a, { t: 'tear', j: j.i })) sim.onfx({ k: 'rip', p: arr(w), d: arr(n), ...say, a: m.id, b: [j.a, j.b], r: j.anchor });
    } else if (hard > SLAM.crack) { const j = pick((near.length ? near : J).filter(j => !j.state)); if (j && sim.op(a, { t: 'dis', j: j.i })) sim.onfx({ k: 'crack', p: arr(sim.toWorld(a, j.b, j.anchor)), ...say }); }
  }
}
