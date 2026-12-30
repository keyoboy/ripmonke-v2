// The rock: its surface, thinned out to what a headset can draw, and its colours.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
import { skin, whole, normals, tidy, unfold } from './mesh.mjs'; import { near, onFloor, LAND, gone, ROOF, level, arid, cracks, FROM } from './world.mjs'; import { perlin, fbm, smooth, clamp, mix } from './noise.mjs';
const here = dirname(fileURLToPath(import.meta.url));

/** Colour and kind of the stone at every point: tint (rgb, basalt) and aux (gravel, glowing cracks) from 0 to 1, wet. */
export function paint(pos, nor) {
  const n = pos.length / 3, tint = new Float32Array(n * 4), aux = new Float32Array(n * 2), wet = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], up = nor[i * 3 + 1]; let r = 0, g = 0, b = 0, s = 0, W = 0; for (const [a, c, e, R, C, S] of LAND) { const d = ((x - a) ** 2 + (y - c) ** 2 + (z - e) ** 2) / (R * R) + .03, w = 1 / (d * d * d); r += C[0] * w; g += C[1] * w; b += C[2] * w; s += S * w; W += w; }
    const band = perlin(x * .06, y * .75 + 1.4 * perlin(x * .08, y * .05, z * .08), z * .06), blot = fbm(x * .23, y * .23, z * .23, 3), k = 1 + .34 * band + .30 * blot, o = .20 * smooth(.05, .5, band + blot * .6); r = r / W * k; g = g / W * k; b = b / W * k; const m = (r + g + b) / 3; tint[i * 4] = mix(r, m * 1.42, o); tint[i * 4 + 1] = mix(g, m * 1.0, o); tint[i * 4 + 2] = mix(b, m * .62, o); const bas = s / W + .25 * blot; tint[i * 4 + 3] = bas > .5 ? 1 : 0;
    const L = near([x - .1, y - .1, z - .1], [x + .1, y + .9, z + .1]); aux[i * 2] = up > .6 && onFloor(x, y, z, L) ? smooth(.62, .9, up) : 0; aux[i * 2 + 1] = cracks(x, y, z, blot);
    const dry = smooth(.05, .6, y - level(x, y, z) + .25 * blot); wet[i] = clamp(Math.max(1 - dry, arid(x, y, z, tint[i * 4 + 3]) ? .06 : .30 + .55 * smooth(.1, .45, perlin(x * .3, y * .05, z * .3 + 40))));
  }
  return { tint, aux, wet };
}
/** Everything about the rock: { pos, nor, idx, tint, aux, wet, hit: { pos, idx } }. Remembers what it worked out in `cache`. */
export async function rock({ cell = .3, tris = 190000, cache, simplifier, lap = () => {} }) {
  const src = ['noise.mjs', 'shapes.mjs', 'mesh.mjs', 'rock.mjs', ...FROM].map(f => readFileSync(join(here, f), 'utf8')).join(''), name = cache && join(cache, `rock-${createHash('md5').update(src + cell + ':' + tris).digest('hex').slice(0, 12)}.bin`), KEYS = [['pos', Float32Array], ['nor', Float32Array], ['idx', Uint32Array], ['tint', Float32Array], ['aux', Float32Array], ['wet', Float32Array], ['hpos', Float32Array], ['hidx', Uint32Array]];
  if (name && existsSync(name)) { const b = readFileSync(name), B = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), len = new Uint32Array(B, 0, KEYS.length); let o = KEYS.length * 4; const out = {}; KEYS.forEach(([k, A], i) => { out[k] = new A(B, o, len[i]); o += len[i] * 4; }); lap('rock from last time'); return { ...out, hit: { pos: out.hpos, idx: out.hidx } }; }
  const raw = await skin(cell), w = whole(raw, 300 / cell ** 2); lap(`rock ${w.idx.length / 3} triangles, torn ${raw.torn}`);
  const cut = v => gone(w.pos[v * 3], w.pos[v * 3 + 1], w.pos[v * 3 + 2]);
  const top = []; for (let t = 0; t < w.idx.length; t += 3) { const T = [w.idx[t], w.idx[t + 1], w.idx[t + 2]]; if (T.some(v => w.pos[v * 3 + 1] < ROOF) && !T.some(cut)) top.push(...T); } const o = tidy(w.pos, new Uint32Array(top)), nor = normals(o.pos, o.idx); for (let i = 1; i < o.pos.length; i += 3) if (o.pos[i] > ROOF - .12) o.pos[i] = ROOF - .12; // open at the top, just below the floor of the tree, and at the doors
  // people look at the ground from close by, so it may keep more; the high roofs less
  const n = o.pos.length / 3, attr = new Float32Array(n * 4); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) attr[i * 4 + k] = nor[i * 3 + k]; }
  const [idx, e] = simplifier.simplifyWithAttributes(o.idx, o.pos, 3, attr, 4, [.35, .35, .35, 0], null, tris * 3, .02, ['Sparse'].slice(1)); const flat = unfold(o.pos, idx), s = whole({ pos: o.pos, idx: flat.idx }, 300), N = normals(s.pos, s.idx); lap(`thinned to ${s.idx.length / 3} triangles, error ${e.toFixed(5)}, without ${flat.pairs} thin sheets, ${flat.turned} blades and crumbs like ${s.pieces.slice(1, 4)}`);
  const [hi, he] = simplifier.simplify(o.idx, o.pos, 3, Math.round(tris * 1.05), .02); const h = tidy(o.pos, hi); lap(`for the hands ${h.idx.length / 3} triangles, error ${he.toFixed(5)}`);
  const out = { pos: s.pos, nor: N, idx: s.idx, ...paint(s.pos, N), hpos: h.pos, hidx: h.idx }; lap('painted');
  if (name) { mkdirSync(cache, { recursive: true }); writeFileSync(name, Buffer.concat([new Uint32Array(KEYS.map(([k]) => out[k].length)), ...KEYS.map(([k]) => out[k])].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)))); } return { ...out, hit: { pos: h.pos, idx: h.idx } };
}
