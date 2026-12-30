import test from 'node:test'; import assert from 'node:assert'; import { Vector3 } from '../vendor/three.module.js';
import { BASE } from '../js/caveplan.js'; import { GEMS, deepIn } from '../js/abyssplan.js'; import { ROOMS, under, riftIn, melt } from '../js/riftplan.js'; import { SPOTS } from '../js/orespots.js'; import { rock } from './cavewalk.js';
import { ZONES, PLACES, Lode, kindsIn, dice, draw, AMETHYST, TOPAZ, EMERALD, SAPPHIRE, RUBY, DIAMOND, VOLCANO, OPAL, BLOOD, BLACK, STARDUST } from '../js/oreplan.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), NEW = [VOLCANO, OPAL, BLOOD, BLACK, STARDUST], NORMAL = [AMETHYST, TOPAZ, EMERALD, SAPPHIRE, RUBY, DIAMOND], slots = name => PLACES.map((z, i) => [z, i]).filter(([z]) => z.name === name).map(([, i]) => i);
const spots = name => Array.from({ length: SPOTS[name].length / 7 }, (_, i) => SPOTS[name].slice(i * 7, i * 7 + 7).map(v => v / 100));
/** How often each kind grows in a zone, in percent, over a great many rooms. */
const share = (name, rooms = 900) => { const n = {}, S = slots(name); for (let r = 0; r < rooms; r++) { const L = new Lode(1000 + r * 7919); for (const i of S) for (const g of [0, 1]) { const k = L.ore(i, g).kind; n[k] = (n[k] || 0) + 1; } } for (const k in n) n[k] *= 100 / (rooms * S.length * 2); return n; };

test('the new ores have the names and the prices they were asked for with', () => {
  assert.deepEqual(NEW.map(k => [GEMS[k].name, GEMS[k].pay]), [['VOLCANO CRYSTAL', 109], ['OPAL', 70], ['BLOOD CRYSTAL', 40], ['BLACK BLOOD CRYSTAL', 20], ['STARDUST', 250]]); assert.equal(GEMS.length, 11); assert.deepEqual(NORMAL.map(k => GEMS[k].name), ['AMETHYST', 'TOPAZ', 'EMERALD', 'SAPPHIRE', 'RUBY', 'DIAMOND']);
});
test('every new ore grows in its own part of the Rift only, and as rarely as it should', () => {
  const S = Object.fromEntries(ZONES.map(z => [z.name, share(z.name)])), about = (zone, k, want, off) => assert.ok(Math.abs((S[zone][k] || 0) - want) < off, `${GEMS[k].name} in ${zone}: ${S[zone][k]} percent, not ${want}`);
  for (const [k, home] of [[VOLCANO, 'fire'], [OPAL, 'outer'], [BLOOD, 'outer'], [BLACK, 'outer'], [STARDUST, 'deep']]) for (const z of ZONES) assert.equal(!!S[z.name][k], z.name === home, GEMS[k].name + ' in ' + z.name);
  about('fire', VOLCANO, 4, 1); about('deep', STARDUST, 1.5, .5); about('outer', BLACK, 34, 2); about('outer', BLOOD, 16, 2); about('outer', OPAL, 7, 1.5); assert.ok(S.outer[BLACK] > S.outer[BLOOD] * 1.5 && S.outer[BLOOD] > S.outer[OPAL] * 1.5 && S.outer[OPAL] > S.fire[VOLCANO] && S.fire[VOLCANO] > S.deep[STARDUST] * 2, 'common, uncommon, rare, very rare, extremely rare');
  for (const z of ZONES) { assert.ok(Math.abs(Object.values(z.odds).reduce((a, b) => a + b) - 100) < 1e-9, z.name); assert.ok(NORMAL.filter(k => S[z.name][k] > 3).length >= 4, 'normal ores grow in every zone: ' + z.name); } assert.deepEqual(kindsIn(3), NORMAL); assert.deepEqual(kindsIn(4), [...NORMAL, ...NEW]);
});
test('every room has ores in other places, and everybody in a room sees the same ones', () => {
  const [a, b, c] = [5, 5, 6].map(s => new Lode(s)), where = (L, g = 0) => PLACES.map((_, i) => L.ore(i, g)); assert.deepEqual(where(a), where(b)); assert.deepEqual(where(a, 3), where(b, 3)); let same = 0; where(a).forEach((o, i) => { if (o.p.distanceTo(c.ore(i).p) < .01) same++; }); assert.ok(same < PLACES.length * .35, same + ' of them are where they were');
  assert.ok(new Set(Array.from({ length: 50 }, draw)).size > 45); for (let i = 0; i < 2000; i++) { const x = dice(i, i * 3, 7); assert.ok(x >= 0 && x < 1); } const D = Array(10).fill(0); for (let i = 0; i < 20000; i++) D[Math.floor(dice(i) * 10)]++; assert.ok(D.every(n => n > 1700 && n < 2300), D.join());
});
test('two ores never grow in the same place, and the next one always grows somewhere else', () => {
  for (const s of [1, 77, 4242]) { const L = new Lode(s); for (const g of [0, 1, 2]) { const all = PLACES.map((_, i) => L.ore(i, i % 3 ? g : 0).p); for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) assert.ok(all[i].distanceTo(all[j]) > .9, `room ${s}: ${i} and ${j}`); } for (let i = 0; i < PLACES.length; i++) for (let g = 0; g < 12; g++) assert.ok(L.ore(i, g).p.distanceTo(L.ore(i, g + 1).p) > .9, `slot ${i}, ${g}`); }
  for (const z of ZONES) { const n = spots(z.name).length; assert.ok(n >= z.slots * 5, `${z.name}: ${n} places for ${z.slots} ores`); }
});

// ---- the places, on the finished maps
const { ph } = await rock('abyss.bin', 'rift.bin'), zoneOf = r => (r < 6 ? 'lake' : r < 13 ? 'outer' : r < 17 ? 'deep' : r < 21 ? 'fire' : 'air');
test('every place is on the rock and not in it, with room for a player in front of it', () => {
  for (const z of ZONES) for (const [x, y, w, a, b, c, s] of spots(z.name)) {
    const p = V(x, y + BASE, w), n = V(a, b, c).normalize(), at = `${z.name} ${[x, y, w]}`, on = ph.look(p.clone().addScaledVector(n, .5), n.clone().negate(), 1.2); assert.ok(on && on.d > .3 && on.d < .8, `${at}: ${on ? 'the rock is ' + on.d.toFixed(2) + ' from it instead of .5' : 'there is no rock under it'}`); assert.ok(s > .6 && s < 1.8, at + ' ' + s);
    const l = ph.look(p.clone().addScaledVector(n, .3), n, 1.3); assert.ok(!l || l.d > .5, `${at}: a wall ${l?.d.toFixed(2)} in front of it`);
  }
});
test('every place is in its level, under water in the Rift but for the hollows with air, and none is in the lava', () => {
  let dry = 0;
  for (const z of ZONES) for (const [x, y, w, a, b, c] of spots(z.name)) {
    const at = `${z.name} ${[x, y, w]}`, q = [x + a * .4, y + b * .4, w + c * .4]; assert.equal(riftIn(...q), z.level === 4, at); if (z.level === 3) { assert.ok(deepIn(...q), at); continue; } assert.equal(melt(...q), null, at + ' is in the lava');
    if (z.name === 'air') dry += under(...q) === 0; else assert.ok(under(...q) > .3, at + ' is not under water');
  }
  assert.ok(dry > 5 && dry < 45, dry + ' places in the hollows are above the water');
});
test('each zone lies in its own rooms of the Rift', () => { const mid = Object.fromEntries(ZONES.filter(z => z.level === 4).map(z => [z.name, ROOMS.filter((_, i) => zoneOf(i) === z.name)])); for (const [name, R] of Object.entries(mid)) { assert.ok(R.length >= 4, name); let own = 0; const S = spots(name); for (const [x, y, w] of S) { let best = null, near = 1e9; ROOMS.forEach((m, i) => { for (const e of [m.from, m.to]) { const d = Math.hypot(e[0] - x, e[1] - y, e[2] - w); if (d < near) { near = d; best = i; } } }); if (zoneOf(best) === name) own++; } assert.ok(own > S.length * .5, `${name}: ${own} of ${S.length}`); } });
