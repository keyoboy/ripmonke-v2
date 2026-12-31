// The shape of the forest: hills, stream, paths, and where the big things stand.
import { V, noise, fbm, smooth } from './grow.js';
import { START, COVER, Z, HALF } from './mallplan.js';
import { WOODS } from './areas.js';

export const WATER = -.24;
export const streamX = z => {
  const x = 7.5 + Math.sin(z * .19) * 3.2 + Math.sin(z * .47 + 1) * .8;
  return x + Math.max(0, COVER + 2.24 - x) * smooth(5, 2, Math.abs(z - Z));
};
/** The waterfall fills a pond: there the water is several times as wide as the stream. */
export const POND = -58.5, FALL = -65.6, broad = z => 1 + 2.5 * Math.exp(-(((z - POND) / 4.4) ** 2));
/** Places to find: x, z and how much room they need. */
export const PLACES = { bones: [-20, -50, 7.6], stones: [-36, -16, 6.6], shrooms: [-28, 4, 6], camp: [22.5, 9, 5.2], log: [-32, -34, 5.4], walk: [17, -14, 2.6], walk2: [26.5, -14.6, 2.6], walk3: [27, -25.4, 2.6] };
const LEVEL = [PLACES.bones, PLACES.stones, PLACES.shrooms, PLACES.camp, PLACES.log];
/** Trodden earth, from the three ways out of the giant tree to everything there is. */
const PATHS = [
  [[-2, -15.2], [-1.6, -11], [-1.5, -6], [-1, -1]], [[-1, -1], [-.6, 5], [.4, 11], [-2, 17]], [[2.6, .2], [6, 1.4], [9.2, 1.5], [14, 3.4], [19, 7]],
  [[3.4, -19.9], [6.2, -19.3], [8.6, -19], [13, -17.2], [16, -15]], [[13, -17.2], [16.5, -29], [18, -42], [16, -51]],
  [[-7.4, -20], [-14, -19], [-24, -18], [-31, -16.6]], [[-14, -19], [-18, -30], [-19, -42]], [[-18, -30], [-28, -32]], [[-24, -18], [-28, -9], [-28, -1.5]], [[-3, 0], [-8, -.8], [-16, -1.6], [-23, 2]],
];
const WAYS = PATHS.flatMap(L => L.slice(1).map(([c, d], i) => { const [a, b] = L[i], X = c - a, Z = d - b; return { a, b, X, Z, l: X * X + Z * Z, x: (a + c) / 2, z: (b + d) / 2, w: Math.abs(X) / 2 + 3, h: Math.abs(Z) / 2 + 3 }; }));
/** How far a point is from the nearest path. Beyond three metres it only says that it is far. */
export function path(x, z) {
  let best = 9; for (const s of WAYS) { if (Math.abs(x - s.x) > s.w || Math.abs(z - s.z) > s.h) continue; const t = Math.max(0, Math.min(1, ((x - s.a) * s.X + (z - s.b) * s.Z) / s.l)); best = Math.min(best, Math.hypot(s.a + s.X * t - x, s.b + s.Z * t - z)); }
  return best > 4 ? best : best + (noise(x * .9, z * .9) - .5) * .7;
}
/** From the middle of the forest, which is the middle of the giant tree. */
export const away = (x, z) => Math.hypot(x - WOODS.x, z - WOODS.z);
/** How far from the middle of the water, measured in streams. */
export const banks = (x, z) => Math.abs(x - streamX(z)) / broad(z) + (z < FALL ? (FALL - z) * 1.5 : 0);
export function height(x, z) {
  const e = away(x, z); let flat = smooth(3.5, 13, Math.hypot(x, z)) * smooth(6, 19, e); for (const [a, b, r] of LEVEL) flat *= smooth(r * .6, r * 1.6, Math.hypot(x - a, z - b));
  let h = (fbm(x * .11 + 40, z * .11 + 40) - .45) * 3.2 * flat + (fbm(x * .6, z * .6) - .5) * .16;
  h += smooth(WOODS.r - 1, WOODS.r + 13, e) * 10 * (.7 + .6 * noise(x * .16, z * .16));
  const d = banks(x, z), bed = -.42 + (noise(x * 2, z * 2) - .5) * .1; h = h * smooth(.6, 4, d) + bed * (1 - smooth(.7, 2.3, d));
  const apron = Math.max(START - x, x - COVER, Math.abs(z - Z) - HALF);
  h *= smooth(.18, 1.15, apron);
  return e < 7.6 ? h * smooth(5.9, 7.6, e) : h; // the floor of the giant tree is level
}
/** Keeps a head (p) on this side of the wall, however high it climbs. Says which way is back in, or null. */
export function fence(p) {
  const x = p.x - WOODS.x, z = p.z - WOODS.z, e = Math.hypot(x, z), out = e - WOODS.r + .15; if (out <= 0) return null;
  p.x -= x / e * out; p.z -= z / e * out; return V(-x / e, 0, -z / e);
}
/** Moves p to the nearest ground with room for an ape: not in the trunk of the giant tree, not beyond the wall. from: where the one who puts it there is. */
export function room(p, from) {
  const x = p.x - WOODS.x, z = p.z - WOODS.z, e = Math.hypot(x, z) || 1, r = away(from.x, from.z) < 5 ? Math.min(e, 3.6) : Math.min(Math.max(e, 7.2), WOODS.r - 1.6);
  p.x = WOODS.x + x / e * r; p.z = WOODS.z + z / e * r; p.y = height(p.x, p.z); return p;
}
