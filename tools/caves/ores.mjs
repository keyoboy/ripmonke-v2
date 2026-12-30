// Finds the places ores can grow at, on the finished maps of level three and of the Nerite Rift, and writes js/orespots.js: node tools/caves/ores.mjs
// Which of them have one, and which kind it is, is drawn anew in every room: see js/oreplan.js.
import { writeFileSync } from 'node:fs'; import { finished, dirs, onFace, flood } from './finished.mjs'; import { ISLES } from './abyss.mjs'; import { SEA, LAKE, PIT, BOULDER } from '../../js/abyssplan.js'; import { ROOMS, roomAt, melt, surface, SHORE, HOME, STILL, inWay } from '../../js/riftplan.js'; import { ZONES } from '../../js/oreplan.js';
let seed = 77; const rnd = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 4294967296, away = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), D = dirs(26), log = (...a) => console.log(((performance.now()) / 1000).toFixed(1).padStart(6) + 's', ...a);

/** Would an ore that grows at p look right there, and can it be hit? The ground around it is even, nothing is in its way, and nothing has been put there already. */
function good(L, p, n) {
  const a = Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], l = Math.hypot(...u), U = u.map(v => v / l), W = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]], at = (r, t, h) => p.map((v, k) => v + n[k] * h + (U[k] * Math.cos(t) + W[k] * Math.sin(t)) * r);
  for (const [r, m] of [[.14, 5], [.30, 9]]) for (let i = 0; i < m; i++) { const q = at(r, i / m * 6.283, .4); if (!L.see.cast(...q, -n[0], -n[1], -n[2], .62, false) || L.kind[L.see.hit] || L.see.back || L.see.t < .24 || L.see.t > .56) return false; }
  const c = at(0, 0, .62), e = at(0, 0, .30); for (const d of D) { if (L.see.cast(...c, ...d, .48, false)) return false; if (L.see.cast(...e, ...d, .75, false) && L.kind[L.see.hit]) return false; } return true;
}
/** Goes over the rock in any order and keeps what is good, no two closer together than `apart`. which(p, n): the zone a place belongs to and how big an ore may get there, or null. most: how many each zone needs. */
function search(L, apart, which, most, secs) {
  const n = L.idx.length / 3, sum = new Float64Array(n); let all = 0; for (let t = 0; t < n; t++) { if (!L.kind[t]) { const o = onFace(L.pos, L.idx, t, () => .3); if (which(o.p, o.n)) all += Math.min(o.area, 6); } sum[t] = all; }
  const out = new Map(), taken = new Map(), key = (x, y, z) => x + ',' + y + ',' + z, cell = p => p.map(v => Math.floor(v / apart)), until = performance.now() + secs * 1000, count = new Map(); let tries = 0;
  while (performance.now() < until && [...most].some(([z, m]) => (count.get(z) || 0) < m)) {
    tries++; const w = rnd() * all; let a = 0, b = n - 1; while (a < b) { const m = (a + b) >> 1; if (sum[m] < w) a = m + 1; else b = m; } if (L.kind[a]) continue; const o = onFace(L.pos, L.idx, a, rnd), z = which(o.p, o.n); if (!z || (count.get(z[0]) || 0) >= (most.get(z[0]) || 0)) continue;
    const c = cell(o.p); let free = true; for (let i = -1; i < 2 && free; i++) for (let j = -1; j < 2 && free; j++) for (let k = -1; k < 2 && free; k++) for (const q of taken.get(key(c[0] + i, c[1] + j, c[2] + k)) || []) if (away(q, o.p) < apart) { free = false; break; } if (!free || !good(L, o.p, o.n) || (z[2] && !z[2](o.p, o.n))) continue;
    const kk = key(...c); if (!taken.has(kk)) taken.set(kk, []); taken.get(kk).push(o.p); if (!out.has(z[0])) out.set(z[0], []); out.get(z[0]).push([...o.p, ...o.n, z[1]]); count.set(z[0], (count.get(z[0]) || 0) + 1);
  }
  log(`${tries} tries,`, [...out].map(([z, l]) => `${z} ${l.length}`).join(', ')); return out;
}
const slots = level => new Map(ZONES.filter(z => z.level === level).map(z => [z.name, z.slots * 5]));

/** Level three: where people get to, on the hills in the lava, at the crash and around the lake, and never where it burns. */
function three() {
  const L = finished('abyss.bin'), S = L.head.spots, HARD = ['far', 'south', 'ash', 'nest', 'perch', 'shelf', 'rest', 'pier', 'post'], keep = [...S.buyer, ...S.picks, ...S.back, ...S.fire].map(p => [p.slice(0, 3), 2.6]), way = BOULDER.to;
  const round = [[6, -36.2, -27, 7, -39.4, -34, 'near'], [-15.4, -71, -26, 7, -73, -69, 'near'], [24, -88.6, -36, 11, -91, -87, 'near'], [44, -88.6, -46, 10, -91, -87, 'near'], [-9, -88.6, -52, 9, -91, -87, 'near'], [40, -89, -70, 8, -91.4, -87, 'far'], [-62, -89.6, -9, 7, -92, -88, 'near'], [-42, -89, -34, 11, LAKE + .1, -87.6, 'near'], [-64, -89, -38, 10, LAKE + .1, -87.6, 'near'], [-43, -89, -57, 10, LAKE + .1, -87.6, 'far'], [-52, -89.4, -62, 8, LAKE + .1, -87.6, 'far']];
  const stand = (p, n) => { const q = p.map((v, k) => v + n[k] * .85), c = L.hold; if (!c.cast(...q, 0, -1, 0, 2.6, false)) return false; const y = q[1] - c.t; if (y < p[1] - 2.4 || c.back) return false; const o = c.hit * 3, P = [0, 1, 2].map(k => [0, 1, 2].map(m => L.cpos[L.cidx[o + k] * 3 + m])), u = P[1].map((v, k) => v - P[0][k]), v = P[2].map((x, k) => x - P[0][k]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return N[1] / Math.hypot(...N) > .55; }; // somebody can stand right in front of it
  return search(L, 2.1, (p, n) => {
    if (n[1] < -.05 || p[1] < SEA + 3) return null; for (const [q, r] of keep) if (away(p, q) < r) return null; { const x = p[0] - PIT.x, z = p[2] - PIT.z, s = Math.max(0, Math.min(BOULDER.far, x * way[0] + z * way[1])); if (Math.hypot(x - way[0] * s, z - way[1] * s) < 3.4 && p[1] < PIT.y + 3) return null; }
    for (const [id, [x, z, y, a, b]] of Object.entries(ISLES)) if (((p[0] - x) / (a + 1.5)) ** 2 + ((p[2] - z) / (b + 1.5)) ** 2 < 1 && p[1] > y - 1.2 && p[1] < y + 1.7) return [HARD.includes(id) ? 'far' : 'near', .9 + rnd() * .3, stand];
    for (const [x, y, z, r, lo, hi, name] of round) if (Math.hypot(p[0] - x, p[2] - z) < r && Math.abs(p[1] - y) < 6 && p[1] > lo && p[1] < hi) return [name, .9 + rnd() * .3, stand]; return null;
  }, slots(3), 25);
}
/** The Rift: everywhere somebody can swim to, and under water but for the hollows with air in them. */
function four() {
  const L = finished('rift.bin'), zone = {}; ROOMS.forEach((m, i) => { zone[m.name] = i < 6 ? 'lake' : i < 13 ? 'outer' : i < 17 ? 'deep' : i < 21 ? 'fire' : 'air'; });
  // what cubes of a metre do not get to, from the shore on, nobody gets to
  const { been, key } = flood(L, [SHORE.x, SHORE.y + 1.4, SHORE.z], 1, ([, y, z]) => z < -84 && y < STILL + 16); log(`${been.size} cubic metres somebody can swim to`); const free = (p, n) => been.has(key(p.map((v, k) => v + n[k] * .9)));
  return search(L, 3, (p, n) => {
    const m = roomAt(...p), z = zone[m.name], top = surface(...p); if (p[1] > top + (z === 'air' ? 2 : -.8) || p[2] > -88 || inWay(...p, 1) || Math.min(away(p, m.from), away(p, m.to)) > m.r * 1.35) return null; if (p[1] > top - 1.5 && n[1] < -.2) return null; // out of the water nobody reaches the ceiling
    if (away(p, [SHORE.x, SHORE.y, SHORE.z]) < 12.5 || away(p, HOME) < 5) return null; for (const q of [[0, 0, 0], [1.6, 0, 0], [-1.6, 0, 0], [0, 0, 1.6], [0, 0, -1.6]]) if (melt(p[0] + q[0], p[1] - 1.8, p[2] + q[2]) !== null || melt(p[0] + q[0], p[1], p[2] + q[2]) !== null) return null; return [z, 1 + rnd() * .5, free];
  }, slots(4), 25);
}
const A = process.argv[2] === '4' ? new Map() : three(), B = process.argv[2] === '3' ? new Map() : four(), all = new Map([...A, ...B]);
if (!process.argv[2]) {
  writeFileSync(new URL('../../js/orespots.js', import.meta.url), `// Where ores can grow, found on the finished maps by tools/caves/ores.mjs. For every zone (see oreplan.js), seven numbers for each place: x, y, z in centimetres, which way it\n// grows in percent (x, y, z), and how big an ore gets there in percent.\nexport const SPOTS = {\n${ZONES.map(z => `  ${z.name}: [${(all.get(z.name) || []).map(([x, y, w, a, b, c, s]) => { const N = [a, b + (b > .6 ? .5 : b > -.3 ? .15 : 0), c], l = Math.hypot(...N); return [x, y, w, ...N.map(v => v / l), s].map(v => Math.round(v * 100)).join(','); }).join(', ')}],`).join('\n')}\n};\n`);
  log('written');
}
export { all };
