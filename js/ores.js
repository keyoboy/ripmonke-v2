// The ores in the rock of level three and of the Nerite Rift while somebody plays: what you see of them, what comes off, and how it gets into your bag and from there to the machines that buy it.
// What grows where is drawn in oreplan.js, and how much of each is left is decided in minerules.js.
import * as T from '../vendor/three.module.js';
import { GEMS } from './abyssplan.js';
import { GRID } from './cavefile.js';
import { many } from './cavelook.js';
import { plume } from './cavefx.js';
import { Panel, C as INK } from './panel.js';
import { VEIN, sizeOf, grown, mend } from './minerules.js';
import { PLACES, Lode, kindsIn } from './oreplan.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = (x, a) => new T.Quaternion().setFromAxisAngle(x, a), UP = V(0, 1, 0), tag = c => '#' + c.toString(16).padStart(6, '0');
/** From how far away you see them, in each level. In the water of the Rift the haze hides them long before that. */
const SIGHT = { 3: 62, 4: 46 };
/** Finds worth at least this much are told to everybody down there. */
const NEWS = 100;

export class Ores {
  /** C: the caves. */
  constructor(C) { this.C = C; this.beds = {}; this.fly = []; this.shops = []; this.sold = false; this.hint = 0; this.reset(); }
  /** A new room, or alone again: nothing is known about it yet. */
  reset() { this.seed = null; this.worn = new Map(); /* slot -> { g: the how manieth ore there, n: hits, t: seconds since the last one } */ this.list = []; for (const B of Object.values(this.beds)) B.next = 0; }
  /** The number of the room: now it is clear what grows where. */
  plant(seed) { if (seed === this.seed) return; this.seed = seed; this.lode = new Lode(seed); this.list = PLACES.map((z, i) => this.turn({ i, size: 0, jolt: 0 }, 0)); for (const B of Object.values(this.beds)) B.next = 0; }
  /** The g-th ore of a slot takes the place of the one before. */
  turn(e, g) { const o = this.lode.ore(e.i, g); return Object.assign(e, { g, kind: o.kind, p: o.p, n: o.n, s: o.s, level: o.level, zone: o.zone, light: null, q: new T.Quaternion().setFromUnitVectors(UP, o.n).multiply(Q(UP, o.turn)) }); }
  /** A level is there: v is its view, with a model for every kind that grows in it. */
  bed(level, v) {
    const mat = many(level === 4), of = PLACES.filter(z => z.level === level).length, wet = level === 4, B = this.beds[level] = { v, next: 0, live: false, kinds: new Map() };
    for (const k of kindsIn(level)) { const G = v.movers['vein' + k], m = new T.InstancedMesh(G.geo, mat, of); m.inner = new T.Matrix4().compose(G.at, new T.Quaternion(), V(1, 1, 1).divideScalar(GRID)); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(of * 3), 3); m.count = 0; m.visible = m.frustumCulled = false; v.g.add(m); B.kinds.set(k, m); }
    B.dust = plume({ at: [0, 0, 0], box: [.10, .10, .10], n: 40, life: wet ? 1.8 : .9, size: [.020, .006], v: [0, wet ? .35 : 1.2, 0], spread: wet ? 1.1 : 1.9, g: wet ? .5 : 7, color: [1, 1, 1], a: 1, hard: true, add: true, once: true }); v.g.add(B.dust);
  }
  /** The machine that buys what you found. */
  shop(x, y, z, a) { const P = new Panel(1120, 740, 1.12); P.draw = p => this.prices(p); P.mesh.position.set(x, y, z); P.mesh.rotation.y = a; this.C.g.add(P.mesh); /* not with the rest of the level: that is hidden while a camera somewhere else takes its picture, and a hidden panel cannot be pressed */ P.refresh(); this.shops.push(P); return P; }

  // ---------------------------------------------------------------- what you see
  /** Which ore is in this slot by now, and how big it is. */
  now(e) { const w = this.worn.get(e.i), g = w?.g || 0; if (!w?.n) return [g, 1]; return w.n >= VEIN.hits && w.t > VEIN.back - VEIN.grow ? [g + 1, grown(w.t)] : [g, sizeOf(w.n, w.t)]; }
  /** Lays out what there is to see of a level: one mesh for each kind, with all of them that are near enough. */
  lay(level, p) {
    const B = this.beds[level], M = new T.Matrix4(), c = new T.Color(), six = []; B.live = false; for (const m of B.kinds.values()) m.count = 0;
    for (const e of this.list) {
      if (e.level !== level) continue; const [g, size] = this.now(e); if (g !== e.g) this.turn(e, g); e.size = size; if (size < .02 || e.p.distanceTo(p) > SIGHT[level]) continue; if (e.jolt > 0) B.live = true;
      if (!e.light) { const l = B.v.light(e.p.clone().addScaledVector(e.n, .7), six) || [.1, .1, .1, .1, .1, .1]; e.light = [0, 1, 2].map(k => (l[k] + l[k + 3]) * .85 + .05); }
      const m = B.kinds.get(e.kind), s = e.s * size, q = e.jolt > 0 ? Q(V(e.n.z, .2, -e.n.x).normalize(), Math.sin(e.jolt * 40) * e.jolt * .07).multiply(e.q) : e.q; m.setMatrixAt(m.count, M.compose(e.p, q, V(s, s, s)).multiply(m.inner)); m.setColorAt(m.count++, c.setRGB(...e.light));
    }
    for (const m of B.kinds.values()) if (m.visible = m.count > 0) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  /** Those that can be hit from around here: whole or damaged, but not one that is only just growing. */
  near(p, r) { return this.list.filter(e => e.size > .5 && !(this.worn.get(e.i)?.n >= VEIN.hits) && this.beds[e.level] && e.p.distanceTo(p) < r); }
  /** The middle of what sticks out of the rock, and how big that is. */
  heart(e) { const s = e.s * e.size; return { c: e.p.clone().addScaledVector(e.n, .2 * s), r: .30 * s }; }
  /** What does something that moved from a to b hit on its way? r: how thick it is. */
  struck(a, b, r) { const d = b.clone().sub(a), l = Math.max(1e-9, d.lengthSq()); for (const e of this.near(b, 3)) { const h = this.heart(e), t = T.MathUtils.clamp(h.c.clone().sub(a).dot(d) / l, 0, 1); if (h.c.distanceTo(a.clone().addScaledVector(d, t)) < h.r + r) return e; } return null; }
  /** What do you look at? { e, d: how far away } or null. */
  seen(from, dir, far) {
    let best = null; for (const e of this.near(from, far + 1)) { const h = this.heart(e), to = h.c.clone().sub(from), t = to.dot(dir); if (t < .2 || t > (best?.d ?? far) || Math.sqrt(Math.max(0, to.lengthSq() - t * t)) > h.r * 1.2 + .05) continue; const l = to.length(), w = this.C.G.phys.look(from, to.divideScalar(l), l); if (w && w.d < l - .45) continue; best = { e, d: t }; } return best;
  }
  spark(p, n, k) { this.C.G.fx.sparks.burst(p, n.clone().multiplyScalar(.6), k, 2.6); }
  /** You hit this one at p. */
  hit(e, p) { const { net } = this.C.G, m = { do: 'mine', n: e.i, g: e.g }; this.spark(p, e.n, 14); e.jolt = 1; this.soon(e.level); if (net.role === 'client') net.send({ t: 'cave', ...m }); else this.C.mines.rules.asked(net.me, m); }
  /** An ore breaks, and its gem flies to whoever broke it. */
  burst(e, id) {
    const { net, sound, players } = this.C.G, B = this.beds[e.level], g = GEMS[e.kind], from = e.p.clone().addScaledVector(e.n, .3 * e.s), col = new T.Color(g.color), U = B.dust.material.uniforms.uCol.value; U.set(col.r, col.g, col.b).multiplyScalar(4).addScalar(.3); B.dust.go(from, 1.3); this.spark(from, e.n, 22); sound.play('gem', from, 1.1);
    if (id !== net.me && !players.get(id)?.ready) return; const m = B.v.thing('gem' + e.kind, this.C.g); m.scale.setScalar(1.25); this.fly.push({ m, from, up: from.clone().addScaledVector(e.n, .5).add(V(0, .35, 0)), t: 0, id, kind: e.kind });
  }
  /** One is in your bag. */
  mine(kind) { const { wallet, sound, say, buzz } = this.C.G, g = GEMS[kind]; wallet.find(kind); sound.play('coin', null, .7); buzz(0, .4, 60); buzz(1, .4, 60); this.refresh(); say(g.pay >= NEWS ? `YOU FOUND ${g.name}! WORTH ${g.pay} COINS` : `+1 ${g.name}, WORTH ${g.pay} COINS`, g.pay >= NEWS ? 5 : 2.5); if (!this.sold) { this.sold = true; this.hint = 3.2; } }

  // ---------------------------------------------------------------- news from whoever runs the room
  hear(m, here) {
    const { net, sound, say } = this.C.G, num = x => (Number.isFinite(+x) ? +x : 0); if (Number.isInteger(m.s)) this.plant(m.s);
    if (Array.isArray(m.hit)) {
      const [id, i, g, n] = m.hit; if (!Number.isInteger(i) || !Number.isInteger(n) || !Number.isInteger(g)) return; this.worn.set(i, { g, n, t: 0 }); const e = this.list[i]; if (!e) return; if (e.g !== g) this.turn(e, g); const there = here && this.beds[e.level]; this.soon(e.level);
      if (n < VEIN.hits) { e.jolt = 1; if (there && id !== net.me) { const p = e.p.clone().addScaledVector(e.n, .25); sound.play('pick', p); this.spark(p, e.n, 10); } return; }
      const pay = GEMS[e.kind].pay; if (there) this.burst(e, id); else if (id === net.me) this.mine(e.kind); if (pay >= NEWS && id !== net.me && here) say(`${net.everyone().find(o => o.id === id)?.name || 'SOMEBODY'} FOUND ${GEMS[e.kind].name}!`, 5); return;
    }
    if (Array.isArray(m.v)) { this.worn = new Map(m.v.filter(Array.isArray).map(([i, g, n, t]) => [i | 0, { g: num(g) | 0, n: num(n), t: num(t) }])); this.soon(3); this.soon(4); }
  }
  soon(level) { if (this.beds[level]) this.beds[level].next = 0; }

  // ---------------------------------------------------------------- every frame
  /** What goes on by itself, wherever you are. */
  clock(dt) { mend(this.worn, dt); }
  tick(dt) {
    const { me, players, net, say } = this.C.G, p = me.head.p; for (const e of this.list) if (e.jolt > 0) e.jolt = Math.max(0, e.jolt - dt * 4);
    for (const [k, B] of Object.entries(this.beds)) if ((B.next -= dt) <= 0 || B.live) { B.next = .25; this.lay(+k, p); }
    for (const P of this.shops) P.mesh.visible = p.distanceTo(P.mesh.position) < 24;
    for (const f of this.fly) { f.t += dt / .85; const to = (f.id === net.me ? p : players.get(f.id)?.cur?.head.p || f.from).clone().add(V(0, -.28, 0)), u = T.MathUtils.clamp(f.t, 0, 1), a = f.from.clone().lerp(f.up, Math.min(1, u * 1.6)); f.m.position.copy(a).lerp(to, u * u * u); f.m.rotation.set(u * 5, u * 9, 0); f.m.scale.setScalar(1.25 * (1 - .7 * u ** 6)); this.C.lit(f.m, f.m.position, .3); if (u >= 1) { f.m.removeFromParent(); f.m.children[0].material.dispose(); if (f.id === net.me) this.mine(f.kind); } }
    this.fly = this.fly.filter(f => f.t < 1); for (const B of Object.values(this.beds)) B.dust.rest(); if (this.hint > 0 && (this.hint -= dt) <= 0) say(this.beds[4] && this.C.rifted(p) ? 'THE MACHINE AT THE SHORE BUYS GEMS' : 'THE MACHINE AT THE CAMP BUYS GEMS', 4);
  }
  /** What is in your bag, unless you stand in front of a machine. */
  text(p) { const [n, c] = this.C.G.wallet.bag; return n && !this.shops.some(P => p.distanceTo(P.mesh.position) < 3.2) ? `BAG: ${n} GEM${n > 1 ? 'S' : ''}   ·   WORTH ${c} COINS` : ''; }

  // ---------------------------------------------------------------- the machines
  refresh() { for (const P of this.shops) P.refresh(); }
  /** What a machine shows. */
  prices(p) {
    const { wallet, sound, say } = this.C.G, [many, coins] = wallet.bag; p.title('WE BUY GEMS', 58);
    GEMS.forEach((g, i) => { const c = p.x, x = 60 + i % 2 * 510, y = 138 + (i >> 1) * 68, n = wallet.gems[i]; p.field(x, y, 490, 60, n ? tag(g.color) : undefined); c.save(); c.translate(x + 36, y + 30); c.scale(.62, .62); c.beginPath(); for (const [a, b] of [[-34, -8], [-18, -30], [18, -30], [34, -8], [0, 34]]) c.lineTo(a, b); c.closePath(); c.fillStyle = tag(g.color); c.globalAlpha = n ? 1 : .45; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff8'; c.stroke(); c.beginPath(); c.moveTo(-34, -8); c.lineTo(34, -8); c.moveTo(-12, -8); c.lineTo(0, 34); c.lineTo(12, -8); c.stroke(); c.restore();
      p.text(g.name, x + 70, y + 30, 25, n ? INK.text : INK.dim, 'left', 235); p.text(String(g.pay), x + 384, y + 30, 25, g.pay >= NEWS ? INK.good : INK.dim, 'right', 70); p.text(n ? '×' + n : '', x + 474, y + 30, 30, INK.good, 'right', 76); });
    p.text('COINS EACH', 60 + 510 + 245, 138 + 5 * 68 + 30, 22, INK.dim, 'center', 460);
    p.button('sell', many ? `SELL ALL FOR ${coins} COINS` : 'BRING ME GEMS FROM THE ROCK', 60, 562, 1000, 110, () => { const c = wallet.sell(); sound.play('sell', p.mesh.getWorldPosition(V())); say(`+${c} COINS`, 4); this.refresh(); }, { size: 46, fill: many ? INK.main : undefined, disabled: !many }); p.text(`YOU HAVE ${wallet.purse} COINS`, 560, 706, 26, INK.dim, 'center', 900);
  }
}
