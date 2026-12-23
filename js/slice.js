// Cuts an indexed or plain triangle soup with a plane. Pure data, no rendering.
// geo: {pos, nor, uv, col, idx}  plane: n·p = d  (n must be unit length)
const EPS = 1e-6;

function makeSide() { return { pos: [], nor: [], uv: [], col: [], idx: [], map: new Map() }; }

function pack(s) {
  if (!s.idx.length) return null;
  return {
    pos: new Float32Array(s.pos), nor: new Float32Array(s.nor), uv: new Float32Array(s.uv),
    col: new Uint8Array(s.col), idx: new Uint32Array(s.idx),
  };
}

/** Returns {pos, neg, cap} where pos is the n side, neg the other and cap is a list of
 *  closed cross-section outlines [[a,b],...] in 3D; or null when the plane misses. */
export function clipGeometry(geo, n, d) {
  const { pos, nor, uv, col, idx } = geo;
  const nv = pos.length / 3;
  const dist = new Float32Array(nv);
  let any = 0, all = 0;
  for (let i = 0; i < nv; i++) {
    let v = n[0] * pos[i * 3] + n[1] * pos[i * 3 + 1] + n[2] * pos[i * 3 + 2] - d;
    if (Math.abs(v) < EPS) v = EPS;
    dist[i] = v;
    if (v > 0) any++; else all++;
  }
  if (!any || !all) return null;
  const P = makeSide(), N = makeSide(), segs = [];

  const vert = (s, i) => {
    let k = s.map.get(i);
    if (k === undefined) {
      k = s.pos.length / 3; s.map.set(i, k);
      s.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      s.nor.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
      s.uv.push(uv[i * 2], uv[i * 2 + 1]);
      s.col.push(col[i * 4], col[i * 4 + 1], col[i * 4 + 2], 255);
    }
    return k;
  };
  const mid = (s, a, b) => {
    const lo = Math.min(a, b), hi = Math.max(a, b), key = -(lo * nv + hi) - 1;
    let k = s.map.get(key);
    if (k === undefined) {
      k = s.pos.length / 3; s.map.set(key, k);
      const t = dist[lo] / (dist[lo] - dist[hi]);
      const L = (A, w, j) => A[lo * w + j] + (A[hi * w + j] - A[lo * w + j]) * t;
      s.pos.push(L(pos, 3, 0), L(pos, 3, 1), L(pos, 3, 2));
      s.nor.push(L(nor, 3, 0), L(nor, 3, 1), L(nor, 3, 2));
      s.uv.push(L(uv, 2, 0), L(uv, 2, 1));
      s.col.push(L(col, 4, 0), L(col, 4, 1), L(col, 4, 2), 255);
    }
    return k;
  };

  for (let f = 0; f < idx.length; f += 3) {
    const t = [idx[f], idx[f + 1], idx[f + 2]];
    const s = t.map(i => dist[i] > 0);
    if (s[0] === s[1] && s[1] === s[2]) {
      const side = s[0] ? P : N;
      side.idx.push(vert(side, t[0]), vert(side, t[1]), vert(side, t[2]));
      continue;
    }
    const lone = s[0] === s[1] ? 2 : s[0] === s[2] ? 1 : 0;
    const a = t[lone], b = t[(lone + 1) % 3], c = t[(lone + 2) % 3];
    const A = s[lone] ? P : N, B = s[lone] ? N : P;
    A.idx.push(vert(A, a), mid(A, a, b), mid(A, a, c));
    const m1 = mid(B, a, b), m2 = mid(B, a, c), vb = vert(B, b), vc = vert(B, c);
    B.idx.push(m1, vb, vc, m1, vc, m2);
    segs.push([B.pos.slice(m1 * 3, m1 * 3 + 3), B.pos.slice(m2 * 3, m2 * 3 + 3)]);
  }
  return { pos: pack(P), neg: pack(N), cap: loops(segs) };
}

/** Groups loose cut segments into connected outlines. */
export function loops(segs) {
  const key = p => Math.round(p[0] * 2e4) + ',' + Math.round(p[1] * 2e4) + ',' + Math.round(p[2] * 2e4);
  const parent = new Map();
  const find = k => { while (parent.get(k) !== k) { parent.set(k, parent.get(parent.get(k))); k = parent.get(k); } return k; };
  for (const [a, b] of segs) {
    const x = key(a), y = key(b);
    if (!parent.has(x)) parent.set(x, x);
    if (!parent.has(y)) parent.set(y, y);
    parent.set(find(x), find(y));
  }
  const out = new Map();
  for (const s of segs) {
    const r = find(key(s[0]));
    if (!out.has(r)) out.set(r, []);
    out.get(r).push(s);
  }
  return [...out.values()];
}

/** Fills cut outlines with triangles facing `n`. color(p) -> [r,g,b] 0..255. lift moves the cap along n. */
export function capGeometry(outlines, n, lift, color) {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const put = (p, t) => {
    pos.push(p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift);
    nor.push(n[0], n[1], n[2]); uv.push(0, 0);
    const c = color(p, t); col.push(c[0], c[1], c[2], 255);
    return pos.length / 3 - 1;
  };
  for (const segs of outlines) {
    if (segs.length < 3) continue;
    const c = [0, 0, 0]; let len = 0;
    for (const [a, b] of segs) {
      const w = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); len += w;
      for (let k = 0; k < 3; k++) c[k] += (a[k] + b[k]) * .5 * w;
    }
    if (len < 1e-5) continue;
    for (let k = 0; k < 3; k++) c[k] /= len;
    const ci = put(c, 0);
    for (const [a, b] of segs) {
      const u = [a[0] - c[0], a[1] - c[1], a[2] - c[2]], v = [b[0] - c[0], b[1] - c[1], b[2] - c[2]];
      const w = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
      const q = t => [c[0] + t[0] * .5, c[1] + t[1] * .5, c[2] + t[2] * .5];
      const A = w >= 0 ? a : b, B = w >= 0 ? b : a, UA = w >= 0 ? u : v, UB = w >= 0 ? v : u;
      const ia = put(A, 1), ib = put(B, 1), ja = put(q(UA), .5), jb = put(q(UB), .5);
      idx.push(ci, ja, jb, ja, ia, ib, ja, ib, jb);
    }
  }
  if (!idx.length) return null;
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), col: new Uint8Array(col), idx: new Uint32Array(idx) };
}

export function mergeGeometry(list) {
  list = list.filter(Boolean);
  if (list.length < 2) return list[0] || null;
  let v = 0, t = 0;
  for (const g of list) { v += g.pos.length / 3; t += g.idx.length; }
  const o = { pos: new Float32Array(v * 3), nor: new Float32Array(v * 3), uv: new Float32Array(v * 2), col: new Uint8Array(v * 4), idx: new Uint32Array(t) };
  v = 0; t = 0;
  for (const g of list) {
    o.pos.set(g.pos, v * 3); o.nor.set(g.nor, v * 3); o.uv.set(g.uv, v * 2); o.col.set(g.col, v * 4);
    for (let i = 0; i < g.idx.length; i++) o.idx[t + i] = g.idx[i] + v;
    v += g.pos.length / 3; t += g.idx.length;
  }
  return o;
}

export function volume(g) {
  let s = 0; const p = g.pos;
  for (let i = 0; i < g.idx.length; i += 3) {
    const a = g.idx[i] * 3, b = g.idx[i + 1] * 3, c = g.idx[i + 2] * 3;
    s += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return s / 6;
}
