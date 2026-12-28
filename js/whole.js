// Browsers record MP4 as a chain of short clips behind a header that says the video is 0 seconds long. Good players walk along the chain;
// many galleries and apps show the first clip, about a second, and stop. This writes the same pictures and sound as one ordinary video.
// Only the headers are read, so a long video does not fill the memory.
const HEAD = new Set(['moov', 'trak', 'mdia', 'minf']), u32 = (b, o) => new DataView(b.buffer, b.byteOffset).getUint32(o), u64 = (b, o) => u32(b, o) * 2 ** 32 + u32(b, o + 4);
const join = L => { const o = new Uint8Array(L.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of L) { o.set(a, i); i += a.length; } return o; };
const nums = L => { const b = new Uint8Array(L.length * 4), d = new DataView(b.buffer); L.forEach((x, i) => d.setUint32(i * 4, x >>> 0)); return b; };
const box = (t, ...L) => { const b = join(L), h = nums([b.length + 8, 0]); for (let i = 0; i < 4; i++) h[4 + i] = t.charCodeAt(i); return join([h, b]); };
const name = (b, o) => String.fromCharCode(...b.subarray(o, o + 4));
/** The boxes inside these bytes: [{ t, b: what is in it }] */
function boxes(b) { const L = []; for (let o = 0; o + 8 <= b.length;) { let n = u32(b, o), h = 8; if (n === 1) { n = u64(b, o + 8); h = 16; } if (!n) n = b.length - o; if (n < h || o + n > b.length) break; L.push({ t: name(b, o + 4), b: b.subarray(o + h, o + n) }); o += n; } return L; }
const kid = (b, t) => boxes(b).find(x => x.t === t)?.b, walk = (b, ...path) => path.reduce((b, t) => b && kid(b, t), b);
/** Puts a length into a header box. at: where it is in the short and in the long version of that box. */
const timed = (b, at, v) => { b = b.slice(); const o = at[b[0] ? 1 : 0], d = new DataView(b.buffer); if (b[0]) { d.setUint32(o, Math.floor(v / 2 ** 32)); d.setUint32(o + 4, v >>> 0); } else d.setUint32(o, v); return b; };
/** Neighbours that are the same, counted: [[how many, what], …] */
const runs = L => { const R = []; for (const x of L) if (R.length && R[R.length - 1][1] === x) R[R.length - 1][0]++; else R.push([1, x]); return R; };

function readTrack(b) { const tk = walk(b, 'tkhd'), md = walk(b, 'mdia', 'mdhd'); return { b, id: u32(tk, tk[0] ? 20 : 12), rate: u32(md, md[0] ? 20 : 12), kind: name(walk(b, 'mdia', 'hdlr'), 8), size: [], time: [], late: [], key: [], chunks: [], start: 0, end: 0 }; }
/** What one clip says about its pictures and sounds. at: where the clip is in the file. */
function readClip(b, at, tracks, usual) {
  let next = at; for (const { t, b: f } of boxes(b)) {
    if (t !== 'traf') continue; const h = kid(f, 'tfhd'), flags = u32(h, 0) & 0xffffff, T = tracks.get(u32(h, 4)); if (!T) continue; let o = 8, base = at; const take = () => { o += 4; return u32(h, o - 4); }, U = { ...usual.get(T.id) };
    if (flags & 1) { base = u64(h, 8); o += 8; } if (flags & 2) take(); if (flags & 8) U.time = take(); if (flags & 16) U.size = take(); if (flags & 32) U.flags = take();
    const when = kid(f, 'tfdt'), t0 = when ? (when[0] ? u64(when, 4) : u32(when, 4)) : T.end; if (!T.size.length) T.start = T.end = t0; else if (t0 > T.end) { T.time[T.time.length - 1] += t0 - T.end; T.end = t0; } // the recording was paused here
    for (const { t, b: r } of boxes(f)) {
      if (t !== 'trun') continue; const F = u32(r, 0) & 0xffffff, n = u32(r, 4); let p = 8, first = null; const get = () => { p += 4; return u32(r, p - 4); }; let from = next; if (F & 1) from = base + (get() | 0); if (F & 4) first = get(); const C = { from, size: 0, n }; if (n) T.chunks.push(C);
      for (let i = 0; i < n; i++) { const time = F & 256 ? get() : U.time, size = F & 512 ? get() : U.size, fl = F & 1024 ? get() : i === 0 && first !== null ? first : U.flags, late = F & 2048 ? get() | 0 : 0; T.time.push(time); T.size.push(size); T.key.push(!(fl & 0x10000)); T.late.push(late); T.end += time; C.size += size; } next = from + C.size;
    }
  }
}
function table(T) {
  const S = [], chunks = runs(T.chunks.map(c => c.n)); let at = 1; for (const [k, n] of chunks) { S.push(at, n, 1); at += k; } const time = runs(T.time), keys = T.key.flatMap((k, i) => (k ? [i + 1] : [])), L = [box('stsd', walk(T.b, 'mdia', 'minf', 'stbl', 'stsd')), box('stts', nums([0, time.length, ...time.flat()]))];
  if (T.late.some(Boolean)) { const l = runs(T.late); L.push(box('ctts', nums([0x1000000, l.length, ...l.flat()]))); } if (keys.length < T.key.length) L.push(box('stss', nums([0, keys.length, ...keys])));
  L.push(box('stsc', nums([0, chunks.length, ...S])), box('stsz', nums([0, 0, T.size.length]), nums(T.size)), box('stco', nums([0, T.chunks.length, ...T.chunks.map(c => c.to)]))); return box('stbl', ...L);
}
/** One ordinary MP4 out of a recorded one: { blob, secs, film: how long the picture lasts }. An MP4 that is fine already, or one this does not understand, comes back as null. */
export async function wholeMp4(blob) {
  const bytes = async (a, n) => new Uint8Array(await blob.slice(a, a + n).arrayBuffer()), clips = []; let moov = null, ftyp = null;
  for (let o = 0; o + 8 <= blob.size;) { const h = await bytes(o, 16); let n = u32(h, 0), k = 8; const t = name(h, 4); if (n === 1) { n = u64(h, 8); k = 16; } if (!n) n = blob.size - o; if (n < k) return null; if (o + n > blob.size && t !== 'mdat') break; /* cut off in the middle */ if (t === 'moov') moov = await bytes(o + k, n - k); if (t === 'ftyp') ftyp = await bytes(o, n); if (t === 'moof') clips.push([o, await bytes(o + k, n - k)]); o += n; }
  if (!moov || !clips.length) return null; const tracks = new Map(), usual = new Map(); for (const { t, b } of boxes(moov)) if (t === 'trak') { const T = readTrack(b); tracks.set(T.id, T); }
  for (const { t, b } of boxes(kid(moov, 'mvex') || new Uint8Array())) if (t === 'trex') usual.set(u32(b, 4), { time: u32(b, 12), size: u32(b, 16), flags: u32(b, 20) });
  for (const [at, b] of clips) readClip(b, at, tracks, usual); const L = [...tracks.values()].filter(T => T.size.length); if (!L.length) return null;
  const all = L.flatMap(T => T.chunks).sort((a, b) => a.from - b.from), total = all.reduce((n, c) => n + c.size, 0); if (all.some(c => c.from + c.size > blob.size) || total > 4e9) return null;
  const zero = Math.min(...L.map(T => T.start / T.rate)), long = T => (T.end - T.start) / T.rate, late = T => T.start / T.rate - zero, secs = Math.max(...L.map(T => late(T) + long(T))), mv = kid(moov, 'mvhd'), rate = u32(mv, mv[0] ? 20 : 12) || 1000;
  const head = () => box('moov', box('mvhd', timed(mv, [16, 24], Math.round(secs * rate))), ...L.map(T => box('trak', box('tkhd', timed(kid(T.b, 'tkhd'), [20, 28], Math.round((late(T) + long(T)) * rate))),
    ...(late(T) > .02 ? [box('edts', box('elst', nums([0, 2, Math.round(late(T) * rate), 0xffffffff, 0x10000, Math.round(long(T) * rate), 0, 0x10000])))] : []), // the sound began a little later than the picture, or the other way round
    box('mdia', ...boxes(walk(T.b, 'mdia')).map(x => (x.t === 'mdhd' ? box('mdhd', timed(x.b, [16, 24], T.end - T.start)) : x.t === 'minf' ? box('minf', ...boxes(x.b).map(y => (y.t === 'stbl' ? table(T) : box(y.t, y.b)))) : box(x.t, x.b)))))));
  for (const c of all) c.to = 0; let o = ftyp.length + head().length + 8; for (const c of all) { c.to = o; o += c.size; } const h = nums([total + 8, 0]); h.set([109, 100, 97, 116], 4);
  const film = L.find(T => T.kind === 'vide'); return { blob: new Blob([ftyp, head(), h, ...all.map(c => blob.slice(c.from, c.from + c.size))], { type: blob.type }), secs, film: film ? long(film) : 0 };
}
/** WebM says nothing about its length either: this writes it in. */
export async function wholeWebm(blob, secs) {
  const b = new Uint8Array(await blob.slice(0, 4096).arrayBuffer()), i = b.findIndex((_, i) => b[i] === 0x15 && b[i + 1] === 0x49 && b[i + 2] === 0xa9 && b[i + 3] === 0x66); if (i < 5 || !(secs > 0)) return null;
  const size = o => { let n = 1; while (n < 9 && !(b[o] & (0x100 >> n))) n++; let v = b[o] & (0xff >> n); for (let k = 1; k < n; k++) v = v * 256 + b[o + k]; return [v, n]; }, [len, n] = size(i + 4), from = i + 4 + n, end = from + len; if (end > b.length) return null;
  for (let o = from; o < end;) { const k = b[o] === 0x2a ? 3 : [0x44, 0x4d, 0x57, 0x7b, 0x73].includes(b[o]) ? 2 : 0; if (!k) return null; if (b[o] === 0x44 && b[o + 1] === 0x89) return null; const [v, m] = size(o + k); o += k + m + v; }
  const seg = b.findIndex((_, i) => b[i] === 0x18 && b[i + 1] === 0x53 && b[i + 2] === 0x80 && b[i + 3] === 0x67), open = b[seg + 4] === 1 && b.subarray(seg + 5, seg + 12).every(x => x === 255); if (!open) return null; // only when the file does not count its own bytes
  const d = new Uint8Array(11); d.set([0x44, 0x89, 0x88]); new DataView(d.buffer).setFloat64(3, secs * 1000); const L = new Uint8Array(8), v = len + 11; L[0] = 1; new DataView(L.buffer).setUint32(4, v); return { blob: new Blob([b.subarray(0, i + 4), L, b.subarray(from, end), d, blob.slice(end)], { type: blob.type }), secs, film: secs };
}
/** The video as every player can show it: { blob, secs, film }. If it cannot be done, it stays as it was recorded. */
export async function whole(blob, secs) { try { return (/mp4/.test(blob.type) ? await wholeMp4(blob) : await wholeWebm(blob, secs)) || { blob, secs, film: secs }; } catch (e) { console.warn('camera', e.message); return { blob, secs, film: secs }; } }
