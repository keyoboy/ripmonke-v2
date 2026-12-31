// The other bodies a player can have: the monster from Be the Monster, the robot, Gigamonk and Thragg. The first two are the ape
// with parts added or swapped, Gigamonk has a whole body of its own, Thragg is the ape in another skin with armour and hair on top. All are made of the same named pieces, so they come
// apart, bleed, heal and get sewn back together the same way.
// On these parts the second picture coordinate says what a point is made of (see furMaterial in gore.js).
import { PARTS } from './ape.js';

const outside = (name, part, kind, geo, more) => ({ name, part, kind, fur: true, geo, ...more });

/** The monster's flesh on the ape's body. Its spikes, mouths, horns, claws and eye are shells on top; what is on the face comes off with the face. */
export function fleshy(base, M) {
  const out = {}, lists = new Map(), bone = v => PARTS[M.I[v * 4 + (M.W[v * 4] >= M.W[v * 4 + 1] ? 0 : 1)]];
  for (const [n, m] of Object.entries(base)) if (!/^Hand[LR]_skin$/.test(n)) out[n] = m; // the monster's fingertips are turned, so its hands are its own
  for (let t = 0; t < M.idx.length; t += 3) {
    const own = t < M.own, part = bone(M.idx[t]), hand = part[0] === 'H' && part !== 'Head'; if (own && !hand) continue;
    const front = part === 'Head' && (M.pos[M.idx[t] * 3 + 2] + M.pos[M.idx[t + 1] * 3 + 2] + M.pos[M.idx[t + 2] * 3 + 2]) / 3 > .05, key = own ? '_skin' : front ? '_face' : '_shell';
    if (!lists.has(part + key)) lists.set(part + key, { part, key, tris: [] }); lists.get(part + key).tris.push(M.idx[t], M.idx[t + 1], M.idx[t + 2]);
  }
  for (const [name, { part, key, tris }] of lists) {
    const at = new Map(), idx = Uint32Array.from(tris, v => { if (!at.has(v)) at.set(v, at.size); return at.get(v); }), n = at.size, geo = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), uv: new Float32Array(n * 2), col: new Uint8Array(n * 4).fill(255), idx };
    for (const [v, i] of at) { for (let k = 0; k < 3; k++) { geo.pos[i * 3 + k] = M.pos[v * 3 + k]; geo.nor[i * 3 + k] = M.nor[v * 3 + k]; if (key !== '_skin') geo.col[i * 4 + k] = Math.round(255 * M.col[v * 3 + k] ** (1 / 2.2)); } if (key !== '_skin') geo.uv[i * 2 + 1] = 3 + M.kind[v]; }
    out[name] = outside(name, part, key === '_skin' ? 'skin' : key === '_face' ? 'flap_inner' : 'shell', geo);
  }
  return out;
}

/** The ape in another fur, with metal instead of its right arm and its hands. There is no meat in there: hull parts are full of cables. */
export function robot(base, { meta, buf }) {
  const out = { ...base };
  for (const { part, verts: n, tris, at } of meta.meshes) {
    for (const k of Object.keys(out)) if (out[k].part === part) delete out[k];
    const pos = new Float32Array(buf.slice(at, at + n * 12)), code = new Uint8Array(buf, at + n * 12, n * 4), idx = Uint32Array.from(new Uint16Array(buf.slice(at + n * 16, at + n * 16 + tris * 6))), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Uint8Array(n * 4);
    for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3], e = [0, 1, 2].map(k => pos[b + k] - pos[a + k]), f = [0, 1, 2].map(k => pos[c + k] - pos[a + k]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const o of [a, b, c]) for (let k = 0; k < 3; k++) nor[o + k] += x[k]; }
    for (let i = 0; i < n; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nor[i * 3 + k] /= l; uv.set([code[i * 4], code[i * 4 + 1]], i * 2); col.set([code[i * 4 + 2], code[i * 4 + 3], 0, 255], i * 4); }
    out[part + '_skin'] = outside(part + '_skin', part, 'skin', { pos, nor, uv, col, idx }, { hull: true });
  }
  return out;
}
/** Gigamonk's own skin, bones and organs, packed small by tools/build_giga.py: places are whole numbers across the box around each mesh. */
export function gigamonk({ meta, buf }) {
  const out = {};
  for (const { name, part, kind, fur, verts: n, tris, at, lo, size } of meta.meshes) {
    let o = at; const take = (Kind, count) => { const a = new Kind(buf, o, count); o += a.byteLength; return a; }, P = take(Uint16Array, n * 3), U = fur && take(Uint16Array, n * 2), idx = Uint32Array.from(take(Uint16Array, tris * 3)), N = take(Int8Array, n * 3), C = take(Uint8Array, n * 3);
    const geo = { pos: new Float32Array(n * 3), nor: Float32Array.from(N, x => x / 127), uv: new Float32Array(n * 2), col: new Uint8Array(n * 4).fill(255), idx };
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { geo.pos[i * 3 + k] = lo[k] + P[i * 3 + k] / 65535 * size[k]; geo.col[i * 4 + k] = C[i * 3 + k]; } if (U) for (let k = 0; k < 2; k++) geo.uv[i * 2 + k] = U[i * 2 + k] / 65535; }
    out[name] = { name, part, kind, fur, geo, ...(kind === 'flap' && { win: [Math.max(-lo[0], lo[0] + size[0]) + .006, lo[1] - .01, lo[1] + size[1] + .006, lo[2]] }) }; // win: see pickInside
  }
  return out;
}
/** The ape's bones and organs in Thragg's skin, which is cut into the same pieces. What he wears sits on the part it belongs to, see tools/build_thragg.py. */
export function thragg(base, file) { const out = {}; for (const [n, m] of Object.entries(base)) if (!m.fur) out[n] = m; for (const [n, { win, ...m }] of Object.entries(gigamonk(file))) if (n !== 'cape') out[n] = m; return out; }
/** His cape: rows of points from the shoulders down, `row` in each. */
export const cloak = file => ({ ...gigamonk(file).cape.geo, row: file.meta.meshes.find(m => m.name === 'cape').row });
export const robotEnd = meta => meta.meshes.reduce((n, m) => Math.max(n, m.at + m.verts * 16 + m.tris * 6), 0);
export const gigaEnd = meta => meta.meshes.reduce((n, m) => { const e = m.at + m.verts * (m.fur ? 16 : 12) + m.tris * 6; return Math.max(n, e + e % 2); }, 0);
const fetched = (name, end) => async (base = 'assets/') => {
  const [meta, buf] = await Promise.all(['json', 'bin'].map(async k => { const f = `${base}${name}.${k}`, r = await fetch(f); if (!r.ok) throw new Error(`${f} did not load (error ${r.status})`); return k === 'json' ? r.json() : r.arrayBuffer(); }));
  if (buf.byteLength !== end(meta)) throw new Error(`${base}${name}.bin is damaged. Upload it again as a binary file`); return { meta, buf };
};
export const loadRobot = fetched('robot', robotEnd), loadGiga = fetched('giga', gigaEnd), loadThragg = fetched('thragg', gigaEnd);
/** Everything a body can be made of, by shape: see SHAPES in ape.js. What did not load stays an ape. */
export const shapes = ({ meshes, classic: base }, monster, metal, giga, royal) => [meshes, monster && fleshy(base, monster), metal && robot(base, metal), giga && gigamonk(giga), royal && thragg(base, royal)];
