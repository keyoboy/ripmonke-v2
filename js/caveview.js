// Shows the caves. They come in some two hundred pieces; for every place it is known which of them can be seen from there.
import * as T from '../vendor/three.module.js';
import { unpack, walls, LAYOUT, GRID } from './cavefile.js';
import { BASE, TREE, WATER, LAVA } from './caveplan.js'; import { LAVAS, WATERS, EDGE } from './abyssplan.js'; import { STILL, POCKETS, under } from './riftplan.js';
import { look, rock, props, riftRock, riftProps, panes, mover, piece, layers, water, lava, falling } from './cavelook.js';

/** Sheets of water and of lava in the caves, and in the third level of the mine: [height, x from, x to, z from, z to]. */
export const UPPER = { name: 'caves', lakes: [[WATER.pool, -23, 12, -41, -8], [WATER.pond, -63, -37, -16, 10], [WATER.flood, 36, 78, -8, 50]], hot: [[LAVA, 14, 62, -68, -29], [LAVA, 14, 33, 14, 78]] }, LOWER = { name: 'abyss', lakes: WATERS, hot: LAVAS };
/** The Nerite Rift: its lake and the surfaces in its four hollows with air. All the rest of it lies under water. */
export const RIFT = { name: 'rift', rift: true, lakes: [[STILL, -44, 21, -141, -93.4], ...POCKETS.map(p => [p.y, p.x - p.r, p.x + p.r, p.z - p.r, p.z + p.r])], hot: [] };
export const LAKES = [...UPPER.lakes, ...LOWER.lakes], HOT = [...UPPER.hot, ...LOWER.hot];
/** Whether a point (heights as in the plan) is in the water, and how deep. */
export function depth(x, y, z) { for (const [h, a, b, c, d] of LAKES) if (x > a && x < b && z > c && z < d && y < h && y > h - 12) return h - y; return 0; }

/** Water that mirrors what is around it. seen: the pictures of that, 256 x 64 each, places: where they were taken. */
function mirrored(seen, places) { const t = new T.DataTexture(new Uint8Array(seen), 256, 64 * places.length); t.wrapS = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return places.map((p, i) => water({ uRoom: { value: t }, uMid: { value: new T.Vector4(...p, i) } })); }

export class CaveView {
  /** plan: UPPER or LOWER. */
  constructor(parent, plan = UPPER) { this.plan = plan; this.g = new T.Group(); this.g.name = plan.name; parent.add(this.g); this.chunks = []; this.hits = []; this.whole = false; this.now = -1; this.lift = 0; }
  /** Moves all of it up by that much: the top of the drop is also shown under the tree, before you are really there. */
  raiseBy(d) { if (d === this.lift) return; this.lift = this.g.position.y = d; look.uBase.value = BASE + d; this.g.updateMatrixWorld(true); this.now = -1; }
  /** Builds everything, bit by bit: a generator. bytes: the unzipped file. image: the sheet of pictures, fur: the ape's own (both views share them, so only the first one needs them). */
  *raise(bytes, image, fur) {
    if (!look.uTex.value) yield* layers(image, fur); let F = null; for (const r of unpack(bytes)) { F = r; yield; } const { head, lists } = F; let i = 0; this.head = head;
    const build = (at, kind, m) => { const L = lists.slice(i, i + LAYOUT.length); i += LAYOUT.length; let uv = null; if (kind !== 'rock') { const u = lists[i++]; uv = new Float32Array(u.length); for (let k = 0; k < u.length; k++) uv[k] = (u[k] - 32768) / 256; } return piece(at, L, uv, lists[i++], m); };
    for (const c of head.chunks) {
      const out = { meshes: [], on: true }; if (c.touch) { /* the rock is as solid as it looks */ for (const w of walls([c.rock[0], c.rock[1] + BASE, c.rock[2]], lists[i], lists[i + LAYOUT.length])) this.hits.push(w); yield; } for (const [kind, m] of [['rock', this.plan.rift ? riftRock : rock], ['prop', this.plan.rift ? riftProps : props], ['pane', panes]]) if (c[kind]) { const x = build(c[kind], kind, m); if (kind === 'pane') x.renderOrder = 4; this.g.add(x); out.meshes.push(x); }
      if (c.hit) { const q = lists[i++], I = lists[i++], p = new Float32Array(q.length); for (let k = 0; k < q.length; k++) p[k] = q[k] / 512 + c.hit[k % 3] + (k % 3 === 1 ? BASE : 0); this.hits.push([p, Uint32Array.from(I)]); } this.chunks.push(out); yield;
    }
    this.movers = {}; for (const [name, at] of Object.entries(head.movers || {})) { const x = build(at, 'prop', null); x.position.y -= BASE; this.movers[name] = { geo: x.geometry, at: x.position.clone() }; } let seen; [this.where, this.sets, this.air, seen] = lists.slice(i); const flat = (a, b, c, d, y, m) => { const x = new T.Mesh(new T.PlaneGeometry(b - a, d - c).rotateX(-Math.PI / 2), m); x.position.set((a + b) / 2, y + BASE, (c + d) / 2); this.g.add(x); return x; };
    const W = this.plan.rift ? mirrored(seen, head.mirrors) : [water()]; this.lakes = this.plan.lakes.map(([y, ...r], i) => { const m = flat(...r, y, W[i] || W[0]); m.renderOrder = 3; return m; }); const H = lava(); this.hot = this.plan.hot.map(([y, ...r]) => flat(...r, y, H)); this.whole = true; yield;
  }
  /** A thing that moves, to be placed by whoever asked for it: its light is set with lit(). */
  thing(name, parent = this.g) { const G = this.movers[name], o = new T.Group(), m = new T.Mesh(G.geo, mover(this.plan.rift)); m.position.copy(G.at); m.scale.setScalar(1 / GRID); o.add(m); o.mat = m.material; parent.add(o); return o; }
  lit(o, p = o.position, extra = 0) { const l = this.light(p, this.six ||= []); if (l) { o.mat.up.set(l[0], l[1], l[2]).multiplyScalar(1.5).addScalar(extra); o.mat.down.set(l[3], l[4], l[5]).multiplyScalar(1.5).addScalar(extra); } }
  cell(x, y, z) { const h = this.head, i = Math.floor((x - h.lo[0]) / h.cell), j = Math.floor((y - BASE - h.lo[1]) / h.cell), k = Math.floor((z - h.lo[2]) / h.cell); return i < 0 || j < 0 || k < 0 || i >= h.dims[0] || j >= h.dims[1] || k >= h.dims[2] ? 0 : this.where[i + h.dims[0] * (j + h.dims[1] * k)]; }
  /** The nearest place that is known: rock is not. */
  spot(x, y, z) { let c = this.cell(x, y, z); if (!c) for (const [a, b, d] of [[0, 2, 0], [0, -2, 0], [2, 0, 0], [-2, 0, 0], [0, 0, 2], [0, 0, -2], [0, 4, 0], [4, 0, 0], [-4, 0, 0], [0, 0, 4], [0, 0, -4]]) if ((c = this.cell(x + a, y + b, z + d))) break; return c; }
  /** Shows what this camera can see and hides the rest. hole: from outside it sees no more than somebody would who is in that hole. from: a place [x, y, z] (y as in the plan) to look from instead, for the level that the camera is not in. */
  look(camera, hole = null, from = null) {
    if (!this.whole) return; const e = camera.matrixWorld.elements; let x = e[12], y = e[13] - this.lift, z = e[14]; if (hole && y > TREE - 2) { x = hole.x; y = TREE - 2; z = hole.z; }
    if (from) { x = from[0]; y = from[1] + BASE; z = from[2]; } else { look.uUnder.value = (this.plan.rift ? under : depth)(x, y - BASE, z) > 0 ? 1 : 0; if (this.plan.rift) { const p = POCKETS.reduce((a, b) => (Math.hypot(b.x - x, b.y - y + BASE, b.z - z) < Math.hypot(a.x - x, a.y - y + BASE, a.z - z) ? b : a)); look.uPocket.value.set(p.x, p.y, p.z, p.r * p.r); } } const c = this.spot(x, y, z); if (c === this.now) return; this.now = c; const w = this.head.w; this.chunks.forEach((k, i) => { const on = !c || !!(this.sets[(c - 1) * w + (i >> 3)] & 1 << (i & 7)); if (on !== k.on) { k.on = on; for (const m of k.meshes) m.visible = on; } });
    for (const [i, m] of this.lakes.entries()) { const [h, a, b, p, q] = this.plan.lakes[i]; m.visible = x > a - 45 && x < b + 45 && z > p - 45 && z < q + 45 && y - BASE > h - (this.plan.rift ? 40 : 14) && y - BASE < h + 110; }
  }
  /** How bright it is around a point: [from above r, g, b, from below r, g, b], or null. */
  light(p, out = []) { const c = this.whole ? this.spot(p.x, p.y, p.z) : 0; if (!c) return null; for (let k = 0; k < 6; k++) out[k] = (this.air[(c - 1) * 6 + k] / 255) ** 2 * 2; return out; }
}
