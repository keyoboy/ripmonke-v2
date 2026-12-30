// The shape of the tunnel from the pit under the boulder to the lake of the Nerite Rift: just numbers, so that both levels can ask for it (see passage.mjs).
import { WAY, SEAM } from '../../js/riftplan.js'; import { perlin, fbm, facets, clamp, smooth, smax } from './noise.mjs'; import { tunnel } from './shapes.mjs';
export const CELL = .18, snap = v => Math.round(v / CELL) * CELL; // both halves are worked out on the same grid
/** The middle of its floor with the corners rounded: [x, y, z, half width, height] about every 80 cm. */
export const LINE = (() => { const out = []; for (let i = 0; i + 1 < WAY.length; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => WAY[clamp(i + k, 0, WAY.length - 1)]), n = Math.round(Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) / .8); for (let j = 0; j < n; j++) { const t = j / n; out.push(b.map((v, k) => .5 * (2 * v + (c[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * t * t + (3 * v - a[k] - 3 * c[k] + d[k]) * t ** 3))); } } out.push(WAY.at(-1)); return out; })();
const T = tunnel(LINE), TURN = LINE.reduce((b, p, i) => (Math.hypot(p[0] - SEAM.x, p[2] - SEAM.z) < Math.hypot(LINE[b][0] - SEAM.x, LINE[b][2] - SEAM.z) ? i : b), 0);
/** How far on the far side of the bend a place is, in metres. */
export const beyond = (x, z) => (x - SEAM.x) * SEAM.to[0] + (z - SEAM.z) * SEAM.to[1];
/** How high its floor is there. The nearest piece of the line alone would make a staircase of it, because that changes every 80 cm: nobody with a keyboard gets up those. */
const even = (x, y, z) => { let s = 0, h = 0; for (const p of LINE) { const d = (x - p[0]) ** 2 + (z - p[2]) ** 2 + .35 * (y - p[1] - 1.2) ** 2; if (d < 13) { const w = Math.exp(-d / .9); s += w; h += w * p[1]; } } return s ? h / s : null; };
/** Below zero inside the tunnel, above zero in the rock. */
export function tube(x, y, z) {
  const d = T.shape(x, y, z), near = T.floor(); if (d > 2.4) return d; const f = even(x, y, z) ?? near;
  const n = .42 * fbm(x * .42, y * .5, z * .42, 3) + .22 * facets(x * .8, y * .72, z * .8) + .05 * perlin(x * 2.1, y * 2.1, z * 2.1), low = f + .13 * perlin(x * .7, 3, z * .7) + .05 * perlin(x * 1.9, 8, z * 1.9);
  return smax(d + n, low - y, .5);
}
/** Which points of it are how far along: 0 at the pit, 1 at the lake. */
export const along = (x, z, y = 0) => { let b = 0, q = 1e9; LINE.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[2] - z) ** 2 + (y ? (p[1] - y) ** 2 : 0); if (d < q) { q = d; b = i; } }); return b / (LINE.length - 1); };
