// How the caves are stored: lists of numbers, each as the difference from the one before, which squeezes far better. The builder
// (tools/caves) writes with this and the game reads with it.
const KIND = [Uint8Array, Int8Array, Uint16Array, Uint32Array];
/** head: anything JSON can hold. lists: [numbers, how many belong together]. */
export function pack(head, lists) {
  const H = new TextEncoder().encode(JSON.stringify({ head, lists: lists.map(([a, k]) => [KIND.indexOf(a.constructor), k, a.length / k]) })), size = lists.reduce((s, [a]) => s + a.length * (a.BYTES_PER_ELEMENT > 1 ? 2 : 1), 0), out = new Uint8Array(4 + H.length + size); new DataView(out.buffer).setUint32(0, H.length, true); out.set(H, 4); let o = 4 + H.length;
  for (const [a, k] of lists) { const n = a.length / k, wide = a.BYTES_PER_ELEMENT > 1; for (let c = 0; c < k; c++) { let was = 0; for (let i = 0; i < n; i++) { const v = a[i * k + c]; if (wide) { let d = v - was << 16 >> 16; d = (d << 1 ^ d >> 31) & 65535; out[o + i] = d & 255; out[o + n + i] = d >> 8; } else out[o + i] = v - was; was = v; } o += n * (wide ? 2 : 1); } }
  return out;
}
/** Reads what pack wrote. Stops for a moment after every list, so that a game can draw in between: it is a generator, and its last value is { head, lists }. */
export function* unpack(b) {
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), { head, lists } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), out = []; let o = 4 + n;
  for (const [t, k, n] of lists) { const a = new KIND[t](n * k), wide = a.BYTES_PER_ELEMENT > 1; for (let c = 0; c < k; c++) { let was = 0; if (wide) for (let i = 0, j = c; i < n; i++, j += k) { const z = b[o + i] | b[o + n + i] << 8; was = was + (z >>> 1 ^ -(z & 1)) & 65535; a[j] = was; } else for (let i = 0, j = c; i < n; i++, j += k) { was = was + b[o + i] & 255; a[j] = was; } o += n * (wide ? 2 : 1); } out.push(a); yield null; }
  yield { head, lists: out };
}
/** The file is zipped: unzips it. */
export const unzip = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
/** Fetches one and unzips it. size: about how long it is, part(k): how much of it is there, 0 to 1. */
export async function bring(url, size, part) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const all = +r.headers.get('content-length') || size, L = [], S = r.body.getReader(); for (let n = 0; ;) { const { done, value } = await S.read(); if (done) break; L.push(value); n += value.length; part(Math.min(1, n / all)); } return unzip(new Blob(L));
}
/** The numbers of a corner, and what they are: see tools/caves/pack.mjs. */
export const LAYOUT = [['position', Uint16Array, 4, false], ['normal', Int8Array, 4, true], ['light', Uint8Array, 4, true], ['toward', Int8Array, 4, true], ['tint', Uint8Array, 4, true], ['aux', Uint8Array, 4, true]];
export const GRID = 1024, BRIGHT = 6;
/** What a piece of rock is to the hands: the very triangles that are drawn, a few at a time, so that making them solid never takes long. at: where the piece is, pos, idx: its lists. Gives [corners, triangles] again and again. */
export function* walls(at, pos, idx, most = 2000) {
  const id = new Int32Array(pos.length / 4).fill(-1); for (let from = 0; from < idx.length; from += most * 3) { const I = Uint32Array.from(idx.subarray(from, from + most * 3)), p = [], used = []; for (let i = 0; i < I.length; i++) { const v = I[i]; if (id[v] < 0) { id[v] = used.length; used.push(v); for (let k = 0; k < 3; k++) p.push(at[k] + pos[v * 4 + k] / GRID); } I[i] = id[v]; } for (const v of used) id[v] = -1; yield [new Float32Array(p), I]; }
}
