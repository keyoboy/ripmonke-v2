// Tools to put one thing together out of many coloured shapes, so that it costs a single draw call.
import * as T from '../vendor/three.module.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// ---- flat shapes with some thickness: seen from the front ([x, y]) from z0 to z1, or from the side ([z, y]) with that half width
export const poly = pts => new T.Shape(pts.map(p => new T.Vector2(...p)));
export const fat = (s, depth, bevel) => new T.ExtrudeGeometry(s, { depth, bevelEnabled: !!bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 10 });
export const bar = (pts, z0, z1, b = .0012) => fat(poly(pts), z1 - z0 - 2 * b, b).translate(0, 0, z0 + b);
export const plate = (pts, w, b = .0015, cut) => { const s = poly(pts.map(([z, y]) => [-z, y])); if (cut) s.holes.push(new T.Path(cut.map(([z, y]) => new T.Vector2(-z, y)))); return fat(s, 2 * w - 2 * b, b).translate(0, 0, -w + b).rotateY(Math.PI / 2); };

/** One geometry out of many: [shape, colour]. A shape that has colours of its own keeps them (times that colour, if there is one). */
export function bake(list) {
  const pos = [], nor = [], col = [], idx = [], c = new T.Color();
  for (const [g, tint] of list) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, own = g.attributes.color?.array, o = pos.length / 3, I = g.index?.array; c.set(tint ?? 0xffffff);
    for (let i = 0; i < P.length; i++) { pos.push(P[i]); nor.push(N[i]); } for (let i = 0; i < P.length; i += 3) if (own) col.push(own[i] * c.r, own[i + 1] * c.g, own[i + 2] * c.b); else col.push(c.r, c.g, c.b);
    if (I) for (const i of I) idx.push(o + i); else for (let i = 0; i < P.length / 3; i++) idx.push(o + i);
  }
  const g = new T.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(k, new T.Float32BufferAttribute(a, 3)); g.setIndex(idx); return g;
}
/** A surface over a grid. at(u, v): the point for 0..1, and a little beyond. tint(i, j): the colour of a cell. You see its front when u goes right and v goes up. */
export function sheet(nu, nv, at, tint = null) {
  const e = 1e-3, p = [], n = [], pos = [], nor = [], col = [], c = new T.Color(), side = (u, v) => at(u + e, v).sub(at(u - e, v)).cross(at(u, v + e).sub(at(u, v - e)));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; let m = side(u, v); if (m.lengthSq() < 1e-19) m = side(u, v > .5 ? v - .04 : v + .04); /* the tip of a cone */ p.push(at(u, v)); n.push(m.normalize()); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; if (tint) c.set(tint(i, j)); for (const k of [a, a + 1, b + 1, a, b + 1, b]) { pos.push(p[k].x, p[k].y, p[k].z); nor.push(n[k].x, n[k].y, n[k].z); if (tint) col.push(c.r, c.g, c.b); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); if (tint) g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g;
}
/** A round string through these points. */
export const cord = (pts, r, closed = false, n = pts.length * 3) => new T.TubeGeometry(new T.CatmullRomCurve3(pts, closed), n, r, 6, closed);

/** The outside of a part of a body, to lay things on. skip(x, y, z): triangles with a corner there do not count (ears, say). */
export class Skin {
  constructor(list, skip = null) {
    const t = []; for (const { geo: { pos: P, idx: I } } of list) for (let i = 0; i < I.length; i += 3) { const k = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; if (skip && k.some(a => skip(P[a], P[a + 1], P[a + 2]))) continue; const [a, b, c] = k; t.push(P[a], P[a + 1], P[a + 2], P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2], P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]); }
    this.t = Float32Array.from(t);
  }
  /** How far it is from o to the outermost skin in direction d, or 0. */
  out(o, d) {
    let best = 0; const t = this.t; for (let i = 0; i < t.length; i += 9) {
      const bx = t[i + 3], by = t[i + 4], bz = t[i + 5], cx = t[i + 6], cy = t[i + 7], cz = t[i + 8], px = d.y * cz - d.z * cy, py = d.z * cx - d.x * cz, pz = d.x * cy - d.y * cx, det = bx * px + by * py + bz * pz; if (Math.abs(det) < 1e-14) continue;
      const sx = o.x - t[i], sy = o.y - t[i + 1], sz = o.z - t[i + 2], u = (sx * px + sy * py + sz * pz) / det; if (u < -1e-6 || u > 1.000001) continue;
      const qx = sy * bz - sz * by, qy = sz * bx - sx * bz, qz = sx * by - sy * bx, v = (d.x * qx + d.y * qy + d.z * qz) / det; if (v < -1e-6 || u + v > 1.000001) continue; best = Math.max(best, (cx * qx + cy * qy + cz * qz) / det);
    } return best;
  }
}
/** A band around a part of the body. o: a point inside it, ax: what it goes around, w: half its width, rows: a colour for every strip of it, fat: how much it bulges, lift: how far it stays off the skin. */
export function hoop(skin, o, ax, w, rows, { fat: bulge = .003, lift = .0015, n = 48, blur = 1 } = {}) {
  const e1 = V(1, 0, 0).addScaledVector(ax, -ax.x).normalize(), e2 = ax.clone().cross(e1), dir = a => e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a));
  const ring = h => { let R = Array.from({ length: n }, (_, i) => skin.out(o.clone().addScaledVector(ax, h * w), dir(i / n * 2 * Math.PI))); for (let k = 0; k < blur; k++) R = R.map((r, i) => Math.max(r, (R[(i + n - 1) % n] + R[(i + 1) % n]) / 2)); return R; }, lo = ring(-1), hi = ring(1), mid = ring(0).map((r, i) => Math.max(r, (lo[i] + hi[i]) / 2));
  const far = (u, v) => { const x = (u % 1 + 1) % 1 * n, i = Math.floor(x) % n, j = (i + 1) % n, f = x - Math.floor(x), at = R => R[i] * (1 - f) + R[j] * f, t = Math.max(0, Math.min(1, v)) * 2; return t < 1 ? at(lo) * (1 - t) + at(mid) * t : at(mid) * (2 - t) + at(hi) * (t - 1); }, nv = Math.max(6, rows.length);
  return sheet(n, nv, (u, v) => o.clone().addScaledVector(ax, (v * 2 - 1) * w).addScaledVector(dir(u * 2 * Math.PI), far(u, v) + lift * Math.min(1, 12 * Math.max(0, Math.min(v, 1 - v))) + bulge * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.max(0, Math.min(1, v)))))), (i, j) => rows[Math.floor(j / nv * rows.length)]);
}
