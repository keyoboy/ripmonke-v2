// The shape of the caves: a number for every point, below zero in the open and above zero in the rock.
import { HOLE, RAIL, GAP, LAVA } from '../../js/caveplan.js';
import { perlin, fbm, ridged, facets, columns, clamp, mix, smooth, smin, smax, random } from './noise.mjs';

const lerpList = (L, x) => { if (x >= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (x >= L[i][0]) { const [a, u] = L[i - 1], [b, v] = L[i]; return mix(v, u, smooth(b, a, x)); } return L.at(-1)[1]; };
const box = (lo, hi) => ({ lo, hi });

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
/** Straight down: [height, radius] from the top. */
function bore(x0, z0, L, o) { const R = Math.max(...L.map(l => l[1])); return { ...box([x0 - R, L.at(-1)[0], z0 - R], [x0 + R, L[0][0] + 2, z0 + R]), rough: 1, bumpy: 0, k: .1, ...o, shape: (x, y, z) => { const r = lerpList(L, y), a = smooth(98, 84, y), d = Math.hypot(x - x0 - a * .7 * Math.sin(y * .11), z - z0 - a * .7 * Math.cos(y * .083)); return Math.max(d - r, L.at(-1)[0] - y); }, floor: () => -1e3 }; }

/** A hall that is not just an egg: smaller hollows break out of its sides and its roof. */
function cavern(c, r, floor, seed, n = 7, o = {}) {
  const R = random(seed), out = [hall(c, r, floor, o)]; for (let i = 0; i < n; i++) { const a = (i + R(.1, .9)) / n * 6.2832, up = R(-.45, .5), k = R(.7, .9), m = R(.26, .42), w = r.map((x, j) => (j === 1 ? Math.max(3, x * m * R(1, 1.5)) : Math.max(3.2, x * m))); out.push(hall([c[0] + Math.cos(a) * r[0] * k * Math.sqrt(1 - up * up), c[1] + up * r[1], c[2] + Math.sin(a) * r[2] * k * Math.sqrt(1 - up * up)], w, floor, o)); }
  for (let i = 0; i < 3; i++) out.push(hall([c[0] + R(-.5, .5) * r[0], c[1] + r[1] * R(.68, .85), c[2] + R(-.5, .5) * r[2]], [r[0] * R(.2, .32), r[1] * R(.28, .5), r[2] * R(.2, .32)], floor, o)); return out;
}
const far = (x, z, a, b) => Math.hypot(x - a, z - b);
/** The lake under the drop. Its shore is not a circle. */
export const lake = (x, z) => { const a = (x + 6) / 15, b = (z + 24.6) / 13.4; return Math.hypot(a, b) * (1 + .16 * perlin(a * 1.7 + 4, b * 1.7, 2.2) + .06 * perlin(a * 5, b * 5, 7)); };
const beach = (x, z) => { const e = lake(x, z); return mix(-8.6, .5, smooth(.52, 1.07, e)) + clamp(e - 1.07, 0, 2) * 1.5; };
const geode = (x, z) => { const e = far(x, z, -50, -3) * (1 + .14 * perlin(x * .22, z * .22, 5)); return 3.6 - 4.6 * smooth(9.5, 3.6, e) + .5 * smooth(-1, 12, z) + .9 * perlin(x * .16, z * .16, 9); };
export const flooded = (x, z) => { const a = (x - 58) / 15.5, b = (z - 12) / 12.6; return Math.hypot(a, b) * (1 + .14 * perlin(a * 1.8, b * 1.8, 12) + .05 * perlin(a * 6, b * 6, 3)); };
const drowned = (x, z) => { const e = flooded(x, z); return mix(-39.4, -29.95, smooth(.62, 1.06, e)) + clamp(e - 1.06, 0, 2) * .8; };
/** Where the lava stands: a lake, with a shore along the south and rocks in it. */
export const molten = (x, z) => { const a = (x - 39) / 19.5, b = (z + 48.5) / 14.6; return Math.hypot(a, b) * (1 + .15 * perlin(a * 2 + 9, b * 2, 4) + .05 * perlin(a * 6, b * 6, 8)); };
const embers = (x, z) => { const e = molten(x, z); return mix(-45.4, -39.6, smooth(.74, 1.03, e)) + clamp(e - 1.03, 0, 2) * 1.6; };

/** The canyon the railway crosses twice: middle [x, z], and how wide it is at every height. */
const RIFT = [[23, 21], [21.4, 30], [23.4, 40], [22, 52], [24.6, 62], [23.4, 71]], WIDE = [[12, .2], [9, 2.4], [2, 5.2], [-8, 6.8], [-20, 7.4], [-34, 6.2], [-40, 5.4], [-47, 4.6]];
const rift = { ...box([12, -46.5, 17], [34, 13, 76]), rough: 1.7, bumpy: .4, k: .8, kind: 'column', floor: () => -45.4, shape: (x, y, z) => { let best = 1e9; for (let i = 1; i < RIFT.length; i++) { const [a, b] = RIFT[i - 1], [c, d] = RIFT[i], X = c - a, Z = d - b, t = clamp(((x - a) * X + (z - b) * Z) / (X * X + Z * Z)); best = Math.min(best, Math.hypot(x - a - X * t, z - b - Z * t)); } return best - lerpList(WIDE, y); } };

const railway = (from, to, o) => tunnel(RAIL.slice(from, to + 1).map(([x, y, z]) => [x, y - .2, z, 1.5, 2.9]), { rough: .3, bumpy: .15, k: .5, ...o });
export const VOIDS = [
  bore(HOLE.x, HOLE.z, [[104, 1.0], [101.4, 1.04], [99, 1.5], [95, 2.7], [88, 3.7], [70, 4.3], [50, 3.8], [36, 4.7], [27, 6.4], [19, 9.5], [13, 11]]),
  ...cavern([-3, 9, -21], [23, 15.6, 19.6], beach, 5, 8, { rough: 1.25 }), hall([13, 5.5, -11.5], [11, 8, 9], beach), hall([-14, 9, -33.5], [10, 10.5, 9], beach),
  tunnel([[-19, .9, -26.5, 2.2, 3.6], [-26, 1.2, -29, 1.8, 3.2], [-32, 1.8, -33.4, 1.6, 3], [-38, 2.3, -38, 2, 3.4]]),
  ...cavern([-47, 7, -42], [11.4, 9.2, 10.4], (x, z) => 2.4 + .7 * perlin(x * .2, z * .2, 1) + .7 * smooth(-44, -52, z), 21, 6, { kind: 'shard' }),
  tunnel([[-49, 2.8, -34, 2, 3.4], [-54.6, 3.5, -29.4, 1.6, 3], [-60, 4.1, -24.4, 1.6, 3], [-58.6, 4, -17.6, 2.1, 3.6]]),
  ...cavern([-54, 11, -3.5], [18, 14.5, 17], geode, 33, 7, { kind: 'shard', rough: 1.2 }),
  tunnel([[-58, 3.9, 9, 2, 3.4], [-61.6, 4.4, 16, 1.5, 2.8], [-60.4, 4.9, 23, 1.45, 2.6], [-55, 5, 29.6, 1.6, 2.8]], { rough: .45 }),
  room([-46, 12.4, 42], [16.6, 8.6, 14.2], 5, 5, { rough: 1.3, bumpy: .35, kind: 'shard' }), hall([-40, 14, 38], [9, 9, 9], 5, { bumpy: .35, kind: 'shard' }), hall([-57, 13, 34], [7, 8, 7], 5, { bumpy: .35, kind: 'shard' }), hall([-37, 12, 51], [7, 7, 7], 5, { bumpy: .35, kind: 'shard' }),
  tunnel([[-58, 5, 35, 1.5, 2.7], [-66, 5.2, 32.4, 1.35, 2.5], [-72, 5.4, 26.6, 1.35, 2.5], [-73, 5.6, 20, 1.5, 2.6]], { rough: .4, bumpy: .3 }), hall([-73, 6.6, 17], [3.6, 3, 3.8], 5.6, { rough: .8, bumpy: .4, kind: 'shard' }),
  tunnel([[-46, 5, 54, 1.5, 2.7], [-43.4, 5, 61, 1.35, 2.5], [-37, 5, 67.4, 1.35, 2.5], [-29.4, 5.1, 70.4, 1.5, 2.6]], { rough: .4, bumpy: .3 }), hall([-26, 6.4, 71], [4, 3, 3.6], 5.2, { rough: .8, bumpy: .4, kind: 'shard' }),
  hall([-8.6, 15.3, -46.2], [2.3, 1.5, 4.2], 14.6, { rough: .4, bumpy: .3 }), hall([63.6, -27.2, -49], [4, 1.5, 1.9], -28.2, { rough: .4, bumpy: .3 }), hall([32.2, -12.9, 45], [3.6, 1.4, 1.8], -13.9, { rough: .4, bumpy: .3 }), // where water and lava come out of the rock: see FALLS
  room([3.0, -37.2, -58], [1.6, 1.9, 2.1], .15, -39.02, { rough: 0, bumpy: 0, k: .15 }), // behind this the lab begins: see lab.mjs
  railway(0, 3), railway(5, 13), railway(13, 18), railway(20, RAIL.length - 1), rift,
  hall([23.5, -26, 7], [11, 6.8, 9], -30.02, { bumpy: .3 }), hall([22.4, -26.6, 17.5], [2.6, 2.3, 4], -28.6, { rough: .5 }),
  tunnel([[31, -30, 10.4, 2, 3.4], [36.5, -29.9, 8.6, 2, 3.4], [41, -29.8, 5, 2.2, 3.6]]),
  ...cavern([54, -25.4, 9], [19, 12, 16], drowned, 47, 7, { rough: 1.15 }), hall([62.5, -26, 18], [12, 9.4, 10.5], drowned),
  tunnel([[60.5, -36.4, 16.2, 2.2, 3.2], [64.5, -37.4, 21, 2.2, 3.4], [69, -38.8, 27, 1.7, 2.8], [73, -38.2, 32.6, 1.6, 2.7], [72.4, -36, 38.4, 1.9, 3.2], [70.5, -32.6, 42.4, 2.2, 3.6]]), hall([69, -29, 44.6], [6, 4.2, 5.4], (x, z) => -29.9 - 3.6 * smooth(3.4, 1.2, far(x, z, 70.6, 42.2))),
  tunnel([[50, -29.8, -5, 2, 3.4], [47, -30.6, -13, 1.7, 3.1], [49.4, -33.6, -20, 1.7, 3.1], [46, -37.2, -26.4, 1.8, 3.2], [42.4, -39.2, -31.6, 2.2, 3.8]]),
  ...cavern([39, -33.6, -46.5], [22.5, 14.5, 19], embers, 58, 7, { rough: 1.5, kind: 'column' }), hall([21, -34.4, -55], [13, 10, 12], embers, { rough: 1.3, kind: 'column' }),
  tunnel([[15.5, -39.2, -57, 2.6, 4.6], [9, -39.05, -58, 3, 4.8]], { rough: .4, bumpy: .2 }), room([8.6, -36, -58], [5.4, 3.4, 4.4], 1, -39.02, { rough: .4, bumpy: .1, k: .4 }),
];
/** Rock that stands in the open: [x, z, foot, top, radius at the foot, radius at the top]. */
const col = (x, z, y0, y1, r0, r1 = r0 * .8, o = {}) => ({ lo: [x - r0 - 1, y0 - 1, z - r0 - 1], hi: [x + r0 + 1, y1 + 1, z + r0 + 1], k: .5, rough: .35, ...o, dist: (px, py, pz) => { const t = clamp((py - y0) / (y1 - y0)), r = mix(r0, r1, t) * (o.flat ? 1 : .62 + .62 * Math.abs(2 * t - 1) ** 2.2 + .07 * Math.sin(py * 2.1 + x) + .05 * Math.sin(py * 5.3 + z)); return Math.max((Math.hypot(px - x, pz - z) - r) * .9, py - y1, y0 - py); } });
export const PIERS = [ // where you can walk over the lava, from the landing in the south to the far side
  [41.5, -36.6, 1.5], [40.2, -39.2, .95], [42.4, -41.6, .85], [40.4, -44, 1.0], [37.6, -45.6, .9], [36.6, -48.6, 2.4], [33.4, -46.6, .8], [30.6, -48.4, .95], [28, -50.4, .85], [25.4, -52.2, 1.1], [46, -43.4, .8], [48.8, -46, 1.6],
];
const PILLARS = [
  col(-20.5, -12.5, -1, 22, 2.1, 1.7), col(10.5, -30, -9, 20, 1.6, 1.9), col(17, -8, -1, 14, 1, 1.2), // the pool
  col(-52, -47, 0, 16, 1.2, 1.7), col(-41, -37, 0, 14, .9, 1.3), // the first crystals
  col(-62, -9, 0, 24, 2.2, 2.4), col(-45, 7, 0, 22, 1.7, 2.2), col(-42, -9, 0, 20, 1.3, 1.9), // the geode
  col(-36, 36, 3, 22, 1.7, 2.0), col(-54, 50, 3, 22, 1.8, 2.2), // the mine
  col(44, -1, -32, -12, 1.6, 2.1), col(66, 3, -40, -14, 1.5, 2.1), col(52, 21, -41, -14, 1.7, 2.1), // the flooded cave
  col(48.8, -46, -46, -20, 1.5, 2), col(29, -38, -46, -20, 1.6, 2.2), col(52, -57, -46, -20, 2.0, 2.6), col(22, -46, -46, -24, 1.3, 1.9), // the lava caves
  ...PIERS.map(([x, z, r], i) => col(x, z, -47, -41.45 + [.35, .1, 0, .15, .3, .75, .2, .1, .25, .6, .2, .7][i], r * 1.25, r, { k: .25, rough: .18, flat: true })),
];

/** Boulders that fell off the walls and lie at their feet, but never where people walk. */
const PATHS = [[10.5, -9, 18, -11.5, 4.2], [8, -14, 9, -14, 2.4], [-20, -14, -16, -14, 2], [-4, -10, 14, -9, 3], [-18, -27, -4, -9, 3.4], [-50, -46, -38, -38, 3], [-58, -17, -58, 9, 3], [-55, 30, -40, 44, 4.5], [-60, 46, -30, 45, 3.2], [14, 8, 33, 10, 4], [30, 5, 30, -4, 3], [38, 6, 50, -5, 3.4], [42, -32, 42, -37, 3.4], [42, -33, 22, -55, 3], [22, -55, 12, -57, 4]];
const inWay = (x, y, z, R) => PATHS.some(([a, b, c, d, r]) => { const X = c - a, Z = d - b, t = clamp(((x - a) * X + (z - b) * Z) / (X * X + Z * Z)); return Math.hypot(x - a - X * t, z - b - Z * t) < r + R * .9; }) || VOIDS.some(v => v.ends?.some(e => Math.abs(e[1] - y) < 5 && Math.hypot(e[0] - x, e[2] - z) < 3.2 + R));
const BOULDERS = []; { const R = random(4242), halls = VOIDS.filter(v => v.hi[0] - v.lo[0] > 16 && v.floor(0, 0) > -900 && v !== rift); for (let i = 0; i < 9000 && BOULDERS.length < 170; i++) {
  const v = R.pick(halls), x = R(v.lo[0], v.hi[0]), z = R(v.lo[2], v.hi[2]), f = v.floor(x, z), r = R(.5, 1) ** 2.2 * 2.6; if (inWay(x, f, z, r)) continue; const d = Math.min(...halls.filter(h => Math.abs(h.floor(x, z) - f) < .1).map(h => h.shape(x, f + .8, z))); if (d > -.4 || d < -3.6 - r) continue; if (BOULDERS.some(b => Math.hypot(b.x - x, b.z - z) < (b.r + r) * .8)) continue;
  const a = R(0, 6.28), sx = r * R(.8, 1.3), sy = r * R(.6, 1), sz = r * R(.8, 1.2), y = f + sy * R(.05, .45); BOULDERS.push({ x, z, r, lo: [x - r * 1.5, y - r * 1.5, z - r * 1.5], hi: [x + r * 1.5, y + r * 1.5, z + r * 1.5], k: .22, rough: 0, dist: (px, py, pz) => { const X = px - x, Y = py - y, Z = pz - z, u = (X * Math.cos(a) + Z * Math.sin(a)) / sx, w = (Z * Math.cos(a) - X * Math.sin(a)) / sz, q = Math.hypot(u, Y / sy, w); const e = (q - 1) * Math.min(sx, sy, sz); return e > 1.5 ? e : e + Math.min(.5, r * .34) * facets(px * .9 / Math.min(1.5, r) + a, py * .9 / Math.min(1.5, r), pz * .9 / Math.min(1.5, r)); } });
} }
/** No boulder in a tunnel, nor in front of one: they would look like dead ends. */
const free = b => !VOIDS.some(v => v.line?.some((p, i, L) => { if (!i) return false; const a = L[i - 1], X = p[0] - a[0], Z = p[2] - a[2], t = clamp(((b.x - a[0]) * X + (b.z - a[2]) * Z) / (X * X + Z * Z || 1)); return Math.abs((b.lo[1] + b.hi[1]) / 2 - mix(a[1], p[1], t)) < 4 && Math.hypot(b.x - a[0] - X * t, b.z - a[2] - Z * t) < mix(a[3], p[3], t) + .5 + b.r * 1.3; }));
const LO = 3, SOLIDS = [...PILLARS, ...BOULDERS.filter(free)], all = [...VOIDS, ...SOLIDS]; for (const p of all) { p.lo = p.lo.map(x => x - LO); p.hi = p.hi.map(x => x + LO); }
export const BOUNDS = { lo: [-80, -49, -76], hi: [80, 107, 80] };
/** What there is to look at inside a box. */
export const near = (lo, hi) => [VOIDS, SOLIDS].map(L => L.filter(p => p.lo.every((v, i) => v <= hi[i] && p.hi[i] >= lo[i])));
/** The caves without any roughness. */
export function plain(x, y, z, [V, C]) { let d = 1e3; for (const p of V) d = smin(d, smax(p.shape(x, y, z), p.floor(x, z) - y, p.k), .9); for (const c of C) d = Math.max(d, -c.dist(x, y, z)); return d; }
/** How far the rock stands out or back, by kind of stone. */
const STONE = {
  lime(x, y, z) { const wx = x + 1.3 * perlin(x * .17, y * .17, z * .17 + 7), wz = z + 1.3 * perlin(x * .17 + 31, y * .17, z * .17), s = Math.abs(((y * .55 + 1.6 * perlin(x * .07, y * .05, z * .07) + 100) % 1) - .5) * 2; return 2.3 * fbm(wx * .12, y * .13, wz * .12, 2) + 1.15 * (.52 - ridged(wx * .3, y * .34, wz * .3, 3)) + .34 * (smooth(.15, .85, s) - .5) + .16 * perlin(x * 1.2, y * 1.2, z * 1.2); },
  shard(x, y, z) { return 1.7 * fbm(x * .14, y * .14, z * .14, 2) + .95 * facets(x * .36, y * .33, z * .36) + .42 * facets(x * .95 + 7, y * .85, z * .95) + .05 * perlin(x * 2, y * 2, z * 2); },
  column(x, y, z) { return 1.8 * fbm(x * .13, y * .1, z * .13, 2) + 1.5 * columns(x * .92, y * .5, z * .92) + .34 * facets(x * .8, y * .7, z * .8); },
};
export function field(x, y, z, [V, C]) {
  if (!V.length) return 1e3; const near = {}; let d = 1e3; const ground = .55 * fbm(x * .28, 3.3, z * .28, 3) + .13 * perlin(x * 1.1, 8, z * 1.1);
  const stone = k => near[k] ??= STONE[k](x, y, z);
  for (const p of V) { const s = p.shape(x, y, z); if (s > 5 || s < -9) { if (s < -9) d = smin(d, smax(s, p.floor(x, z) + ground * p.bumpy - y, p.k), .9); continue; } const calm = p.k === .1 ? smooth(100.5, 94, y) : 1; d = smin(d, smax(s + stone(p.kind || 'lime') * p.rough * calm + .03 * calm, p.floor(x, z) + ground * p.bumpy - y, p.k), .9); }
  if (C.length) { const r = stone(V[0].kind || 'lime'); for (const c of C) d = smax(d, -(c.dist(x, y, z) + r * c.rough * .6), c.k); } return d;
}
export { LAVA, GAP };
/** Whether a point lies on the floor of one of the halls or tunnels, and not on a wall or on a boulder. */
export const onFloor = (x, y, z, [V]) => V.some(p => { const s = p.shape(x, y + .5, z); return s < 1 && Math.abs(p.floor(x, z) - y) < .55; });
