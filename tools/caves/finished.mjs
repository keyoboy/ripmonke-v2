// Reads a finished map out of assets/ again: every triangle you see and every one that is solid, ready to follow lines through. For the tests, and for tools that look for places on it.
import { gunzipSync } from 'node:zlib'; import { readFileSync } from 'node:fs';
import { unpack, walls, LAYOUT, GRID } from '../../js/cavefile.js'; import { build, Rays } from './rays.mjs';
/** Gives { head, pos, idx, kind: 0 rock or 1 a thing, for every triangle you see; cpos, cidx: what is solid; see, hold: lines through the two; where: which place each cell is, 0: rock }. */
export function finished(name) {
  let F; for (const r of unpack(new Uint8Array(gunzipSync(readFileSync(new URL('../../assets/' + name, import.meta.url)))))) F = r; const { head, lists } = F, P = [], I = [], kind = [], cp = [], ci = []; let i = 0; const hold = (p, J) => { const b = cp.length / 3; for (const v of p) cp.push(v); for (const v of J) ci.push(v + b); };
  for (const c of head.chunks) { for (const k of ['rock', 'prop', 'pane']) if (c[k]) { const pos = lists[i]; i += LAYOUT.length + (k === 'rock' ? 0 : 1); const J = lists[i++], b = P.length / 3; if (k === 'pane') continue; for (let v = 0; v < pos.length / 4; v++) for (let q = 0; q < 3; q++) P.push(c[k][q] + pos[v * 4 + q] / GRID); for (const v of J) I.push(v + b); for (let t = 0; t < J.length / 3; t++) kind.push(k === 'rock' ? 0 : 1); if (k === 'rock' && c.touch) for (const [p, L] of walls(c.rock, pos, J)) hold(p, L); }
    if (c.hit) { const q = lists[i++], J = lists[i++]; hold(Array.from(q, (v, k) => v / 512 + c.hit[k % 3]), J); } }
  const pos = Float32Array.from(P), idx = Uint32Array.from(I), cpos = Float32Array.from(cp), cidx = Uint32Array.from(ci); return { head, pos, idx, kind, cpos, cidx, where: lists[i + Object.keys(head.movers || {}).length * (LAYOUT.length + 2)], see: new Rays(build(pos, idx)), hold: new Rays(build(cpos, cidx)) };
}
/** n directions, evenly all around. */
export const dirs = n => Array.from({ length: n }, (_, i) => { const y = 1 - (i + .5) * 2 / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
/** Somewhere on triangle t: the place, which way it looks and how big the triangle is. rnd(): 0 to 1. */
export function onFace(P, I, t, rnd) { const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(q => P[I[t * 3 + k] * 3 + q])), u = b.map((v, k) => v - a[k]), v = c.map((x, k) => x - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); let x = rnd(), y = rnd(); if (x + y > 1) { x = 1 - x; y = 1 - y; } return { p: a.map((q, k) => q + u[k] * x + v[k] * y), n: n.map(q => q / (l || 1)), area: l / 2 }; }
/**
 * Fills the open space with cubes, from `start` on, wherever nothing solid is between the middles of two of them. fits(p): how far to go at all. A cube that looks at the backs of the rock, or at nothing,
 * from all sides is behind the wall: it is not filled, and the step that leads there is a gap. Gives { been: the middles of the cubes by their key, gaps: [from, to], key }.
 */
export function flood(L, start, size, fits) {
  const D = dirs(14), c0 = start.map(v => Math.floor(v / size)), mid = c => c.map(v => (v + .5) * size), key = c => ((c[0] + 1024) * 2048 + c[1] + 1024) * 2048 + c[2] + 1024, been = new Map([[key(c0), mid(c0)]]), bad = new Set(), gaps = [], todo = [c0], out = p => { let n = 0; for (const d of D) { if (!L.see.cast(...p, ...d, 160, false)) n++; else if (L.see.back && !L.kind[L.see.hit]) n++; } return n > 4; };
  while (todo.length) { const c = todo.pop(), o = mid(c); for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const e = c.map((v, k) => v + d[k]), k = key(e); if (been.has(k)) continue; const m = mid(e); if (!fits(m) || L.hold.cast(...o, ...d, size, true)) continue; if (bad.has(k) || out(m)) { bad.add(k); gaps.push([o, m]); continue; } been.set(k, m); todo.push(e); } }
  return { been, gaps, key: p => key(p.map(v => Math.floor(v / size))) };
}
