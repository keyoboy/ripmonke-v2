// Works out how much light arrives at every point: from the lamps, with shadows, and from everything around that is lit or glows itself.
import { workerData, parentPort, isMainThread } from 'node:worker_threads'; import { fileURLToPath } from 'node:url';
import { build, Rays } from './rays.mjs'; import { crew, shared } from './crew.mjs';
const LIFT = .035;

if (!isMainThread && workerData?.bake) {
  const D = workerData, R = new Rays(D.tree), { pos, nor, idx, lights, direct, light, next, toward, albedo, glow, flick, flick2, dflick } = D, L = lights;
  parentPort.on('message', ({ from, to, rays, pass }) => {
    for (let i = from; i < to; i++) {
      const o = i * 3, nx = nor[o], ny = nor[o + 1], nz = nor[o + 2], px = pos[o] + nx * LIFT, py = pos[o + 1] + ny * LIFT, pz = pos[o + 2] + nz * LIFT;
      let s = Math.imul(i + 1, 2654435761) ^ (pass * 7919); const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
      if (!pass) { // the lamps
        let r = 0, g = 0, b = 0, f = 0, tx = 0, ty = 0, tz = 0;
        for (let l = 0; l < L.length; l += 15) {
          const X = L[l] - px, Y = L[l + 1] - py, Z = L[l + 2] - pz, d2 = X * X + Y * Y + Z * Z, reach = L[l + 7]; if (d2 > reach * reach) continue; const d = Math.sqrt(d2), size = L[l + 6], c = (X * nx + Y * ny + Z * nz) / d, beam = L[l + 13] < -1 ? 1 : Math.min(1, Math.max(0, (-(X * L[l + 10] + Y * L[l + 11] + Z * L[l + 12]) / d - L[l + 13]) / (L[l + 14] - L[l + 13]))), face = Math.max(0, (c + .12) / 1.12) * beam; if (face <= 0) continue;
          const e = 1 - (d / reach) ** 4, k = face / (d2 + .08 + size * size) * e * e; if (k * Math.max(L[l + 3], L[l + 4], L[l + 5]) < .0025) continue; let open = 0; const n = size > .3 ? 6 : 3;
          for (let j = 0; j < n; j++) { const a = X + (rnd() - .5) * size * 2, q = Y + (rnd() - .5) * size * 2, w = Z + (rnd() - .5) * size * 2, m = Math.sqrt(a * a + q * q + w * w); if (!R.cast(px, py, pz, a / m, q / m, w / m, m - L[l + 9], true)) open++; } if (!open) continue;
          const v = k * open / n, cr = L[l + 3] * v, cg = L[l + 4] * v, cb = L[l + 5] * v, m = (cr + cg + cb) / 3; r += cr; g += cg; b += cb; if (L[l + 8]) f += m; tx += X / d * m; ty += Y / d * m; tz += Z / d * m;
        }
        direct[o] = light[o] = r; direct[o + 1] = light[o + 1] = g; direct[o + 2] = light[o + 2] = b; dflick[i] = flick[i] = f; toward[o] = tx; toward[o + 1] = ty; toward[o + 2] = tz; continue;
      }
      const sign = nz >= 0 ? 1 : -1, A = -1 / (sign + nz), B = nx * ny * A, ux = 1 + sign * nx * nx * A, uy = sign * B, uz = -sign * nx, vx = B, vy = sign + ny * ny * A, vz = -ny; // two directions along the surface
      let r = 0, g = 0, b = 0, f = 0, tx = 0, ty = 0, tz = 0; const turn = rnd(), shift = rnd();
      for (let j = 0; j < rays; j++) {
        const e = (j + shift) / rays, a = (j * .6180339887 + turn) % 1 * 6.283185307, q = Math.sqrt(e), x = Math.cos(a) * q, y = Math.sin(a) * q, z = Math.sqrt(1 - e), dx = ux * x + vx * y + nx * z, dy = uy * x + vy * y + ny * z, dz = uz * x + vz * y + nz * z; if (!R.cast(px, py, pz, dx, dy, dz, 90, false)) continue;
        const t = R.hit * 3, i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2], w0 = 1 - R.u - R.v, w1 = R.u, w2 = R.v; if (R.back && !D.thin[R.hit]) continue; let m = 0; const at = k => (light[i0 * 3 + k] * albedo[i0 * 3 + k] + glow[i0 * 3 + k]) * w0 + (light[i1 * 3 + k] * albedo[i1 * 3 + k] + glow[i1 * 3 + k]) * w1 + (light[i2 * 3 + k] * albedo[i2 * 3 + k] + glow[i2 * 3 + k]) * w2;
        const cr = at(0), cg = at(1), cb = at(2); m = (cr + cg + cb) / 3; r += cr; g += cg; b += cb; f += flick[i0] * w0 + flick[i1] * w1 + flick[i2] * w2 > 0 ? (m * Math.min(1, (flick[i0] * w0 + flick[i1] * w1 + flick[i2] * w2) / Math.max(1e-6, (light[i0 * 3] + light[i0 * 3 + 1] + light[i0 * 3 + 2]) / 3 * w0 + (light[i1 * 3] + light[i1 * 3 + 1] + light[i1 * 3 + 2]) / 3 * w1 + (light[i2 * 3] + light[i2 * 3 + 1] + light[i2 * 3 + 2]) / 3 * w2))) : 0;
        if (D.alive[i0]) f += (glow[i0 * 3] + glow[i0 * 3 + 1] + glow[i0 * 3 + 2]) / 3 * .8; tx += dx * m; ty += dy * m; tz += dz * m;
      }
      next[o] = direct[o] + r / rays; next[o + 1] = direct[o + 1] + g / rays; next[o + 2] = direct[o + 2] + b / rays; flick2[i] = dflick[i] + f / rays; if (pass === D.passes) { toward[o] += tx / rays; toward[o + 1] += ty / rays; toward[o + 2] += tz / rays; }
    } parentPort.postMessage(to - from);
  });
}
const share = (Kind, a) => { const s = shared(Kind, a.length); s.set(a); return s; };
/**
 * pos, nor, albedo, glow (three numbers a point), alive (its glow flickers), idx; solid: the triangles that stop light, if that is not idx; thin: which of those can be lit from both sides.
 * lights: [x, y, z, r, g, b, size, reach, flickers, starts this far from its middle], and if it does not shine to all sides: which way (x, y, z), the cosine where its light ends and the one from which on it is full. Returns { light, toward, flick } a point.
 */
export async function bake({ pos, nor, albedo, glow, alive, idx, solid = idx, thin, lights, rays = [32, 48], lap = () => {} }) {
  const n = pos.length / 3, S = share(Uint32Array, solid), P = share(Float32Array, pos), tree = build(P, S); lap(`tree of ${S.length / 3} triangles`); const F = k => shared(Float32Array, n * k), D = { bake: true, tree, pos: P, nor: share(Float32Array, nor), idx: S, albedo: share(Float32Array, albedo), glow: share(Float32Array, glow), alive: share(Uint8Array, alive), thin: thin ? share(Uint8Array, thin) : shared(Uint8Array, S.length / 3), lights: share(Float32Array, lights.flatMap(l => (l.length > 10 ? l : [...l, 0, 0, 0, -2, 0]))), direct: F(3), light: F(3), next: F(3), toward: F(3), flick: F(1), flick2: F(1), dflick: F(1), passes: rays.length };
  const edges = new Uint32Array(S.length * 2); let e = 0; for (let t = 0; t < S.length; t += 3) for (let k = 0; k < 3; k++) { edges[e++] = S[t + k]; edges[e++] = S[t + (k + 1) % 3]; }
  for (let pass = 0; pass <= rays.length; pass++) {
    const jobs = []; for (let i = 0; i < n; i += 1500) jobs.push({ from: i, to: Math.min(n, i + 1500), rays: rays[pass - 1], pass }); await crew(fileURLToPath(import.meta.url), D, jobs); lap(pass ? `light from around, round ${pass}` : `${lights.length} lamps`);
    if (pass) { calm(n, edges, D); }
  }
  return { light: D.light, toward: D.toward, flick: D.flick, tree };
}
/** Evens out the grain between neighbours that look the same way. Only the light from around: the shadows of lamps stay sharp. */
function calm(n, edges, D) {
  const { nor, direct, next, light, flick, flick2 } = D, a = new Float32Array(n * 3), w = new Float32Array(n); let src = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) src[i] = next[i] - direct[i];
  for (let k = 0; k < 2; k++) { for (let i = 0; i < n; i++) { w[i] = 1; for (let j = 0; j < 3; j++) a[i * 3 + j] = src[i * 3 + j]; } for (let e = 0; e < edges.length; e += 2) { const p = edges[e], q = edges[e + 1], c = nor[p * 3] * nor[q * 3] + nor[p * 3 + 1] * nor[q * 3 + 1] + nor[p * 3 + 2] * nor[q * 3 + 2]; if (c < .55) continue; const g = c * .5; w[p] += g; w[q] += g; for (let j = 0; j < 3; j++) { a[p * 3 + j] += src[q * 3 + j] * g; a[q * 3 + j] += src[p * 3 + j] * g; } } for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) src[i * 3 + j] = a[i * 3 + j] / w[i]; }
  for (let i = 0; i < n * 3; i++) light[i] = direct[i] + src[i]; flick.set(flick2);
}
