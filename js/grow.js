// What everything in the forest is grown from: chance that repeats itself, noise, textures and a mesh builder.
import * as T from '../vendor/three.module.js';
import { toBuffer } from './apeview.js';

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let seed = 11; export const reseed = s => { seed = s; }, R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const rr = (a, b) => a + (b - a) * R();

export const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - w) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * w; }
export const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 9, y * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 5) * .17;
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- textures
export function canvas(n, draw) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
export const barkTex = () => canvas(256, (x, n) => {
  x.fillStyle = '#b9ab9a'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 260; i++) { const a = R() * n, w = rr(2, 9), l = rr(30, 130), y = R() * n, c = R(); for (const o of [-n, 0, n]) { x.fillStyle = c < .6 ? `rgba(52,38,30,${rr(.12, .5)})` : `rgba(240,228,205,${rr(.08, .3)})`; x.beginPath(); x.ellipse(a, y + o, w / 2, l / 2, rr(-.08, .08), 0, 7); x.fill(); } }
  for (let i = 0; i < 34; i++) { const a = R() * n, y = R() * n, l = rr(40, 110); x.strokeStyle = 'rgba(28,18,14,.7)'; x.lineWidth = rr(1.5, 4); for (const o of [-n, 0, n]) { x.beginPath(); x.moveTo(a, y + o); x.quadraticCurveTo(a + rr(-7, 7), y + o + l / 2, a + rr(-4, 4), y + o + l); x.stroke(); } }
});
export const groundTex = () => canvas(256, (x, n) => {
  x.fillStyle = '#c9c9c0'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { const s = rr(1, 5), k = R(); x.fillStyle = k < .5 ? `rgba(50,58,34,${rr(.1, .35)})` : k < .85 ? `rgba(255,255,230,${rr(.08, .3)})` : `rgba(120,72,34,${rr(.2, .55)})`; x.save(); x.translate(R() * n, R() * n); x.rotate(R() * 7); x.fillRect(0, 0, s * 1.8, s * .6); x.restore(); }
});
/** Bare wood inside the giant tree: long soft fibres, some cracks and knots. */
export const hollowTex = () => canvas(512, (x, n) => {
  x.fillStyle = '#cfb899'; x.fillRect(0, 0, n, n); const all = f => { for (const u of [-n, 0, n]) for (const v of [-n, 0, n]) { x.save(); x.translate(u, v); f(); x.restore(); } };
  for (let i = 0; i < 520; i++) { const a = R() * n, y = R() * n, w = rr(1, 13), l = rr(90, 380), t = rr(-.03, .03); x.fillStyle = R() < .55 ? `rgba(74,42,20,${rr(.05, .2)})` : `rgba(255,232,190,${rr(.05, .2)})`; all(() => { x.beginPath(); x.ellipse(a, y, w / 2, l / 2, t, 0, 7); x.fill(); }); }
  for (let i = 0; i < 30; i++) { const a = R() * n, y = R() * n, l = rr(60, 230), b = rr(-9, 9), e = rr(-5, 5); x.strokeStyle = `rgba(34,16,8,${rr(.3, .62)})`; x.lineWidth = rr(1, 3.4); all(() => { x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo(a + b, y + l / 2, a + e, y + l); x.stroke(); }); }
  for (let i = 0; i < 4; i++) { const a = R() * n, y = R() * n, k = rr(9, 19); all(() => { for (let r = 5; r > 0; r--) { x.fillStyle = r % 2 ? 'rgba(66,32,14,.5)' : 'rgba(176,128,84,.55)'; x.beginPath(); x.ellipse(a, y, k * r / 5, k * r / 3.1, .05, 0, 7); x.fill(); } }); }
});
export const plankTex = () => canvas(128, (x, n) => { x.fillStyle = '#c69a68'; x.fillRect(0, 0, n, n); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(70,38,16,${rr(.06, .3)})`; x.fillRect(0, R() * n, n, rr(.6, 3)); } x.fillStyle = '#0005'; x.fillRect(0, 0, n, 3); });
export const leafTex = () => { const t = canvas(256, (x, n) => {
  x.clearRect(0, 0, n, n);
  for (let i = 0; i < 120; i++) { const a = R() * 7, d = Math.sqrt(R()) * n * .40, s = rr(15, 29), l = rr(45, 100); x.save(); x.translate(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d); x.rotate(a + rr(-.8, .8)); x.fillStyle = `hsl(${rr(72, 118)},${rr(28, 48)}%,${l * .62}%)`; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * .62, s, 0); x.quadraticCurveTo(0, s * .62, -s, 0); x.fill(); x.strokeStyle = '#2f401c66'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-s, 0); x.lineTo(s, 0); x.stroke(); x.restore(); }
}); return t; };

// ---------------------------------------------------------------- mesh building
export class Build {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  vert(p, n, u, v, c) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); this.col.push(c[0], c[1], c[2], 255); return this.pos.length / 3 - 1; }
  /** Bent, lumpy tube along pts. radius(t, angle), colour(t, p). */
  limb(pts, radius, colour, seg = 10, uvs = [3, 1.1]) {
    const rings = []; let side = null, len = 0;
    pts.forEach((p, i) => {
      const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      if (!side) side = V(1, 0, 0).addScaledVector(d, -d.x).normalize(); else side.addScaledVector(d, -side.dot(d)).normalize();
      const up = d.clone().cross(side); if (i) len += p.distanceTo(pts[i - 1]);
      const t = i / (pts.length - 1), ring = [];
      for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), q = p.clone().addScaledVector(n, radius(t, k === seg ? 0 : a, p.y)); ring.push(this.vert(q, n, k / seg * uvs[0], len * uvs[1], colour(t, q))); }
      rings.push(ring);
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < seg; k++) { const [a, b, c, d] = [rings[i][k], rings[i][k + 1], rings[i + 1][k], rings[i + 1][k + 1]]; this.idx.push(a, b, c, b, d, c); }
    return rings;
  }
  /** A surface through rows of points, seen from the side that up x sideways points to. round: the last column lies on the first. keep(i, j): false leaves that patch open. */
  skin(G, colour, uv, { round = false, flip = false, keep = null } = {}) {
    const m = G[0].length, last = G.length - 1, a = V(), b = V(), n = V(), side = (j, d) => (round ? (j + d + m - 1) % (m - 1) : Math.max(0, Math.min(m - 1, j + d)));
    const I = G.map((row, i) => row.map((p, j) => { a.subVectors(row[side(j, 1)], row[side(j, -1)]); b.subVectors(G[Math.min(last, i + 1)][j], G[Math.max(0, i - 1)][j]); n.crossVectors(b, a); if (n.lengthSq() < 1e-10) n.set(0, 1, 0); n.normalize(); if (flip) n.negate(); return this.vert(p, n, ...uv(i, j, p), colour(p, n, i, j)); }));
    for (let i = 0; i < last; i++) for (let j = 0; j + 1 < m; j++) { if (keep && !keep(i, j)) continue; const [p, q, r, s] = [I[i][j], I[i][j + 1], I[i + 1][j], I[i + 1][j + 1]]; if (flip) this.idx.push(p, s, r, p, q, s); else this.idx.push(p, r, s, p, s, q); }
  }
  box(p, h, q, c) { const g = new T.BoxGeometry(h[0] * 2, h[1] * 2, h[2] * 2); this.geo(g, p, q, 1, c); }
  geo(g, p, q, s, c) {
    const m = new T.Matrix4().compose(p, q || new T.Quaternion(), s.isVector3 ? s : V(s, s, s)), nm = new T.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, b = this.pos.length / 3, v = V(0, 0, 0), n = V(0, 0, 0);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.vert(v, n, U ? U.getX(i) : 0, U ? U.getY(i) : 0, typeof c === 'function' ? c(v, n) : c); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.idx.push(b + i);
  }
  data() { return { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor), uv: new Float32Array(this.uv), col: new Uint8Array(Uint8ClampedArray.from(this.col).buffer), idx: new Uint32Array(this.idx) }; }
  /** The same thing for a distance: all corners within one cell of `s` metres become one. */
  coarse(s) {
    const B = new Build(), cell = new Map(), to = [], N = []; for (let i = 0; i < this.pos.length / 3; i++) {
      const [x, y, z] = [0, 1, 2].map(c => Math.round(this.pos[i * 3 + c] / s) + 2048), k = (x * 4096 + y) * 4096 + z; let j = cell.get(k); if (j === undefined) { cell.set(k, j = N.length); N.push(0); B.pos.push(0, 0, 0); B.nor.push(0, 0, 0); B.uv.push(0, 0); B.col.push(0, 0, 0, 0); } to.push(j); N[j]++;
      for (let c = 0; c < 3; c++) { B.pos[j * 3 + c] += this.pos[i * 3 + c]; B.nor[j * 3 + c] += this.nor[i * 3 + c]; } for (let c = 0; c < 4; c++) B.col[j * 4 + c] += this.col[i * 4 + c];
    }
    N.forEach((n, j) => { const l = Math.hypot(...B.nor.slice(j * 3, j * 3 + 3)) || 1; for (let c = 0; c < 3; c++) { B.pos[j * 3 + c] /= n; B.nor[j * 3 + c] /= l; } for (let c = 0; c < 4; c++) B.col[j * 4 + c] /= n; });
    for (let i = 0; i < this.idx.length; i += 3) { const t = [0, 1, 2].map(c => to[this.idx[i + c]]); if (new Set(t).size === 3) B.idx.push(...t); } return B;
  }
  mesh(mat, shadow = true) { const m = new T.Mesh(toBuffer(this.data()), mat); m.castShadow = m.receiveShadow = shadow; return m; }
}
export const axisQ = d => new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d);

export const mossy = (base, amt) => (t, p) => { const m = Math.max(0, fbm(p.x * 2 + 7, p.y * 1.4 + p.z * 2) - .42) * amt * (1.25 - Math.min(1, p.y / 9)); return base.map((c, k) => c * (.8 + .4 * noise(p.x * 3, p.y * 2 + p.z * 3)) * (1 - m) + [92, 128, 44][k] * m); };
const SQUARE = 21, KINDS = ['bark', 'near', 'far', 'stone', 'tiny'], SHARED = ['wood', 'glow'], DETAIL = 30;
/** A mesh that can be left out when nobody sees it: where it is, how big, and what o says about when to draw it (see forest.js). */
export const piece = (m, o) => { (m.isInstancedMesh ? m : m.geometry).computeBoundingSphere(); const s = m.boundingSphere ?? m.geometry.boundingSphere; return { m, x: s.center.x, z: s.center.z, r: s.radius, ...o }; };
/** The forest is built in squares, so that only the ones in view have to be drawn. go(x, z) picks the square that everything after it lands in. */
export class Kit {
  constructor(phys, lobby, height) {
    this.phys = phys; this.lobby = lobby; this.height = height; this.squares = new Map(); for (const n of SHARED) this[n] = new Build(); this.go(0, 0);
    this.spots = [];  // [x, z, r]: nothing else grows there
    this.climbs = []; // { name, holds: [[point, away from the wood]] }: every way up, hold by hold (a test climbs them all)
    this.halos = [];  // [point, size, colour]: the glow around a flame
    this.beams = [];  // [middle, width, length]: sunlight falling through a gap
  }
  static square(x, z) { return Math.floor(x / SQUARE) + ' ' + Math.floor(z / SQUARE); }
  /** From here on everything belongs to the square around x, z. bark, stone: always drawn. near, far: a tree in full, and a simple one for a distance. tiny: only drawn close by. */
  go(x, z) {
    const k = Kit.square(x, z); let s = this.squares.get(k); if (!s) { s = { leaves: [] }; for (const n of KINDS) s[n] = new Build(); this.squares.set(k, s); }
    this.leaves = s.leaves; for (const n of KINDS) this[n] = s[n]; return this;
  }
  clump(p, s) { this.leaves.push([p, s]); }
  capsule(a, b, r) { const d = b.clone().sub(a), l = d.length(); this.phys.addCapsule(a.clone().add(b).multiplyScalar(.5), l / 2, r, axisQ(d.normalize())); }
  /** Solid tubes along a limb: one for every `skip` points. */
  hold(q, r, skip = 1) { for (let i = 0; i + skip < q.length; i += skip) this.capsule(q[i], q[i + skip], r((i + skip / 2) / (q.length - 1))); }
  hull(P) { return this.phys.addHull(P instanceof Float32Array ? P : new Float32Array(P)); }
  /** Puts everything into the scene and says what can be left out. mats: one material for each kind. */
  plant(mats) {
    const out = []; for (const s of this.squares.values()) for (const n of KINDS) if (s[n].idx.length) {
      const put = (b, shadow, o) => { const m = b.mesh(mats[n], shadow); this.lobby.add(m); out.push(piece(m, o)); }, far = n === 'stone' && s[n].idx.length > 1500 && s[n].coarse(.34);
      put(s[n], n !== 'far' && n !== 'tiny', n === 'near' || far ? { until: DETAIL } : n === 'far' ? { from: DETAIL } : n === 'tiny' ? { until: 34 } : {}); if (far) put(far, false, { from: DETAIL });
    }
    for (const n of SHARED) if (this[n].idx.length) this.lobby.add(this[n].mesh(mats[n], n !== 'glow')); return out;
  }
}
