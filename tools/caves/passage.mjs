// The tunnel from the bottom of the pit under the boulder to the lake of the Nerite Rift. One half of it is in the file with the third level, the other in the one with
// the Rift, and both are cut out of the same skin: at the bend where they meet (SEAM) their edges have the same corners. Where it runs is in js/riftplan.js.
import { STILL } from '../../js/riftplan.js'; import { perlin, fbm, clamp, mix, smooth } from './noise.mjs'; import { tidy, normals } from './mesh.mjs'; import { CELL, LINE, tube, beyond } from './tube.mjs';
import { helper, grow } from './fill.mjs'; import { C, beam, shrooms } from './things.mjs';
export * from './tube.mjs';
/** A skin of triangles over f = 0, inside a box: like mesh.mjs, but small enough to be done at once. The box is put on the grid. */
export function skin(f, lo, hi) {
  lo = lo.map(v => Math.floor(v / CELL)); const N = lo.map((v, i) => Math.ceil(hi[i] / CELL) - v + 1), at = (i, j, k) => i + N[0] * (j + N[1] * k), v = new Float32Array(N[0] * N[1] * N[2]), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], cells = new Map(), pos = [], idx = [], step = [1, N[0], N[0] * N[1]], c = new Float64Array(8);
  for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) v[at(i, j, k)] = f((lo[0] + i) * CELL, (lo[1] + j) * CELL, (lo[2] + k) * CELL);
  for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) { const o = at(i, j, k); let s = 0; for (let q = 0; q < 8; q++) { c[q] = v[o + (q & 1) + (q >> 1 & 1) * step[1] + (q >> 2) * step[2]]; if (c[q] < 0) s++; } if (!s || s === 8) continue; const p = [0, 0, 0]; let n = 0; for (const [a, b] of E) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); for (let e = 0; e < 3; e++) p[e] += (a >> e & 1) + ((b >> e & 1) - (a >> e & 1)) * t; n++; } cells.set(o, pos.length / 3); pos.push(...[i, j, k].map((q, e) => (lo[e] + q + p[e] / n) * CELL)); }
  for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) { const o = at(i, j, k); for (let a = 0; a < 3; a++) { const here = v[o] < 0; if (here === v[o + step[a]] < 0) continue; const U = step[(a + 1) % 3], W = step[(a + 2) % 3], p = [o - U - W, o - W, o, o - U].map(q => cells.get(q)); if (p.some(q => q === undefined)) continue; if (here) p.reverse(); idx.push(p[0], p[1], p[2], p[0], p[2], p[3]); } }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
}
/** Only those triangles whose middle keep() wants. */
export const only = (m, keep) => { const out = [], P = m.pos; for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = [0, 1, 2].map(k => m.idx[t + k] * 3); if (keep((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)) out.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]); } return Uint32Array.from(out); };
/** Fewer triangles, but not one corner of its edge moves: that is where the other half goes on. N: which way every point of m looks. */
export function thin(m, N, idx, simplifier, tris, hands) {
  const [i1, e1] = simplifier.simplifyWithAttributes(idx, m.pos, 3, N, 3, [.3, .3, .3], null, tris * 3, .02, ['LockBorder']), s = tidy(m.pos, i1), nor = new Float32Array(s.pos.length); s.from.forEach((v, i) => { for (let k = 0; k < 3; k++) nor[i * 3 + k] = N[v * 3 + k]; });
  const [i2, e2] = simplifier.simplify(idx, m.pos, 3, hands * 3, .02, ['LockBorder']), h = tidy(m.pos, i2); return { pos: s.pos, nor, idx: s.idx, hit: { pos: h.pos, idx: h.idx }, error: [e1, e2] };
}
/** Joins two lots of rock: { pos, nor, idx, tint, aux, wet, hit, skip }. skip: triangles that only throw shadows, they belong into the other file. */
export function join(R, S, skip = false) {
  const cat = (x, y) => { const o = new Float32Array(x.length + y.length); o.set(x); o.set(y, x.length); return o; }, more = (x, y, n) => { const o = new Uint32Array(x.length + y.length); o.set(x); for (let i = 0; i < y.length; i++) o[x.length + i] = y[i] + n; return o; };
  const a = R.skip || new Uint8Array(R.idx.length / 3), b = new Uint8Array(S.idx.length / 3).fill(skip ? 1 : 0), s = new Uint8Array(a.length + b.length); s.set(a); s.set(b, a.length);
  return { pos: cat(R.pos, S.pos), nor: cat(R.nor, S.nor), idx: more(R.idx, S.idx, R.pos.length / 3), tint: cat(R.tint, S.tint), aux: cat(R.aux, S.aux), wet: cat(R.wet, S.wet), skip: s, hit: skip ? R.hit : { pos: cat(R.hit.pos, S.hit.pos), idx: more(R.hit.idx, S.hit.idx, R.hit.pos.length / 3) } };
}
/** The stone of the Rift at a place, as the map has it: dark slate with pale veins. v: 0 to 1, how pale. */
export const VEINS = [[.07, .012, .020, .032], [.19, .039, .056, .073], [.29, .123, .149, .17], [.41, .31, .337, .324], [.53, .56, .56, .48]];
export const ramp = (L, v) => { if (v <= L[0][0]) return L[0].slice(1); for (let i = 1; i < L.length; i++) if (v < L[i][0]) { const t = (v - L[i - 1][0]) / (L[i][0] - L[i - 1][0]); return [1, 2, 3].map(k => mix(L[i - 1][k], L[i][k], t)); } return L.at(-1).slice(1); };
/** How pale it is there. The map's own pattern is much finer than a triangle: that part the pictures of the stone put in. */
export const pale = (x, y, z) => clamp(.262 + .15 * fbm(x * .19, y * .52, z * .19, 3) + .11 * perlin(x * .55 + 7, y * 1.3, z * .55));
/** Colours of the tunnel: at the pit they are what the ground up there has (first), at the lake those of the Rift. */
export function paintWay(S, first = null, bright = first ? 1.06 : 2.2) { // the stone of the Rift is stored brighter than it is, see ROCK in js/cavelook.js
  const n = S.pos.length / 3, tint = first?.tint || new Float32Array(n * 4), aux = first?.aux || new Float32Array(n * 2), wet = first?.wet || new Float32Array(n);
  for (let i = 0; i < n; i++) { const [x, y, z] = S.pos.subarray(i * 3, i * 3 + 3), k = first ? smooth(-24, -9, beyond(x, z)) * smooth(-94.6, -97, y) : 1, c = ramp(VEINS, pale(x, y, z)), up = S.nor[i * 3 + 1], low = smooth(STILL + 2.2, STILL + .2, y); for (let j = 0; j < 3; j++) tint[i * 4 + j] = mix(tint[i * 4 + j], c[j] * bright, k); if (k > .5) tint[i * 4 + 3] = first ? 0 : .25 /* so that the grain of the stone is the same in both halves */; const g = tube(x, y, z) < .8 ? smooth(.72, .94, up) * .8 : 0; aux[i * 2] = mix(aux[i * 2], g, k); aux[i * 2 + 1] *= 1 - k; wet[i] = mix(wet[i], clamp(.34 + .5 * smooth(.05, .42, perlin(x * .3, y * .06, z * .3 + 40)) + .5 * low), k); } return { tint, aux, wet };
}
/** Mushrooms and crystals that light the way, more and more of them the closer the lake is. far: which half gets them; the light of all of them falls into both. */
export function furnishWay(K, cast, far) {
  const H = helper(K, cast), R = K.R; R.state(7331); const last = LINE.length - 1, at = k => LINE[clamp(Math.round(k * last), 0, last)], side = k => { const a = at(k - .02), b = at(k + .02), l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [-(b[2] - a[2]) / l, (b[0] - a[0]) / l]; };
  /** k: how far along, s: which side (-1 or 1), 0: overhead. */
  const put = (k, s, up, fn) => { const p = at(k), [x, z] = side(k), own = beyond(p[0], p[2]) > 0 === far, o = [p[0], p[1] + up, p[2]], h = s ? cast(o, [x * s, s && up < 1 ? -.55 : 0, z * s], 9) : cast(o, [.1, 1, .05], 9); const st = R.state(); if (h) { if (own) fn(K, h); else { const m = [K.pos, K.nor, K.uv, K.of, K.mats, K.idx, K.cpos, K.cidx].map(a => a.length); fn(K, h); [K.pos, K.nor, K.uv, K.of, K.mats, K.idx, K.cpos, K.cidx].forEach((a, i) => { a.length = m[i]; }); } } R.state(st + 977); };
  const caps = (k, s, n, h, c = C.cyan, power = .5) => put(k, s, .5, (q, w) => q.on(w.p, [w.n[0] * .4, Math.max(.3, w.n[1]) + .6, w.n[2] * .4], R(0, 6.28), t => { shrooms(t, n, h, c, { spread: 1.1, power: 0, glow: 2.6 }); t.lamp(0, h * .9 + .1, 0, beam(c, .3), power, { size: .25, reach: 9, from: .25 }); }));
  const rock = (k, s, up, n, l, c, power = 1) => put(k, s, up, (q, w) => grow(q, w, n, l, l * .15, c, { power, soft: true }));
  caps(.02, 1, 3, .16, C.teal, .45); caps(.10, -1, 4, .18, C.teal, .5); rock(.15, 1, 1.5, 6, .34, [C.blue, C.cyan], .8); caps(.21, 1, 5, .20, C.cyan, .55); caps(.29, -1, 4, .24, C.cyan, .55); rock(.33, 0, 1.4, 6, .42, [C.cyan, C.teal], .8); caps(.38, 1, 6, .22, C.cyan, .6); caps(.45, -1, 5, .22, C.cyan, .55);
  caps(.52, 1, 5, .26, C.ice, .6); rock(.56, -1, 1.6, 7, .5, [C.blue, C.cyan], .9); caps(.61, -1, 8, .30, C.ice, .8); caps(.645, 1, 9, .34, C.cyan, .9); rock(.66, 0, 1.6, 9, .8, [C.cyan, C.blue], 1.1); rock(.67, -1, 1.3, 8, .6, [C.teal, C.cyan], .9); caps(.72, 1, 6, .28, C.ice, 1.1); caps(.79, -1, 7, .30, C.ice, 1.3); rock(.83, 0, 1.6, 7, .5, [C.blue, C.cyan], 1.5); caps(.865, 1, 7, .32, C.ice, 1.3); rock(.90, 0, 1.6, 9, .7, [C.cyan, C.blue], 1.7); caps(.92, -1, 9, .36, C.ice, 1.4); caps(.965, 1, 10, .40, C.cyan, 1.5);
  // and crystals under the roof where the tunnel comes out at the lake, or whoever arrives would stand in the dark: [x, z, how many, how long, colours, power]
  if (far) for (const [x, z, n, l, c, power] of [[-20.5, -101.5, 10, .9, [C.cyan, C.ice], 2.2], [-13.4, -104.4, 9, .8, [C.blue, C.cyan], 1.8], [-14.6, -109.4, 9, .8, [C.ice, C.cyan], 1.8], [-8.2, -101.2, 13, 1.6, [C.cyan, C.blue], 1.6], [-1.4, -100.6, 11, 1.4, [C.teal, C.cyan], 1.6], [-9.8, -109.4, 9, .8, [C.cyan, C.blue], 1.8]]) { const h = cast([x, STILL + .6, z], [.06, 1, .04], 16); if (h) { const st = R.state(); grow(K, h, n, l, l * .15, c, { power, soft: true }); R.state(st + 977); } else console.log('no roof over', x, z); }
  if (far) for (const [x, y, z, c, power] of [[-18, 5, -99.4, C.ice, 3], [-10, 5.5, -100.6, C.cyan, 4], [-2, 5.5, -100.6, C.blue, 4], [-24, 4, -100, C.teal, 3], [-15.2, 2.4, -105.6, C.cyan, 2], [-9, 2.6, -107, C.blue, 2]]) K.lamp(x, STILL + y, z, beam(c, .35), power, { size: .7, reach: 21, from: .7 }); // and what those crystals would not reach
  return H;
}
