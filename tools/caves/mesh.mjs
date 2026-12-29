// Finds the surface between rock and air and lays a skin of triangles over it.
import { workerData, parentPort, isMainThread } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import { field, plain, near, BOUNDS } from './world.mjs'; import { crew, shared } from './crew.mjs';
const N = 8, M = N + 1, M3 = M ** 3; // cells along a block, and points

if (!isMainThread && workerData?.skin) {
  const { at, vals, cell, dims } = workerData;
  parentPort.on('message', ([from, to]) => {
    for (let b = from; b < to; b++) {
      const id = at[b], X = id % dims[0], Y = Math.floor(id / dims[0]) % dims[1], Z = Math.floor(id / dims[0] / dims[1]), o = [X, Y, Z].map((v, i) => BOUNDS.lo[i] + v * N * cell), L = near(o, o.map(v => v + N * cell));
      for (let k = 0, q = b * M3; k < M; k++) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++, q++) vals[q] = field(o[0] + i * cell, o[1] + j * cell, o[2] + k * cell, L);
    } parentPort.postMessage(to - from);
  });
}
/** The whole surface: { pos, idx }. cell: how fine, in metres. */
export async function skin(cell) {
  const size = N * cell, dims = BOUNDS.lo.map((v, i) => Math.ceil((BOUNDS.hi[i] - v) / size)), far = size * .87 + 2.6, on = [];
  for (let z = 0; z < dims[2]; z++) for (let y = 0; y < dims[1]; y++) for (let x = 0; x < dims[0]; x++) { const o = [x, y, z].map((v, i) => BOUNDS.lo[i] + v * size), L = near(o, o.map(v => v + size)); if (L[0].length && Math.abs(plain(...o.map(v => v + size / 2), L)) < far) on.push(x + dims[0] * (y + dims[1] * z)); }
  const at = shared(Uint32Array, on.length), vals = shared(Float32Array, on.length * M3); at.set(on); const jobs = []; for (let i = 0; i < on.length; i += 64) jobs.push([i, Math.min(on.length, i + 64)]);
  await crew(fileURLToPath(import.meta.url), { skin: true, at, vals, cell, dims }, jobs);
  const W = dims[0] * N, H = dims[1] * N, key = (x, y, z) => x + W * (y + H * z), cells = new Map(), pos = [], idx = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float64Array(8);
  const origin = b => { const id = at[b]; return [id % dims[0] * N, Math.floor(id / dims[0]) % dims[1] * N, Math.floor(id / dims[0] / dims[1]) * N]; };
  for (let b = 0; b < on.length; b++) {
    const q = b * M3, [X, Y, Z] = origin(b); let lo = 9, hi = -9; for (let i = q; i < q + M3; i++) { if (vals[i] < lo) lo = vals[i]; if (vals[i] > hi) hi = vals[i]; } if (lo >= 0 || hi < 0) continue;
    for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = q + i + M * (j + M * k); let s = 0; for (let c = 0; c < 8; c++) { v[c] = vals[o + (c & 1) + M * (((c >> 1) & 1) + M * (c >> 2))]; if (v[c] < 0) s |= 1 << c; } if (!s || s === 255) continue;
      let x = 0, y = 0, z = 0, n = 0; for (const [a, c] of E) { if ((v[a] < 0) === (v[c] < 0)) continue; const t = v[a] / (v[a] - v[c]); x += (a & 1) + ((c & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((c >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((c >> 2) - (a >> 2)) * t; n++; }
      cells.set(key(X + i, Y + j, Z + k), pos.length / 3); pos.push(BOUNDS.lo[0] + (X + i + x / n) * cell, BOUNDS.lo[1] + (Y + j + y / n) * cell, BOUNDS.lo[2] + (Z + k + z / n) * cell);
    }
  }
  let torn = 0; const step = [1, M, M * M];
  for (let b = 0; b < on.length; b++) {
    const q = b * M3, O = origin(b);
    for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = q + i + M * (j + M * k), here = vals[o] < 0;
      for (let a = 0; a < 3; a++) {
        if (here === vals[o + step[a]] < 0) continue; const c = [O[0] + i, O[1] + j, O[2] + k], u = (a + 1) % 3, w = (a + 2) % 3, get = (s, t) => { const d = c.slice(); d[u] -= s; d[w] -= t; return cells.get(key(...d)); }, p = [get(1, 1), get(0, 1), get(0, 0), get(1, 0)];
        if (p.some(x => x === undefined)) { torn++; continue; } if (here) p.reverse();
        const D = (a, b) => (pos[a * 3] - pos[b * 3]) ** 2 + (pos[a * 3 + 1] - pos[b * 3 + 1]) ** 2 + (pos[a * 3 + 2] - pos[b * 3 + 2]) ** 2; if (D(p[0], p[2]) < D(p[1], p[3])) idx.push(p[0], p[1], p[2], p[0], p[2], p[3]); else idx.push(p[0], p[1], p[3], p[1], p[2], p[3]);
      }
    }
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx), blocks: on.length, torn };
}
/** Leaves out loose pieces: bubbles in the rock that nobody can see, and crumbs hanging in the air. */
export function whole({ pos, idx }, least = 4000) {
  const up = Uint32Array.from({ length: pos.length / 3 }, (_, i) => i), root = i => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }; for (let t = 0; t < idx.length; t += 3) { const a = root(idx[t]), b = root(idx[t + 1]), c = root(idx[t + 2]); up[b] = a; up[c] = a; }
  const many = new Map(); for (let t = 0; t < idx.length; t += 3) { const r = root(idx[t]); many.set(r, (many.get(r) || 0) + 1); } const keep = []; for (let t = 0; t < idx.length; t += 3) if (many.get(root(idx[t])) >= least) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  return { ...tidy(pos, new Uint32Array(keep)), pieces: [...many.values()].sort((a, b) => b - a).slice(0, 8) };
}
/** Drops points that no triangle uses. from: which old point each new one was. */
export function tidy(pos, idx) { const map = new Int32Array(pos.length / 3).fill(-1), from = []; const out = idx.map(v => { if (map[v] < 0) { map[v] = from.length; from.push(v); } return map[v]; }); const p = new Float32Array(from.length * 3); from.forEach((v, i) => { for (let k = 0; k < 3; k++) p[i * 3 + k] = pos[v * 3 + k]; }); return { pos: p, idx: out, from: Uint32Array.from(from) }; }
export function normals(pos, idx) {
  const n = new Float32Array(pos.length); for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; } }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return n;
}
