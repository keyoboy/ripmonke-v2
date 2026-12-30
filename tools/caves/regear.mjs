// Makes the things that move in a finished map anew (ores, the pickaxe, sea scooters…) without building all of it again: node tools/caves/regear.mjs 3|4 [file]
// 3: level three of the mine (movers in abyssfill.mjs), 4: the Nerite Rift (riftgear.mjs). What those do not make stays the way it is.
import { gunzipSync, gzipSync } from 'node:zlib'; import { readFileSync, writeFileSync } from 'node:fs';
import { unpack, pack, LAYOUT } from '../../js/cavefile.js'; import { Kit } from './kit.mjs'; import { gear } from './gear.mjs';
const [, , level, to] = process.argv, file = to || new URL(`../../assets/${level === '4' ? 'rift' : 'abyss'}.bin`, import.meta.url), { movers } = await import(level === '4' ? './riftgear.mjs' : './abyssfill.mjs');
const raw = new Uint8Array(gunzipSync(readFileSync(file))), many = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + new DataView(raw.buffer, raw.byteOffset).getUint32(0, true)))).lists.map(l => l[1]); let F; for (const r of unpack(raw)) F = r;
const { head } = F, lists = F.lists.map((a, i) => [a, many[i]]), EACH = LAYOUT.length + 2; let first = 0; for (const c of head.chunks) for (const [k, n] of [['rock', LAYOUT.length + 1], ['prop', EACH], ['pane', EACH], ['hit', 2]]) if (c[k]) first += n;
const old = Object.entries(head.movers || {}), all = new Map(old.map(([name, at], i) => [name, { at, lists: lists.slice(first + i * EACH, first + (i + 1) * EACH) }])), K = new Kit(); movers(K); for (const [name, M] of Object.entries(K.movers)) all.set(name, gear(M));
head.movers = Object.fromEntries([...all].map(([name, m]) => [name, m.at])); const zip = gzipSync(pack(head, [...lists.slice(0, first), ...[...all.values()].flatMap(m => m.lists), ...lists.slice(first + old.length * EACH)]), { level: 9 });
writeFileSync(file, zip); console.log(`${Object.keys(K.movers).length} things made anew, ${all.size} in all, ${(zip.length / 1e6).toFixed(2)} MB`);
