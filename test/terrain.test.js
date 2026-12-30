// The two deepest maps, level three of the mine and the Nerite Rift: what you touch is what you see, nothing hangs in the air by itself, and there is no hole to look through.
import test from 'node:test'; import assert from 'node:assert'; import { finished, dirs, onFace, flood } from '../tools/caves/finished.mjs'; import { read, skin, lightOf } from '../tools/caves/relight.mjs'; import { POCKETS } from '../js/riftplan.js'; import { HATCH } from '../js/abyssplan.js'; import { ashore } from '../js/minerules.js'; import { BASE } from '../js/caveplan.js'; import { Vector3 } from '../vendor/three.module.js';
const LEVELS = { 'level three': finished('abyss.bin'), 'the Rift': finished('rift.bin') }, level3 = LEVELS['level three']; let seed = 5; const rnd = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 4294967296, spot = (P, I, t) => onFace(P, I, t, rnd);

for (const [name, L] of Object.entries(LEVELS)) {
  test(`${name}: your hands stop where you see the rock, not in front of it and not behind it`, () => {
    let all = 0, off = 0, worst = 0; const at = []; for (let t = 0; t < L.idx.length / 3; t += 5) { if (L.kind[t]) continue; const { p, n, area } = spot(L.pos, L.idx, t); if (area < 1e-3) continue; all += area; const d = L.hold.cast(p[0] + n[0] * .1, p[1] + n[1] * .1, p[2] + n[2] * .1, -n[0], -n[1], -n[2], .7, false) ? Math.abs(L.hold.t - .1) : .6; if (d > .11) { off += area; if (d > worst) { worst = d; at[0] = p; } } }
    assert.ok(off / all < .001, `${(off / all * 100).toFixed(1)}% of the rock is not where it looks, by up to ${worst.toFixed(2)} m, for example at ${at[0]?.map(v => v.toFixed(1))}`);
  });
  test(`${name}: nothing solid that you cannot see`, () => {
    let all = 0, off = 0, one = null; const D = dirs(14); for (let t = 0; t < L.cidx.length / 3; t += 7) { const { p, n, area } = spot(L.cpos, L.cidx, t); if (area < 1e-3) continue; all += area; let near = false; for (const [x, y, z] of [n, n.map(v => -v), ...D]) if (L.see.cast(...p, x, y, z, .3, false) || L.see.cast(p[0] - x * .01, p[1] - y * .01, p[2] - z * .01, x, y, z, .3, false)) { near = true; break; } if (!near) { off += area; one ||= p; } }
    assert.ok(off / all < .01, `${(off / all * 100).toFixed(1)}% of what is solid is further than 30 cm from anything you see, for example at ${one?.map(v => v.toFixed(1))}`);
  });
  test(`${name}: no stone hangs in the air`, () => {
    // every lump of rock that is a piece of its own has to touch something, with an edge that goes through it or with a corner right next to it
    const { pos, idx, kind, see } = L, n = pos.length / 3, key = new Map(), up = new Uint32Array(n).map((_, i) => i), root = i => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }; const rock = new Set(); for (let t = 0; t < kind.length; t++) if (!kind[t]) for (let k = 0; k < 3; k++) rock.add(idx[t * 3 + k]); for (const i of rock) for (const o of [0, .5]) { const k = o + ':' + Math.floor(pos[i * 3] / .006 + o) + ',' + Math.floor(pos[i * 3 + 1] / .006 + o) + ',' + Math.floor(pos[i * 3 + 2] / .006 + o), j = key.get(k); if (j === undefined) key.set(k, i); else up[root(i)] = root(j); } for (let t = 0; t < kind.length; t++) if (!kind[t]) { const a = root(idx[t * 3]); up[root(idx[t * 3 + 1])] = a; up[root(idx[t * 3 + 2])] = a; }
    const lumps = new Map(); for (let t = 0; t < kind.length; t++) if (!kind[t]) { const r = root(idx[t * 3]); if (!lumps.has(r)) lumps.set(r, []); lumps.get(r).push(t); } const P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], D = dirs(12), loose = [];
    for (const [r, T] of lumps) { if (T.length > 5000) continue; const other = () => kind[see.hit] || root(idx[see.hit * 3]) !== r; let held = false; for (const t of T) { for (let k = 0; k < 3 && !held; k++) { const a = P(idx[t * 3 + k]), b = P(idx[t * 3 + (k + 1) % 3]), d = b.map((v, q) => v - a[q]), l = Math.hypot(...d); if (l > 1e-3) for (let o = 0, m = 0; m < 6 && o < l && see.cast(...a.map((v, q) => v + d[q] / l * o), ...d.map(v => v / l), l - o, false); m++) { if (other()) { held = true; break; } o += see.t + 1e-4; } } if (held) break; } if (!held) for (const t of T) { const a = P(idx[t * 3]); for (const d of D) if (see.cast(...a, ...d, .05, false) && other()) { held = true; break; } if (held) break; } if (!held) loose.push(P(idx[T[0] * 3])); }
    assert.equal(loose.length, 0, `${loose.length} loose stones, for example at ${loose.slice(0, 4).map(p => p.map(v => v.toFixed(1)).join()).join(' and ')}`);
  });
}
for (const [name, file] of [['level three', 'abyss.bin'], ['the Rift', 'rift.bin']]) test(`${name}: no dark patch where one piece of rock runs into another`, () => {
  // corners inside of other rock are black by nature, but they belong to faces one sees a part of: they have to look like the corners of the same face in the open
  const { head, lists } = read(new URL('../assets/' + file, import.meta.url)), S = skin(head, lists), light = lightOf(S), { see, kind } = LEVELS[name], D = dirs(24), N = v => [S.nor[v * 3], S.nor[v * 3 + 1], S.nor[v * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], lum = v => light[v * 6] * .3 + light[v * 6 + 1] * .5 + light[v * 6 + 2] * .2;
  const open = v => { const n = N(v), p = n.map((x, k) => S.pos[v * 3 + k] + x * .035); let all = 0, back = 0; for (const d of D) { if (dot(d, n) < .15) continue; all++; if (see.cast(...p, ...d, 90, false) && see.back && !kind[see.hit]) back++; } return 1 - back / all; };
  let pairs = 0, dark = 0, one = null; for (let i = 0; i < 9000; i++) { const t = Math.floor(rnd() * S.idx.length / 3) * 3, T = [S.idx[t], S.idx[t + 1], S.idx[t + 2]], o = T.map(open); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { if (o[a] < .9 || o[b] > .3 || dot(N(T[a]), N(T[b])) < .8 || lum(T[a]) < 16) continue; pairs++; if (lum(T[b]) < lum(T[a]) * .4) { dark++; one ||= [0, 1, 2].map(k => S.pos[T[a] * 3 + k].toFixed(1)).join(); } } }
  assert.ok(dark <= pairs * .04, `${dark} of ${pairs} buried corners are dark, for example next to ${one}`);
});
test('nobody looks through the ground where the tunnel comes out at the lake', () => {
  const { see, kind } = LEVELS['the Rift'], D = dirs(1500), bad = []; for (const p of [[-12.9, -119.9, -102.9], [-14, -119.9, -104], [-12.9, -118.8, -105.1], [-23.9, -113.3, -100.7], [-20.6, -114.4, -101.8], [-21.7, -114.4, -99.6], [-10.5, -119.3, -115.7], [-8.4, -112.8, -105], [-16, -110, -100], [-17.6, -110, -96.5]]) for (const d of D) {
    if (!see.cast(...p, ...d, 300, false)) { bad.push([p, d]); continue; } if (kind[see.hit] || !see.back) continue; const t = see.t; if (!see.cast(...p.map((v, k) => v + d[k] * (t + .002)), ...d, .4, false) || (see.back && !kind[see.hit])) bad.push([p, d]); }
  assert.ok(bad.length < 4, `${bad.length} of ${10 * D.length} looks go through a hole, for example from ${bad[0]?.[0]} towards ${bad[0]?.[1].map(v => v.toFixed(2))}`);
});
test('nobody slips behind the rock in the four hollows with air in them', () => {
  const L = LEVELS['the Rift']; for (const P of POCKETS) {
    const { been, gaps } = flood(L, [P.x, P.y + 1.2, P.z], .8, ([x, y, z]) => y < P.y + P.up && y > P.y - P.down && Math.hypot(x - P.x, z - P.z) < P.r); assert.ok(been.size > 600, `${P.name}: only ${been.size} cubes of open space`);
    assert.equal(gaps.length, 0, `${P.name}: ${gaps.length} ways through the rock, for example at ${gaps[0]?.[0].map(v => v.toFixed(1))}`);
  }
});

test('the ramp of the ship reaches the ground: nobody bumps into its end, and nobody crawls in under it', () => {
  const X = new Vector3(1, 0, 0), at = (x, y) => { const p = new Vector3(x, y, -.07).applyAxisAngle(X, HATCH.open); return ashore(p.x, p.y, p.z + HATCH.z); };
  for (const x of [-1.1, -.55, 0, .55, 1.1]) { const p = at(x, HATCH.h - .02), y = p.y - BASE; assert.ok(level3.hold.cast(p.x, y + 1, p.z, 0, -1, 0, 5, false), `${x}`); const over = level3.hold.t - 1; assert.ok(over < .14, `${x}: its end hangs ${over.toFixed(2)} m over the ground`); assert.ok(over > -.35, `${x}: its end is ${(-over).toFixed(2)} m deep in the ground`); }
});
