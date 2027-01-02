// Host only: what each player's two hands do to the apes. Works the same for local and remote players.
import { Vector3 as V3, Quaternion as Q4 } from '../vendor/three.module.js';
import { GROUP, groups, RAPIER } from './physics.js';
import { pickInside, canReach, isHull, carried } from './ape.js';
import { v, q, arr, angle, SELF, GIVE } from './apesim.js';
import { isRib } from './ribs.js';
import { spear, unspear } from './spear.js';
import { CARRY, Carry, toss } from './carry.js';
import { Slam, SLAM } from './slam.js';

const TOUCH = groups(7, GROUP.APE | GROUP.GIB | GROUP.SELF), ID = { x: 0, y: 0, z: 0, w: 1 };
export const TUNE = { punch: 2.3, dislocate: .13, rip: .24, flap: .13, item: .10, solo: .36, twist: 1.45, twistRip: 2.6 };
export const LIGHT = { pull: 190, damp: 20, part: 1500, bring: .85, near: .22 }; // how strongly a hand lifts: a whole ape follows it easily
export const FLOAT = { pull: 24, most: 16, rest: .85, two: .3 }; // EFFORTLESS PICK UP: how fast things follow, and how much of it goes to what else hangs on there (two: the other hand has hold of it as well)
export const BLADE = { from: .07, to: .66 };
const FIST = new V3(0, 0, -1);

export class Hands {
  constructor(sim, carry = new Carry({ pose: () => null })) { this.sim = sim; this.carry = carry; /* who hangs in whose hand */ this.list = []; this.slam = new Slam(sim, () => this.safe(), id => this.killed(id)); this.killed = () => {}; /* a player whose head was burst by SLAM or a bullet */ this.safe = () => -1; /* the player whose own body nobody can hurt or pick up: the monster */ this.shape = new RAPIER.Ball(.055); this.near = new RAPIER.Ball(.11); }
  add(player) { const hs = [0, 1].map(i => ({ player, i, p: new V3(), q: new Q4(), vel: new V3(), fast: new V3(), run: new V3() /* how fast their whole body moves */, eye: null, last: null, hold: null, man: null /* the player in this hand */, grip: false, since: Infinity, cool: 0, cuts: new Map(), stress: 0 })); this.list.push(...hs); return hs; }
  /** May this hand touch that body? A living player's body can only be hurt by that player, and not by the arm doing it, or by a moderator who switched that on. */
  can(h, o, why) {
    if (!o) return false; const [a, id] = o; if (a.owner === undefined) return true;
    if (!a.rb.get(id)?.isKinematic()) return true; if (a.owner === this.safe() || this.sim.ward(a.owner) || this.sim.safe(a.owner)) return false;
    if (a.owner !== h.player) return why === 'stab' ? !!h.mod : !!h.hurt; if (why === 'stab') return false;
    if ((why === 'cut' && !h.trig)) return false;
    return a.model.body(id).part.slice(-1) !== (h.i ? 'R' : 'L');
  }
  filter(h, why) { return c => this.can(h, this.sim.byCollider.get(c.handle), why); }
  /** False once that arm has lost its hand, or the player their head. */
  armed(h) { const a = this.sim.get(SELF + h.player); return !a || carried(a.model).has(h.i ? 7 : 6); }
  drop(player) { for (const h of this.list) if (h.player === player) this.letGo(h); this.carry.drop(player); this.list = this.list.filter(h => h.player !== player); }

  /** inp: {head: where their head is, hands:[{p:V3,q:Q4,grip,blade,spear,tool}], (tool: the middle of the hammer it holds, as seen from the hand) power, smash, hurt, mod, take, light, slam} — called every physics step. mod: this player really is a moderator. take: how close a hand has to be to pick up a player, 0: it may not. light: nothing weighs anything in it. slam: what it throws or swings into walls and floors gets hurt. */
  update(hands, inp, dt) {
    const up = !!this.carry.of(hands[0].player);
    hands.forEach((h, i) => {
      const n = inp.hands[i], leap = h.p.distanceTo(n.p); h.take = up ? 0 : inp.take || 0; h.light = !!inp.light; h.slam = !!inp.slam; if (h.hold?.leap) this.along(h, n.p);
      const run = inp.head && h.eye && inp.head.distanceTo(h.eye) < 1.5 ? inp.head.clone().sub(h.eye).divideScalar(dt) : new V3(); h.run.lerp(run, .45); if (inp.head) (h.eye ||= new V3()).copy(inp.head);
      if (!h.last || h.p.distanceTo(n.p) > 1.5) { h.last = n.p.clone(); h.lastQ = n.q.clone(); h.vel.set(0, 0, 0); h.fast.set(0, 0, 0); } else { h.last.copy(h.p); h.lastQ.copy(h.q); }
      h.p.copy(n.p); h.q.copy(n.q);
      (h.was ||= new V3()).copy(h.vel); h.vel.lerp(h.p.clone().sub(h.last).divideScalar(dt), .45);
      h.cool = Math.max(up ? .1 : 0, h.cool - dt); // whoever is swung around in a hand punches nobody
      h.trig = !!n.trig; h.mod = !!inp.mod; h.hurt = h.mod && !!inp.hurt; if (!this.armed(h)) { unspear(h); this.letGo(h); h.hold = null; h.grip = false; h.since = Infinity; h.stress = 0; return; }
      const pressed = n.grip && !h.grip; h.grip = n.grip; h.since = !n.grip ? Infinity : pressed ? 0 : h.since + dt; if (!up && this.rebuff(h, n, dt)) return; if (h.man) this.keep(h, leap);
      if (h.vel.lengthSq() > h.fast.lengthSq()) h.fast.copy(h.vel); else h.fast.multiplyScalar(Math.exp(-dt * 8)); // hands slow down just before they let go
      const held = h.hold?.what.kind === 'part' && h.hold.a.rb.get(h.hold.id)?.isDynamic() ? h.hold : null;
      const heldApe = h.man ? this.sim.get(SELF + h.man.id) : held?.a;
      if (heldApe) {
        this.slam.mark(heldApe, h.player, h.i, n.grip ? .1 : SLAM.after, held?.id ?? 0, h.slam, h.hurt);
        if (h.slam && !n.grip && held) this.slam.fling(heldApe, held.id, h.fast);
      }
      if (!n.grip && (h.man || h.hold)) h.cool = Math.max(h.cool, .1); // don't punch the thing we just released
      if (!n.grip) { this.letGo(h, toss(h.fast, h.slam ? SLAM.throw : undefined)); h.hold = null; }
      if (h.man) { h.stress = 0; return; }
      if (pressed) this.grab(h); else if (h.take && !h.hold && h.since < CARRY.late) this.grab(h, true); if (h.man) return; if (n.spear) spear(this, h, dt); else if (h.stuck?.length) unspear(h);
      if (h.hold) this.pull(h, dt); else { h.stress = 0; if (n.spear) return; if (n.blade) this.cut(h, dt); else this.punch(h, inp.power, inp.smash, n.tool, dt); }
    });
  }

  // ---- invincible players
  /** Did this hand, or what it holds, hit an invincible player? Then it bursts. How fast it is counts from the puncher's own body, so running past somebody or climbing next to them is no punch. */
  rebuff(h, n, dt) {
    const S = this.sim; if (h.hold || h.man || S.ward(h.player) || ![...S.selves.values()].some(a => a.owner !== h.player && S.ward(a.owner))) return false;
    const W = S.phys.world, may = c => { const o = S.byCollider.get(c.handle); return !!o && o[0].owner !== undefined && o[0].owner !== h.player && o[1] < 6 /* a high five is fine */ && S.ward(o[0].owner) && !!o[0].rb.get(o[1])?.isKinematic(); }, vel = h.vel.clone().sub(h.run), sp = vel.length(), d = h.p.clone().sub(h.last), f = FIST.clone().applyQuaternion(h.q);
    if (d.length() > .4) return false; if (sp >= TUNE.punch) { const hit = W.castShape(h.last, ID, d, this.shape, .01, 1, true, undefined, TOUCH, undefined, undefined, may), o = hit && S.byCollider.get(hit.collider.handle); if (o && vel.dot(v(o[0].rb.get(o[1]).translation()).sub(h.p).normalize()) > sp * .4) return this.burst(h, vel.negate()); }
    const ray = (a, b) => { const r = b.clone().sub(a); return r.lengthSq() > 1e-9 && !!W.castRay(new RAPIER.Ray(a, r), 1, true, undefined, TOUCH, undefined, undefined, may); };
    if (n.spear) return vel.dot(f) >= 1.5 && ray(h.p, h.p.clone().addScaledVector(f, 1.05)) && this.burst(h, vel.negate()); if (!n.blade) return false;
    const f0 = FIST.clone().applyQuaternion(h.lastQ), at = (k, now) => (now ? h.p : h.last).clone().addScaledVector(now ? f : f0, k), swing = at(BLADE.to, 1).sub(at(BLADE.to)).addScaledVector(h.run, -dt); if (swing.length() / dt < 1.6) return false;
    for (let i = 0; i <= 7; i++) { const k = BLADE.from + (BLADE.to - BLADE.from) * i / 7; if (ray(at(k), at(k, 1))) return this.burst(h, swing.negate()); } return false;
  }
  /** This hand flies to pieces, unless its player is invincible too. */
  burst(h, d) {
    if (!this.sim.pop(this.sim.get(SELF + h.player), h.i ? 7 : 6, d.lengthSq() ? d.clone().normalize() : new V3(0, 1, 0), h.player, h.i)) return false;
    unspear(h); this.letGo(h); h.hold = null; h.grip = false; h.since = Infinity; h.stress = 0; return true;
  }

  /** Call when a player snap turns or respawns, so the hands do not sweep through apes on the way. What weighs nothing comes along. */
  jumped(hands) { for (const h of hands) { h.last = null; if (h.light && h.hold) h.hold.leap = true; else h.hold = null; h.cool = .1; unspear(h); } }
  /** The hand is suddenly at p: whatever it holds goes there in one go. */
  along(h, p) {
    const { a, id } = h.hold, d = p.clone().sub(h.p); h.hold.leap = false; if (d.length() > CARRY.leap || !a.rb.get(id)?.isDynamic()) { h.hold = null; return; }
    for (const c of a.model.connected(id)) { const rb = a.rb.get(c); if (rb?.isDynamic()) rb.setTranslation(v(rb.translation()).add(d), true); }
  }

  touching(p, shape) {
    const out = [];
    this.sim.phys.world.intersectionsWithShape(p, ID, shape, c => { const o = this.sim.byCollider.get(c.handle); if (o) out.push(o); return true; }, undefined, TOUCH);
    return out;
  }

  // ---- players in the hand
  /** May this hand pick up that player? Not the monster, and nobody who already hangs in a hand. */
  lifts(h, a) { return h.take > 0 && a.owner !== undefined && a.owner !== h.player && a.owner !== this.safe() && !this.sim.ward(a.owner) && !this.sim.safe(a.owner) && !a.limp && !this.carry.of(a.owner); }
  lift(h, a, point) { const c = this.carry.take(a.owner, h.player, h.i, point); if (!c) return; h.man = { id: a.owner, c }; this.sim.onfx({ k: 'grab', p: arr(h.p), who: h.player, h: h.i }); }
  letGo(h, vel) { const m = h.man; if (!m) return; h.man = null; h.since = Infinity; /* the next one takes a new squeeze */ if (this.carry.of(m.id) === m.c) this.carry.drop(m.id, vel); }
  /** Is that player still in this hand? Without a head they hang there like a dead ape. */
  keep(h, leap) {
    const { id, c } = h.man, a = this.sim.get(SELF + id); if (!a || this.carry.of(id) !== c) { h.man = null; h.since = Infinity; return; }
    if (a.limp) { this.letGo(h); this.hang(h, a); } else if (!h.take || id === this.safe() || this.sim.ward(id) || this.sim.safe(id) || leap > CARRY.leap) this.letGo(h);
  }
  /** Takes hold of a body wherever it is closest. */
  hang(h, a) {
    let best = null, bd = .6; for (const id of a.model.connected(0)) { const rb = a.rb.get(id), pr = rb?.isDynamic() && rb.collider(0).projectPoint(h.p, true), d = pr ? v(pr.point).distanceTo(h.p) : 9; if (d < bd) { bd = d; best = { a, id, rest: arr(this.sim.toRest(a, id, v(pr.point))), what: { kind: 'part' }, rel: q(rb.rotation()).invert().multiply(h.q), t: 0 }; } }
    h.hold = best;
  }

  /** men: only players, for a hand that closed a moment too early. */
  grab(h, men) {
    let best = null, bd = 1e9;
    for (const [a, id] of this.touching(h.p, h.take ? new RAPIER.Ball(h.take) : this.near)) {
      const rb = a.rb.get(id), B = a.model.body(id); if (!rb || !B) continue; const own = rb.isKinematic(), man = own && this.lifts(h, a); if (!man && (men || !this.can(h, [a, id]))) continue;
      const pr = rb.collider(0).projectPoint(h.p, true); let d = pr ? v(pr.point).distanceTo(h.p) : 1; if (man) { if (d < bd) { bd = d; best = { man: a, point: v(pr.point) }; } continue; } if (d > .11) continue;
      const rest = this.sim.toRest(a, id, h.p), what = h.slam ? { kind: 'part' } /* the whole ape, not its belly */ : pickInside(B, arr(rest));
      if (what.kind === 'item') d -= .2; else if (what.kind === 'flap') d -= .02; if (B.gib) d -= .03;
      if (own) { if (what.kind === 'part' && id === 0) continue; d += .06; } // apes win over your own body
      if (d < bd) { bd = d; best = { a, id, rest: arr(rest), what, rel: q(rb.rotation()).invert().multiply(h.q), t: 0 }; }
    }
    if (best?.man) this.lift(h, best.man, best.point); else if (best) { h.hold = best; this.sim.onfx({ k: 'grab', p: arr(h.p), who: h.player, h: h.i }); }
  }

  /** Carries something heavy: every hand on it takes its share of the weight. */
  haul(h, a, rb, at, err, vel, M, cap, dt) {
    const n = this.list.filter(o => (o.hold?.a === a && o.hold.what.kind === 'part') || o.stuck?.some(s => s.a === a)).length || 1;
    const f = err.clone().multiplyScalar(LIGHT.pull).add(h.vel.clone().sub(vel).multiplyScalar(LIGHT.damp)); f.y += 9.8 / n;
    f.multiplyScalar(M); if (f.length() > cap) f.setLength(cap); rb.applyImpulseAtPoint(f.multiplyScalar(dt), at, true);
  }
  /** Every part that hangs on the hand changes its speed as the hand does. */
  bring(a, id, d) { d.multiplyScalar(LIGHT.bring).clampLength(0, 2); if (d.lengthSq() < 1e-6) return; for (const c of a.model.connected(id)) { const rb = a.rb.get(c); if (!rb?.isDynamic()) continue; const u = rb.linvel(); rb.setLinvel({ x: u.x + d.x, y: u.y + d.y, z: u.z + d.z }, true); } }
  /** EFFORTLESS PICK UP: everything that hangs on the hand gets the same push, so it neither lags behind nor comes apart. */
  float(h, a, id, err, vel) {
    const d = err.clone().multiplyScalar(FLOAT.pull).add(h.vel).clampLength(0, FLOAT.most).sub(vel), on = a.model.connected(id), two = this.list.some(o => o !== h && o.hold?.a === a && on.has(o.hold.id));
    for (const c of on) { const rb = a.rb.get(c); if (!rb?.isDynamic()) continue; const u = rb.linvel(), k = c === id ? 1 : two ? FLOAT.two : FLOAT.rest; rb.setLinvel({ x: u.x + d.x * k, y: u.y + d.y * k, z: u.z + d.z * k }, true); }
  }
  mass(a, id) { let m = 0; for (const c of a.model.connected(id)) m += a.model.body(c)?.mass || 0; return m; }

  pull(h, dt) {
    const H = h.hold, { a, id } = H, sim = this.sim, rb = a.rb.get(id), B = a.model.body(id);
    if (!rb || !B || (id === 0 && B.flags.smashed) || sim.get(a.model.id) !== a) { h.hold = null; return; }
    const at = sim.toWorld(a, id, H.rest), err = h.p.clone().sub(at), e = err.length();
    if (e > 1.6) { h.hold = null; return; }
    const own = rb.isKinematic(), M = this.mass(a, id), light = !own && M < 6.5; // a whole arm still follows the hand
    const vel = v(rb.linvel()).add(v(rb.angvel()).cross(at.clone().sub(v(rb.translation()))));
    if (own) { /* carried by the player: nothing to push, only strain to measure */ } else if (light) {
      const want = err.clone().multiplyScalar(22).add(h.vel); if (want.length() > 14) want.setLength(14);
      rb.setLinvel(want.sub(v(rb.angvel()).cross(at.clone().sub(v(rb.translation()))).multiplyScalar(.5)), true);
    } else if (h.light && H.what.kind === 'part') { this.float(h, a, id, err, vel); a.stun = Math.max(a.stun, .25); } else {
      this.haul(h, a, rb, at, err, vel, M, H.what.kind === 'part' ? LIGHT.part : 110, dt);
      if (H.what.kind === 'part' && H.t > .1 && e < LIGHT.near && !this.list.some(o => o !== h && o.hold?.a === a)) this.bring(a, id, h.vel.clone().sub(h.was || h.vel)); // it starts and stops together with the hand, not a moment later
      a.stun = Math.max(a.stun, e > .08 ? .25 : 0);
    }
    const goal = h.q.clone().multiply(H.rel.clone().invert()), tw = angle(goal, q(rb.rotation()));
    if (!own) sim.steer(rb, q(rb.rotation()), goal, light || B.mass < 5 ? .55 : .16, 16);
    a.held.set(id, sim.time);
    H.t += dt;
    if (H.t < .12) return;
    if ((H.what.kind === 'part' || !a.model.connected(id).has(0)) && this.mend(h)) return; // a torn hand is so small that the grip is always on its bones: that counts too

    // strain: how far the hands have been pulled past what the flesh allows
    const other = this.list.find(o => o !== h && o.hold && o.hold.a === a && o.hold.id !== id && a.model.connected(id).has(o.hold.id));
    const same = this.list.find(o => o !== h && o.hold && o.hold.a === a && o.hold.id === id);
    if (h.light && !own && !other && !same && H.what.kind === 'part') { h.stress = 0; return; } // one hand alone only lifts it
    let strain = other ? e + sim.toWorld(a, other.hold.id, other.hold.rest).distanceTo(other.p) : e;

    if (H.what.kind !== 'part') {
      const lim = (H.what.kind === 'flap' ? TUNE.flap : TUNE.item) * (light && !same ? 9 : 1);
      // a light torso just follows the hand, so then speed does the job instead
      const jerk = light && !same && h.vel.length() > 2.6;
      h.stress = Math.min(1, e / lim);
      if (e > lim || jerk) this.extract(h, H.what);
      return;
    }
    const j = this.weakest(a, id, other && other.hold.id); if (!j) { h.stress = 0; return; }
    const ra = a.rb.get(j.a), rc = a.rb.get(j.b); if (!ra || !rc) return;
    if (j.state && !own) strain += GIVE * (j.give || 0); // the limb came along by that much
    const limit = other ? 1 : TUNE.solo / TUNE.rip * (light && !same ? 2 : 1); // a loose arm bumping into things does not fall apart
    const neck = j.i === 0 ? 1.15 : 1;
    const turn = light && !other && !same ? 0 : own ? tw * .8 : this.twist(j, q(ra.rotation()), q(rc.rotation()));
    const pullN = strain / (TUNE.rip * limit * neck), disN = strain / (TUNE.dislocate * limit * neck);
    h.stress = Math.min(1, Math.max(j.state ? pullN : disN, turn / (j.state ? TUNE.twistRip : TUNE.twist)) * .95);
    H.over = (disN > 1 || turn > TUNE.twist) && (other || same || light || disN > 1) ? (H.over || 0) + dt : 0;
    if (j.state === 1) sim.strain(a, j, Math.max(pullN, turn / TUNE.twistRip));
    const world = sim.toWorld(a, j.b, j.anchor);
    if (!j.state && H.over > .05) {
      sim.op(a, { t: 'dis', j: j.i }); H.over = 0; H.t = -.18; sim.hurt(a, 6, 1);
      sim.onfx({ k: 'crack', p: arr(world), who: h.player, h: h.i });
    } else if (j.state === 1 && (j.give || 0) > .95 && (pullN > 1 || turn > TUNE.twistRip)) {
      const dir = h.p.clone().sub(world).normalize();
      sim.op(a, { t: 'tear', j: j.i }); H.t = -.2;
      sim.onfx({ k: 'rip', p: arr(world), d: arr(dir), who: h.player, h: h.i, a: a.model.id, b: [j.a, j.b], r: j.anchor });
    }
  }

  /** Holding a loose piece against the place it came from puts it back. It has to have been away from there first. */
  mend(h) {
    const { a, id } = h.hold, sim = this.sim, m = a.model, S = m.connected(id), off = h.p.clone().sub(sim.toWorld(a, id, h.hold.rest)).clampLength(0, .3), old = t => sim.time - (t ?? -9) > 1.2, done = (op, p) => { if (!sim.op(a, op)) return false; h.hold = null; h.stress = 0; sim.onfx({ k: 'join', p: arr(p), who: h.player, h: h.i }); return true; };
    for (const j of m.joints) {
      if (j.state !== 2 || (j.a === 0 && m.body(0)?.flags.smashed) || S.has(j.a) === S.has(j.b) || !a.rb.get(j.a) || !a.rb.get(j.b)) continue; const p = sim.toWorld(a, j.a, j.anchor), o = sim.toWorld(a, j.b, j.anchor), d = Math.min(p.distanceTo(o), p.distanceTo(o.add(S.has(j.b) ? off : off.clone().negate()))); // bodies bump into each other, so where the hand wants it counts too
      if (d > .28 || old(j.at)) j.apart = j.at; if (j.apart !== j.at) continue; const w = (h.hold.way ||= {})[j.i] ||= {}; if (d > .28) w.far = true; w.near = d < .26 ? w.near ?? sim.time : undefined;
      if ((d < .13 && w.far) || sim.time - w.near > .35) return done({ t: 'join', j: j.i }, p); // brought there from elsewhere: at once. Picked up right beside it, or an arm that bumps into the body and can't get closer: after a moment
      const L = a.rb.get(S.has(j.b) ? j.b : j.a), to = S.has(j.b) ? p.clone().sub(sim.toWorld(a, j.b, j.anchor)) : sim.toWorld(a, j.b, j.anchor).sub(p), n = to.length(); if (n < .42 && L.isDynamic()) { const u = L.linvel(), w = L.angvel(); to.multiplyScalar(Math.min(9, 2.2 / n)); L.setLinvel({ x: u.x + (to.x - u.x) * .4, y: u.y + (to.y - u.y) * .4, z: u.z + (to.z - u.z) * .4 }, true); L.setAngvel({ x: w.x * .8, y: w.y * .8, z: w.z * .8 }, true); } // the torn end is drawn to its place
    }
    for (const N of m.bodies.values()) {
      const B = m.body(N.from); if (!B || S.has(N.id) === S.has(B.id) || !a.rb.get(N.id) || !a.rb.get(B.id)) continue; const p = sim.toWorld(a, N.id, N.center), o = sim.toWorld(a, B.id, N.center), d = Math.min(p.distanceTo(o), p.distanceTo(o.add(S.has(B.id) ? off : off.clone().negate())));
      if (d > .22 || old(N.at)) N.apart = true; if (!N.apart || d > (N.item ? .11 : .09)) continue; if (N.item && !canReach(B, N.item)) continue; if (!N.item && angle(q(a.rb.get(N.id).rotation()), q(a.rb.get(B.id).rotation())) > 1.3) continue;
      return done({ t: 'merge', b: B.id, id: N.id }, p);
    }
    return false;
  }

  extract(h, what) {
    const { a, id } = h.hold, m = a.model, nid = m.next;
    const op = what.kind === 'flap' ? { t: 'flap', b: id, id: nid } : { t: 'item', b: id, name: what.name, id: nid };
    const r = this.sim.op(a, op); if (!r) { h.hold.what = { kind: 'part' }; return; }
    const rb = a.rb.get(nid), N = m.body(nid);
    h.hold = { a, id: nid, rest: arr(this.sim.toRest(a, nid, h.p.clone().lerp(this.sim.toWorld(a, nid, N.center), .7))), what: { kind: 'part' }, rel: q(rb.rotation()).invert().multiply(h.q), t: 0 };
    if (isRib(what.name)) this.sim.onfx({ k: 'crack', p: arr(h.p) });
    this.sim.onfx({ k: what.kind === 'flap' ? 'rip' : 'squelch', p: arr(h.p), d: arr(h.vel), who: h.player, h: h.i, a: m.id, b: [id], r: N.center });
  }

  /** The joint that gives way: next to the held part, towards the other hand or the torso. */
  weakest(a, id, other) {
    const js = a.model.jointsOf(id); if (!js.length) return null;
    const far = other !== undefined ? other : a.model.body(0) && id !== 0 && a.model.connected(id).has(0) ? 0 : null;
    if (far === null) return js[0];
    const prev = new Map([[id, null]]), que = [id];
    while (que.length) { const c = que.shift(); for (const j of a.model.jointsOf(c)) { const o = j.a === c ? j.b : j.a; if (!prev.has(o)) { prev.set(o, [c, j]); que.push(o); } } }
    let c = far, path = []; while (prev.get(c)) { path.push(prev.get(c)[1]); c = prev.get(c)[0]; }
    path.reverse();
    return path.find(j => j.state === 1) || path[0] || null;
  }
  twist(j, qa, qb) {
    const r = qa.invert().multiply(qb), t = r.x * j.axis[0] + r.y * j.axis[1] + r.z * j.axis[2];
    let an = 2 * Math.atan2(t, r.w); if (an > Math.PI) an -= 2 * Math.PI; if (an < -Math.PI) an += 2 * Math.PI;
    return Math.abs(an);
  }

  /** tool: a hammer, and it is its head that hits. */
  punch(h, power, smash, tool = null, dt = 1) {
    const at = (p, r) => (tool ? tool.clone().applyQuaternion(r).add(p) : p), from = at(h.last, h.lastQ), to = at(h.p, h.q), d = to.clone().sub(from), vel = tool ? d.clone().divideScalar(dt) : h.vel, sp = vel.length(); if (smash && !tool && !h.grip && sp >= TUNE.punch && d.length() < .4 && this.headshot(h, d)) return; if (h.cool || h.grip || sp < TUNE.punch || d.lengthSq() < 1e-8 || d.length() > .4) return; // over .4 m in one step is a tracking jump
    const hit = this.sim.phys.world.castShape(from, ID, d, tool ? new RAPIER.Ball(.11) : this.shape, 0, 1, true, undefined, TOUCH, undefined, undefined, this.filter(h)); if (!hit) return;
    const o = this.sim.byCollider.get(hit.collider.handle); if (!o) return;
    const [a, id] = o, rb = a.rb.get(id), dir = vel.clone().normalize();
    // arms brush past you all the time while climbing, so hitting yourself has to be on purpose
    if (rb.isKinematic() && (tool || sp < 2.8 || dir.dot(v(rb.translation()).sub(h.p).normalize()) < .7)) return;
    const heavy = smash || sp >= (tool || power ? SLAM.crack : SLAM.fist);
    if (heavy && (!rb.isKinematic() || a.owner !== h.player) && this.slam.breakPart(a, id, dir, h.player, h.i)) { h.cool = .22; return; }
    const s = Math.min(sp, 9) * (power || tool ? 3.2 : 1);
    const p = from.clone().addScaledVector(d, hit.time_of_impact).addScaledVector(dir, .05);
    h.cool = .22;
    rb.applyImpulseAtPoint(dir.clone().multiplyScalar(s * (a.model.body(id).gib ? .25 : 4.2)), p, true);
    if (a.rb.get(0) && id !== 0 && a.model.connected(0).has(id)) a.rb.get(0).applyImpulse(dir.clone().multiplyScalar(s * 3), true);
    const bloody = s > 4.2, surf = a.model.body(id);
    const pr = rb.collider(0).projectPoint(p, false), rest = this.sim.toRest(a, id, pr ? v(pr.point) : p);
    if (!surf.item) this.sim.op(a, { t: 'wound', b: id, p: arr(rest), r: .035 + Math.min(.04, s * .004), k: bloody ? 1 : 0 });
    this.sim.fracture(a, id, pr ? v(pr.point) : p, s);
    this.sim.hurt(a, s * (id === 1 ? 2.2 : 1.1), Math.min(3.5, s * (id === 1 ? .34 : .16)));
    this.sim.onfx({ k: 'punch', p: arr(p), d: arr(dir), s, bloody, who: h.player, h: h.i, ...(isHull(surf) && { tin: 1 }) });
    const j = a.model.jointsOf(id).find(x => x.b === id);
    if (j && s > 13) { const w = this.sim.toWorld(a, id, j.anchor); if (this.sim.op(a, { t: 'tear', j: j.i })) this.sim.onfx({ k: 'rip', p: arr(w), d: arr(dir), who: h.player, h: h.i, a: a.model.id, b: [j.a, j.b], r: j.anchor }); }
    else if (j && j.state === 0 && s > 7.2) { this.sim.op(a, { t: 'dis', j: j.i }); this.sim.onfx({ k: 'crack', p: arr(p), who: h.player, h: h.i }); }
  }

  /** HEAD SMASH FIST: a fist that gets to a head bursts it, even when it brushed an arm on the way. */
  headshot(h, d) {
    const L = d.lengthSq() || 1; for (const a of h.hurt ? this.sim.all() : this.sim.apes.values()) { const rb = a.rb.get(1); if (!rb || a.owner === h.player || a.owner === this.safe()) continue; const c = v(rb.translation()), k = Math.max(0, Math.min(1, c.clone().sub(h.last).dot(d) / L)); if (h.last.clone().addScaledVector(d, k).distanceTo(c) < .15 && this.sim.smash(a, 1, h.vel.clone().normalize(), h.player, h.i)) { h.cool = .22; return true; } } return false;
  }

  cut(h, dt) {
    const now = this.sim.time;
    const f1 = FIST.clone().applyQuaternion(h.q), f0 = FIST.clone().applyQuaternion(h.lastQ);
    const tip = h.p.clone().addScaledVector(f1, BLADE.to), tip0 = h.last.clone().addScaledVector(f0, BLADE.to);
    if (tip.distanceTo(tip0) / dt < 1.6) return;
    const found = new Map();
    for (let i = 0; i <= 7; i++) {
      const k = BLADE.from + (BLADE.to - BLADE.from) * i / 7;
      const a = h.last.clone().addScaledVector(f0, k), b = h.p.clone().addScaledVector(f1, k), d = b.clone().sub(a);
      this.sim.phys.world.intersectionsWithRay(new RAPIER.Ray(a, d), 1, true, r => {
        const o = this.sim.byCollider.get(r.collider.handle); if (o) { const key = o[0].model.id + ':' + o[1]; if (!found.has(key)) found.set(key, [o, a.clone().addScaledVector(d, r.timeOfImpact)]); } return true;
      }, undefined, TOUCH, undefined, undefined, this.filter(h, 'cut'));
    }
    for (const [key, [[a, id], at]] of found) {
      if ((h.cuts.get(key) || 0) > now) continue;
      const rb = a.rb.get(id); if (!rb) continue;
      const mid = h.p.clone().add(tip).sub(h.last).sub(tip0);
      const n = f1.clone().cross(mid); if (n.lengthSq() < 1e-8) continue; n.normalize();
      const ln = n.clone().applyQuaternion(q(rb.rotation()).invert()), rest = this.sim.toRest(a, id, at), nid = a.model.next;
      h.cuts.set(key, now + .35);
      const op = { t: 'slice', b: id, n: arr(ln), d: ln.dot(rest), id: nid };
      if (this.sim.op(a, op)) {
        h.cuts.set(a.model.id + ':' + nid, now + .35);
        this.sim.onfx({ k: 'slice', p: arr(at), d: arr(mid.normalize()), n: arr(n), who: h.player, h: h.i, a: a.model.id, b: [id, nid], r: arr(rest) });
      }
    }
    if (h.cuts.size > 60) for (const [k, t] of h.cuts) if (t < now) h.cuts.delete(k);
  }
}
