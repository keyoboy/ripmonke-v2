// The third level of the mine while somebody plays: the gate to it, loading it, the flying saucer and its hatch, the gems in the rock and
// the machine that buys them. Where things are is in abyssplan.js, and what is allowed in minerules.js. The air, the cards and the key are in caves.js.
import * as T from '../vendor/three.module.js';
import { BASE, GATE, WING } from './caveplan.js';
import { STREAMS, SAUCER, HATCH, LEVERS, GEMS, deepIn } from './abyssplan.js';
import { CaveView, LOWER } from './caveview.js';
import { lands } from './caveplan.js';
import { bring, GRID } from './cavefile.js';
import { many } from './cavelook.js';
import { curtain, plume, landing, bonfire } from './cavefx.js';
import { reader, swung, TURN, FALL, CREAK, SWING } from './caverules.js';
import { MineRules, VEIN, FOLD, folded, sizeOf, SHIP, aboard, ashore } from './minerules.js';
import { portal, sign } from './areas.js';
import { Panel, C as INK } from './panel.js';
import { Pick } from './pick.js';
import { Boulder } from './boulder.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = (x, a) => new T.Quaternion().setFromAxisAngle(x, a), X = V(1, 0, 0), UP = V(0, 1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = (a, b) => a + Math.random() * (b - a), tag = c => '#' + c.toString(16).padStart(6, '0');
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

export class Mines {
  /** C: the caves they belong to. */
  constructor(C) { this.C = C; this.G = C.G; this.view = new CaveView(C.g, LOWER); this.view.g.visible = false; this.phase = 'none'; this.got = 0; this.whole = false; this.idle = 0; this.fly = []; this.veins = []; this.pull = [null, null]; this.grip = [true, true]; this.calm = 0; this.worn = new Map(); this.open = false; this.t = 99; this.pick = new Pick(this); this.boulder = new Boulder(this); }
  /** A new room, or alone again. */
  reset() {
    const { net, me, players } = this.G; this.open = false; this.t = 99; this.worn.clear(); this.boulder.reset(); this.stale = true; this.rules = net.role === 'client' ? null : new MineRules({ emit: m => { net.cast(m); this.hear(m); }, pose: id => (id === net.me ? me : players.get(id)?.ready ? players.get(id).cur : null), here: () => this.C.crowd(), veins: () => this.view.head?.veins });
  }

  // ---------------------------------------------------------------- loading
  load() {
    if (this.phase === 'fetch' || this.phase === 'build' || this.phase === 'whole' || (this.phase === 'failed' && performance.now() < this.again)) return; this.phase = 'fetch'; this.got = 0;
    bring('assets/abyss.bin', 7.35e6, k => { this.got = k * .6; }).then(b => { this.phase = 'build'; this.work = this.raise(b); }).catch(e => { console.warn(e); this.phase = 'failed'; this.again = performance.now() + 2e4; });
  }
  *raise(bytes) {
    const { phys, warm } = this.G, v = this.view; for (const _ of v.raise(bytes)) { this.got = .6 + .22 * v.chunks.length / (v.head?.chunks.length || 1); yield; } const n = v.hits.length; for (let i = 0; i < n; i++) { phys.addMesh(...v.hits[i]); v.hits[i] = null; this.got = .82 + .12 * i / n; yield; } v.hits = [];
    yield* this.furnish(); const seen = new Set(), heat = { list: [] }; this.view.g.traverse(m => { if (m.material && !seen.has(m.material)) { seen.add(m.material); heat.list.push(m); } }); if (this.C.A.area === 'caves') for (let t = performance.now(); !warm(heat, new Set()) && performance.now() - t < 2e4;) yield 'wait'; this.got = 1; this.whole = true; this.C.changed++; this.stale = true; this.C.A.footing('caves', BASE - 90);
  }
  /** ms: how long it may go on with that now. */
  build(ms) { if (!this.work) return; const end = performance.now() + ms; do { const r = this.work.next(); if (r.done) { this.work = null; this.phase = 'whole'; } else if (r.value === 'wait') return; } while (this.work && performance.now() < end); }
  *furnish() {
    const C = this.C, v = this.view, S = v.head.spots, { phys } = this.G, at = ([x, y, z], up = 0) => V(x, y + BASE + up, z), mats = [], add = L => { for (const o of L) v.g.add(o); };
    for (const F of STREAMS) { v.g.add(curtain(F, mats)); const [x, z] = lands(F); add(landing(F.hot, [x, F.y + BASE, z])); } add(bonfire(at(S.fire[0]))); yield; for (const b of S.blaze) add(bonfire(at(b), .46, 1.05)); yield;
    add(S.cap.map(p => plume({ at: [p[0], p[1] + BASE, p[2]], box: [.5, .1, .5], n: 12, life: 6, size: [.012, .004], v: [0, .35, 0], spread: .16, color: [.5, 2.6, 2.4], a: .9, hard: true, add: true }))); this.dust = plume({ at: [0, 0, 0], box: [.10, .10, .10], n: 40, life: .9, size: [.020, .006], v: [0, 1.2, 0], spread: 1.9, g: 7, color: [1, 1, 1], a: 1, hard: true, add: true, once: true }); add([this.dust]); yield;
    const [bx, by, bz, ba] = S.back[0]; C.outs.push(portal(v.g, 'back', V(bx, by + BASE, bz), V(bx + Math.sin(ba), 0, bz + Math.cos(ba)), 0x4a4e58)); let n = 0; for (const [k, box] of CHAINS) { C.chains.hang(v.g, v.head.ropes.slice(n, n + k).map(([x, a, z, b]) => [x, a + BASE, z, b + BASE]), [[...box.slice(0, 4), box[4] + BASE, box[5] + BASE]], (p, out) => v.light(p, out), 100 + n); n += k; yield; }
    // the flying saucer
    const ship = this.ship = new T.Group(); ship.position.copy(SHIP.p); ship.quaternion.copy(SHIP.q); v.g.add(ship); this.hatch = v.thing('hatch', ship); this.hatch.position.set(0, 0, HATCH.z); const box = []; for (const x of [-1.13, 1.13]) for (const y of [0, 2.18]) for (const z of [-.07, .07]) box.push(x, y, z); this.hatch.body = phys.addMover(ashore(0, 0, HATCH.z), SHIP.q, [new Float32Array(box)]);
    this.levers = LEVERS.map(([x, y, z, a]) => { const o = v.thing('lever', ship); o.position.set(x, y, z); o.rotation.order = 'YXZ'; o.rotation.y = a; o.tip = -PULL; return o; }); this.core = v.thing('galaxy'); this.core.position.copy(at(S.galaxy[0])); ship.updateMatrixWorld(true); yield; this.boulder.furnish(v); yield;
    // the gems in the rock: one mesh for each kind
    this.veins = v.head.veins.map(([x, y, z, a, b, c, kind, s]) => { const n = V(a, b, c).normalize(); return { p: V(x, y + BASE, z), n, q: new T.Quaternion().setFromUnitVectors(UP, n).multiply(Q(UP, x * 7 + z * 3)), kind, s, size: 1, jolt: 0 }; }); const mat = many(), six = [];
    this.rocks = GEMS.map((_, k) => { const L = this.veins.filter(o => o.kind === k), G = v.movers['vein' + k], m = new T.InstancedMesh(G.geo, mat, L.length), col = new Float32Array(L.length * 3); m.inner = new T.Matrix4().compose(G.at, new T.Quaternion(), V(1, 1, 1).divideScalar(GRID)); L.forEach((o, i) => { o.mesh = m; o.i = i; const l = v.light(o.p.clone().addScaledVector(o.n, .7), six) || [.1, .1, .1, .1, .1, .1]; for (let c = 0; c < 3; c++) col[i * 3 + c] = (l[c] + l[c + 3]) * .85 + .05; }); m.instanceColor = new T.InstancedBufferAttribute(col, 3); m.frustumCulled = false; v.g.add(m); return m; }); for (const o of this.veins) this.set(o); yield;
    this.cart = at(S.picks[0]); const [sx, sy, sz, sa] = S.buyer[0], P = this.shop = new Panel(1120, 740, 1.12); P.draw = p => this.prices(p); P.mesh.position.set(sx, sy + BASE, sz); P.mesh.rotation.y = sa; C.g.add(P.mesh); /* not with the rest of the level: that is hidden while a camera somewhere else takes its picture, and a hidden panel cannot be pressed */ P.refresh(); yield;
  }

  // ---------------------------------------------------------------- the gems
  /** Puts what is left of a vein where it is. */
  set(o) { const s = o.s * o.size, m = o.mesh, q = o.jolt > 0 ? Q(V(o.n.z, .2, -o.n.x).normalize(), Math.sin(o.jolt * 40) * o.jolt * .07).multiply(o.q) : o.q; m.setMatrixAt(o.i, new T.Matrix4().compose(o.p, q, V(s, s, s)).multiply(m.inner)); m.instanceMatrix.needsUpdate = true; }
  spark(p, n, k) { this.G.fx.sparks.burst(p, n.clone().multiplyScalar(.6), k, 2.6); }
  /** What the machine that buys gems shows. */
  prices(p) {
    const { wallet, sound, say } = this.G, [many, coins] = wallet.bag; p.title('WE BUY GEMS', 58); GEMS.forEach((g, i) => { const c = p.x, x = 60 + i % 2 * 510, y = 150 + (i >> 1) * 128, n = wallet.gems[i]; p.field(x, y, 490, 112, n ? tag(g.color) : undefined); c.save(); c.translate(x + 58, y + 56); c.beginPath(); for (const [a, b] of [[-34, -8], [-18, -30], [18, -30], [34, -8], [0, 34]]) c.lineTo(a, b); c.closePath(); c.fillStyle = tag(g.color); c.globalAlpha = n ? 1 : .35; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff8'; c.stroke(); c.beginPath(); c.moveTo(-34, -8); c.lineTo(34, -8); c.moveTo(-12, -8); c.lineTo(0, 34); c.lineTo(12, -8); c.stroke(); c.restore();
      p.text(g.name, x + 112, y + 38, 32, n ? INK.text : INK.dim, 'left', 230); p.text(`${g.pay} COINS EACH`, x + 112, y + 80, 23, INK.dim, 'left', 230); p.text(String(n), x + 462, y + 56, 54, n ? INK.good : INK.dim, 'right', 110); });
    p.button('sell', many ? `SELL ALL FOR ${coins} COINS` : 'BRING ME GEMS FROM THE ROCK', 60, 556, 1000, 116, () => { const c = wallet.sell(); sound.play('sell', P0(this.shop)); say(`+${c} COINS`, 4); }, { size: 46, fill: many ? INK.main : undefined, disabled: !many }); p.text(`YOU HAVE ${wallet.purse} COINS`, 560, 706, 26, INK.dim, 'center', 900);
  }
  /** A vein breaks, and its gem flies to whoever broke it. */
  burst(o, id) {
    const { net, sound, players } = this.G, g = GEMS[o.kind], from = o.p.clone().addScaledVector(o.n, .3 * o.s), col = new T.Color(g.color), U = this.dust.material.uniforms.uCol.value; U.set(col.r, col.g, col.b).multiplyScalar(4).addScalar(.3); this.dust.go(from, 1.3); this.spark(from, o.n, 22); sound.play('gem', from, 1.1);
    if (id !== net.me && !players.get(id)?.ready) return; const m = this.view.thing('gem' + o.kind, this.C.g); m.scale.setScalar(1.25); this.fly.push({ m, from, up: from.clone().addScaledVector(o.n, .5).add(V(0, .35, 0)), t: 0, id, kind: o.kind });
  }
  /** One flies into your bag. */
  mine(kind) { const { wallet, sound, say, buzz } = this.G, g = GEMS[kind]; wallet.find(kind); sound.play('coin', null, .7); buzz(0, .4, 60); buzz(1, .4, 60); this.shop.refresh(); say(`+1 ${g.name}, WORTH ${g.pay} COINS`, 2.5); if (!this.sold) { this.sold = true; this.hint = 3.2; } }

  // ---------------------------------------------------------------- news from whoever runs the room
  hear(m) {
    const { net, sound, say } = this.G, here = this.whole && this.C.A.area === 'caves', num = x => (Number.isFinite(+x) ? +x : 0);
    if (Array.isArray(m.hit)) { const [id, i, n] = m.hit, o = this.veins[i]; if (!Number.isInteger(i) || !Number.isInteger(n)) return; this.worn.set(i, { n, t: 0 }); if (!o) return; if (n >= VEIN.hits) { if (here) this.burst(o, id); else if (id === net.me) this.mine(o.kind); } else { o.jolt = 1; if (here && id !== net.me) { const p = o.p.clone().addScaledVector(o.n, .25); sound.play('pick', p); this.spark(p, o.n, 10); } } return; }
    if (Array.isArray(m.h)) { const open = !!m.h[0], t = num(m.h[1]); if (open !== this.open || Math.abs(t - this.t) > .4) this.t = t; if (open !== this.open && here && t < 1) sound.play('hatch', ashore(0, 1, HATCH.z), 1.3); this.open = open; } if (Array.isArray(m.v)) { this.worn = new Map(m.v.filter(Array.isArray).map(([i, n, t]) => [i | 0, { n: num(n), t: num(t) }])); this.stale = true; } if (Array.isArray(m.b)) this.boulder.hear(m.b, Array.isArray(m.heave) && m.heave.includes(net.me));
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
  deep(p) { return deepIn(p.x, p.y - BASE, p.z); }
  /** What goes on by itself, wherever you are. */
  clock(dt) {
    if (this.rules && !this.whole && this.C.whole && (this.look = (this.look || 0) - dt) < 0) { this.look = 1; if (this.C.crowd().some(id => id !== this.G.net.me)) this.load(); } // friends are down there: their gems and what falls off them need it here as well
    this.t += dt; this.boulder.clock(dt); for (const [i, w] of this.worn) if ((w.t += dt) > (w.n < VEIN.hits ? 30 : VEIN.back)) { this.worn.delete(i); if (this.veins[i]) { this.veins[i].size = 1; this.set(this.veins[i]); } } if (this.stale && this.whole) { this.stale = false; this.veins.forEach((o, i) => { const w = this.worn.get(i); o.size = w ? sizeOf(w.n, w.t) : 1; this.set(o); }); } }
  tick(dt) {
    const { me, loco, players, net, say } = this.G, v = this.view, p = me.head.p; if (!this.whole) { if ((this.idle = loco.vel.y > -7 ? this.idle + dt : 0) > 3 || this.C.gate) this.load(); return; }
    this.touch(); this.pick.tick(dt); this.boulder.tick(dt); this.shop.mesh.visible = p.distanceTo(this.shop.mesh.position) < 24; const near = p.distanceTo(SHIP.p) < 60, k = folded(this.open, this.t), H = this.hatch; if (k !== this.k) { const was = this.k; this.k = k; H.quaternion.copy(Q(X, k * HATCH.open)); H.body.setRotation(SHIP.q.clone().multiply(H.quaternion), true); H.body.collider(0).setEnabled(k === 0 || k === 1); if (k === 1 && was > .5) this.lift(p); }
    if (near) { v.lit(H, ashore(0, 1.1, HATCH.z + (k < .5 ? 1.2 : 1.6)), .015); this.core.quaternion.copy(SHIP.q).multiply(Q(UP, this.C.time * .22)); v.lit(this.core, this.core.position, .25); this.levers.forEach((o, i) => { if ((o.by = (o.by || 0) - 1) < 0) o.tip += ((this.open ? PULL : -PULL) - o.tip) * (1 - Math.exp(-dt * 9)); o.rotation.x = o.tip; v.lit(o, this.ball(i), .05); }); }
    this.veins.forEach((o, i) => { const w = this.worn.get(i), s = w ? sizeOf(w.n, w.t) : 1; if (o.jolt > 0) { o.jolt = Math.max(0, o.jolt - dt * 4); o.size = s; this.set(o); } else if (Math.abs(s - o.size) > .004) { o.size = s; this.set(o); } });
    for (const f of this.fly) { f.t += dt / .85; const to = (f.id === net.me ? p : players.get(f.id)?.cur?.head.p || f.from).clone().add(V(0, -.28, 0)), u = clamp(f.t, 0, 1), a = f.from.clone().lerp(f.up, Math.min(1, u * 1.6)); f.m.position.copy(a).lerp(to, u * u * u); f.m.rotation.set(u * 5, u * 9, 0); f.m.scale.setScalar(1.25 * (1 - .7 * u ** 6)); this.C.lit(f.m, f.m.position, .3); if (u >= 1) { f.m.removeFromParent(); f.m.children[0].material.dispose(); if (f.id === net.me) this.mine(f.kind); } } this.fly = this.fly.filter(f => f.t < 1); this.dust.rest();
    if (this.hint > 0 && (this.hint -= dt) <= 0) say('THE MACHINE AT THE CAMP BUYS GEMS', 4);
  }
  /** Whoever stands where the ramp comes down stands on it afterwards. */
  lift(p) { const l = aboard(p).sub(V(0, 0, HATCH.z)).applyQuaternion(Q(X, -HATCH.open)); /* on the ramp y runs along it, and up is -z */ const up = -l.z; if (Math.abs(l.x) < 1.35 && l.y > -.15 && l.y < 2.4 && up > -1 && up < .62) this.G.loco.shift(V(0, .64 - up, 0)); }
  text() {
    const { wallet, me } = this.G, p = me.head.p, [n, c] = wallet.bag; if (!this.pick.have && p.distanceTo(this.cart) < 6) return 'TAKE A PICKAXE OUT OF THE OLD CART'; if (!this.open && this.t > FOLD && (p.distanceTo(this.ball(0)) < 5 || p.distanceTo(this.ball(1)) < 3)) return 'PULL THE LEVER WITH THE RED BALL';
    return this.boulder.text() || (n && p.distanceTo(this.shop.mesh.position) > 3.2 ? `BAG: ${n} GEM${n > 1 ? 'S' : ''}   ·   WORTH ${c} COINS` : '');
  }
  /** Where a visitor lands: at the camp, or in front of the saucer. */
  spawn(ship) { const p = ship ? V(SAUCER.x, BASE - 86, -33.2) : V(-6.2, BASE - 72.6, -11.6), g = this.G.phys.ground(p, 12); if (g !== null) p.y += .62 - g; return { p, yaw: ship ? 0 : Math.PI }; }
}
const P0 = P => P.mesh.getWorldPosition(V());
