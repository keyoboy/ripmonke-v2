// MODERATOR, ADMIN, OWNER and COMMUNITY MANAGER: the badge on the top left of the chest. Built by tools/build_badges.py.
import * as T from '../vendor/three.module.js';
import { FLESHY } from './ape.js';
export const RANKS = [['MODERATOR', '#ffd400'], ['ADMIN', '#ff2a2a'], ['OWNER', '#c81eff'], ['COMMUNITY MANAGER', '#00ffb6']];
export const cleanRank = r => (Number.isInteger(r) && r > 0 && r <= RANKS.length ? r : 0);
const WIDE = .050, TALL = .0214, V = (...a) => new T.Vector3(...a);
export function parseBadges(meta, buf) {
  return meta.badges.map(({ verts: n, tris, at }) => {
    const p = new Int16Array(buf, at, n * 4), m = new Int8Array(buf, at + n * 8, n * 4), c = new Uint8Array(buf, at + n * 12, n * 4), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p[i * 4 + k] / 32767 * meta.size; nor[i * 3 + k] = m[i * 4 + k] / 127; col[i * 3 + k] = (c[i * 4 + k] / 255) ** 2.2; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(buf.slice(at + n * 16, at + n * 16 + tris * 6)), 1)); return g;
  });
}
let ready = null; const load = () => ready ||= (async () => { const get = async f => { const r = await fetch('assets/' + f); if (!r.ok) throw new Error(f); return r; }; return parseBadges(await (await get('badges.json')).json(), await (await get('badges.bin')).arrayBuffer()); })().catch(() => { ready = null; return null; });
/** How far the chest sticks out at x, y. */
export function front(list, x, y) {
  let best = -9; for (const { geo: { pos: P, idx: I } } of list) for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, d = (P[b + 1] - P[c + 1]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 1] - P[c + 1]); if (Math.abs(d) < 1e-12) continue;
    const u = ((P[b + 1] - P[c + 1]) * (x - P[c]) + (P[c] - P[b]) * (y - P[c + 1])) / d, v = ((P[c + 1] - P[a + 1]) * (x - P[c]) + (P[a] - P[c]) * (y - P[c + 1])) / d, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; best = Math.max(best, u * P[a + 2] + v * P[b + 2] + w * P[c + 2]);
  } return best;
}
const spots = new Map();
/** Where the badge lies flat on this body: { p, q }, in rest space. Their own left is +x. */
export function spot(M, shape = 0) {
  if (spots.has(shape)) return spots.get(shape); const L = Object.values(M).filter(m => m.part === 'Body' && m.fur), x0 = .062, y0 = .314, S = [];
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const x = i / 2 * WIDE, y = j * TALL, z = front(L, x0 + x, y0 + y); if (z > -5) S.push([x, y, z]); }
  const n = S.length, z0 = S.reduce((s, e) => s + e[2], 0) / n, k = a => S.reduce((s, e) => s + e[a] * (e[2] - z0), 0) / S.reduce((s, e) => s + e[a] ** 2, 0), lim = shape === FLESHY ? .5 : 1, kx = T.MathUtils.clamp(k(0), -lim, lim), ky = T.MathUtils.clamp(k(1), -lim, lim);
  const over = Math.max(...S.map(([x, y, z]) => z - z0 - kx * x - ky * y)), nz = V(-kx, -ky, 1).normalize(), ex = V(0, 1, 0).cross(nz).normalize(), o = { p: V(x0, y0, z0 + over * .8), q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(ex, nz.clone().cross(ex), nz)) }; spots.set(shape, o); return o;
}
let shine = null;
/** Pins it on a player, swaps it or takes it off (rank 0). */
export function pin(av, rank, asset) {
  const key = rank * 8 + av.shape; if (rank && av.badge?.key !== key) {
    av.badge?.o.parent?.remove(av.badge.o); const o = new T.Group(), B = av.badge = { key, o }, at = spot(asset.shapes?.[av.shape] || asset.meshes, av.shape); o.position.copy(at.p).sub(av.parts.Body.userData.pivot); o.quaternion.copy(at.q); av.parts.Body.add(o);
    load().then(L => { if (!L) { if (av.badge === B) av.badge = null; o.parent?.remove(o); return; } const m = new T.Mesh(L[rank - 1], shine ||= new T.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x777777, emissive: 0x181818 })); m.frustumCulled = false; o.add(m); });
  } if (av.badge) av.badge.o.visible = !!rank;
}
