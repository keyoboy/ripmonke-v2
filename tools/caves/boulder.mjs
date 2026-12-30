// The boulder that lies on the big pit, and the prints of the hands that have to push it. Both move, so the game puts them where they belong (js/boulder.js).
import { BOULDER, PRINTS } from '../../js/abyssplan.js'; import { tidy, normals } from './mesh.mjs'; import { mat } from './kit.mjs'; import { perlin, fbm, facets, ridged, clamp, mix, smooth } from './noise.mjs';
const { r: R } = BOULDER;
/** Broken faces with worn edges. */
const chips = (x, y, z, k, e) => { let s = 0; for (const [a, b, c] of [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]) s += facets((x + a * e) * k, (y + b * e) * k, (z + c * e) * k); return s / 4; };
/** How far its surface is from its middle in direction (x, y, z). Where the hands go it is worn smooth. */
export function girth(x, y, z) {
  const d = Math.min(...PRINTS.map(L => { const m = [0, 1, 2].map(k => (L[0].n[k] + L[1].n[k]) / 2), l = Math.hypot(...m); return Math.acos(clamp((x * m[0] + y * m[1] + z * m[2]) / l, -1, 1)) * R; })), rough = smooth(.34, .75, d), p = [x * R, y * R, z * R];
  const n = .26 * chips(p[0] + 5, p[1], p[2] + 2, .55, .10) + .10 * chips(p[0], p[1] + 4, p[2], 1.4, .05) + .16 * fbm(p[0] * .5 + 8, p[1] * .5, p[2] * .5, 3) - .16 * smooth(.80, 1.02, ridged(p[0] * .42 + 3, p[1] * .42, p[2] * .42, 2)) - .12; return R + rough * Math.min(.03, n);
}
export function boulder(K, simplifier) {
  // a ball of triangles
  const g = (1 + Math.sqrt(5)) / 2; let P = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(p => p.map(v => v / Math.hypot(...p))), F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let k = 0; k < 5; k++) { const mid = new Map(), half = (a, b) => { const key = a < b ? a * 1e5 + b : b * 1e5 + a; if (!mid.has(key)) { const m = P[a].map((v, i) => v + P[b][i]), l = Math.hypot(...m); mid.set(key, P.push(m.map(v => v / l)) - 1); } return mid.get(key); }; F = F.flatMap(([a, b, c]) => { const x = half(a, b), y = half(b, c), z = half(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }); }
  const pos = Float32Array.from(P.flatMap(p => { const r = girth(...p); return p.map(v => v * r); })), idx = Uint32Array.from(F.flat()), N = normals(pos, idx), [I] = simplifier.simplifyWithAttributes(idx, pos, 3, N, 3, [.4, .4, .4], null, 2300 * 3, .02), w = tidy(pos, I);
  // the picture goes on from three sides
  const at = new Map(), p = [], n = [], uv = [], tint = [], out = []; for (let t = 0; t < w.idx.length; t += 3) { const T = [0, 1, 2].map(i => w.idx[t + i]), m = [0, 1, 2].map(k => T.reduce((s, v) => s + Math.abs(N[w.from[v] * 3 + k]), 0)), a = m.indexOf(Math.max(...m)); for (const v of T) { const key = v * 3 + a; if (!at.has(key)) { at.set(key, p.length / 3); const q = [0, 1, 2].map(k => w.pos[v * 3 + k]), [x, y, z] = q; p.push(...q); n.push(...[0, 1, 2].map(k => N[w.from[v] * 3 + k])); uv.push(q[(a + 1) % 3], q[(a + 2) % 3]); const k = 1 + .22 * perlin(x * .5, y * 1.3 + perlin(x * .4, 1, z * .4), z * .5) + .24 * fbm(x * .9, y * .9, z * .9, 3), o = .5 * smooth(.05, .5, perlin(x * .55 + 9, y * .8, z * .55)), low = 1 - .28 * smooth(-.6, -2, y); tint.push(...[.40, .385, .40].map((c, i) => c * k * low * mix(1, [1.18, .98, .74][i], o))); } out.push(at.get(key)); } }
  K.mover('boulder', k => k.mesh(p, n, uv, out, mat('rock', [.4, .4, .4], { size: 2.1, shine: .25 }), { tint }));
  for (const [name, s] of [['handL', 1], ['handR', -1]]) K.mover(name, k => print(k, s));
}
/** The print of a hand, a little bigger than one: +z looks out of the stone, y up, and the thumb is at s x. It is as round as the boulder, and white: the game gives it its colour. */
function print(k, s) {
  const m = mat('plain', [1, 1, 1]), pad = (P, r) => { // a round end at every point, and what lies between them
    const n = 9, L = []; const [[ax, ay], [bx, by]] = P, l = Math.hypot(bx - ax, by - ay) || 1e-6, dx = (bx - ax) / l, dy = (by - ay) / l; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI, c = Math.cos(a), q = Math.sin(a); L.push([bx + (dx * c - dy * q) * r[1], by + (dy * c + dx * q) * r[1]]); } for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + i / n * Math.PI, c = Math.cos(a), q = Math.sin(a); L.push([ax + (dx * c - dy * q) * r[0], ay + (dy * c + dx * q) * r[0]]); }
    const M = [(ax + bx) / 2, (ay + by) / 2], pos = [], nor = [], uv = [], idx = [], put = (x, y, z, ex, ey) => { x *= s; ex *= s; pos.push(x, y, Math.sqrt(R * R - x * x - y * y) - R + z); const N = [x / R + ex, y / R + ey, 1], q = Math.hypot(...N); nor.push(...N.map(v => v / q)); uv.push(x * 4, y * 4); }; put(...M, .010, 0, 0); for (const [f, z, e] of [[.72, .0095, .15], [1, .004, .9]]) for (const [x, y] of L) { const X = x - M[0], Y = y - M[1], q = Math.hypot(X, Y) || 1; put(M[0] + X * f, M[1] + Y * f, z, X / q * e, Y / q * e); }
    const c = L.length; for (let i = 0; i < c; i++) { const j = (i + 1) % c, T = [[0, 1 + i, 1 + j], [1 + i, 1 + c + i, 1 + c + j], [1 + i, 1 + c + j, 1 + j]]; for (const t of T) idx.push(...(s > 0 ? t : t.reverse())); } k.mesh(pos, nor, uv, idx, m); };
  // seen from the back of the hand, thumb to the right
  pad([[.012, -.050], [-.012, -.046]], [.052, .050]); pad([[.030, -.012], [-.034, -.014]], [.030, .026]); for (const [x, y, X, Y, r] of [[.046, .040, .064, .128, .0165], [.014, .050, .020, .156, .0170], [-.019, .046, -.027, .143, .0160], [-.049, .032, -.071, .106, .0145]]) pad([[x, y], [X, Y]], [r, r * .92]); pad([[.080, -.034], [.122, .016]], [.0185, .0165]);
}
