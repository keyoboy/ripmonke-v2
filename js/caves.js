// The caves under the giant tree while somebody is in them: loading them, the air and the light, water and lava, the mine train, the
// two keycards and the blast door, and the key to the third level. What the caves look like is in caveview.js, what is allowed in
// caverules.js, what there is in the third level in mines.js, and what in the Nerite Rift under that in rift.js.
import * as T from '../vendor/three.module.js';
import { BASE, DROP, TREE, LAVA, HOLE, OPEN, FALLS, DOOR, GATE, CARDS, lands } from './caveplan.js';
import { SEA, STREAMS, deepIn, partOf } from './abyssplan.js';
import { SEAM, surface, melt as glow, riftIn } from './riftplan.js';
import { CaveView, UPPER, LAKES, HOT as FIRE } from './caveview.js';
import { look } from './cavelook.js';
import { bring } from './cavefile.js';
import { Mines, Gate } from './mines.js';
import { Rift } from './rift.js';
import { Ores } from './ores.js';
import { Scooters } from './scooters.js';
import { SHIP } from './minerules.js';
import { CaveRules, HOME, SLOT, NECK, HISS, SLIDE, ajar, lies, hatAt, reader, bell } from './caverules.js';
import { Train, plates, whereabouts, stand, LINK } from './train.js';
import { curtain, plume, motes, landing, bonfire } from './cavefx.js';
import { portal, areaAt } from './areas.js';
import { front } from './badge.js';
import { Chains } from './chains.js';
import { HELD, kindOf, moreOf } from './props.js';
import { pads } from './pads.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), turn = a => new T.Quaternion().setFromAxisAngle(UP, a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = (a, b) => a + Math.random() * (b - a);
/** The air: [red, green, blue of what is too far away to see, how thick it is]. The third level has its own from hall on. The last four are under water. */
const AIR = { deep: [.004, .006, .010, .012], geode: [.009, .003, .018, .012], lava: [.045, .012, .004, .014], flood: [.003, .012, .011, .016], lab: [.006, .008, .008, .012], hall: [.045, .014, .006, .0062], shaft: [.012, .008, .007, .012], garden: [.004, .016, .018, .0085], crash: [.007, .010, .022, .0085], ship: [.010, .014, .018, .010], sea0: [.008, .10, .15, .11], sea1: [.10, .02, .20, .14], sea2: [.008, .085, .07, .13], sea3: [.004, .09, .09, .12] };
/** What floats around in it. */
const DUST = { deep: { color: [.35, .45, .55], many: .4, up: .02, wild: .25, size: .006 }, geode: { color: [1.3, .4, 2.4], many: .85, up: .05, wild: .5, size: .010 }, lava: { color: [2.8, .75, .08], many: .95, up: .60, wild: .5, size: .010 }, flood: { color: [.25, .8, .65], many: .5, up: .03, wild: .3, size: .007 }, lab: { color: [.4, .5, .5], many: .25, up: -.03, wild: .1, size: .005 }, hall: { color: [2.8, .75, .08], many: .95, up: .70, wild: .6, size: .010 }, shaft: { color: [.6, .45, .35], many: .4, up: .05, wild: .25, size: .006 }, garden: { color: [.3, 1.7, 1.6], many: .95, up: .06, wild: .5, size: .010 }, crash: { color: [.5, .7, 1.6], many: .6, up: .04, wild: .4, size: .007 }, ship: { color: [.3, 1.0, .6], many: .3, up: .02, wild: .1, size: .005 }, sea: { color: [.35, .65, .75], many: .9, up: .30, wild: .10, size: .013 } };
/** The caves that chains hang in: [x from, x to, z from, z to, y from, y to]. They are drawn while you are in the same one. */
const HALLS = [[-36, 20, -48, 0, -12, 112], [4, 47, 14, 80, -47, 14], [30, 80, -14, 52, -42, -10], [2, 66, -72, -22, -47, -14]].map(([a, b, c, d, y0, y1]) => [a, b, c, d, y0 + BASE, y1 + BASE]);
const CARD = ['BLUE', 'RED', 'LEVEL 3'], THREE = [0, 1, 2], HOT = .42, WET = SHIP.p.clone().add(V(0, 1.5, 0)), SCOOP = [.62, -.9, .95, -.2, 1.0];

/** What the screen shows for light this bright: the renderer's filmic curve. The fog of everything with ordinary materials is mixed in after that. */
export function filmic([r, g, b], out = new T.Color()) {
  const c = [r / .6, g / .6, b / .6], m = (M, v) => M.map(w => w[0] * v[0] + w[1] * v[1] + w[2] * v[2]), a = m([[.59719, .35458, .04823], [.07600, .90834, .01566], [.02840, .13383, .83777]], c).map(v => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081));
  return out.setRGB(...m([[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605], [-.00327, -.07276, 1.07602]], a).map(v => clamp(v, 0, 1)));
}
/** How high the water stands around a point in the world, or null where there is none. */
const ROW = 1.3; // metres a second: from there on a hand in the water is a stroke you hear and feel
export function seaAt(p) { const y = p.y - BASE; if (riftIn(p.x, y, p.z)) { const h = surface(p.x, y, p.z); return y < h + 2 ? h + BASE : null; } for (const [h, a, b, c, d] of LAKES) if (p.x > a && p.x < b && p.z > c && p.z < d && y < h + 2 && y > h - 14) return h + BASE; return null; }
/** The same for lava. */
export function lavaAt(p) { const y = p.y - BASE; if (riftIn(p.x, y, p.z)) { const h = glow(p.x, y, p.z); return h === null ? null : h + BASE; } for (const [h, a, b, c, d] of FIRE) if (p.x > a - 1 && p.x < b + 1 && p.z > c - 1 && p.z < d + 1 && y > h - 8 && y < h + 22) return h + BASE; return null; }

export class Caves {
  /** A: the arena they belong to. */
  constructor(A) {
    const G = this.G = A.g; this.A = A; this.g = new T.Group(); this.g.visible = false; G.scene.add(this.g); this.view = new CaveView(this.g, UPPER); this.train = new Train(); this.gate = false; this.gt = 99; this.gateway = new Gate(this); this.ores = new Ores(this); this.mines = new Mines(this); this.rift = new Rift(this); this.scoot = new Scooters(this); this.phase = 'none'; this.got = 0; this.whole = false;
    this.floor = BASE - 300; this.rough = true; this.changed = 0; this.bg = 0; this.fog = .012; this.seat = -1; this.wet = 0; this.vy = 0; this.trail = []; this.minded = 0; this.grip = [false, false]; this.calm = {}; this.told = new Set(); this.heads = new Map(); this.air = new T.Vector4(...AIR.deep); this.stood = null; this.alarm = 0;
    this.hemi = new T.HemisphereLight(0xffffff, 0x888888, Math.PI * 1.3); this.lamp = new T.DirectionalLight(0xffe2b8, .45); this.g.add(this.hemi, this.lamp, this.lamp.target); this.tub = (a, b, r) => this.inside(a, b, r); this.reset();
  }
  /** A new room, or alone again. Only whoever runs it has the rules. */
  reset() {
    const { net, me, players } = this.G; this.cards = THREE.map(() => [HOME, 0]); this.open = this.gate = false; this.t = this.gt = 99; this.time = 0; this.train.hear({ ph: 'top', t: 0, go: null }, true); this.asking = 0; this.mines.reset(); this.scoot.reset();
    this.rules = net.role === 'client' ? null : new CaveRules({ below: this.mines.rules, train: this.train, emit: m => { net.cast(m); this.hear(m); }, pose: id => (id === net.me ? me : players.get(id)?.ready ? players.get(id).cur : null), here: () => this.crowd() });
  }
  /** Everybody who is down here. */
  crowd() { const { net, me, players } = this.G, L = []; if (this.A.area === 'caves' && areaAt(me.head.p.y) === 'caves') L.push(net.me); for (const p of players.values()) if (p.ready && areaAt(p.cur.head.p.y) === 'caves') L.push(p.id); return L; }

  // ---------------------------------------------------------------- loading
  /** Starts to fetch them. They are built a little at a time, see build(). */
  load() { if (this.phase !== 'none' && this.phase !== 'failed') return; this.phase = 'fetch'; this.got = 0; this.fetch().then(L => { this.phase = 'build'; this.work = this.raise(...L); }).catch(e => { console.warn(e); this.phase = 'failed'; this.idle = -27; /* mouth() tries again in half a minute */ }); }
  async fetch() {
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r; }, picture = async u => createImageBitmap(await (await get(u)).blob()), pictures = Promise.all([picture('assets/caves.webp'), picture('assets/ape.png')]); pictures.catch(() => { /* it is thrown again below */ });
    return [await bring('assets/caves.bin', 8e6, k => { this.got = k * .6; }), ...await pictures];
  }
  *raise(bytes, image, fur) {
    const { phys } = this.G, v = this.view; for (const _ of v.raise(bytes, image, fur)) { this.got = .6 + .3 * v.chunks.length / (v.head?.chunks.length || 1); yield; }
    image.close?.(); fur.close?.(); const n = v.hits.length; for (let i = 0; i < n; i++) { this.keep(...v.hits[i]); phys.addMesh(...v.hits[i]); v.hits[i] = null; this.got = .9 + .1 * i / n; yield; } v.hits = []; this.furnish(); yield; this.whole = true; this.changed++;
  }
  /** ms: how long it may go on with that now. Says true once everything is there. The third level comes after it, and the Rift after that. */
  build(ms = 4) { if (this.whole) (this.mines.whole ? this.rift : this.mines).build(this.A.wish ? 12 : this.gate && !this.mines.whole ? 6 : 3); else if (this.work) { const end = performance.now() + ms; do { if (this.work.next().done) { this.work = null; this.phase = 'whole'; } } while (this.work && performance.now() < end); } return this.whole; }
  /** Everything that moves. */
  furnish() {
    const { phys } = this.G, v = this.view, S = v.head.spots, at = ([x, y, z], up = 0) => V(x, y + BASE + up, z), hulls = plates(), door = ([x, y, z, a]) => portal(v.g, 'back', V(x, y + BASE, z), V(x + Math.sin(a), 0, z + Math.cos(a)), 0x4a4e58), mats = [];
    this.carts = this.train.carts.map((c, i) => Object.assign(v.thing(i ? 'cart' : 'lead'), { body: phys.addMover(c.p, c.q, hulls) })); this.keys = ['card1', 'card2', 'key'].map(n => v.thing(n, this.g)); this.hat = v.thing('hat'); this.gateway.furnish(v);
    this.gates = ['doorL', 'doorR'].map((n, i) => { const o = v.thing(n), s = i ? 1 : -1, w = DOOR.w / 4 + .06, box = []; for (const x of [-w, w]) for (const y of [0, DOOR.h + .06]) for (const z of [-.24, .24]) box.push(x + s * w, y, z); o.home = V(DOOR.x, DOOR.y + BASE, DOOR.z); o.way = V(0, 0, -s); o.position.copy(o.home); o.rotation.y = Math.PI / 2; o.body = phys.addMover(o.home, turn(Math.PI / 2), [new Float32Array(box)]); return o; });
    this.outs = [door(S.back[0]), door(S.exit[0])]; for (const F of FALLS) { v.g.add(curtain(F, mats)); const [x, z] = lands(F); v.g.add(...landing(F.hot, [x, BASE + F.y, z])); } v.g.add(...bonfire(at(S.fire[0]))); this.motes = motes(); this.g.add(this.motes); const add = (o, g = v.g) => { const p = plume(o); g.add(p); return p; };
    this.sparks = S.sparks.map(p => { const o = add({ at: [p[0], p[1] + BASE, p[2]], n: 34, life: .75, size: [.014, .005], v: [0, .5, 0], spread: 1.5, g: 7, color: [2.4, 3.4, 5], a: 1, hard: true, add: true, once: true }); return { o, p: at(p), wait: R(1, 4) }; });
    this.steam = [-1, 1].map(s => add({ at: [DOOR.x + .5, DOOR.y + BASE + .3, DOOR.z + s * 1.5], box: [.1, .3, .2], n: 40, life: 2.4, size: [.10, .85], v: [1.5, .45, -s * .3], spread: .5, color: [.30, .33, .35], a: .42, once: true }));
    this.spray = add({ at: [0, 0, 0], box: [.18, .05, .18], n: 54, life: 1.1, size: [.10, .55], v: [0, 1.9, 0], spread: .9, g: 3.5, color: [.32, .50, .55], a: .5, once: true }, this.g); v.g.add(this.cap = this.top()); this.puff = add({ at: [0, 0, 0], box: [.1, .1, .1], n: 24, life: 1.6, size: [.08, .5], v: [0, 1.0, 0], spread: .3, color: [.12, .07, .05], a: .6, once: true }, this.g); this.chains = new Chains(); this.chains.hang(v.g, (v.head.ropes || []).map(([x, a, z, b]) => [x, a + BASE, z, b + BASE]), HALLS, (p, out) => v.light(p, out)); this.show();
  }
  /** Is this point in the Nerite Rift? */
  rifted(p) { return riftIn(p.x, p.y - BASE, p.z); }
  /** Is it in the third level? */
  deep(p) { return deepIn(p.x, p.y - BASE, p.z) && !this.rifted(p); }
  /** Is it so far down that nothing is there any more? */
  fallen(p) { return p.y - BASE < (this.rift.whole && this.rifted(p) ? -285 : SEA - 8); }
  /** The level a point is in, for its light. */
  around(p) { const M = this.mines.view, N = this.rift.view, low = this.rifted(p); return low && N.whole ? N : M.whole && (low || this.deep(p)) ? M : this.view; }
  lit(o, p = o.position, extra = 0) { this.around(p).lit(o, p, extra); }
  /** Where everything that moves is right now. */
  show() {
    const v = this.view, a = ajar(this.open, this.t); this.train.carts.forEach((c, i) => { const o = this.carts[i]; o.position.copy(c.p); o.quaternion.copy(c.q); v.lit(o, o.position, .02); });
    for (const o of this.gates) { o.position.copy(o.home).addScaledVector(o.way, a * (DOOR.w / 2 + .02)); v.lit(o, V(DOOR.x + 1.4, o.home.y + 1.6, DOOR.z), this.alarm * .05); if (a !== o.a) { o.a = a; o.body.setTranslation(o.position, true); } }
    hatAt(this.time, this.hat.position); this.hat.rotation.set(.06 * Math.sin(this.time * 1.1), this.time * .11, .05 * Math.sin(this.time * .83)); v.lit(this.hat, this.hat.position, .06); if (this.keys) this.keys.forEach((o, n) => this.put(o, n));
  }

  /** The chains go on dangling. own: which ones you hold and where, see Grips. */
  swing(dt, own) {
    if (!this.chains || this.A.area !== 'caves') return; const { players, me, sound } = this.G, L = own; for (const P of players.values()) { const near = P.ready && areaAt(P.cur.head.p.y) === 'caves', was = P.hung || [0, 0]; P.hung = [0, 1].map(i => (near && kindOf(P.flags.held?.[i] || 0) === HELD.chain ? P.flags.held[i] : 0)); P.hung.forEach((n, i) => { if (n) L.push({ n: moreOf(n), p: P.cur.hands[i].p }); if (n !== was[i]) sound.play('rattle', P.cur.hands[i].p.clone(), n ? .8 : .4); }); }
    this.chains.tick(dt, L, me.head.p);
  }

  // ---------------------------------------------------------------- the keycards
  /** Which card this hand of yours holds: 0, 1, or -1. */
  held(i) { return this.cards.findIndex(c => c[0] === this.G.net.me && c[1] === i); }
  /** Puts a card where it belongs: where it is found, in its reader, in a hand, or on somebody's chest. */
  put(o, n) {
    const { net, me, players } = this.G, [who, h] = this.cards[n], key = n === 2, P = who === net.me ? me : who >= 0 ? players.get(who)?.cur : null, av = P && this.G.avatar(who), worn = !!av && h === NECK;
    if (o.strap && o.strap.who !== (worn ? who + ':' + av.shape : '')) { o.strap.removeFromParent(); o.strap = null; } if (key && who === SLOT) { o.visible = true; this.gateway.hold(o); this.view.lit(o, reader(2), .06); return; } if (!worn && o.parent !== this.g) this.g.add(o); o.visible = true;
    if (who === HOME) { o.position.copy(lies(n, this.time)); o.rotation.set(0, this.time * .7, .12 * Math.sin(this.time * .9)); o.scale.setScalar(n === 1 ? 1 : 1.15); this.lit(o, o.position, key ? .7 : .35); }
    else if (who === SLOT) { o.position.copy(reader(n)).add(V(-.03, 0, 0)); o.rotation.set(-Math.PI / 2, 0, Math.PI / 2); o.scale.setScalar(1); this.lit(o, o.position, .2); }
    else if (!P) o.visible = false;
    else if (!worn) { const H = P.hands[h]; o.quaternion.copy(H.q).multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), key ? 1.35 : -1.1)); o.position.copy(H.p).add(V(h ? -.02 : .02, .01, key ? -.10 : -.085).applyQuaternion(H.q)); o.scale.setScalar(key ? .9 : .72); this.lit(o, H.p, .1); }
    else { const s = this.hang(av.shape, n), B = av.parts.Body, c = B.userData.pivot; if (o.parent !== B) B.add(o); if (!o.strap) { o.strap = new T.Mesh(s.geo, this.cord ||= new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); o.strap.who = who + ':' + av.shape; o.strap.position.copy(c).negate(); B.add(o.strap); } o.position.copy(s.p).sub(c); o.quaternion.copy(s.q); o.scale.setScalar(key ? .52 : .40); this.lit(o, P.head.p, .12); }
  }
  /** How a card hangs on this kind of body: its place, and the strap around the neck. */
  hang(shape, n) {
    const key = shape * 3 + n, L = this.hung ||= new Map(); if (L.has(key)) return L.get(key); const { asset } = this.G, list = Object.values(asset.shapes?.[shape] || asset.meshes).filter(m => m.part === 'Body' && m.fur), x0 = [.030, -.034, .002][n], y0 = [.236, .222, .170][n], z = (x, y, or = .06) => { const v = front(list, x, y); return v > -5 ? v : or; };
    const a = Math.max(z(x0, y0 + .032), z(x0 - .02, y0 + .032), z(x0 + .02, y0 + .032)), b = Math.max(z(x0, y0 - .032), z(x0 - .02, y0 - .032), z(x0 + .02, y0 - .032)), mid = Math.max((a + b) / 2, z(x0, y0)), q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.atan2(a - b, .064)), pos = [], col = [], id = [], c = [[.05, .22, .60], [.55, .05, .03], [.22, .11, .05]][n];
    for (const s of [-1, 1]) { let was = a; for (let i = 0; i <= 9; i++) { const t = i / 9, y = y0 + .036 + t * (.392 - y0 - .036), x = x0 + (s * .058 - x0) * t ** .85; was = z(x, y, was - .012) + .005; const o = pos.length / 3; pos.push(x - .0055, y, was, x + .0055, y, was); col.push(...c, ...c); if (i) id.push(o - 2, o - 1, o, o - 1, o + 1, o); } }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(id); geo.computeVertexNormals(); const o = { p: V(x0, y0, mid + .007), q, geo }; L.set(key, o); return o;
  }
  /** Asks whoever runs the room, at most a few times a second. */
  ask(o) { const what = o.do + (o.n ?? o.i); if (this.time < this.asking && this.last === what) return; this.asking = this.time + .45; this.last = what; const { net } = this.G; if (net.role === 'client') net.send({ t: 'cave', ...o }); else this.rules.asked(net.me, o); }
  /** You are at a reader: puts your card in, or says what is missing. */
  slot(n) {
    const { net, sound, say } = this.G, [who] = this.cards[n]; if (who === SLOT || this.time < (this.calm.slot || 0)) return; this.calm.slot = this.time + 1.6; if (who === net.me) { this.ask({ do: 'put', n }); return; }
    sound.play('deny', reader(n)); if (n === 2) { say(who === HOME ? 'IT IS LOCKED. THE KEY IS IN THE LAB' : `IT IS LOCKED. ${this.A.name(who)} HAS THE KEY`, 4); return; } say(this.cards[1 - n][0] === net.me ? `THIS ONE NEEDS THE ${CARD[n]} CARD` : `THIS NEEDS THE ${CARD[n]} KEYCARD. ${n ? 'IT FLOATS ON THE LAVA' : 'IT IS UNDER WATER'}`, 4);
  }
  ring(i) { if (this.time < (this.calm.bell || 0)) return; this.calm.bell = this.time + 1.2; this.ask({ do: 'bell', i }); }
  /** Hands that take cards, put them in and ring the bell. */
  touch() {
    const { input, me, net } = this.G; if (input.vr) me.hands.forEach((H, i) => {
      const on = input.grip[i] && !this.G.loco.off[i], fresh = on && !this.grip[i], has = this.held(i); this.grip[i] = on; if (has >= 0) { if (on) input.holding[i] = true; else this.ask({ do: 'wear', n: has }); }
      if (fresh && has < 0 && !input.holding[i]) { let best = null, near = .34; for (const n of THREE) { const [who, h] = this.cards[n]; if (who === SLOT || (who === net.me && h !== NECK)) continue; const d = this.keys[n].getWorldPosition(V()).distanceTo(H.p) + (who >= 0 ? .16 : 0); if (d < near) { near = d; best = n; } } if (best !== null) { input.holding[i] = true; this.ask({ do: 'take', n: best, h: i }); } }
      for (const n of THREE) if (H.p.distanceTo(reader(n)) < .26) this.slot(n); for (const k of [0, 1]) if (H.p.distanceTo(bell(k)) < .15) this.ring(k);
    });
  }
  /** Mouse and keyboard: what you click on, or null. seen(p, r): do you look at that point? */
  aimed(seen) {
    const { net } = this.G; if (!this.whole) return null; const m = this.mines.aimed(seen) || this.scoot.aimed(seen); if (m) return m; for (const n of THREE) { const [who] = this.cards[n], p = this.keys[n].getWorldPosition(V()); if (who !== SLOT && who !== net.me && seen(p, who === HOME ? .22 : .1)) return () => this.ask({ do: 'take', n }); }
    for (const n of THREE) if (this.cards[n][0] !== SLOT && seen(reader(n).add(V(0, n === 2 ? -.04 : .12, 0)), .30)) return () => this.slot(n); for (const i of [0, 1]) if (seen(bell(i), .17)) return () => this.ring(i); return null;
  }

  // ---------------------------------------------------------------- news from whoever runs the room
  hear(m) {
    const { net, sound, say, buzz } = this.G, here = this.A.area === 'caves', ok = c => Array.isArray(c) && c.length > 1 && c.every(Number.isInteger); if (!Array.isArray(m.c) || !m.c.every(ok) || m.c.length !== 3 || !Array.isArray(m.d) || !Array.isArray(m.g) || !Array.isArray(m.r)) return;
    const was = this.cards, open = this.open, mine = n => m.c[n][0] === net.me, name = id => (id === net.me ? 'YOU' : this.A.name(id)); this.cards = m.c.map(([a, b]) => [a, b]); this.open = !!m.d[0]; this.t = +m.d[1] || 0; { const g = !!m.g[0], t = +m.g[1] || 0; if (g !== this.gate || Math.abs(t - this.gt) > .4) this.gt = t; this.gate = g; } if (Math.abs((+m.w || 0) - this.time) > .4) this.time = +m.w || 0; if (!this.rules) this.train.hear({ ph: ['down', 'low', 'up'].includes(m.r[0]) ? m.r[0] : 'top', t: +m.r[1] || 0, go: m.r[2] === null ? null : +m.r[2] || 0 });
    if (!here) return; if (this.keys) this.keys.forEach((o, n) => this.put(o, n)); if (m.got) { const [id, n] = m.got; sound.play('coin', this.keys?.[n]?.getWorldPosition(V())); const what = n === 2 ? 'KEY TO LEVEL 3' : CARD[n] + ' KEYCARD'; say(id === net.me ? `YOU FOUND THE ${what}!${n === 2 ? ' ITS GATE IS WHERE THE RAILS END' : ''}` : `${name(id)} FOUND THE ${what}`, n === 2 ? 6 : 4); if (mine(n)) for (const i of [0, 1]) buzz(i, .6, 120); }
    if (m.put) { sound.play('unlock', reader(m.put[1])); if (m.put[1] === 2) say(this.mines.whole ? 'THE GATE TO LEVEL 3 IS OPEN!' : 'THE KEY FITS! LEVEL 3 IS STILL LOADING', 5); else if (!this.open) say(`${CARD[m.put[1]]} CARD IN. THE ${CARD[1 - m.put[1]]} ONE IS MISSING`, 4); } if (m.lost?.length && was.some(([w]) => w !== HOME)) say(`THE ${m.lost.map(n => (n === 2 ? 'KEY' : CARD[n] + ' CARD')).join(' AND THE ')} ${m.lost.length > 1 ? 'ARE' : 'IS'} BACK WHERE ${m.lost.length > 1 ? 'THEY WERE' : 'IT WAS'}`, 4); if (Number.isInteger(m.ding)) sound.play('bell', bell(m.ding === 1 ? 1 : 0), 1.2);
    if (this.open && !open && this.t < 3) { say('THE DOOR IS OPENING!', 5); this.siren = 0; for (const s of this.steam || []) s.go(null, 1); sound.play('steam', reader(0)); sound.play('steam', reader(1)); }
  }

  // ---------------------------------------------------------------- the train
  /** Your pose the way others get it: while you sit in a cart, as seen from that cart. So nobody sees you lag behind it. */
  outgoing(P) { const c = this.train.carts[this.seat]; if (!c) return P; const q = c.q.clone().invert(), f = o => ({ p: o.p.clone().sub(c.p).applyQuaternion(q), q: q.clone().multiply(o.q) }); return { head: f(P.head), hands: P.hands.map(f) }; }
  /** The other way around. o: { p, q } as seen from cart i. */
  incoming(i, o) { const c = this.train.carts[i]; if (!c) return o; o.p.applyQuaternion(c.q).add(c.p); o.q.premultiply(c.q); return o; }
  get rolling() { const p = this.train.at.ph; return p === 'down' || p === 'up'; }
  /** Once a frame, before anybody moves: the train goes on, and whoever sits in it goes along. */
  roll(dt) {
    const { loco, input, players, limp } = this.G, X = this.train; look.uT.value += dt; this.time += dt; this.t += dt; this.gt += dt; this.mines.clock(dt); this.rift.clock(dt); this.scoot.clock(dt); if (this.rules) this.time += (this.rules.time - this.time) * .1; X.tick(dt); for (const P of players.values()) if (P.ready && P.flags.cart >= 0) P.cur.along(X.carts[P.flags.cart]); if (!this.whole || this.A.area !== 'caves') return;
    const c = this.seat >= 0 && !limp() && !loco.held ? X.carts[this.seat] : null; loco.cast = c && this.rolling ? this.tub : this.G.phys.cast; if (!c || !loco.lastHead || V().setFromMatrixPosition(c.step).distanceTo(V(0, 0, 0)) < 1e-7 && Math.abs(c.turn) < 1e-7) return;
    const head = loco.lastHead, to = head.clone().applyMatrix4(c.step), q = turn(c.turn); if (to.distanceTo(head) > 3) { this.seat = -1; loco.cast = this.G.phys.cast; return; } const rest = head.clone().sub(loco.offset); // from your feet to your head
    if (input.vr) { input.turn += c.turn; loco.tilt.premultiply(q).multiply(q.clone().invert()); rest.applyQuaternion(q); } else input.yaw += c.turn; loco.offset.copy(to).sub(rest); for (const h of loco.hands) for (const p of [h.last, h.pos]) if (p) { if (h.touching) p.applyMatrix4(c.step); else p.sub(head).applyQuaternion(q).add(to); } loco.lastHead = to; loco.vel.applyQuaternion(q);
  }
  /** While the cart moves you only feel the tub around you, and the carts in front and behind: like cast() in physics.js, seen from the cart. */
  inside(from, delta, r) {
    if (!this.small) { const { RAPIER } = this.G.phys, W = this.small = new RAPIER.World({ x: 0, y: 0, z: 0 }); for (const h of plates()) { const d = RAPIER.ColliderDesc.convexHull(h); if (d) W.createCollider(d); } W.step(); }
    let best = null; for (const i of [this.seat, this.seat - 1, this.seat + 1]) { const c = this.train.carts[i]; if (!c) continue; const back = c.q.clone().invert(), f = V().copy(from).sub(c.p).applyQuaternion(back); if (f.length() > 3.5) continue; const h = this.small.castShape(f, { x: 0, y: 0, z: 0, w: 1 }, V().copy(delta).applyQuaternion(back), this.G.phys.ball(r), 0, 1, true); if (h && (!best || h.time_of_impact < best.t)) { const n = V(h.normal1.x, h.normal1.y, h.normal1.z); if (n.lengthSq() < .5) n.set(0, 1, 0); best = { t: h.time_of_impact, n: n.applyQuaternion(c.q) }; } } return best;
  }
  /** Moves what the carts are for apes and hands along with a step of the physics, and what lies in them. late: how much of this frame is still to come after it, dt: how long the step is. */
  push(late, dt) { if (!this.whole) return; const A = this.train.at, on = this.rolling; if (!on && this.still) { if (this.hauls) { this.hauls = false; this.G.haul(dt, () => null); } return; } const [s] = whereabouts(A.ph, Math.max(0, A.t - late)); const L = this.carts.map((o, i) => { const c = on ? stand(s - i * LINK) : this.train.carts[i], t = o.body.translation(), r = o.body.rotation(), p = V(t.x, t.y, t.z), back = new T.Quaternion(r.x, r.y, r.z, r.w).invert(), q = c.q.clone().multiply(back), f = V(0, 0, 1).applyQuaternion(q); o.body.setNextKinematicTranslation(c.p); o.body.setNextKinematicRotation(c.q); return { p, back, turn: Math.atan2(f.x, f.z), keep: a => { const l = V(a.x, a.y, a.z).sub(p).applyQuaternion(back); l.set(clamp(l.x, -.12, .12) - l.x, Math.min(0, .92 - l.y), clamp(l.z, -.28, .28) - l.z); return l.lengthSq() ? l.applyQuaternion(c.q) : null; }, v: a => V(a.x, a.y, a.z).sub(p).applyQuaternion(q).add(c.p).sub(a).divideScalar(dt) }; }); this.still = !on;
    if (this.rules) { this.hauls = true; this.G.haul(dt, a => L.find(c => { const l = V(a.x, a.y, a.z).sub(c.p).applyQuaternion(c.back); return Math.abs(l.x) < .5 && Math.abs(l.z) < .8 && l.y > .1 && l.y < 1.5; }) || null); } }
  /** Who gets in, who gets out, and who stands in the way. */
  board(p) {
    const { loco, input, limp, sound, buzz } = this.G, X = this.train, can = input.playing && !limp() && !loco.fly && !loco.held, was = this.seat; let now = can ? X.seat(p, was) : -1;
    if (can && now < 0 && this.rolling) for (const [i, c] of X.carts.entries()) { const l = p.clone().sub(c.p).applyQuaternion(c.q.clone().invert()), [x, z0, z1, y0, y1] = SCOOP; if (Math.abs(l.x) > x || l.z < z0 || l.z > z1 || l.y < y0 || l.y > y1) continue; const to = V(0, .74, clamp(l.z, -.25, .25)).applyQuaternion(c.q).add(c.p), d = to.clone().sub(p); loco.offset.add(d); loco.lastHead?.add(d); p.add(d); for (const h of loco.hands) { h.last = null; h.touching = false; } loco.vel.copy(X.pull(i)); now = i; sound.play('thump', p.clone()); buzz(0, 1, 160); buzz(1, 1, 160); break; } // it picks you up
    if (now === was) return; if (was >= 0) loco.vel.add(X.pull(was)); if (now >= 0) loco.vel.sub(X.pull(now)); this.seat = now; if (now >= 0 && was < 0 && !this.told.has('ride')) { this.told.add('ride'); this.G.say('HOLD ON! STAY IN THE CART', 3); }
  }

  // ---------------------------------------------------------------- water and lava
  /** How high it stands where you are: water, or lava for whom it does not hurt. */
  sea(p) { const s = this.whole && this.A.area === 'caves' ? seaAt(p) : null; if (s !== null || this.A.area !== 'caves' || !this.G.ward(this.G.net.me)) return s; const l = lavaAt(p); return l !== null && p.y < l + 2 ? l : null; }
  /** Good ground you stood on a moment ago. */
  mind(dt, p) { if ((this.minded -= dt) > 0) return; this.minded = .5; const { loco, phys } = this.G; if (this.rift.whole && this.rifted(p)) { if (this.rift.safe(p)) { this.trail.push(p.clone()); if (this.trail.length > 4) this.trail.shift(); } return; } if (!(loco.grounded || loco.hands.some(h => h.touching)) || loco.wet || this.seat >= 0) return; const l = lavaAt(p); if (l !== null && p.y < l + .85) return; const d = phys.ground(p, 1.3); if (d === null) return; this.trail.push(p.clone()); if (this.trail.length > 4) this.trail.shift(); }
  melt() {
    const { say, sound, buzz, turnTo, yaw, me } = this.G, S = this.view.head.spots.station2[0], to = this.trail[0] || (this.rift.whole && this.rifted(me.head.p) ? this.rift.spawn().p : this.deep(me.head.p) && this.mines.whole ? this.mines.spawn().p : V(S[0], S[1] + BASE + .6, S[2])); this.puff.go(this.G.me.head.p, 2); this.A.flash(0xff2a00, 1); sound.play('sizzle'); sound.play('melt'); say('THE LAVA MELTED YOU!', 3); for (const i of [0, 1]) buzz(i, 1, 400); this.trail.length = 0; turnTo(yaw(), to); this.G.moved();
  }
  /** Something falls into the water at p with this speed. */
  splash(p, v, own) { const { sound, fx, buzz } = this.G; if (v < 1.2) return; const y = seaAt(p); if (y === null) return; const at = V(p.x, y + .02, p.z); sound.play('splash', at, clamp(.25 + v / 13, .3, 1.7)); fx.splash(at, Math.min(80, Math.round(6 + v * 4)), clamp(1.2 + v * .2, 1.4, 6.5), y); if (v > 3) this.spray.go(at, clamp(v / 9, .5, 2.6)); if (own) for (const i of [0, 1]) buzz(i, clamp(v / 18, .2, 1), 120 + v * 12); }
  bathe(dt, p) {
    const { loco, input, say, sound, buzz, me } = this.G, wet = loco.wet, y = seaAt(p); if (wet > 0 && !this.wet && y !== null) { this.splash(p, -this.vy, true); if (-this.vy > 9) { this.A.flash(0xbfeaff, .7); } if (!this.told.has('swim')) { this.told.add('swim'); say(input.vr ? `SWIM WITH YOUR HANDS OR ${pads.name('left')}. BOTH TOGETHER ARE FASTER` : 'SWIM WITH WASD. SPACE: UP. Z: DOWN. SHIFT: FASTER', 6); } } this.wet = wet; this.vy = loco.vel.y; sound.muffle(loco.under);
    if (wet > .3) { this.row = (this.row || 0) - dt; const L = (loco.oar || []).map((o, i) => (y !== null && me.hands[i].p.y < y ? o.length() : 0)), k = Math.max(0, ...L), go = loco.water?.want.lengthSq() > .1; if (this.row < 0 && (k > ROW || go)) { this.row = go && k < ROW ? .85 : .42; sound.play('stroke', me.hands[k > ROW ? L.indexOf(k) : Math.random() < .5 ? 0 : 1].p.clone(), loco.under ? .5 : .8); if (k > ROW) buzz(L.indexOf(k), .15, 60); } if (loco.under && Math.random() < dt * 1.4) sound.play('bubble', p.clone(), .5); }
    const top = lavaAt(p); if (top === null) return; const safe = this.G.ward(this.G.net.me); me.hands.forEach((h, i) => { if (h.p.y < top + .02 && !loco.off[i] && this.time > (this.calm['h' + i] || 0)) { this.calm['h' + i] = this.time + .5; sound.play('sizzle', h.p.clone(), .5); buzz(i, .7, 120); this.puff.go(h.p.clone().setY(top), .6); } }); if (!safe && p.y < top + HOT && input.playing && !this.G.limp()) this.melt();
  }

  // ---------------------------------------------------------------- the hole in the giant tree
  // The top of the drop is there twice: at its real place in the caves, and 180 metres higher, right under the tree. You change over where both look the same.
  /** Over the hole there is no floor. */
  gap(x, z) { return OPEN && Math.hypot(x - HOLE.x, z - HOLE.z) < HOLE.r - .1; }
  /** Remembers the walls of the top of the drop, for hands and heads right under the tree. */
  keep(p, id) { if (!OPEN) return; const L = this.wall ||= []; for (let t = 0; t < id.length; t += 3) { const T = [id[t], id[t + 1], id[t + 2]]; if (T.some(v => p[v * 3 + 1] > BASE + DROP - 21 && Math.hypot(p[v * 3] - HOLE.x, p[v * 3 + 2] - HOLE.z) < 9)) for (const v of T) L.push(p[v * 3], p[v * 3 + 1] - TREE, p[v * 3 + 2]); } }
  /** What you see when you look up from the drop: boards with light between them, or into the tree. */
  top() {
    const g = new T.Group(), sun = new T.Mesh(new T.CircleGeometry(1.25, 28).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: OPEN ? 0xffc07a : 0xffa04a, fog: false })); g.position.set(HOLE.x, BASE + DROP, HOLE.z); sun.position.y = OPEN ? .6 : .2; g.add(sun); if (OPEN) return g;
    const wood = new T.MeshBasicMaterial({ color: 0x2a190d, fog: false }), a = Math.PI + 62 * Math.PI / 180; for (const [u, w, l, t, v] of [[-.78, .15, .74, .05, 0], [-.44, .15, 1.10, -.07, 0], [-.03, .16, .30, .10, -.90], [.02, .15, .24, -.12, .96], [.43, .16, 1.12, -.03, 0], [.79, .14, .76, .09, 0], [0, 1.0, .12, 1.28 - Math.PI / 2, -.52]]) { const o = new T.Mesh(new T.BoxGeometry(w * 2, .05, l * 2), wood); o.position.set(u, .03, v); o.rotation.y = t; g.add(o); } g.rotation.y = a; return g;
  }
  /** The real caves, or only the view of them from the tree. */
  real(on) { this.view.raiseBy(on ? 0 : -TREE); for (const o of [this.hemi, this.lamp, this.motes, this.cap]) if (o) o.visible = on; }
  /** Once a frame while you are in the forest. */
  mouth(dt) {
    if (!OPEN) return; const { me, phys, lobby, scene, input, warm } = this.G, p = me.head.p, S = V(HOLE.x, 0, HOLE.z);
    if (this.whole && this.mood !== input.vr) { // how everything looks in the light of the caves is worked out now, by the graphics card on the side, and not while you fall: the bars stay until it is done
      if (this.lighting?.vr !== input.vr) { const skip = new Set([lobby, ...Object.values(this.A.places).map(P => P.g)]); skip.delete(this.g); this.lighting = { vr: input.vr, skip, t: 0 }; }
      const L = this.lighting, F = [scene.fog, scene.background]; this.real(true); this.g.visible = true; lobby.visible = false; scene.fog = new T.FogExp2(0, .01); const done = warm(L, L.skip); [scene.fog, scene.background] = F; lobby.visible = true; this.g.visible = false; if (done || (L.t += dt) > 20) { this.mood = input.vr; this.lighting = null; }
    }
    if (!this.whole || this.mood !== input.vr) { if ((this.idle = (this.idle || 0) + dt) > 3) this.load(); if (!this.bars) { const g = this.bars = new T.Group(), m = new T.MeshLambertMaterial({ color: 0x4a3c34 }); for (let i = -4; i <= 4; i++) for (const s of [0, 1]) { const b = new T.Mesh(new T.BoxGeometry(.035, .035, 2 * Math.sqrt(1 - (i * .22) ** 2)), m); b.position.set(s ? 0 : i * .22, .02 + s * .03, s ? i * .22 : 0); b.rotation.y = s * Math.PI / 2; g.add(b); } g.position.copy(S); lobby.add(g); this.shut = phys.addCylinder(S.clone().setY(.02), .04, HOLE.r); } return; }
    if (this.bars) { this.bars.removeFromParent(); phys.remove(this.shut); this.bars = null; } if (this.wall) { phys.addMesh(new Float32Array(this.wall), Uint32Array.from({ length: this.wall.length / 3 }, (_, i) => i)); this.wall = null; }
    const on = this.g.visible = Math.hypot(p.x - HOLE.x, p.z - HOLE.z) < 9 && p.y < 9; if (!on) return; this.real(false); this.air.set(...AIR.deep); look.uFog.value.copy(this.air); look.uUnder.value = 0; look.uAlarm.value = 0;
  }
  /** p: where your head is. Says whether you are in the hole, where the forest has to leave you alone. */
  cross(p) {
    if (!OPEN || !this.whole || Math.hypot(p.x - HOLE.x, p.z - HOLE.z) > 6) return false; const { loco } = this.G, A = this.A;
    if (A.area === 'forest' && p.y < -14) { loco.shift(V(0, TREE, 0)); A.slip('caves'); } else if (A.area === 'caves' && p.y > TREE - 13) { loco.shift(V(0, -TREE, 0)); A.slip('forest'); } return true;
  }
  /** Whoever runs the room: apes and what is left of them fall through as well. */
  pass() { if (OPEN) this.G.pass(HOLE.x, HOLE.z, TREE); }

  // ---------------------------------------------------------------- every frame while you are here
  /** You came in or went out. */
  here(on) { const { loco, sound, phys } = this.G; if (on) this.real(true); this.seat = -1; this.wet = 0; this.vy = 0; this.trail.length = 0; this.stood = null; this.told.clear(); loco.cast = phys.cast; loco.fall = on ? 30 : Infinity; loco.calm = false; this.mines.idle = 0; if (!on) { this.mines.pick.lose(); loco.water = null; loco.wet = 0; loco.under = false; sound.muffle(false); for (const n of ['wind', 'train', 'falls', 'lava', 'hum', 'scoot', 'drill']) sound.drone(n, 'lowpass', 1, 0, 200); } }
  zone(p) { const x = p.x, y = p.y - BASE, z = p.z; return this.rift.whole && riftIn(x, y, z) ? 'rift' : deepIn(x, y, z) ? partOf(x, y, z) : y < -32 && x < 3.3 && z < -30 ? 'lab' : (x > 11 && z < -26 && y < -22) || (x > 12 && x < 37 && z > 10 && z < 80 && y < -12) ? 'lava' : x > 34 && z > -14 && y < -12 ? 'flood' : x < -34 && z < 14 ? 'geode' : 'deep'; }
  breathe(dt, p) {
    const { scene, me } = this.G, sea = seaAt(p), under = sea !== null && p.y < sea, z = this.zone(p), N = z === 'rift' ? this.rift : null, A = N ? N.air(p, under) : AIR[under ? 'sea' + LAKES.findIndex(l => l[0] + BASE === sea) : z], f = under !== this.was || !this.stood ? 1 : 1 - Math.exp(-dt * 1.4), a = this.air; this.was = under; this.stood = z; a.set(a.x + (A[0] - a.x) * f, a.y + (A[1] - a.y) * f, a.z + (A[2] - a.z) * f, a.w + (A[3] - a.w) * f); look.uFog.value.copy(a);
    const c = filmic([a.x, a.y, a.z], this.haze ||= new T.Color()); if (scene.background?.isColor) scene.background.copy(c); if (scene.fog) { scene.fog.color.copy(c); scene.fog.density = a.w; } this.motes.be(N ? N.dust(p, under) : under ? DUST.sea : DUST[z], dt);
    const l = this.around(p).light(p, this.six ||= []); if (l) { const g = 1 - Math.exp(-dt * 5), H = this.hemi; for (const [col, o] of [[H.color, 0], [H.groundColor, 3]]) col.setRGB(col.r + (l[o] + .012 - col.r) * g, col.g + (l[o + 1] + .012 - col.g) * g, col.b + (l[o + 2] + .012 - col.b) * g); } this.lamp.position.copy(p); this.lamp.target.position.copy(p).add(V(0, -.15, -1).applyQuaternion(me.head.q)); this.lamp.target.updateMatrixWorld(); this.alarm = clamp(this.alarm + (this.open && this.t < HISS + SLIDE + 1 ? dt * 3 : -dt * .8), 0, 1); look.uAlarm.value = this.alarm;
  }
  noises(dt, p) {
    const { sound, loco } = this.G, z = this.zone(p), X = this.train, v = this.seat >= 0 ? Math.abs(X.v) : loco.wet > .2 ? 0 : loco.vel.length(), w = clamp((v - 4) / 24, 0, 1), every = (k, a, b, f) => { this.calm[k] ??= this.time + R(a, b) * .5; if (this.time > this.calm[k]) { this.calm[k] = this.time + R(a, b); f(); } }, near = (r, y = 0) => { const a = R(0, 6.28); return p.clone().add(V(Math.cos(a) * r, y, Math.sin(a) * r)); };
    sound.drone('wind', 'bandpass', .6, w * w * .8 + w * .12, 260 + v * 42); const c = X.carts.reduce((a, b) => (a.p.distanceTo(p) < b.p.distanceTo(p) ? a : b)); sound.drone('train', 'bandpass', 1.1, this.rolling && c.p.distanceTo(p) < 40 ? .9 * clamp(Math.abs(X.v) / 9, .1, 1) : 0, 150 + Math.abs(X.v) * 20, c.p); if (this.rolling && c.p.distanceTo(p) < 25) { this.click = (this.click || 0) - Math.abs(X.v) * dt; if (this.click < 0) { this.click = 2.3; sound.play('wheels', c.p.clone(), .5); } if (Math.abs(c.turn) > dt * .5) every('squeal', .9, 2.2, () => sound.play('shriek', c.p.clone(), .35)); }
    this.loud ||= [FALLS[0], ...STREAMS].map(f => { const [x, z] = lands(f); return { p: V(x, BASE + f.y + .5, z), hot: f.hot }; }); const F = (z === 'rift' ? this.rift.loud : this.loud).reduce((a, b) => (a.p.distanceToSquared(p) < b.p.distanceToSquared(p) ? a : b)), top = lavaAt(p), hot = z === 'lava' || (z === 'hall' && top !== null) || (z === 'rift' && this.rift.warm(p)); sound.drone('falls', 'lowpass', .4, F.p.distanceTo(p) < 45 ? 1.3 : 0, F.hot ? 420 : 1500, F.p); sound.drone('lava', 'lowpass', .8, hot ? .5 : 0, 120); sound.drone('hum', 'lowpass', 3, z === 'lab' ? .30 : z === 'ship' ? .34 : z === 'rift' && loco.under ? .42 : 0, z === 'ship' ? 74 : z === 'rift' ? 58 : 105); if (z === 'rift') this.rift.noises(p, every, near);
    if (z === 'ship') { every('scan', 1.4, 4.5, () => sound.play('scan', near(R(2, 6), R(-.5, 1)), .7)); every('throb', 2.1, 2.3, () => sound.play('charge', WET, .22)); } if (hot && top !== null) every('pop', .4, 1.6, () => sound.play('bubble', near(R(2, 7)).setY(top), .9)); else if (z !== 'lab' && z !== 'ship' && z !== 'lava' && !loco.under) every('drip', 1.2, 5, () => sound.play('drip', near(R(1, 7), .5), .5)); if (z === 'lab') { const M = V(-44.6, BASE - 37, -46.5), d = M.distanceTo(p); if (d < 13) every('beat', 1.05, 1.15, () => sound.play('heart', M, 1.4)); if (d < 11) every('snarl', 7, 13, () => sound.play('growl', M, .8)); }
    if (this.alarm > .1 && p.distanceTo(reader(0)) < 45) { if ((this.siren = (this.siren || 0) - dt) < 0) { this.siren = 1.55; sound.play('alarm', V(DOOR.x + .5, DOOR.y + BASE + 3.4, DOOR.z), 1.2); if (this.t > HISS - .3) sound.play('gate', V(DOOR.x, DOOR.y + BASE + 1, DOOR.z), 1.5); } }
  }
  /** Once a frame while you are here. Says what the top of the screen shows. */
  run(dt) {
    const G = this.G, { me, input } = G, p = me.head.p; if (!this.whole) return ''; if (input.playing) { this.board(p); this.touch(); } this.gateway.tick(dt); this.mines.tick(dt); this.rift.tick(dt); G.loco.calm = this.rift.whole && this.rifted(p); this.show(); this.breathe(dt, p); this.bathe(dt, p); this.mind(dt, p); this.noises(dt, p); for (const o of [...this.steam, this.spray, this.puff]) o.rest();
    for (const s of this.sparks) { s.o.rest(); if ((s.wait -= dt) < 0) { s.wait = R(.5, 5); if (s.p.distanceTo(p) < 28) { s.o.go(null, R(.7, 1.2)); G.sound.play('zap', s.p, .6); } } }
    for (const P of G.players.values()) { if (!P.ready) continue; const q = P.cur.head.p, y = seaAt(q), was = this.heads.get(P.id); this.heads.set(P.id, [q.y, y]); if (y !== null && was && was[0] >= y && q.y < y) this.splash(q, (was[0] - q.y) / dt); }
    return this.text(p);
  }
  text(p) {
    const A = this.train.at, me = this.G.net.me, close = (o, y) => p.distanceTo(V(o.x, o.y + BASE + y, o.z)) < 9, inDoor = close(DOOR, 1), key = this.cards[2][0], two = this.cards.slice(0, 2); if (this.seat >= 0 && A.go !== null && !this.rolling) return `THE TRAIN LEAVES IN ${Math.max(1, Math.ceil(A.go))}`; if (this.rift.whole && this.rifted(p)) return this.rift.text(); if (this.deep(p)) return this.mines.whole ? this.mines.text() : '';
    if (!this.gate && (key === me || close(GATE, 1))) return key === me ? (close(GATE, 1) ? 'PUT THE KEY IN THE LOCK' : 'YOU HAVE THE KEY TO LEVEL 3   ·   ITS GATE IS WHERE THE RAILS END') : `LEVEL 3   ·   ${key === HOME ? 'THE KEY IS IN THE LAB' : this.A.name(key) + ' HAS THE KEY'}`; if (this.open || (!inDoor && two.every(c => c[0] === HOME))) return '';
    return two.map(([w], n) => `${CARD[n]} CARD: ${w === SLOT ? 'IN THE DOOR' : w === HOME ? 'NOT FOUND' : w === me ? 'YOU HAVE IT' : this.A.name(w)}`).join('   ·   ');
  }
  /** What a camera sees of all this. */
  look(camera) {
    const v = this.view, M = this.mines.view, N = this.rift.view, e = camera.matrixWorld.elements, x = e[12], y = e[13] - v.lift - BASE, z = e[14], both = M.whole && !v.lift, sunk = both && N.whole && riftIn(x, y, z), deep = both && !sunk && deepIn(x, y, z), far = Math.hypot(x - GATE.x, y - GATE.y, z - GATE.z), bend = Math.hypot(x - SEAM.x, y - SEAM.y, z - SEAM.z) < 16, [a, b] = SEAM.to;
    v.g.visible = !sunk && (!deep || far < 30); M.g.visible = both && (sunk ? bend : deep || far < 45); N.g.visible = both && N.whole && (sunk || (deep && bend)); // through the gate you see into the other level, and around the bend from the third one into the Rift
    if (sunk) { N.look(camera); if (bend) M.look(camera, null, [SEAM.x - a * 1.2, SEAM.y + 1.5, SEAM.z - b * 1.2]); }
    else if (deep) { M.look(camera); if (N.g.visible) N.look(camera, null, [SEAM.x + a * 1.2, SEAM.y + 1.4, SEAM.z + b * 1.2]); if (v.g.visible) v.look(camera, null, [GATE.x, GATE.y + 1.2, GATE.z + 1.9]); } else { v.look(camera, v.lift ? HOLE : null); if (M.g.visible) M.look(camera, null, [GATE.x, GATE.y + 1.2, GATE.z - 1.6]); }
  }
  /** 0: the top of the drop. 1: behind the blast door. 2: the camp in the third level. 3: in front of the flying saucer. 4: on the shore in the Rift. */
  spawn(slot) { return slot > 3 && this.rift.whole ? this.rift.spawn() : slot > 1 && this.mines.whole ? this.mines.spawn(slot === 3) : slot === 1 ? { p: V(.6, BASE - 39 + .55, -58), yaw: Math.PI / 2 } : { p: V(HOLE.x, TREE - 14.4, HOLE.z) /* any higher and it counts as the hole in the tree: cross() */, yaw: -2.14 }; }
}
