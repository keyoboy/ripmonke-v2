// The third level of the mine while somebody plays: the gate to it, loading it, the flying saucer and its hatch. Where things are is in abyssplan.js, and what is allowed in minerules.js.
// The air, the cards and the key are in caves.js, the ores in the rock and the machine that buys them in ores.js.
import * as T from '../vendor/three.module.js';
import { BASE, GATE, WING } from './caveplan.js';
import { STREAMS, SAUCER, HATCH, LEVERS } from './abyssplan.js';
import { LOWER } from './caveview.js';
import { Level } from './level.js';
import { lands } from './caveplan.js';
import { curtain, plume, landing, bonfire } from './cavefx.js';
import { reader, swung, TURN, FALL, CREAK, SWING } from './caverules.js';
import { MineRules, FOLD, folded, SHIP, aboard, ashore } from './minerules.js';
import { portal, sign } from './areas.js';
import { Pick } from './pick.js';
import { Boulder } from './boulder.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = (x, a) => new T.Quaternion().setFromAxisAngle(x, a), X = V(1, 0, 0), UP = V(0, 1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Its chains: how many of them hang together, and from where you see those [x from, x to, z from, z to, y from, y to]. The order is that of tools/caves/abyssropes.mjs. */
const CHAINS = [[3, [-34, 14, -40, 24, -100, -34]], [8, [-74, 58, -26, 72, -106, -40]], [6, [-74, 58, -26, 72, -106, -40]], [7, [-74, 58, -26, 72, -106, -40]], [6, [20, 72, -58, 30, -106, -60]], [4, [-24, 72, -80, -12, -106, -46]], [5, [-78, -20, -70, -14, -100, -52]]];
const PULL = .75; // how far the levers of the saucer tip up and down

/** The gate behind the last station, its padlock and its sign. It stays shut in every game that has not loaded what is behind it. */
export class Gate {
  constructor(C) { this.C = C; this.wing = 0; this.on = false; }
  /** v: the view of the caves, where its pieces are. */
  furnish(v) {
    const { phys } = this.C.G; this.lock = v.thing('lock'); this.wings = ['gateL', 'gateR'].map((n, i) => { const s = i ? 1 : -1, o = v.thing(n), box = []; for (const x of [0, -s * GATE.w / 2]) for (const y of [-.1, GATE.h - .1]) for (const z of [-.05, .05]) box.push(x, y, z); o.position.set(GATE.x + s * GATE.w / 2, GATE.y + BASE + WING.y, GATE.z + WING.z); o.s = s; o.body = phys.addMover(o.position, new T.Quaternion(), [new Float32Array(box)]); return o; });
    this.board = sign('LEVEL 3', '', '#ffb23c', 1.7); this.board.material.color.setScalar(.8); this.board.position.set(GATE.x, GATE.y + BASE + GATE.h - .22, GATE.z + .60); /* under the beam */ v.g.add(this.board); this.shine = [V(GATE.x, GATE.y + BASE + 1.2, GATE.z + 1.4), V(GATE.x, GATE.y + BASE + 1.2, GATE.z - 1.6)];
  }
  /** Is it far enough open to walk through? */
  get free() { return this.on && swung(this.wing) > .6; }
  tick(dt) {
    const C = this.C, { sound, me } = C.G, M = C.mines, v = C.view, on = C.gate && M.whole, there = me.head.p.distanceTo(this.shine[0]) < 40 && C.A.area === 'caves', was = this.wing; if (on && !this.on) this.wing = there && C.gt < 600 ? Math.min(C.gt, CREAK - .3) : 99; else this.wing = on ? this.wing + dt : 0; this.on = on;
    if (on && there && was < CREAK && this.wing >= CREAK && this.wing < 90) { sound.play('gate', this.shine[0], 1.4); sound.play('creak', this.shine[0], 1.2); } if (on && there && was < CREAK + SWING && this.wing >= CREAK + SWING && this.wing < 90) sound.play('clang', this.shine[0], .8);
    const k = swung(this.wing); for (const o of this.wings) { if (k !== o.k) { o.k = k; o.quaternion.copy(Q(UP, -o.s * k * WING.open)); o.body.setRotation(o.quaternion, true); o.body.collider(0).setEnabled(k === 0 || k === 1); } v.lit(o, this.shine[0], .02); }
    const L = this.lock, home = reader(2), low = GATE.y + BASE + .06, t = C.gate ? Math.max(0, C.gt - FALL) : 0, drop = Math.min(home.y - low, 4.9 * t * t), f = drop / (home.y - low); L.position.copy(home).setY(home.y - drop); L.rotation.set(-f * Math.PI / 2, 0, f * .35); v.lit(L, this.shine[0], .06); if (f === 1 && this.down === false && C.gt < 3 && there) sound.play('clang', L.position.clone(), .9); this.down = f === 1;
    this.board.write(!C.gate ? 'LOCKED. THE KEY IS IN THE LAB' : !M.whole ? `LOADING ${Math.round(M.got * 100)}%` : 'THE DEEP MINE');
  }
  /** How the key sits in the padlock, and turns there. */
  hold(o) { if (o.parent !== this.lock) this.lock.add(o); o.position.set(0, -.045, .09); o.quaternion.copy(Q(V(0, 0, 1), -clamp(this.C.gt / TURN, 0, 1) * Math.PI / 2)).multiply(Q(X, Math.PI / 2)); o.scale.setScalar(1); }
}

export class Mines extends Level {
  /** C: the caves they belong to. */
  constructor(C) { super(C, LOWER, 'assets/abyss.bin', 6.43e6); this.idle = 0; this.pull = [null, null]; this.grip = [true, true]; this.calm = 0; this.open = false; this.t = 99; this.pick = new Pick(this); this.boulder = new Boulder(this); }
  /** A new room, or alone again. */
  reset() {
    const { net, me, players } = this.G; this.open = false; this.t = 99; this.boulder.reset(); this.C.ores.reset(); this.rules = net.role === 'client' ? null : new MineRules({ emit: m => { net.cast(m); this.hear(m); }, pose: id => (id === net.me ? me : players.get(id)?.ready ? players.get(id).cur : null), here: () => this.C.crowd() }); if (this.rules) this.C.ores.plant(this.rules.seed);
  }

  // ---------------------------------------------------------------- loading
  /** All of it is there now. */
  ready() { this.C.A.footing('caves', BASE - 90); this.C.rift.bar(); }
  *furnish() {
    const C = this.C, v = this.view, S = v.head.spots, { phys } = this.G, at = ([x, y, z], up = 0) => V(x, y + BASE + up, z), mats = [], add = L => { for (const o of L) v.g.add(o); };
    for (const F of STREAMS) { v.g.add(curtain(F, mats)); const [x, z] = lands(F); add(landing(F.hot, [x, F.y + BASE, z])); } add(bonfire(at(S.fire[0]))); yield; for (const b of S.blaze) add(bonfire(at(b), .46, 1.05)); yield;
    add(S.cap.map(p => plume({ at: [p[0], p[1] + BASE, p[2]], box: [.5, .1, .5], n: 12, life: 6, size: [.012, .004], v: [0, .35, 0], spread: .16, color: [.5, 2.6, 2.4], a: .9, hard: true, add: true }))); yield;
    const [bx, by, bz, ba] = S.back[0]; C.outs.push(portal(v.g, 'back', V(bx, by + BASE, bz), V(bx + Math.sin(ba), 0, bz + Math.cos(ba)), 0x4a4e58)); let n = 0; for (const [k, box] of CHAINS) { C.chains.hang(v.g, v.head.ropes.slice(n, n + k).map(([x, a, z, b]) => [x, a + BASE, z, b + BASE]), [[...box.slice(0, 4), box[4] + BASE, box[5] + BASE]], (p, out) => v.light(p, out), 100 + n); n += k; yield; }
    // the flying saucer
    const ship = this.ship = new T.Group(); ship.position.copy(SHIP.p); ship.quaternion.copy(SHIP.q); v.g.add(ship); this.hatch = v.thing('hatch', ship); this.hatch.position.set(0, 0, HATCH.z); const box = []; for (const x of [-1.13, 1.13]) for (const y of [0, 2.18]) for (const z of [-.07, .07]) box.push(x, y, z); this.hatch.body = phys.addMover(ashore(0, 0, HATCH.z), SHIP.q, [new Float32Array(box)]);
    this.levers = LEVERS.map(([x, y, z, a]) => { const o = v.thing('lever', ship); o.position.set(x, y, z); o.rotation.order = 'YXZ'; o.rotation.y = a; o.tip = -PULL; return o; }); this.core = v.thing('galaxy'); this.core.position.copy(at(S.galaxy[0])); ship.updateMatrixWorld(true); yield; this.boulder.furnish(v); yield;
    C.ores.bed(3, v); yield; this.cart = at(S.picks[0]); const [sx, sy, sz, sa] = S.buyer[0]; C.ores.shop(sx, sy + BASE, sz, sa); yield;
  }

  // ---------------------------------------------------------------- news from whoever runs the room
  hear(m) {
    const { net, sound, say } = this.G, here = this.whole && this.C.A.area === 'caves', num = x => (Number.isFinite(+x) ? +x : 0);
    this.C.ores.hear(m, here); if (m.hit) return;
    if (Array.isArray(m.h)) { const open = !!m.h[0], t = num(m.h[1]); if (open !== this.open || Math.abs(t - this.t) > .4) this.t = t; if (open !== this.open && here && t < 1) sound.play('hatch', ashore(0, 1, HATCH.z), 1.3); this.open = open; } if (Array.isArray(m.b)) this.boulder.hear(m.b, Array.isArray(m.heave) && m.heave.includes(net.me));
    if (here && Array.isArray(m.pull)) sound.play('clang', this.ball(m.pull[1] === 1 ? 1 : 0), .5); if (m.no?.[0] === net.me) { sound.play('deny', this.ball(m.no[1] === 1 ? 1 : 0)); say('SOMEBODY IS STANDING ON THE RAMP', 3); }
  }

  // ---------------------------------------------------------------- hands
  /** The red ball at the end of a lever. */
  ball(i) { const o = this.levers?.[i]; return o ? o.localToWorld(V(0, 0, .225)) : ashore(...LEVERS[i].slice(0, 3)); }
  ask(o) { const { net } = this.G; if (performance.now() < this.calm) return; this.calm = performance.now() + 500; if (net.role === 'client') net.send({ t: 'cave', ...o }); else this.rules.asked(net.me, o); }
  touch() {
    const { input, me, loco, buzz, sound, limp } = this.G; if (!input.vr || !input.playing || limp()) return; me.hands.forEach((H, i) => {
      const on = input.grip[i] && !loco.off[i], fresh = on && !this.grip[i]; this.grip[i] = on; if (!on) { this.pull[i] = null; return; } if (fresh && !input.holding[i]) for (const k of [0, 1]) if (this.ball(k).distanceTo(H.p) < .19) { this.pull[i] = { k, done: false }; input.holding[i] = true; sound.play('grab', H.p.clone(), .6); buzz(i, .4, 40); }
      const L = this.pull[i]; if (!L) return; input.holding[i] = true; const o = this.levers[L.k], l = H.p.clone().sub(o.getWorldPosition(V())).applyQuaternion(this.ship.quaternion.clone().multiply(Q(UP, LEVERS[L.k][3])).invert()), a = clamp(-Math.atan2(l.y, Math.max(.02, l.z)), -PULL, PULL); if (l.length() > .6) { this.pull[i] = null; return; } if (L.done) return; o.tip = a; o.by = 2; if (this.t > FOLD && (this.open ? a < -PULL * .55 : a > PULL * .55)) { L.done = true; buzz(i, .8, 90); this.ask({ do: 'lever', i: L.k }); }
    });
  }
  /** Mouse and keyboard: what you click on, or null. */
  aimed(seen) { if (!this.whole) return null; for (const i of [0, 1]) if (seen(this.ball(i), .16)) return () => this.ask({ do: 'lever', i }); if (!this.pick.held[1] && seen(this.cart, .42)) return () => { this.pick.take(); this.G.pockets().take(1, 3); }; return this.boulder.aimed(seen); }

  // ---------------------------------------------------------------- every frame
  /** Is this player down here? */
  deep(p) { return this.C.deep(p); }
  /** What goes on by itself, wherever you are. */
  clock(dt) {
    if (this.rules && !this.whole && this.C.whole && (this.look = (this.look || 0) - dt) < 0) { this.look = 1; if (this.C.crowd().some(id => id !== this.G.net.me)) this.load(); } // friends are down there: what falls off them needs it here as well
    this.t += dt; this.boulder.clock(dt); this.C.ores.clock(dt);
  }
  tick(dt) {
    const { me, loco } = this.G, v = this.view, p = me.head.p; if (!this.whole) { if ((this.idle = loco.vel.y > -7 ? this.idle + dt : 0) > 3 || this.C.gate) this.load(); return; }
    this.touch(); this.pick.tick(dt); this.boulder.tick(dt); this.C.ores.tick(dt); const near = p.distanceTo(SHIP.p) < 60, k = folded(this.open, this.t), H = this.hatch; if (k !== this.k) { const was = this.k; this.k = k; H.quaternion.copy(Q(X, k * HATCH.open)); H.body.setRotation(SHIP.q.clone().multiply(H.quaternion), true); H.body.collider(0).setEnabled(k === 0 || k === 1); if (k === 1 && was > .5) this.lift(p); }
    if (near) { v.lit(H, ashore(0, 1.1, HATCH.z + (k < .5 ? 1.2 : 1.6)), .015); this.core.quaternion.copy(SHIP.q).multiply(Q(UP, this.C.time * .22)); v.lit(this.core, this.core.position, .25); this.levers.forEach((o, i) => { if ((o.by = (o.by || 0) - 1) < 0) o.tip += ((this.open ? PULL : -PULL) - o.tip) * (1 - Math.exp(-dt * 9)); o.rotation.x = o.tip; v.lit(o, this.ball(i), .05); }); }
  }
  /** Whoever stands where the ramp comes down stands on it afterwards. */
  lift(p) { const l = aboard(p).sub(V(0, 0, HATCH.z)).applyQuaternion(Q(X, -HATCH.open)); /* on the ramp y runs along it, and up is -z */ const up = -l.z; if (Math.abs(l.x) < 1.35 && l.y > -.15 && l.y < 2.4 && up > -1 && up < .62) this.G.loco.shift(V(0, .64 - up, 0)); }
  text() {
    const p = this.G.me.head.p; if (!this.pick.have && p.distanceTo(this.cart) < 6) return 'TAKE A PICKAXE OUT OF THE OLD CART'; if (!this.open && this.t > FOLD && (p.distanceTo(this.ball(0)) < 5 || p.distanceTo(this.ball(1)) < 3)) return 'PULL THE LEVER WITH THE RED BALL';
    return this.boulder.text() || this.C.ores.text(p);
  }
  /** Where a visitor lands: at the camp, or in front of the saucer. */
  spawn(ship) { const p = ship ? V(SAUCER.x, BASE - 86, -33.2) : V(-6.2, BASE - 72.6, -11.6), g = this.G.phys.ground(p, 12); if (g !== null) p.y += .62 - g; return { p, yaw: ship ? 0 : Math.PI }; }
}
