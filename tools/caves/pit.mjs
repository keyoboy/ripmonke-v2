// Digs the big pit next to the flying saucer, into rock that is already finished: nothing further away changes by it. The floor around it is taken
// out, and a new piece of rock goes there that lies a little higher and sinks into the old floor at its edge. Where the pit is, is in js/abyssplan.js.
import { PIT, BOULDER, winding } from '../../js/abyssplan.js'; import { tidy, normals } from './mesh.mjs'; import { paint } from './rock.mjs'; import { perlin, fbm, facets, clamp, mix, smooth, smin, smax } from './noise.mjs'; import { lerpList } from './shapes.mjs';
import { helper, grow } from './fill.mjs'; import { hex } from './kit.mjs'; import { C, M, beam, bracket, lantern, bones, hat } from './things.mjs';
const TAU = Math.PI * 2, { path } = PIT, LEVEL = 3 /* from here on the floor is what it was */, CELL = .17, LIFT = .045, off = (x, z) => Math.hypot(x - PIT.x, z - PIT.z);
/** The hollow at the foot of the wall that the boulder drops into: the ball it is cut with, a little bigger than the boulder. */
const BED = { x: PIT.x + BOULDER.to[0] * BOULDER.far, y: PIT.y + BOULDER.r + .16, z: PIT.z + BOULDER.to[1] * BOULDER.far, r: BOULDER.r + .16, wide: 2.35 };
const bowl = (x, z) => { const d = Math.hypot(x - BED.x, z - BED.z); return d < BED.r - .02 ? BED.y - Math.sqrt(BED.r ** 2 - d * d) - .10 * smooth(.25, .9, d) * (.5 + .5 * facets(x * 1.1, 7, z * 1.1)) - .03 * (.5 + .5 * perlin(x * 2.6, 3, z * 2.6)) : 99; };
/** How wide it is, at every height. */
const WALL = [[PIT.y + .6, PIT.r], [PIT.y - .42, PIT.r], [PIT.y - 1.5, PIT.wide], [PIT.low, PIT.wide + .15]];

/** Above zero in the rock, below zero in the open. floor(x, z): how high the ground around it is. */
function shape(floor) {
  return (x, y, z) => {
    const r = off(x, z), g = floor(x, z) - y; if (r > 4.2) return g; const down = PIT.y - y, calm = smooth(.1, 1.8, down), n = calm * (.36 * fbm(x * .55, y * .5, z * .55, 3) + .20 * facets(x * .95, y * .9, z * .95) + .05 * perlin(x * 2.4, y * 2.4, z * 2.4)) + .025 * perlin(x * 2.1, y * 2.1, z * 2.1);
    const a = Math.atan2(z - PIT.z, x - PIT.x); let d = r - lerpList(WALL, y) + n + .11 * perlin(Math.cos(a) * 1.9 + 3, y * .5, Math.sin(a) * 1.9) + .05 * perlin(Math.cos(a) * 5, y * 1.6 + 9, Math.sin(a) * 5); const low = PIT.low + .16 * perlin(x * .7, 3, z * .7) + .06 * perlin(x * 1.9, 8, z * 1.9);
    // the ledge: from the bottom it winds up the wall, and ends as a step just under the rim
    const end = .95; let u = (a - path.from) % TAU; if (u < 0) u += TAU; for (; u < path.turns * TAU + end + .4; u += TAU) {
      const k = u / (path.turns * TAU), top = winding(Math.min(1, k))[1] + .05 * perlin(x * 1.3, y * .3, z * 1.3), past = u - path.turns * TAU, rin = mix(2.05, 1.42, smooth(.88, .99, k)) + 1.0 * smooth(.30, end, past + .12 * perlin(x * 2.3, y * 2, z * 2.3)) + .12 * perlin(Math.cos(a) * 2.3 + k * 9, 4, Math.sin(a) * 2.3), thick = (k < .12 ? 3 : .42) + 1.1 * smooth(rin, rin + 1.1, r) + .16 * facets(x * 1.3, y * 1.2, z * 1.3), stop = (path.turns * TAU + end - u) * r * .8;
      d = smax(d, Math.min(smin(r - rin, top - y, .18), y - top + thick, stop), .16);
    }
    return smin(g, smax(d, low - y, .5), .26);
  };
}
/** A skin of triangles over f = 0, inside a box: like mesh.mjs, but small enough to be done at once. */
function skin(f, lo, hi) {
  const N = lo.map((v, i) => Math.ceil((hi[i] - v) / CELL) + 1), at = (i, j, k) => i + N[0] * (j + N[1] * k), v = new Float32Array(N[0] * N[1] * N[2]), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], cells = new Map(), pos = [], idx = [], step = [1, N[0], N[0] * N[1]];
  for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) v[at(i, j, k)] = f(lo[0] + i * CELL, lo[1] + j * CELL, lo[2] + k * CELL);
  for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) { const o = at(i, j, k), c = [...Array(8).keys()].map(q => v[o + (q & 1) + (q >> 1 & 1) * step[1] + (q >> 2) * step[2]]), s = c.filter(x => x < 0).length; if (!s || s === 8) continue; const p = [0, 0, 0]; let n = 0; for (const [a, b] of E) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); for (let e = 0; e < 3; e++) p[e] += (a >> e & 1) + ((b >> e & 1) - (a >> e & 1)) * t; n++; } cells.set(o, pos.length / 3); pos.push(...[i, j, k].map((q, e) => lo[e] + (q + p[e] / n) * CELL)); }
  for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) { const o = at(i, j, k); for (let a = 0; a < 3; a++) { const here = v[o] < 0; if (here === v[o + step[a]] < 0) continue; const U = step[(a + 1) % 3], W = step[(a + 2) % 3], p = [o - U - W, o - W, o, o - U].map(q => cells.get(q)); if (p.some(q => q === undefined)) continue; if (here) p.reverse(); idx.push(p[0], p[1], p[2], p[0], p[2], p[3]); } }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
}
/** Takes out of the rock what the pit is in, and puts the new piece there. cast(o, d, far): the first rock on the way. Gives the rock with the pit in it. */
export function dig(R, cast, simplifier, lap = () => {}) {
  const flat = [0, 1].map(() => new Set()), touches = (P, a, b, c) => { // does a triangle of the floor reach into one of the two circles in which it is not what it was?
    const into = (cx, cz, far, high) => { const q = [a, b, c].map(i => [P[i * 3] - cx, P[i * 3 + 1], P[i * 3 + 2] - cz]); if (Math.max(...q.map(p => p[1])) > PIT.y + high || Math.min(...q.map(p => p[1])) < PIT.y - 2.4) return false; if (q.some(p => Math.hypot(p[0], p[2]) < far)) return true; let inside = 0; for (let i = 0; i < 3; i++) { const [X, , Z] = q[i], [x, , z] = q[(i + 1) % 3], dx = x - X, dz = z - Z, t = clamp(-(X * dx + Z * dz) / (dx * dx + dz * dz || 1)); if (Math.hypot(X + dx * t, Z + dz * t) < far) return true; inside += Math.sign(X * z - Z * x); } return Math.abs(inside) === 3; };
    return into(PIT.x, PIT.z, LEVEL, 2.4) || into(BED.x, BED.z, BED.wide, 4); };
  let reach = new Float32Array(48).fill(LEVEL); const cut = (P, I) => { const keep = []; let n = 0; for (let t = 0; t < I.length; t += 3) { const T = [I[t], I[t + 1], I[t + 2]]; if (!touches(P, ...T)) { keep.push(...T); continue; } n++; for (let i = 0; i < 3; i++) for (let s = 0; s < 12; s++) { const [a, b] = [T[i] * 3, T[(i + 1) % 3] * 3], x = mix(P[a], P[b], s / 12) - PIT.x, z = mix(P[a + 2], P[b + 2], s / 12) - PIT.z, q = Math.floor((Math.atan2(z, x) / TAU + 1) * 48) % 48; reach[q] = Math.max(reach[q], Math.hypot(x, z)); } } return [Uint32Array.from(keep), n]; };
  const [seen, a] = cut(R.pos, R.idx), [held, b] = cut(R.hit.pos, R.hit.idx); reach = reach.map((v, i) => Math.max(v, reach[(i + 1) % 48], reach[(i + 47) % 48])); const edge = (x, z) => { const u = ((Math.atan2(z - PIT.z, x - PIT.x) / TAU + 1) * 48 - .5) % 48, i = Math.floor(u); return mix(reach[i], reach[(i + 1) % 48], u - i) + .15; };
  lap(`pit: ${a} triangles out (${b} for the hands), at most ${Math.max(...reach).toFixed(1)} m away`);
  // how high the ground was, every 20 cm, a little smoothed
  const G = 100, S = .2, H = new Float32Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i - G / 2) * S, z = (j - G / 2) * S, up = x * BOULDER.to[0] + z * BOULDER.to[1] > .6 * Math.hypot(x, z) ? 4.4 : 2.2, h = cast([PIT.x + x, PIT.y + up, PIT.z + z], [0, -1, 0], 10); H[j * G + i] = h ? h.p[1] : PIT.y + up; }
  const was = (x, z) => { const u = clamp((x - PIT.x) / S + G / 2, 0, G - 1.001), w = clamp((z - PIT.z) / S + G / 2, 0, G - 1.001), i = Math.floor(u), j = Math.floor(w); return mix(mix(H[j * G + i], H[j * G + i + 1], u - i), mix(H[(j + 1) * G + i], H[(j + 1) * G + i + 1], u - i), w - j); };
  const floor = (x, z) => { const r = off(x, z), e = edge(x, z); return smin(mix(PIT.y + .03 * perlin(x * 1.7, 5, z * 1.7), was(x, z), smooth(2.15, LEVEL, r)), bowl(x, z), .16) + LIFT - .5 * smooth(e, e + .8, r); }, box = [Math.cos, Math.sin].map(f => [...reach].map((v, i) => f((i + .5) / 48 * TAU) * (v + .9))), m = skin(shape(floor), [PIT.x + Math.min(...box[0]), PIT.low - .7, PIT.z + Math.min(...box[1])], [PIT.x + Math.max(...box[0]), PIT.y + 4.2, PIT.z + Math.max(...box[1])]);
  // what lies under the old floor is not needed
  const out = []; for (let t = 0; t < m.idx.length; t += 3) if ([0, 1, 2].some(i => { const v = m.idx[t + i] * 3; return off(m.pos[v], m.pos[v + 2]) < edge(m.pos[v], m.pos[v + 2]) + .45; })) out.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]); const w = tidy(m.pos, Uint32Array.from(out)), N = normals(w.pos, w.idx);
  const [i1, e1] = simplifier.simplifyWithAttributes(w.idx, w.pos, 3, N, 3, [.3, .3, .3], null, 7400 * 3, .02), s = tidy(w.pos, i1), n = normals(s.pos, s.idx), [i2, e2] = simplifier.simplify(w.idx, w.pos, 3, 3600 * 3, .02), h = tidy(w.pos, i2), p = paint(s.pos, n); for (let i = 0; i < p.wet.length; i++) p.aux[i * 2] = Math.max(p.aux[i * 2], smooth(.62, .9, n[i * 3 + 1]));
  lap(`     ${s.idx.length / 3} new ones, error ${e1.toFixed(4)}, ${h.idx.length / 3} for the hands, error ${e2.toFixed(4)}`);
  const join = (x, y) => { const o = new x.constructor(x.length + y.length); o.set(x); o.set(y, x.length); return o; }, k = R.pos.length / 3, o = tidy(R.hit.pos, held), hp = o.pos.length / 3;
  return { pos: join(R.pos, s.pos), nor: join(R.nor, n), idx: join(seen, s.idx.map(v => v + k)), tint: join(R.tint, p.tint), aux: join(R.aux, p.aux), wet: join(R.wet, p.wet), hit: { pos: join(o.pos, h.pos), idx: join(o.idx, h.idx.map(v => v + hp)) } };
}
/** Light and life in there. cast has to know the new rock already. */
export function furnish(K, cast) {
  const H = helper(K, cast), R = K.R, X = PIT.x, Z = PIT.z; R.state(4242);
  for (const [k, p] of [[.10, 3], [.34, 3.4], [.58, 3.6], [.80, 3.6]]) { const [x, y, z] = winding(k, 1), a = Math.atan2(z - Z, x - X); H.wall([X, y + 1.05, Z], [Math.cos(a), 0, Math.sin(a)], q => bracket(q, { power: p, reach: 12 })); }
  for (const [y, a, n, l, c] of [[-93.6, 3.6, 8, .75, [C.blue, C.cyan]], [-95.4, .2, 7, .6, [C.violet, C.blue]], [-97.0, 2.2, 9, .9, [C.cyan, C.teal]], [-98.9, 5.0, 8, .8, [C.teal, C.cyan]], [-100.6, 1.0, 8, .8, [C.cyan, C.blue]], [-101.4, 3.2, 9, 1.0, [C.teal, C.green]]]) { const h = cast([X, y, Z], [Math.cos(a), 0, Math.sin(a)]); if (h) grow(K, h, n, l, l * .15, c, { power: 1.1, soft: true }); }
  for (const [x, z, t] of [[2.95, 1.75, .4], [2.75, -2.05, 2]]) H.stand(X + x, Z + z, PIT.y + 1.2, t, k => lantern(k, { power: 3, reach: 9 })); // people have stood in front of that boulder before
  // at the bottom: a cold glow, stones that fell down, and somebody who fell down with them
  const low = (x, z) => H.floor(X + x, Z + z, PIT.low + 1.4); for (const [x, z, n, l, c] of [[.9, -.7, 9, 1.0, [C.cyan, C.blue]], [-1.1, .6, 7, .6, [C.teal, C.cyan]]]) grow(K, { p: [X + x, low(x, z), Z + z], n: [.05, 1, .05] }, n, l, l * .13, c, { glow: 1.3, power: .9, spread: .9 });
  for (let i = 0; i < 16; i++) { const a = R(0, TAU), d = Math.sqrt(R(.02, 1)) * 1.9, x = Math.cos(a) * d, z = Math.sin(a) * d; K.lump(R(.07, .24), X + x, low(x, z) + .02, Z + z, M.rock, { s: [1, .75, 1] }); }
  K.at([X + .3, low(.3, 1.1), Z + 1.1], 2.2, k => { bones(k, 8); k.at([.45, 0, .15], .8, q => hat(q)); k.at([-.5, 0, .1], 0, q => lantern(q, { power: 3, reach: 9 })); }); K.lamp(X, PIT.low + 2.2, Z, beam(C.cyan, .2), 1.6, { size: .6, reach: 12, from: 0 });
}
