// The sea scooters of the Nerite Rift: taking one off its rack, riding it through the water, and drilling ores with its two arms.
// Who has which one is decided in riftrules.js by whoever runs the room, and how they are built is in scooterplan.js.
import * as T from '../vendor/three.module.js';
import { BASE } from './caveplan.js';
import { surface } from './riftplan.js';
import { ARM, REACH, GRIP, RACKS, COUNT, BUYER } from './scooterplan.js';
import { RiftRules, LEND, berth, adrift } from './riftrules.js';
import { HELD, FIST, pack, kindOf, moreOf } from './props.js';
import { plume } from './cavefx.js';
import { sign } from './areas.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), turn = a => new T.Quaternion().setFromAxisAngle(UP, a);
/** speed: metres a second with the motor on, crawl: the same while the drills are out, back: the same backwards, with the stick pulled back (or S), which is also how you brake, fast: how much more with SUPER SPEED, nose: from the middle between the grips to its lamp, room: how much space it leaves in front of that, push: how quickly it backs away from rock. */
export const DRIVE = { speed: 9, crawl: 1.6, back: 1.8, fast: 1.5, nose: .66, room: .10, push: 5 };
/** The drills. every: seconds between two hits, r: how close to an ore they have to come, far: how far away it may be with a mouse, out: how long the arms need to unfold, clink: seconds between sparks from plain rock. */
export const DRILL = { every: .24, r: .17, far: 2.0, out: .30, clink: .16 };
/** A hand that closes this near to a scooter takes it, and this near to the free grip of the one you have already. */
const TAKE = .27, SECOND = .36;
/** Where it is in front of somebody with a mouse. From how far away you see them, and hear them. */
const HOLD = V(0, -.25, -.47), SIGHT = 55, LOUD = 26;
const JET = { box: [.05, .05, .02], n: 26, life: .8, size: [.010, .045], v: [0, .25, 2.4], spread: .34, color: [.45, .75, .85], a: .8, add: true, ring: true };

const fist = i => V(FIST.x * (i ? -1 : 1), FIST.y, FIST.z), grip = i => V(GRIP.x * (i ? 1 : -1), GRIP.y, GRIP.z), num = L => L.every(Number.isFinite);
/** Where a scooter is that is held by these hands: { p, q }. on: which of them hold it. ahead: which way it looked before, for hands that do not say. */
export function carriedBy(hands, on, ahead = V(0, 0, -1)) {
  const F = hands.map((h, i) => fist(i).applyQuaternion(h.q).add(h.p));
  if (!(on[0] && on[1])) { const i = on[0] ? 0 : 1, q = hands[i].q.clone(); return { p: F[i].sub(grip(i).applyQuaternion(q)), q }; }
  const x = F[1].clone().sub(F[0]); if (x.length() < .06) x.set(1, 0, 0).applyQuaternion(hands[1].q); x.normalize(); const f = V(); for (const h of hands) f.add(V(0, 0, -1).applyQuaternion(h.q)); f.addScaledVector(x, -f.dot(x)); if (f.length() < .25) f.copy(ahead).addScaledVector(x, -ahead.dot(x)); if (f.length() < .1) f.set(0, 1, 0).cross(x).negate();
  f.normalize(); const z = f.clone().negate(), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x), z)); return { p: F[0].lerp(F[1], .5).sub(V(0, GRIP.y, GRIP.z).applyQuaternion(q)), q };
}
/** Where a hand has to be to hold grip i of a scooter at { p, q }. */
export const onGrip = (i, { p, q }) => ({ p: grip(i).sub(fist(i)).applyQuaternion(q).add(p), q: q.clone() });
/** How a drill arm is turned. */
const bent = (s, out) => new T.Euler(REACH.up * out, -s * REACH.side * out, 0, 'YXZ');
/** Where a drill arm starts and where its tip is, seen from the scooter. s: -1 left, 1 right, out: how far it is unfolded (0 to 1). */
export const drill = (s, out) => { const a = V(s * (ARM.x + REACH.wide * out), ARM.y, ARM.z), d = V(0, 0, -1).applyEuler(bent(s, out)); return [a, a.clone().addScaledVector(d, REACH.tip + REACH.out * out)]; };
/** How far a scooter at { p, q } is from a point: 0 in its middle line. */
export function away({ p, q }, at) { const l = at.clone().sub(p).applyQuaternion(q.clone().invert()), z = clamp(l.z, -.62, .06); return Math.min(Math.hypot(l.x, l.y, l.z - z), ...[0, 1].map(i => l.distanceTo(grip(i)))); }

export class Scooters {
  /** C: the caves. */
  constructor(C) { this.C = C; this.bodies = null; this.n = -1; this.on = [false, false]; this.was = [true, true]; this.reset(); }
  /** A new room, or alone again: every one hangs in its rack, and only whoever runs the room has the rules. */
  reset() {
    const { net, me, players } = this.C.G; this.loose(); this.list = Array.from({ length: COUNT }, () => ({ by: -1, a: null, t: 0 })); this.press = false; this.told = false;
    const pose = id => (id === net.me ? me : players.get(id)?.ready ? players.get(id).cur : null); this.rules = net.role === 'client' ? null : new RiftRules({ emit: m => { net.cast(m); this.hear(m); }, pose, here: () => this.C.crowd().filter(id => { const P = pose(id); return P && this.C.rifted(P.head.p); }), rest: (p, v) => this.rest(p, v) });
  }
  /** The one you hold is not yours any more. */
  loose() { this.n = -1; this.on = [false, false]; this.ext = 0; this.motor = this.pulled = false; this.sure = 0; this.at = null; this.slip = null; this.next = this.spark = 0; this.wait = .3; }

  // ---------------------------------------------------------------- in the world
  *furnish(v) {
    const { phys } = this.C.G; this.still = []; const stand = (name, x, y, z, a) => { const o = v.thing(name); o.position.set(x, y + BASE, z); o.rotation.y = a; o.updateMatrixWorld(true); this.still.push(o); return o; };
    for (const [x, y, z, a] of RACKS) { const o = stand('rack', x, y, z, a), b = sign('SEA SCOOTERS', 'TAKE ONE WITH BOTH HANDS', '#4fd8ff', 1.26), at = (X, Y, Z) => V(X, Y, Z).applyAxisAngle(UP, a).add(o.position); b.position.copy(at(0, 1.04, -.572)); b.rotation.y = a; b.material.color.setScalar(.85); v.g.add(b); phys.addBox(at(0, .10, -.36), [.76, .13, .28], turn(a)); phys.addBox(at(0, 1.04, -.61), [.70, .20, .05], turn(a)); }
    yield; { const [x, y, z, a] = BUYER; stand('buyer', x, y, z, a); const at = (X, Y, Z) => V(X, Y, Z).applyAxisAngle(UP, a).add(V(x, y + BASE, z)); phys.addBox(at(0, .80, -.12), [.80, .80, .36], turn(a)); phys.addBox(at(0, 2.34, 0), [1.05, .06, .65], turn(a)); const p = at(0, .90, .232); this.C.ores.shop(p.x, p.y, p.z, a); } yield;
    this.bodies = Array.from({ length: COUNT }, (_, n) => {
      const o = v.thing('scoot' + n % 2), part = (name, to = o) => { const t = v.thing(name, to); t.children[0].material.dispose(); t.children[0].material = o.mat; return t; }; o.screw = part('screw'); o.arms = [-1, 1].map(s => { const a = part(s < 0 ? 'armL' : 'armR'); a.position.set(s * ARM.x, ARM.y, ARM.z); a.bit = part('bit', a); return a; }); o.jet = plume({ ...JET, at: [0, 0, .10] }); o.jet.visible = false; o.add(o.jet);
      Object.assign(o, { n, ext: 0, turned: 0, spun: 0, rev: 0, seen: 0 }, berth(n)); return o;
    }); yield;
  }
  /** Where something comes to rest that is let go at p with speed v: in the water it glides on a little, and in the air it falls. null: nobody knows, because the Rift is not there. */
  rest(p, v) {
    const { phys } = this.C.G, C = this.C; if (!C.rift.whole || !C.rifted(p)) return null; const top = surface(p.x, p.y - BASE, p.z) + BASE, to = p.clone();
    if (p.y > top - .02) { const g = phys.ground(p, 40), y = g === null ? top : p.y - g; to.y = y < top - .06 ? top - .06 : y + .15; return { p: to, fall: true }; }
    const d = v.clone().multiplyScalar(LEND.glide / 3), l = d.length(); if (l > .02) { d.divideScalar(l); const w = phys.look(p, d, l + .8); to.addScaledVector(d, w ? Math.max(0, w.d - .8) : l); } to.y = Math.min(to.y, top - .06); const g = phys.ground(to, .3); if (g !== null && g < .17) to.y += .17 - g; return { p: to, fall: false };
  }
  /** Where scooter n is right now, and whether its motor runs and its drills are out. */
  place(n) {
    const s = this.list[n], o = this.bodies[n]; if (n === this.n) return this.at ? { ...this.at, motor: this.motor, drill: this.ext > .02 } : { p: o.p, q: o.q };
    if (s.by >= 0) { const P = this.C.G.players.get(s.by), L = P?.ready ? P.flags.held || [] : [], on = [0, 1].map(i => kindOf(L[i] || 0) === HELD.scoot && (moreOf(L[i]) & 3) === n); if (!on[0] && !on[1]) return { p: o.p, q: o.q }; const m = moreOf(L[on[0] ? 0 : 1]); return { ...carriedBy(P.cur.hands, on, V(0, 0, -1).applyQuaternion(o.q)), drill: !!(m & 4), motor: !!(m & 8) }; }
    return s.a ? adrift(s, s.t) : berth(n);
  }
  /** Is this one there for the taking? */
  free(n) { return n !== this.n && this.list[n].by < 0 && !!this.bodies; }

  // ---------------------------------------------------------------- your hands
  /** What hand i holds, for everybody else. See HELD. */
  held(i) { return this.on[i] ? pack(HELD.scoot, this.n | (this.ext > .02 ? 4 : 0) | (this.motor ? 8 : 0)) : 0; }
  ask(m) { const { net } = this.C.G; if (net.role === 'client') net.send({ t: 'cave', do: 'scoot', ...m }); else this.rules.asked(net.me, { do: 'scoot', ...m }); }
  /** You take scooter n with these hands. */
  take(n, on) {
    const { sound, buzz, say, input } = this.C.G, o = this.bodies[n]; this.loose(); this.n = n; this.on = on; this.sure = 2.5; this.at = { p: o.p.clone(), q: o.q.clone() }; this.shift(); sound.play('grab', o.p.clone(), 1); on.forEach((k, i) => k && buzz(i, .6, 70)); this.ask({ n, on: true }); if (this.n < 0) return;
    if (!this.told) { this.told = true; say(input.vr ? 'BOTH HANDS ON THE GRIPS: IT PULLS YOU WHERE YOU POINT IT. TRIGGER: DRILLS. LEFT STICK BACK: BRAKE' : 'W: IT PULLS YOU WHERE YOU LOOK. S: BRAKE. HOLD LEFT CLICK: DRILLS. G: LET GO', 8); }
  }
  /** You let go of it. */
  drop() {
    if (this.n < 0) return; const n = this.n, { loco, sound } = this.C.G, A = this.at || this.bodies[n], v = loco.vel.clone(), p = A.p.clone(), q = A.q.clone(), r = x => Math.round(x * 1000) / 1000, to = p.distanceTo(berth(n).p) < LEND.hang ? null : this.rest(p, v); this.loose(); Object.assign(this.list[n], to ? { by: -1, a: p.clone(), b: to.p, q, fall: to.fall, t: 0 } : { by: -1, a: null, t: 0 }); sound.play('grab', p, .6); this.freed = this.C.time; this.ask({ n, on: false, p: p.toArray().map(r), q: q.toArray().map(r), v: v.toArray().map(r) });
  }
  /**
   * Your hands: they take one, hold it and let go of it. squeeze: which of them are closed. trig: their triggers. ok: may this hand take something? With a mouse, squeeze is null: you take one with a click, see aimed().
   */
  tick(dt, squeeze, trig, ok) {
    const { me, input } = this.C.G; this.wait = Math.max(0, (this.wait || 0) - dt); if (!this.bodies || !this.C.rift.whole) return; if (this.n >= 0 && !this.C.rifted(me.head.p)) { this.C.G.say('THE SCOOTERS STAY IN THE RIFT', 4); this.drop(); }
    if (squeeze) for (const i of [0, 1]) {
      const s = squeeze[i], fresh = s && !this.was[i]; this.was[i] = s; if (this.on[i]) { if (!s || !ok[i]) { this.on[i] = false; this.shift(); if (!this.on[1 - i]) this.drop(); } continue; } if (!s || !ok[i]) continue; const f = fist(i).applyQuaternion(me.hands[i].q).add(me.hands[i].p);
      if (this.n >= 0) { const d = grip(i).applyQuaternion(this.at.q).add(this.at.p).distanceTo(f); if (d < (fresh ? SECOND : .12)) { this.on[i] = true; this.shift(); this.C.G.sound.play('grab', f, .7); this.C.G.buzz(i, .5, 50); } continue; }
      if (!fresh || this.wait > 0) continue; let best = -1, near = TAKE; for (let n = 0; n < COUNT; n++) if (this.free(n)) { const d = away(this.bodies[n], f); if (d < near) { near = d; best = n; } } if (best >= 0) this.take(best, [i === 0, i === 1]);
    } else if (this.n >= 0 && !(ok[0] && ok[1])) { this.C.G.say('YOU NEED BOTH HANDS FOR THAT', 3); this.drop(); }
    if (this.n < 0) return; if (this.sure > 0 && (this.sure -= dt) <= 0 && this.list[this.n].by !== this.C.G.net.me) { this.lost(); return; }
    const go = squeeze ? this.on.some((k, i) => k && trig[i]) : this.press; if (go !== this.pulled) { this.pulled = go; this.C.G.sound.play('servo', this.at?.p.clone(), .7); } this.ext = clamp(this.ext + (go ? dt : -dt) / DRILL.out);
    if (squeeze) for (const i of [0, 1]) if (this.on[i]) { const t = trig[i]; input.grip[i] = input.squeeze[i] = input.trig[i] = false; input.feel[i] = { squeeze: 1, trigger: t ? 1 : 0, thumb: true }; }
  }
  /** It moves over to where your hands are in a moment, and not at once. */
  shift() { if (this.at) this.slip = { p: this.at.p.clone(), q: this.at.q.clone(), t: 0 }; }
  lost() { const n = this.n; this.loose(); this.C.G.say('SOMEBODY ELSE HAS THAT ONE', 3); this.freed = this.C.time; if (this.list[n].by === this.C.G.net.me) this.list[n].by = -1; }
  /** How it pulls you: { v: the speed it wants, k: how much of it is in the water } or null. Rock in front of its nose stops it, and it slides along. */
  pull() {
    const { loco, input, state, phys, me } = this.C.G; this.motor = false; if (this.n < 0 || !this.at || !(this.on[0] && this.on[1])) return null; const { p, q } = this.at, y = input.fly[1], sea = this.C.sea(p), k = sea === null ? 0 : clamp((sea + .12 - p.y) / .2), f = V(0, 0, -1).applyQuaternion(q);
    const rear = y < -.4; if (k <= 0 || (!rear && !input.vr && y <= 0)) return null; this.motor = true; if (rear) return { v: f.multiplyScalar(-DRIVE.back), k }; const v = f.clone().multiplyScalar((DRIVE.speed + (DRIVE.crawl - DRIVE.speed) * Math.min(1, this.ext * 2)) * (state.speed ? DRIVE.fast : 1)), to = p.clone().addScaledVector(f, DRIVE.nose).sub(me.head.p), l = to.length(), w = l > .05 && phys.look(me.head.p, to.divideScalar(l), l + DRIVE.room);
    if (w) { const into = v.dot(w.n); if (into < 0) v.addScaledVector(w.n, -into); v.addScaledVector(w.n, Math.min(1.5, (l + DRIVE.room - w.d) * DRIVE.push)); } return { v, k };
  }
  /** After you have moved: where it is now. Your hands lie on its grips. */
  ride(dt) {
    if (this.n < 0) return; const { me, input } = this.C.G; let to; const now = this.at;
    if (input.vr) to = carriedBy(me.hands, this.on, now ? V(0, 0, -1).applyQuaternion(now.q) : undefined); else { const q = now ? now.q.clone().slerp(me.head.q, 1 - Math.exp(-dt * 13)) : me.head.q.clone(); to = { p: HOLD.clone().applyQuaternion(q).add(me.head.p), q }; }
    const S = this.slip; if (S) { S.t += dt; const k = 1 - clamp(S.t / .22); if (k <= 0) this.slip = null; else { const e = k * k; S.d ||= S.p.clone().sub(to.p); S.r ||= S.q.clone().premultiply(to.q.clone().invert()); to = { p: to.p.clone().addScaledVector(S.d, e), q: to.q.clone().multiply(new T.Quaternion().slerp(S.r, e)) }; } }
    this.at = to; this.on.forEach((k, i) => { if (k) { const h = onGrip(i, to); me.hands[i].p.copy(h.p); me.hands[i].q.copy(h.q); } }); if (this.ext >= .8 && this.pulled) this.bore(dt);
  }
  /** The drills are out and turn: what do they hit? */
  bore(dt) {
    const { me, sound, buzz, phys, input } = this.C.G, O = this.C.ores, A = this.at, L = [-1, 1].map(s => drill(s, this.ext).map(p => p.applyQuaternion(A.q).add(A.p))); this.next -= dt; this.spark -= dt; let hit = null, at = null; if (this.next > 0 && this.spark > 0) return;
    this.side = !this.side; for (const k of this.side ? [0, 1] : [1, 0]) if (!hit && (hit = O.struck(L[k][0], L[k][1], DRILL.r))) at = L[k][1]; if (!hit && !input.vr) { hit = O.seen(me.head.p, V(0, 0, -1).applyQuaternion(me.head.q), DRILL.far)?.e; if (hit) at = L[this.side ? 0 : 1][1]; }
    if (hit) { if (this.next > 0) return; this.next = DRILL.every; O.hit(hit, at.clone()); sound.play('grind', at.clone(), 1); for (const i of [0, 1]) if (this.on[i]) buzz(i, .8, 90); return; }
    if (this.spark > 0) return; this.spark = DRILL.clink; for (const [a, b] of L) { const d = b.clone().sub(a), l = d.length(), w = phys.look(a, d.divideScalar(l), l + .02); if (!w) continue; const p = a.clone().addScaledVector(d, w.d); O.spark(p, w.n, 4); sound.play('grind', p, .4); for (const i of [0, 1]) if (this.on[i]) buzz(i, .3, 40); return; }
  }
  /** With a mouse: the one you look at. seen(p, r): do you look at that point? */
  aimed(seen) { if (!this.bodies || this.n >= 0) return null; for (let n = 0; n < COUNT; n++) if (this.free(n)) { const o = this.bodies[n]; if ([.0, -.3, -.55].some(z => seen(V(0, 0, z).applyQuaternion(o.q).add(o.p), .24))) return () => { this.C.G.pockets().clear(); this.take(n, [true, true]); }; } return null; }

  /** What you are told while you stand at one that is free. */
  text() { if (!this.bodies || this.n >= 0) return ''; const p = this.C.G.me.head.p, o = this.bodies.find(o => this.free(o.n) && o.p.distanceTo(p) < 2.2); return o ? (this.C.G.input.vr ? 'GRAB A SEA SCOOTER BY ITS GRIPS' : 'CLICK A SEA SCOOTER TO TAKE IT') : ''; }

  // ---------------------------------------------------------------- news from whoever runs the room
  hear(m) {
    const { net } = this.C.G; if (!Array.isArray(m.s) || m.s.length !== COUNT) return;
    m.s.forEach((x, n) => {
      if (!Array.isArray(x) || !num(x)) return; const s = this.list[n], [by, t, ...r] = x;
      if (n === this.n) { if (by === net.me) { s.by = by; s.a = null; this.sure = 0; return; } if (this.sure > 0 && by < 0) return; /* they have not heard from you yet */ this.lost(); }
      else if (by === net.me) { if (this.C.time - (this.freed ?? -9) > 2.5) { this.freed = this.C.time; const p = this.bodies ? this.bodies[n].p : berth(n).p; this.ask({ n, on: false, p: p.toArray(), q: [0, 0, 0, 1], v: [0, 0, 0] }); } return; } // you have let go of it, and they do not know yet
      s.by = by; if (by >= 0 || r.length < 11) { s.a = null; return; } const a = V(r[0], r[1], r[2]); if (!s.a || s.a.distanceTo(a) > .3 || Math.abs(s.t - t) > .5) s.t = t; Object.assign(s, { a, b: V(r[3], r[4], r[5]), q: new T.Quaternion(r[6], r[7], r[8], r[9]).normalize(), fall: !!r[10] });
    });
  }

  // ---------------------------------------------------------------- every frame
  /** What goes on by itself, wherever you are. */
  clock(dt) { for (const s of this.list) s.t += dt; }
  /** Draws all of them, and lets the nearest one that runs be heard. */
  draw(dt) {
    if (!this.bodies) return; const { me, sound } = this.C.G, C = this.C, eye = me.head.p; let loud = null, near = LOUD; this.lamp = (this.lamp || 0) - dt; const light = this.lamp < 0; if (light) { this.lamp = .5; for (const o of this.still) { o.visible = o.position.distanceTo(eye) < SIGHT; if (o.visible) C.lit(o, V(0, .9, .5).applyAxisAngle(UP, o.rotation.y).add(o.position), .05); } }
    for (const o of this.bodies) {
      const w = this.place(o.n), d = w.p.distanceTo(eye), mine = o.n === this.n; o.p = w.p; o.q = w.q; o.position.copy(w.p); o.quaternion.copy(w.q); if (!(o.visible = d < SIGHT)) { o.ext = w.drill ? 1 : 0; continue; } if (light || mine || w.motor) C.lit(o, w.p, .06);
      o.rev += ((w.motor ? 1 : 0) - o.rev) * (1 - Math.exp(-dt * 5)); o.turned += dt * o.rev * 38; o.screw.rotation.z = o.turned; o.ext = mine ? this.ext : clamp(o.ext + (w.drill ? dt : -dt) / DRILL.out); const e = o.ext * o.ext * (3 - 2 * o.ext); o.spun += dt * 30 * clamp(o.ext * 1.6 - .6); o.jet.visible = o.rev > .15 && d < 30; o.jet.big.value = .4 + .6 * o.rev;
      o.arms.forEach((a, i) => { const s = i ? 1 : -1, u = clamp(e * 1.6), w = clamp(e * 1.6 - .6); /* first to the side, then forward */ a.position.x = s * (ARM.x + REACH.wide * u); a.rotation.copy(bent(s, u)); a.bit.position.z = -REACH.out * w; a.bit.rotation.z = o.spun * s; }); if (d < near && (o.rev > .05 || o.ext > .05)) { near = d; loud = o; }
    }
    const G = clamp(1 - near / LOUD) ** 1.5, k = loud ? loud.rev * G : 0, x = loud ? clamp(loud.ext * 1.5 - .5) * G : 0; sound.drone('scoot', 'bandpass', 2.4, k * 1.1, 118 + 46 * (loud?.rev || 0), loud?.p || eye); sound.drone('drill', 'bandpass', 5, x * 1.2, 640, loud?.p || eye);
  }
}
