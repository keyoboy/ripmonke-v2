// What the caves are made of: halls, tunnels, shafts, pillars, islands and bridges of stone, and how rough the stone is. world() puts them
// together: a number for every point, below zero in the open and above zero in the rock. field.mjs has the caves under the tree, abyss.mjs the third level.
import { perlin, fbm, ridged, facets, columns, clamp, mix, smooth, smin, smax, random } from './noise.mjs';

/** Reads a list [[at, value] …] that goes from high to low. */
export const lerpList = (L, x) => { if (x >= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (x >= L[i][0]) { const [a, u] = L[i - 1], [b, v] = L[i]; return mix(v, u, smooth(b, a, x)); } return L.at(-1)[1]; };
export const box = (lo, hi) => ({ lo, hi });

/** An egg-shaped hall. floor: a height, or a function of x and z. */
export function hall(c, r, floor, o = {}) {
  const m = Math.min(...r), f = typeof floor === 'function' ? floor : () => floor;
  return { ...box(c.map((x, i) => x - r[i]), c.map((x, i) => x + r[i])), rough: 1, bumpy: 1, k: 1.4, ...o, shape: (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], q = Math.sqrt(a * a + b * b + d * d), g = Math.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (d / r[2]) ** 2); return g < 1e-6 ? -m : Math.max(-m, (q - 1) * q / g); }, floor: f };
}
/** A room with straighter walls. */
export function room(c, h, round, floor, o = {}) {
  const f = typeof floor === 'function' ? floor : () => floor;
  return { ...box(c.map((x, i) => x - h[i]), c.map((x, i) => x + h[i])), rough: 1, bumpy: 1, k: 1, ...o, shape: (x, y, z) => { const a = Math.abs(x - c[0]) - h[0] + round, b = Math.abs(y - c[1]) - h[1] + round, d = Math.abs(z - c[2]) - h[2] + round; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(0, Math.max(a, b, d)) - round; }, floor: f };
}
/** A tunnel through points [x, floor, z, half width, height]. */
export function tunnel(L, o = {}) {
  const S = L.slice(1).map((b, i) => { const a = L[i], X = b[0] - a[0], Z = b[2] - a[2]; return { a, b, X, Z, l: X * X + Z * Z || 1e-9 }; }), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const [x, y, z, w, h] of L) { [x - w, y - .5, z - w].forEach((v, i) => { lo[i] = Math.min(lo[i], v); }); [x + w, y + h, z + w].forEach((v, i) => { hi[i] = Math.max(hi[i], v); }); }
  let fy = 0; const shape = (x, y, z) => { // looks for the piece that is closest, up and down count too: tunnels wind over themselves
    let best = 1e9; for (const s of S) { const t = clamp(((x - s.a[0]) * s.X + (z - s.a[2]) * s.Z) / s.l), f = mix(s.a[1], s.b[1], t), w = mix(s.a[3], s.b[3], t), h = mix(s.a[4], s.b[4], t), u = Math.hypot(x - s.a[0] - s.X * t, z - s.a[2] - s.Z * t) / w, v = (y - f - h * .42) / (h * .58), q = Math.sqrt(u * u + v * v), d = (q - 1) * Math.min(w, h * .58); if (d < best) { best = d; fy = f; } } return best; };
  return { ...box(lo, hi), rough: .55, bumpy: .5, k: .7, ...o, shape, floor: () => fy, ends: [L[0], L.at(-1)], line: L };
}
/** Straight down: [height, radius] from the top. The drop under the giant tree: it is open at the top. */
export function bore(x0, z0, L, o) { const R = Math.max(...L.map(l => l[1])); return { ...box([x0 - R, L.at(-1)[0], z0 - R], [x0 + R, L[0][0] + 2, z0 + R]), rough: 1, bumpy: 0, k: .1, ...o, shape: (x, y, z) => { const r = lerpList(L, y), a = smooth(98, 84, y), d = Math.hypot(x - x0 - a * .7 * Math.sin(y * .11), z - z0 - a * .7 * Math.cos(y * .083)); return Math.max(d - r, L.at(-1)[0] - y); }, floor: () => -1e3 }; }

/** A hall that is not just an egg: smaller hollows break out of its sides and its roof. */
export function cavern(c, r, floor, seed, n = 7, o = {}) {
  const R = random(seed), out = [hall(c, r, floor, o)]; for (let i = 0; i < n; i++) { const a = (i + R(.1, .9)) / n * 6.2832, up = R(-.45, .5), k = R(.7, .9), m = R(.26, .42), w = r.map((x, j) => (j === 1 ? Math.max(3, x * m * R(1, 1.5)) : Math.max(3.2, x * m))); out.push(hall([c[0] + Math.cos(a) * r[0] * k * Math.sqrt(1 - up * up), c[1] + up * r[1], c[2] + Math.sin(a) * r[2] * k * Math.sqrt(1 - up * up)], w, floor, o)); }
  for (let i = 0; i < 3; i++) out.push(hall([c[0] + R(-.5, .5) * r[0], c[1] + r[1] * R(.68, .85), c[2] + R(-.5, .5) * r[2]], [r[0] * R(.2, .32), r[1] * R(.28, .5), r[2] * R(.2, .32)], floor, o)); return out;
}
/** Straight down as well, but closed at both ends. */
export function shaft(x0, z0, L, o) { const R = Math.max(...L.map(l => l[1])), top = L[0][0], low = L.at(-1)[0]; return { ...box([x0 - R, low, z0 - R], [x0 + R, top, z0 + R]), rough: .8, bumpy: 0, k: .5, ...o, shape: (x, y, z) => Math.max(Math.hypot(x - x0 - .6 * Math.sin(y * .23), z - z0 - .6 * Math.cos(y * .19)) - lerpList(L, y), low - y, y - top), floor: () => -1e3 }; }
/** A canyon along points [x, z]. wide: [height, half as wide as it is there] from the top. */
export function cleft(L, wide, floor, o) { const X = L.map(p => p[0]), Z = L.map(p => p[1]), R = Math.max(...wide.map(w => w[1])); return { ...box([Math.min(...X) - R, wide.at(-1)[0], Math.min(...Z) - R], [Math.max(...X) + R, wide[0][0], Math.max(...Z) + R]), rough: 1.5, bumpy: .4, k: .8, kind: 'column', floor: () => floor, ...o, shape: (x, y, z) => { let best = 1e9; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], [c, d] = L[i], X = c - a, Z = d - b, t = clamp(((x - a) * X + (z - b) * Z) / (X * X + Z * Z)); best = Math.min(best, Math.hypot(x - a - X * t, z - b - Z * t)); } return Math.max(best - lerpList(wide, y), y - wide[0][0]); } }; }

export const far = (x, z, a, b) => Math.hypot(x - a, z - b);
/** Rock that stands in the open: [x, z, foot, top, radius at the foot, radius at the top]. */
export const col = (x, z, y0, y1, r0, r1 = r0 * .8, o = {}) => ({ lo: [x - r0 - 1, y0 - 1, z - r0 - 1], hi: [x + r0 + 1, y1 + 1, z + r0 + 1], k: .5, rough: .35, ...o, dist: (px, py, pz) => { const t = clamp((py - y0) / (y1 - y0)), r = mix(r0, r1, t) * (o.flat ? 1 : .62 + .62 * Math.abs(2 * t - 1) ** 2.2 + .07 * Math.sin(py * 2.1 + x) + .05 * Math.sin(py * 5.3 + z)); return Math.max((Math.hypot(px - x, pz - z) - r) * .9, py - y1, y0 - py); } });
/** Basalt that broke off along its columns: how far a wall stands back, in metres. */
const broken = (x, y, z, k = 1) => k * (1.5 * columns(x * .62, y * .20, z * .62) + .7 * columns(x * 1.35 + 9, y * .42, z * 1.35 + 4) + 1.1 * perlin(x * .16, y * .10, z * .16 + 5));
/** A pillar from the ground to the roof, thick at both ends. */
export const tower = (x, z, y0, y1, r, o = {}) => ({ lo: [x - r * 1.7 - 2, y0, z - r * 1.7 - 2], hi: [x + r * 1.7 + 2, y1, z + r * 1.7 + 2], k: .5, rough: .25, ...o, dist: (px, py, pz) => { const t = clamp((py - y0) / (y1 - y0)), X = px - x - 1.1 * perlin(py * .06, x, 3), Z = pz - z - 1.1 * perlin(py * .06, z, 8), q = Math.hypot(X, Z) || 1, w = r * (.74 + .66 * Math.abs(2 * t - 1) ** 2.2) * (1 + .24 * perlin(X / q * 1.2 + x, py * .07, Z / q * 1.2 + z)); return Math.max((q - w) * .9 - broken(px, py, pz, .8), y0 - py, py - y1); } });
/** An island: flat enough to walk on, steep all around, and wider at its foot. */
export const mesa = (x, z, top, rx, rz = rx, { foot = top - 16, turn = 0, flare = .2, wild = .18, crag = 1, ...o } = {}) => {
  const c = Math.cos(turn), s = Math.sin(turn), R = Math.max(rx, rz) * (1 + flare + wild) + 2, g = x * .37 + z * .61; return { lo: [x - R, foot, z - R], hi: [x + R, top + 1, z + R], k: .3, rough: .20, ...o, dist: (px, py, pz) => {
    const X = ((px - x) * c + (pz - z) * s) / rx, Z = ((pz - z) * c - (px - x) * s) / rz, q = Math.hypot(X, Z), t = clamp((top - py) / (top - foot)), a = q || 1, w = 1 + flare * t ** 1.5 + wild * perlin(X / a * 1.5 + g, py * .06, Z / a * 1.5 + 3); return Math.max((q - w) * Math.min(rx, rz) - broken(px, py, pz, crag) * smooth(0, 1.2, top - py + .5), py - top - .22 * perlin(px * .45, 2, pz * .45), foot - py); } };
};
/** Stone to walk over, along points [x, height of its top, z, half as wide as it is, how thick]: a bridge in the air, or a ledge along a wall. */
export const span = (L, o = {}) => {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const [x, y, z, w, h] of L) { [x - w, y - h, z - w].forEach((v, i) => { lo[i] = Math.min(lo[i], v); }); [x + w, y, z + w].forEach((v, i) => { hi[i] = Math.max(hi[i], v); }); }
  const S = L.slice(1).map((b, i) => { const a = L[i], X = b[0] - a[0], Z = b[2] - a[2]; return { a, b, X, Z, l: X * X + Z * Z || 1e-9 }; }); return { lo, hi, k: .45, rough: .55, line: L, ...o, dist: (x, y, z) => { let best = 1e9; for (const s of S) { const t = clamp(((x - s.a[0]) * s.X + (z - s.a[2]) * s.Z) / s.l), e = smooth(0, 1, t) * .5 + t * .5, w = mix(s.a[3], s.b[3], t), h = mix(s.a[4], s.b[4], t) / 2, f = mix(s.a[1], s.b[1], e), u = Math.hypot(x - s.a[0] - s.X * t, z - s.a[2] - s.Z * t) / w, v = (y - f + h) / h, q = Math.sqrt(Math.sqrt(u ** 4 + v ** 4)); best = Math.min(best, (q - 1) * Math.min(w, h) - (v < 0 ? .55 * columns(x * .9, y * .5, z * .9) + .5 * perlin(x * .3, y * .3, z * .3) : 0)); } return best; } };
};
/** Boulders that fell off the walls and lie at their feet. halls: where, inWay(x, floor, z, radius): not here. The same seed gives the same ones. */
export function boulders(seed, most, halls, inWay) {
  const R = random(seed), B = []; for (let i = 0; i < 9000 && B.length < most; i++) {
  const v = R.pick(halls), x = R(v.lo[0], v.hi[0]), z = R(v.lo[2], v.hi[2]), f = v.floor(x, z), r = R(.5, 1) ** 2.2 * 2.6; if (inWay(x, f, z, r)) continue; const d = Math.min(...halls.filter(h => Math.abs(h.floor(x, z) - f) < .1).map(h => h.shape(x, f + .8, z))); if (d > -.4 || d < -3.6 - r) continue; if (B.some(b => Math.hypot(b.x - x, b.z - z) < (b.r + r) * .8)) continue;
  const a = R(0, 6.28), sx = r * R(.8, 1.3), sy = r * R(.6, 1), sz = r * R(.8, 1.2), y = f + sy * R(.05, .45); B.push({ x, z, r, lo: [x - r * 1.5, y - r * 1.5, z - r * 1.5], hi: [x + r * 1.5, y + r * 1.5, z + r * 1.5], k: .22, rough: 0, dist: (px, py, pz) => { const X = px - x, Y = py - y, Z = pz - z, u = (X * Math.cos(a) + Z * Math.sin(a)) / sx, w = (Z * Math.cos(a) - X * Math.sin(a)) / sz, q = Math.hypot(u, Y / sy, w); const e = (q - 1) * Math.min(sx, sy, sz); return e > 1.5 ? e : e + Math.min(.5, r * .34) * facets(px * .9 / Math.min(1.5, r) + a, py * .9 / Math.min(1.5, r), pz * .9 / Math.min(1.5, r)); } });
  } return B;
}
/** No boulder in a tunnel, nor in front of one: they would look like dead ends. */
export const free = (b, VOIDS) => !VOIDS.some(v => v.line?.some((p, i, L) => { if (!i) return false; const a = L[i - 1], X = p[0] - a[0], Z = p[2] - a[2], t = clamp(((b.x - a[0]) * X + (b.z - a[2]) * Z) / (X * X + Z * Z || 1)); return Math.abs((b.lo[1] + b.hi[1]) / 2 - mix(a[1], p[1], t)) < 4 && Math.hypot(b.x - a[0] - X * t, b.z - a[2] - Z * t) < mix(a[3], p[3], t) + .5 + b.r * 1.3; }));

/** How far the rock stands out or back, by kind of stone. */
const STONE = {
  lime(x, y, z) { const wx = x + 1.3 * perlin(x * .17, y * .17, z * .17 + 7), wz = z + 1.3 * perlin(x * .17 + 31, y * .17, z * .17), s = Math.abs(((y * .55 + 1.6 * perlin(x * .07, y * .05, z * .07) + 100) % 1) - .5) * 2; return 2.3 * fbm(wx * .12, y * .13, wz * .12, 2) + 1.15 * (.52 - ridged(wx * .3, y * .34, wz * .3, 3)) + .34 * (smooth(.15, .85, s) - .5) + .16 * perlin(x * 1.2, y * 1.2, z * 1.2); },
  shard(x, y, z) { return 1.7 * fbm(x * .14, y * .14, z * .14, 2) + .95 * facets(x * .36, y * .33, z * .36) + .42 * facets(x * .95 + 7, y * .85, z * .95) + .05 * perlin(x * 2, y * 2, z * 2); },
  column(x, y, z) { return 1.8 * fbm(x * .13, y * .1, z * .13, 2) + 1.5 * columns(x * .92, y * .5, z * .92) + .34 * facets(x * .8, y * .7, z * .8); },
};
/** The caves that are the sum of all this. VOIDS: what is hollow, SOLIDS: what stands in there. */
export function world(VOIDS, SOLIDS) {
  const LO = 3; for (const p of [...VOIDS, ...SOLIDS]) { p.lo = p.lo.map(x => x - LO); p.hi = p.hi.map(x => x + LO); }
  /** What there is to look at inside a box. */
  const near = (lo, hi) => [VOIDS, SOLIDS].map(L => L.filter(p => p.lo.every((v, i) => v <= hi[i] && p.hi[i] >= lo[i])));
  /** The caves without any roughness. */
  function plain(x, y, z, [V, C]) { let d = 1e3; for (const p of V) d = smin(d, smax(p.shape(x, y, z), p.floor(x, z) - y, p.k), .9); for (const c of C) d = Math.max(d, -c.dist(x, y, z)); return d; }
  function field(x, y, z, [V, C]) {
  if (!V.length) return 1e3; const near = {}; let d = 1e3; const ground = .55 * fbm(x * .28, 3.3, z * .28, 3) + .13 * perlin(x * 1.1, 8, z * 1.1);
  const stone = k => near[k] ??= STONE[k](x, y, z);
  for (const p of V) { const s = p.shape(x, y, z); if (s > 5 || s < -9) { if (s < -9) d = smin(d, smax(s, p.floor(x, z) + ground * p.bumpy - y, p.k), .9); continue; } const calm = p.k === .1 ? smooth(100.5, 94, y) : 1; d = smin(d, smax(s + stone(p.kind || 'lime') * p.rough * calm + .03 * calm, p.floor(x, z) + ground * p.bumpy - y, p.k), .9); }
  if (C.length) { const r = stone(V[0].kind || 'lime'); for (const c of C) d = smax(d, -(c.dist(x, y, z) + r * c.rough * .6), c.k); } return d;
}
  /** Whether a point lies on the floor of one of the halls or tunnels, and not on a wall or on a boulder. */
  const onFloor = (x, y, z, [V]) => V.some(p => { const s = p.shape(x, y + .5, z); return s < 1 && Math.abs(p.floor(x, z) - y) < .55; });
  return { near, plain, field, onFloor };
}
