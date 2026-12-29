// Follows straight lines through a heap of triangles, fast. build() sorts them into boxes inside boxes, Rays walks through those.
import { shared } from './crew.mjs';
/** pos, idx: the triangles. Everything it returns lies in shared memory, so the helpers can use it too. */
export function build(pos, idx) {
  const n = idx.length / 3, order = Uint32Array.from({ length: n }, (_, i) => i), cen = new Float32Array(n * 3), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const a = pos[idx[t * 3] * 3 + k], b = pos[idx[t * 3 + 1] * 3 + k], c = pos[idx[t * 3 + 2] * 3 + k]; lo[t * 3 + k] = Math.min(a, b, c); hi[t * 3 + k] = Math.max(a, b, c); cen[t * 3 + k] = (a + b + c) / 3; }
  const box = shared(Float32Array, n * 12), kid = shared(Int32Array, n * 4); let used = 1; const BINS = 14, todo = [[0, 0, n]], cnt = new Uint32Array(BINS), bb = new Float32Array(BINS * 6), right = new Float32Array(BINS);
  const area = (a, o) => { const x = a[o + 3] - a[o], y = a[o + 4] - a[o + 1], z = a[o + 5] - a[o + 2]; return x < 0 ? 0 : x * y + y * z + z * x; };
  while (todo.length) {
    const [node, from, to] = todo.pop(), o = node * 6, cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9]; for (let k = 0; k < 3; k++) { box[o + k] = 1e9; box[o + 3 + k] = -1e9; }
    for (let i = from; i < to; i++) { const t = order[i] * 3; for (let k = 0; k < 3; k++) { if (lo[t + k] < box[o + k]) box[o + k] = lo[t + k]; if (hi[t + k] > box[o + 3 + k]) box[o + 3 + k] = hi[t + k]; if (cen[t + k] < cl[k]) cl[k] = cen[t + k]; if (cen[t + k] > ch[k]) ch[k] = cen[t + k]; } }
    const many = to - from; let best = 1e30, axis = -1, cut = 0;
    if (many > 3) for (let k = 0; k < 3; k++) {
      const w = ch[k] - cl[k]; if (w < 1e-5) continue; cnt.fill(0); for (let b = 0; b < BINS; b++) for (let j = 0; j < 3; j++) { bb[b * 6 + j] = 1e9; bb[b * 6 + 3 + j] = -1e9; }
      for (let i = from; i < to; i++) { const t = order[i] * 3, b = Math.min(BINS - 1, Math.floor((cen[t + k] - cl[k]) / w * BINS)) * 6; cnt[b / 6]++; for (let j = 0; j < 3; j++) { if (lo[t + j] < bb[b + j]) bb[b + j] = lo[t + j]; if (hi[t + j] > bb[b + 3 + j]) bb[b + 3 + j] = hi[t + j]; } }
      const r = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], grow = b => { for (let j = 0; j < 3; j++) { r[j] = Math.min(r[j], bb[b * 6 + j]); r[3 + j] = Math.max(r[3 + j], bb[b * 6 + 3 + j]); } }; let c = 0; for (let b = BINS - 1; b > 0; b--) { grow(b); c += cnt[b]; right[b] = c * area(r, 0); }
      for (let j = 0; j < 3; j++) { r[j] = 1e9; r[3 + j] = -1e9; } c = 0; for (let b = 0; b < BINS - 1; b++) { grow(b); c += cnt[b]; const cost = c * area(r, 0) + right[b + 1]; if (c && c < many && cost < best) { best = cost; axis = k; cut = cl[k] + w * (b + 1) / BINS; } }
    }
    if (axis < 0 || (many < 7 && best > many * area(box, o))) { if (many <= 8 || axis < 0) { kid[node * 2] = from; kid[node * 2 + 1] = many; continue; } }
    let i = from, j = to - 1; while (i <= j) { if (cen[order[i] * 3 + axis] < cut) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t; } } if (i === from || i === to) i = (from + to) >> 1;
    const l = used; used += 2; kid[node * 2] = l; kid[node * 2 + 1] = 0; todo.push([l, from, i], [l + 1, i, to]);
  }
  const tri = shared(Float32Array, n * 9), id = shared(Uint32Array, n); for (let i = 0; i < n; i++) { const t = order[i]; id[i] = t; const [a, b, c] = [0, 1, 2].map(k => idx[t * 3 + k] * 3); for (let k = 0; k < 3; k++) { tri[i * 9 + k] = pos[a + k]; tri[i * 9 + 3 + k] = pos[b + k] - pos[a + k]; tri[i * 9 + 6 + k] = pos[c + k] - pos[a + k]; } }
  return { box: box.slice(0, 0).length === 0 ? box : box, kid, tri, id };
}
export class Rays {
  constructor({ box, kid, tri, id }) { Object.assign(this, { box, kid, tri, id }); this.stack = new Int32Array(96); this.t = 0; this.hit = -1; this.u = 0; this.v = 0; this.back = false; }
  /** The first thing on the way from o along d, no further than `far`. any: whether there is something at all. Fills in t, hit (which triangle), u, v and back (seen from behind). */
  cast(ox, oy, oz, dx, dy, dz, far, any) {
    const { box, kid, tri, stack } = this, ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let sp = 0, best = far, hit = -1, U = 0, W = 0, back = false; stack[sp++] = 0;
    const enter = b => { const x1 = (box[b] - ox) * ix, x2 = (box[b + 3] - ox) * ix, y1 = (box[b + 1] - oy) * iy, y2 = (box[b + 4] - oy) * iy, z1 = (box[b + 2] - oz) * iz, z2 = (box[b + 5] - oz) * iz; let a = x1 < x2 ? x1 : x2, e = x1 < x2 ? x2 : x1; const y = y1 < y2 ? y1 : y2, Y = y1 < y2 ? y2 : y1, z = z1 < z2 ? z1 : z2, Z = z1 < z2 ? z2 : z1; if (y > a) a = y; if (z > a) a = z; if (Y < e) e = Y; if (Z < e) e = Z; return e >= 0 && a <= e && a < best ? (a < 0 ? 0 : a) : 1e30; };
    while (sp) {
      const n = stack[--sp], c = kid[n * 2 + 1], f = kid[n * 2];
      if (c) for (let i = f; i < f + c; i++) {
        const o = i * 9, ax = tri[o + 3], ay = tri[o + 4], az = tri[o + 5], bx = tri[o + 6], by = tri[o + 7], bz = tri[o + 8], px = dy * bz - dz * by, py = dz * bx - dx * bz, pz = dx * by - dy * bx, det = ax * px + ay * py + az * pz; if (det > -1e-12 && det < 1e-12) continue;
        const inv = 1 / det, tx = ox - tri[o], ty = oy - tri[o + 1], tz = oz - tri[o + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue; const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
        const t = (bx * qx + by * qy + bz * qz) * inv; if (t > 1e-4 && t < best) { if (any) return true; best = t; hit = i; U = u; W = v; back = det < 0; }
      } else { const a = enter(f * 6), b = enter(f * 6 + 6); if (a < b) { if (b < best) stack[sp++] = f + 1; if (a < best) stack[sp++] = f; } else { if (a < best) stack[sp++] = f; if (b < best) stack[sp++] = f + 1; } }
    }
    if (any) return false; this.t = best; this.hit = hit < 0 ? -1 : this.id[hit]; this.u = U; this.v = W; this.back = back; return hit >= 0;
  }
}
