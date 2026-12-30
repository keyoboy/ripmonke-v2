import test from 'node:test'; import assert from 'node:assert'; import { Vector3, Quaternion } from '../vendor/three.module.js';
import { BASE } from '../js/caveplan.js'; import { PIT, LID, BOULDER, PRINTS, winding, deepIn } from '../js/abyssplan.js'; import { MineRules, SHOVE, ROCK, prints, presses, rolled } from '../js/minerules.js'; import { CaveRules, EMPTY } from '../js/caverules.js'; import { Train } from '../js/train.js'; import { Locomotion } from '../js/locomotion.js';
import { girth } from '../tools/caves/boulder.mjs'; import { rock, walker } from './cavewalk.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), MOUTH = V(PIT.x, PIT.y + BASE, PIT.z);

// ---- who may push it
/** put(id, pair or null, more): somebody with their hands on that pair of prints, or next to the boulder. */
function game() {
  const L = [], P = new Map(), here = new Set(), r = new MineRules({ emit: m => L.push(structuredClone(m)), pose: id => P.get(id) || null, here: () => [...here], veins: () => null }), run = s => { for (let t = 0; t < s - 1e-6; t += .05) r.step(.05); };
  const put = (id, k, { off = 0, cross = false, one = false } = {}) => { here.add(id); const at = k === null ? [V(3, .3, 3), V(3, .3, 3.3)].map(p => p.add(MOUTH)) : prints[k].map((p, i) => p.clone().addScaledVector(V(...PRINTS[k][i].n), .045).add(V(0, off, 0))); if (cross) at.reverse(); if (one) at[1] = MOUTH.clone().add(V(4, 1, 0)); P.set(id, { head: { p: at[0].clone().add(V(.5, .1, 0)) }, hands: at.map(p => ({ p })) }); }; return { r, L, P, here, put, run };
}
test('it takes two players, each with both hands on a pair of prints', () => {
  const g = game(), still = why => assert.ok(!g.r.gone, why); g.put(0, 0); g.run(20); still('one alone'); g.put(1, null); g.run(20); still('the other one only watches'); g.put(1, 0); g.run(20); still('both on the same pair'); g.put(1, 1, { one: true }); g.run(20); still('with one hand'); g.put(1, 1, { off: .3 }); g.run(20); still('next to the prints');
  g.P.set(0, { head: { p: MOUTH }, hands: [{ p: prints[0][0] }, { p: prints[1][0] }] }); g.put(1, 1); g.run(20); still('one hand on each pair is not a pair'); g.put(0, 0); g.run(SHOVE.hold - .2); still('not at once'); assert.equal(g.L.length, 0); g.run(.4); assert.ok(g.r.gone); assert.deepEqual(g.L.at(-1).b, [1, 0]); assert.deepEqual([...g.L.at(-1).heave].sort(), [0, 1]); assert.ok(g.r.used); g.put(0, null); g.put(1, null); g.run(30); assert.ok(g.r.gone, 'and it stays open');
});
test('hands may lie the other way round, and whoever lets go begins again', () => { const g = game(); g.put(3, 1, { cross: true }); g.put(8, 0); g.run(SHOVE.hold * .8); g.put(8, null); g.run(SHOVE.hold); g.put(8, 0); g.run(SHOVE.hold * .8); assert.ok(!g.r.gone); g.run(SHOVE.hold * .4); assert.ok(g.r.gone); assert.deepEqual(g.L.at(-1).heave, [8, 3]); });
test('a hand may slip a little while you push', () => { const g = game(); g.put(0, 0); g.put(1, 1); g.run(.3); g.put(1, 1, { off: .26 }); g.run(SHOVE.hold); assert.ok(g.r.gone); });
test('nobody counts who is not in the caves, or has no pose', () => { const g = game(); g.put(0, 0); g.put(1, 1); g.here.delete(1); g.run(9); assert.ok(!g.r.gone); g.here.add(1); g.P.delete(1); g.run(9); assert.ok(!g.r.gone); g.P.delete(0); g.run(1); });
test('who joins later gets to know, and it lies there again when everybody has left the caves', () => {
  const g = game(); g.put(0, 0); g.put(1, 1); g.run(SHOVE.hold + 7); assert.equal(g.r.info().b[0], 1); assert.ok(Math.abs(g.r.info().b[1] - 7) < .3, g.r.info().b[1]); const L = [], c = new CaveRules({ below: g.r, train: new Train(), emit: m => L.push(m), pose: () => null, here: () => [...g.here] }), run = s => { for (let t = 0; t < s; t += .05) { c.step(.05); g.r.step(.05); } }; run(EMPTY + 5); assert.ok(g.r.gone, 'somebody is still there'); g.here.clear(); run(EMPTY + 5); assert.ok(!g.r.gone && !g.r.used); assert.equal(g.L.at(-1).b[0], 0);
});
test('it never shuts anybody in: a new room, or the host is gone, while somebody is down there', () => {
  const g = game(), [x, y, z] = winding(.4), at = p => g.P.set(4, { head: { p }, hands: [{ p }, { p }] }); g.here.add(4); at(V(PIT.x + 1.2, PIT.y + BASE + 3, PIT.z)); g.run(1); at(V(PIT.x + 3.4, PIT.y + BASE + .4, PIT.z)); g.run(1); assert.ok(!g.r.gone, 'not for somebody who stands next to it'); at(V(x, y + BASE + .5, z)); g.run(.1); assert.ok(g.r.gone); assert.ok(g.L.at(-1).b[1] > BOULDER.secs + ROCK, 'it is simply not there'); assert.ok(!g.L.at(-1).heave);
});

// ---- the prints
test('two pairs of hand prints, side by side, for people of this size', () => {
  const mid = prints.map(([a, b]) => a.clone().add(b).multiplyScalar(.5)); assert.ok(mid[0].distanceTo(mid[1]) > 1.2 && mid[0].distanceTo(mid[1]) < 2.4, 'room for two'); for (const [k, L] of prints.entries()) { assert.ok(L[0].distanceTo(L[1]) > .26 && L[0].distanceTo(L[1]) < .5); for (const p of L) assert.ok(p.y > MOUTH.y + .35 && p.y < MOUTH.y + .7); const out = mid[k].clone().sub(MOUTH).setY(0), left = L[0].clone().sub(L[1]); assert.ok(V(0, 1, 0).cross(out).dot(left) < 0, 'left hand on the left for whoever looks at it'); assert.ok(out.normalize().dot(V(BOULDER.to[0], 0, BOULDER.to[1])) < -.8, 'you push it the way it rolls'); }
  assert.ok(presses(prints[0].map(p => ({ p })), 0) && !presses(prints[0].map(p => ({ p })), 1)); for (const L of PRINTS) for (const { n } of L) assert.ok(girth(...n) > BOULDER.r - .02, 'the stone is smooth there');
});

// ---- the rock
const { ph } = await rock('abyss.bin'), { walk, fall, ground } = walker(ph, { low: PIT.low - 2, fire: -200 }), AXLE = V(BOULDER.to[1], 0, -BOULDER.to[0]);
test('it rolls out of the pit into its hollow, over the rock and not through it', () => {
  const S = [], N = 1500; for (let i = 0; i < N; i++) { const u = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - u * u), t = i * 2.39996323, n = [Math.cos(t) * r, u, Math.sin(t) * r]; S.push(V(...n).multiplyScalar(girth(...n))); } let was = rolled(0), low = -9, high = 9; assert.ok(was.p.distanceTo(MOUTH.clone().add(V(0, BOULDER.up, 0))) < .01 && was.turn === 0);
  for (let t = 0; t <= BOULDER.secs + ROCK + .3; t += .1) { const R = rolled(t), q = new Quaternion().setFromAxisAngle(AXLE, R.turn); if (t < BOULDER.secs) assert.ok(R.s >= was.s - 1e-9); assert.ok(R.p.distanceTo(was.p) < .3, 'no jumps'); let deep = 0; for (const d of S) { const p = d.clone().applyQuaternion(q), l = p.length(), h = ph.look(R.p, p.divideScalar(l), l); if (h) deep = Math.max(deep, l - h.d); } assert.ok(deep < .11, `${deep.toFixed(2)} m in the rock after ${t.toFixed(1)} s`); if (R.s > 2.2) { let gap = 9; for (const d of S) { const p = d.clone().applyQuaternion(q); if (p.y > -1) continue; const h = ph.look(R.p.clone().add(p).add(V(0, .3, 0)), V(0, -1, 0), 3); if (h) gap = Math.min(gap, h.d - .3); } low = Math.max(low, gap); } was = R; }
  assert.ok(low < .12, 'it does not hover: ' + low.toFixed(2)); assert.ok(Math.abs(was.s - BOULDER.far) < .005); assert.ok(BOULDER.far - BOULDER.r > 1.85, 'and the hole is free');
});
test('the pit is deep, one falls to the bottom of it from everywhere, and it belongs to level three', () => { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, p = fall([PIT.x + Math.cos(a) * .9, PIT.y + 1, PIT.z + Math.sin(a) * .9], 5); assert.ok(p[1] < PIT.low + 1.2, `${i}: ${p}`); assert.ok(deepIn(...p)); } });
test('one can walk up its wall and out again: without a jump to the top, and over the rim with one', () => {
  const up = (k, r) => { const [x, y, z] = winding(k, r); return [x, y + .4, z]; }, P = [...Array(24).keys()].map(i => up(i / 23, i > 17 ? 1.65 : 2.25)), [x, y, z] = up(1, 3.3); assert.equal(walk([[PIT.x, PIT.low + 1, PIT.z], ...P], 1), 0); assert.ok(walk([...P.slice(-4), [x, PIT.y + .5, z]], 1.3) <= 2); assert.ok(ground(x, PIT.y + 1.5, z) > PIT.y - .3);
  assert.throws(() => walk([[PIT.x, PIT.low + 1, PIT.z], ...P.map(([x, y, z]) => [PIT.x + (x - PIT.x) * .5, y, PIT.z + (z - PIT.z) * .5])], 1), /fell off/, 'and this would notice if one fell off');
});
test('nobody gets past it while it is shut, and one can walk round it', () => {
  const hull = []; for (let i = 0; i < 1400; i++) { const u = 1 - (i + .5) / 700, r = Math.sqrt(1 - u * u), t = i * 2.39996323, n = [Math.cos(t) * r, u, Math.sin(t) * r], g = girth(...n); hull.push(...n.map(v => v * g)); } ph.addMover(rolled(0).p, new Quaternion(), [new Float32Array(hull)]); ph.addCylinder(V(PIT.x, LID.y + BASE, PIT.z), .1, LID.r); ph.step(1 / 72); const H = V(0, 1.5, 0), REST = [V(-.2, 1.2, -.2), V(.2, 1.2, -.2)];
  walk([...Array(13).keys()].map(i => { const a = i / 12 * Math.PI * 2, x = PIT.x + Math.cos(a) * 3.05, z = PIT.z + Math.sin(a) * 3.05; return [x, ground(x, PIT.y + 2.2, z, 5) + .6, z]; }));
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, l = new Locomotion(ph.cast, () => -1e9); l.handsSolid = false; l.maxJump = 6.5; l.teleport(V(PIT.x + Math.cos(a) * 3.1, PIT.y + 1.3 + BASE, PIT.z + Math.sin(a) * 3.1), H); let low = 9; for (let t = 0; t < 5; t += 1 / 72) { l.vel.x = -Math.cos(a) * 3 + Math.sin(t * 2) * Math.sin(a) * 2; l.vel.z = -Math.sin(a) * 3 - Math.sin(t * 2) * Math.cos(a) * 2; if (l.grounded && t % 1 < .02) l.vel.y = 4.6; l.update(1 / 72, H, REST); const p = H.clone().add(l.offset).sub(MOUTH); if (Math.hypot(p.x, p.z) < 2.3) low = Math.min(low, p.y); } assert.ok(low > -.1, `got down to ${low.toFixed(2)} at ${i}`); }
});
