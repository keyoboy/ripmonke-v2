// Takes the dark patches out of the rock of a finished map: node tools/caves/relight.mjs 3|4 [from] [to]
// Where one piece of rock runs into another, its corners in there were baked black, because nothing shines inside of rock, and that black reached out over the part one does see. They get the light of the nearest corners in the open instead.
import { gunzipSync, gzipSync } from 'node:zlib'; import { readFileSync, writeFileSync } from 'node:fs';
import { unpack, pack, LAYOUT, GRID } from '../../js/cavefile.js'; import { build, Rays } from './rays.mjs';
const RAYS = 28, LIFT = .035, LIGHT = 2, TOWARD = 3;

/** Every point of the rock and what is around it. */
export function skin(head, lists) {
  const pos = [], nor = [], idx = [], solid = [], rock = [], from = []; let i = 0; for (const c of head.chunks) { for (const k of ['rock', 'prop', 'pane']) if (c[k]) { const A = lists.slice(i, i + LAYOUT.length); i += LAYOUT.length + (k === 'rock' ? 0 : 1); const I = lists[i++], b = pos.length / 3; if (k === 'pane') continue; for (let v = 0; v < A[0].length / 4; v++) { for (let a = 0; a < 3; a++) { pos.push(c[k][a] + A[0][v * 4 + a] / GRID); nor.push(A[1][v * 4 + a] / 127); } from.push([A, v]); } for (const v of I) solid.push(v + b); for (let t = 0; t < I.length; t += 3) rock.push(k === 'rock' ? 1 : 0); if (k === 'rock') for (const v of I) idx.push(v + b); } if (c.hit) i += 2; }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), idx: Uint32Array.from(idx), solid: Uint32Array.from(solid), rock: Uint8Array.from(rock), from };
}
/** How much of what is in front of each point of the rock is open, 0 to 1: what sees only the backs of rock is inside of it. */
export function open(S) {
  const R = new Rays(build(S.pos, S.solid)), out = new Float32Array(S.pos.length / 3).fill(-1); for (const v of S.idx) { if (out[v] >= 0) continue; const o = v * 3, n = Math.hypot(S.nor[o], S.nor[o + 1], S.nor[o + 2]) || 1, nx = S.nor[o] / n, ny = S.nor[o + 1] / n, nz = S.nor[o + 2] / n, sign = nz >= 0 ? 1 : -1, A = -1 / (sign + nz), B = nx * ny * A; let back = 0;
    for (let j = 0; j < RAYS; j++) { const e = (j + .5) / RAYS, a = j * 2.399963 + v, q = Math.sqrt(e), x = Math.cos(a) * q, y = Math.sin(a) * q, z = Math.sqrt(1 - e); if (R.cast(S.pos[o] + nx * LIFT, S.pos[o + 1] + ny * LIFT, S.pos[o + 2] + nz * LIFT, (1 + sign * nx * nx * A) * x + B * y + nx * z, sign * B * x + (sign + ny * ny * A) * y + ny * z, -sign * nx * x - ny * y + nz * z, 90, false) && R.back && S.rock[R.hit]) back++; } out[v] = 1 - back / RAYS; }
  return out;
}
/** Light and where it comes from (six numbers a point) with what is buried filled in from its neighbours that look the same way. */
export function relight(S, free, was) {
  const n = free.length, near = Array.from({ length: n }, () => []), place = new Map(), dot = (a, b) => S.nor[a * 3] * S.nor[b * 3] + S.nor[a * 3 + 1] * S.nor[b * 3 + 1] + S.nor[a * 3 + 2] * S.nor[b * 3 + 2], far = (a, b) => Math.hypot(S.pos[a * 3] - S.pos[b * 3], S.pos[a * 3 + 1] - S.pos[b * 3 + 1], S.pos[a * 3 + 2] - S.pos[b * 3 + 2]); const seen = new Set(), join = (a, b, w) => { const k = a < b ? a * n + b : b * n + a; if (seen.has(k)) return; seen.add(k); near[a].push([b, w]); near[b].push([a, w]); };
  for (let t = 0; t < S.idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = S.idx[t + k], b = S.idx[t + (k + 1) % 3]; join(a, b, Math.max(.08, dot(a, b)) / (far(a, b) + .05)); }
  const twins = []; for (const v of new Set(S.idx)) { const k = [0, 1, 2].map(a => Math.round(S.pos[v * 3 + a] * 256)).join(); let L = place.get(k); if (!L) place.set(k, L = []); for (const u of L) if (dot(u, v) > .8) { join(u, v, 40); twins.push([u, v]); } L.push(v); }
  const own = Float32Array.from(free, f => { const x = Math.min(1, Math.max(0, (f - .45) / .4)); return x * x * (3 - 2 * x); }), now = Float32Array.from(was), todo = []; for (const v of new Set(S.idx)) if (own[v] < .999) todo.push(v); /* first only from what is in the open, a ring further every time */
  const lit = Uint8Array.from(own, o => (o > .5 ? 1 : 0)); let left = todo.filter(v => !lit[v]); for (let ring = 0; ring < 60 && left.length; ring++) { const got = []; for (const v of left) { let w = 0; const s = [0, 0, 0, 0, 0, 0]; for (const [u, g] of near[v]) if (lit[u]) { w += g; for (let k = 0; k < 6; k++) s[k] += now[u * 6 + k] * g; } if (w) got.push([v, s.map(x => x / w)]); } if (!got.length) break; for (const [v, s] of got) { lit[v] = 1; for (let k = 0; k < 6; k++) now[v * 6 + k] = s[k]; } left = left.filter(v => !lit[v]); }
  for (let round = 0; round < 40; round++) for (const v of todo) { if (!lit[v]) continue; let w = 0; const s = [0, 0, 0, 0, 0, 0]; for (const [u, g] of near[v]) if (lit[u]) { w += g; for (let k = 0; k < 6; k++) s[k] += now[u * 6 + k] * g; } if (w) for (let k = 0; k < 6; k++) now[v * 6 + k] = was[v * 6 + k] * own[v] + s[k] / w * (1 - own[v]); }
  for (let k = 0; k < 3; k++) for (const v of todo) now[v * 6 + k] = Math.max(now[v * 6 + k], was[v * 6 + k]); for (let r = 0; r < 4; r++) for (const [a, b] of twins) for (let k = 0; k < 6; k++) now[a * 6 + k] = now[b * 6 + k] = (now[a * 6 + k] + now[b * 6 + k]) / 2; return now;
}
export function read(file) { const raw = new Uint8Array(gunzipSync(readFileSync(file))), many = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + new DataView(raw.buffer, raw.byteOffset).getUint32(0, true)))).lists.map(l => l[1]); let F; for (const r of unpack(raw)) F = r; return { head: F.head, lists: F.lists, many }; }
export const lightOf = S => { const L = new Float32Array(S.from.length * 6); S.from.forEach(([A, v], i) => { for (let k = 0; k < 3; k++) { L[i * 6 + k] = A[LIGHT][v * 4 + k]; L[i * 6 + 3 + k] = A[TOWARD][v * 4 + k]; } }); return L; };

/** Reads the map in `from`, gives its rock the better light and writes it to `to`. */
export function mend(from, to = from) {
  const t0 = Date.now(), { head, lists, many } = read(from), S = skin(head, lists), free = open(S), was = lightOf(S), now = relight(S, free, was); let n = 0;
  const mine = new Set(S.idx); S.from.forEach(([A, v], i) => { if (!mine.has(i)) return; let d = 0; for (let k = 0; k < 3; k++) { d += Math.abs(now[i * 6 + k] - was[i * 6 + k]); } if (d <= 6) return; n++; /* rounded like all the rest of it, which packs better */ for (let k = 0; k < 3; k++) { A[LIGHT][v * 4 + k] = Math.min(254, Math.round(now[i * 6 + k] / 2) * 2); A[TOWARD][v * 4 + k] = Math.max(-126, Math.min(126, Math.round(now[i * 6 + 3 + k] / 9) * 9)); } });
  const zip = gzipSync(pack(head, lists.map((a, i) => [a, many[i]])), { level: 9 }); writeFileSync(to, zip); console.log(`${mine.size} points of rock, ${n} have another light now, ${(zip.length / 1e6).toFixed(2)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
if (process.argv[1]?.endsWith('relight.mjs')) { const [, , level, from = new URL(`../../assets/${level === '4' ? 'rift' : 'abyss'}.bin`, import.meta.url), to] = process.argv; mend(from, to); }
