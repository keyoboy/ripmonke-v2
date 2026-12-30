import test from 'node:test'; import assert from 'node:assert'; import { Vector3, Quaternion } from '../vendor/three.module.js';
import { BASE, GATE, WING, CARDS, READERS, lands } from '../js/caveplan.js'; import { SEA, LAKE, EDGE, STREAMS, SAUCER, HATCH, LEVERS, GEMS, deepIn, partOf } from '../js/abyssplan.js'; import { rock, walker } from './cavewalk.js';
import { MineRules, VEIN, FOLD, folded, sizeOf, SHIP, aboard, ashore, lever, underfoot } from '../js/minerules.js'; import { CaveRules, HOME, SLOT, EMPTY, TURN, FALL, CREAK, SWING, swung, reader } from '../js/caverules.js'; import { Train } from '../js/train.js'; import { lavaAt, seaAt } from '../js/caves.js'; import { swipe, SWIPE, tipOf } from '../js/pick.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), at = p => V(p[0], p[1] + BASE, p[2]);

// ---- the file, together with the one of the caves above it
const { ph, files: [one, { head, all }] } = await rock('caves.bin', 'abyss.bin'), S = head.spots, { ground, walk, hop, fall, swing } = walker(ph, { low: -97, fire: SEA });
const ramp = q => { const box = []; for (const x of [-1.13, 1.13]) for (const y of [0, 2.18]) for (const z of [-.07, .07]) box.push(x, y, z); return ph.addMover(ashore(0, 0, HATCH.z), SHIP.q.clone().multiply(new Quaternion().setFromAxisAngle(V(1, 0, 0), q)), [new Float32Array(box)]); };

test('the plan and the file name the same places', () => {
  const near = (a, b, d = .1) => assert.ok(a.distanceTo(at(b)) < d, a.toArray().join() + ' and ' + at(b).toArray().join()); near(ashore(0, 0, HATCH.z), S.hatch[0]); LEVERS.forEach((l, i) => near(lever(i), S.lever[i])); assert.ok(Math.hypot(S.galaxy[0][0] - SAUCER.x, S.galaxy[0][2] - SAUCER.z) < 1.5);
  assert.equal(head.veins.length > 60, true); for (const k of GEMS.keys()) assert.ok(head.veins.filter(v => v[6] === k).length > 9, GEMS[k].name); assert.ok(head.ropes.length > 30); assert.ok(all.length > 20);
});
test('which part of the caves a point is in', () => {
  for (const p of [[30, -29, -5], [28, -29, 0], S.hatch[0].map((v, i) => (i === 1 ? -40 : v)), [0, -38, -58], [-46, 4, -30], [33, -41, -56]]) assert.ok(!deepIn(...p), p.join()); for (const p of [[29, -29, -9], [27.4, -29, -15.5], [9.6, -35, -26.8], [-11, -41, -26.4], [-15.4, -45, -26], [-8, -75, -15]]) assert.ok(deepIn(...p), p.join());
  assert.equal(partOf(-15.4, -60, -26), 'shaft'); assert.equal(partOf(0, -38, -27), 'shaft'); assert.equal(partOf(-8, -80, 10), 'hall'); assert.equal(partOf(-50, -88, -44), 'garden'); assert.equal(partOf(30, -88, -44), 'crash'); assert.equal(partOf(15, -88, -57), 'ship'); assert.equal(partOf(55, -85, -15), 'hall');
});

// ---- on foot
const tunnel = [[24.8, -29.2, 9.4], [28.2, -29.2, 4], [30, -29.2, -2], [30, -29.2, -8], [27.4, -29.2, -15.5], [20.4, -31.4, -22.5], [9.6, -35.4, -26.8], [-2, -39.2, -27.6], [-9.6, -41.2, -26.6]];
test('from the end of the rails through the gate to the edge of the shaft, and back', () => { assert.ok(walk(tunnel) < 3); assert.ok(walk([...tunnel].reverse()) < 4); });
let foot; test('whoever falls down the shaft lands at the bottom, and from there it is a short walk to the camp', () => {
  foot = fall([-14.8, -41, -26]); assert.ok(foot[1] < -70 && foot[1] > -77, 'landed at ' + foot.map(v => v.toFixed(1))); assert.ok(walk([foot, [-12.6, -73, -21.6], [-9.6, -75, -17], [-6.2, -75, -12]]) < 3); walk([[-6.2, -75, -12], [-1.6, -75, -13.6]]); walk([[-6.2, -75, -12], [-13.4, -75, -13.6]]); walk([[-6.2, -75, -12], [.4, -74.5, -17.4]]);
});
const west = [[-6.2, -75, -12], [-16, -75.4, -12.4], [-22, -75.4, -12.6], [-32.6, -78.9, -11], [-43, -83.3, -6], [-51, -87.1, 2], [-56, -90, 10], [-56, -90, 13], [-61.4, -90.3, 3], [-63.4, -90.5, -7], [-59.4, -90.3, -16], [-55.4, -89.9, -23.4]], garden = [[-55.4, -89.9, -23.4], [-46, -89, -28], [-37, -89, -36], [-36.4, -89.4, -40.8] /* around the big green crystal */, [-32, -89, -43.4], [-29.6, -89.4, -44], [-23, -89, -47.6], [-14.6, -89.6, -49], [-7, -89.6, -46], [4, -89.6, -37.4], [12, -89.6, -35], [15, -89.6, -34.6]];
test('along the wall to the garden, on to the crash and up to the flying saucer', () => { assert.ok(walk(west) < 6); assert.ok(walk(garden) < 6); assert.ok(walk([...west].reverse()) < 8); assert.ok(walk([...garden].reverse()) < 8); });
test('along the other wall to the dock', () => { const L = [[-6.2, -75, -12], [2, -75.4, -13.4], [6, -75.4, -13.6], [16, -77.7, -13.2], [25.6, -80.9, -9.4], [34, -84.3, -4], [41, -87.5, 3], [44, -87.6, 6]]; assert.ok(walk(L) < 5); assert.ok(walk([...L].reverse()) < 8); });
/** A place in the saucer: the angle of the room and how far from the middle. */
const ship = (a, r = 7.76) => { const p = ashore(Math.cos(a * Math.PI / 180) * r, .5, Math.sin(a * Math.PI / 180) * r); return [p.x, p.y - BASE, p.z]; };
test('up the ramp and through every room of the saucer', () => {
  const m = ramp(HATCH.open); ph.step(1 / 72); try { const top = ashore(0, .6, HATCH.z - 1.2); assert.ok(walk([[15, -89.6, -34.6], [15, -89.4, -36.6], [15, -88.8, -39.6], [top.x, top.y - BASE, top.z], ship(90, 12.9), ship(90, 10), ship(90, 7.76)]) < 2);
    for (const a of [30, -30, -90, 210, 150]) { const s = a > 90 ? 1 : -1, L = []; for (let b = 90; s * (a - b) > 0; b += 10 * s) L.push(ship(b)); assert.ok(walk([...L, ship(a), ship(a, 9.6)]) < 4, 'the room at ' + a); } assert.ok(walk([ship(90), ship(90, 5), ship(90, 2.4), ship(130, 2.4)]) < 3, 'the bridge'); assert.ok(walk([ship(90), ship(90, 10), ship(90, 12.9), ship(90, 16.6), [15, -88.8, -39.6], [15, -89.6, -34.6]]) < 3, 'and out again'); } finally { ph.world.removeRigidBody(m); ph.step(1 / 72); }
});

// ---- on the chains
test('one can swing from the camp to the islands and through the canyon', () => {
  const R = head.ropes, on = (x, y, z, r) => { const g = ground(x, y, z, 14); assert.ok(g !== null, 'no ground at ' + [x, y, z]); return [x, g + .5, z, r]; }, go = (a, L, b, reach) => swing(a, L.map(i => R[i]), b, reach), rest = on(57.2, -87.5, -15.5, 2), heart = on(-7, -86, 17, 3);
  go(on(-6.6, -73, -9), [3], on(-5, -75.4, 2.6, 2.6), .7); go(on(-5.6, -75.4, 3.6), [4], heart, .7); go(on(-19.6, -87.6, 22.2), [5], on(-29, -90, 16.5, 3), .7); go(on(52, -88, -33.4), [29, 28, 27], rest, .7); // with a headset you have to come this close
  go(on(-1.5, -87, 33), [6], on(6.4, -91, 43.6, 3), 2.6); go(on(47.6, -86, 2), [24, 25, 26], rest, 2.6); go(rest, [27, 28, 29], on(52, -88, -33.4, 3), 2.6); // with a mouse you take a chain by looking at it
});

// ---- the rules of the third level
function game(n = 1, veins = head.veins) {
  const L = [], P = new Map(), r = new MineRules({ emit: m => L.push(m), pose: id => P.get(id) || null, here: () => [...P.keys()], veins: () => veins }), to = (id, p) => P.set(id, { head: { p: p.clone() }, hands: [{ p: p.clone().add(V(-.2, -.3, 0)) }, { p: p.clone().add(V(.2, -.3, 0)) }] }), run = s => { for (let t = 0; t < s; t += .05) r.step(.05); }; for (let i = 0; i < n; i++) to(i, at([-6, -75, -12])); return { r, L, P, to, run };
}
test('a lever opens the hatch, only from close by, and it takes its time', () => {
  const g = game(1); g.r.asked(0, { do: 'lever', i: 0 }); assert.ok(!g.r.open); g.to(0, ashore(1.4, .5, 19)); g.r.asked(0, { do: 'lever', i: 0 }); assert.ok(g.r.open); assert.deepEqual(g.L.at(-1).pull, [0, 0]); assert.ok(folded(true, 0) === 0 && folded(true, FOLD) === 1 && folded(true, FOLD / 2) === .5 && folded(false, FOLD) === 0); g.r.asked(0, { do: 'lever', i: 0 }); assert.ok(g.r.open, 'not while it moves'); g.run(FOLD + .2);
  assert.ok(underfoot(ashore(0, .7, HATCH.z + 1))); g.to(0, ashore(1, .7, HATCH.z + 1)); g.r.asked(0, { do: 'lever', i: 0 }); assert.ok(g.r.open, 'nobody gets squashed'); assert.deepEqual(g.L.at(-1).no, [0, 0]); g.to(0, ashore(1.9, .8, 17.2)); g.r.asked(0, { do: 'lever', i: 1 }); assert.ok(!g.r.open); g.run(1); g.to(0, ashore(0, .7, HATCH.z + 1)); g.run(.2); assert.ok(g.r.open, 'it goes back down when somebody steps on it');
});
test('a vein breaks after a few hits, grows back, and nobody hits it from afar or too fast', () => {
  const g = game(2), v = head.veins[20], near = at(v).add(V(v[3], v[4], v[5])), hits = () => g.L.filter(m => m.hit).map(m => m.hit); g.r.asked(0, { do: 'mine', n: 20 }); assert.equal(hits().length, 0, 'from afar'); g.to(0, near); for (let i = 0; i < 3; i++) g.r.asked(0, { do: 'mine', n: 20 }); assert.deepEqual(hits(), [[0, 20, 1]], 'too fast'); for (let i = 0; i < 6; i++) { g.run(.3); g.r.asked(0, { do: 'mine', n: 20 }); } assert.deepEqual(hits().at(-1), [0, 20, VEIN.hits]); assert.equal(hits().length, VEIN.hits);
  g.run(VEIN.back - 5); g.r.asked(0, { do: 'mine', n: 20 }); assert.equal(hits().length, VEIN.hits); assert.ok(g.r.used); g.run(8); assert.ok(!g.r.used, 'it has grown back'); g.r.asked(0, { do: 'mine', n: 20 }); assert.deepEqual(hits().at(-1), [0, 20, 1]); g.run(31); assert.ok(!g.r.used); for (let n = 1; n < VEIN.hits; n++) assert.ok(sizeOf(n) < sizeOf(n - 1)); assert.equal(sizeOf(VEIN.hits, 0), .2); assert.ok(sizeOf(VEIN.hits, VEIN.back) === 1);
});
test('nonsense does no harm, and without the rock nothing can be mined', () => { const g = game(1); for (const m of [{}, { do: 'mine' }, { do: 'mine', n: -1 }, { do: 'mine', n: 1e9 }, { do: 'mine', n: '__proto__' }, { do: 'lever', i: 'x' }]) { g.r.asked(0, m); g.r.asked(7, m); } assert.equal(g.L.length, 0); const h = game(1, null); h.r.asked(0, { do: 'mine', n: 3 }); assert.equal(h.L.length, 0); });

// ---- the key and the gate
function caves() {
  const L = [], P = new Map(), below = game(0).r, r = new CaveRules({ below, train: new Train(), emit: m => L.push(m), pose: id => P.get(id) || null, here: () => [...P.keys()] }), to = (id, p, up = .3) => { const q = at(p).add(V(0, up, 0)); P.set(id, { head: { p: q }, hands: [{ p: q.clone().add(V(-.2, -.3, 0)) }, { p: q.clone().add(V(.2, -.3, 0)) }] }); }; return { r, L, P, to, below, run: s => { for (let t = 0; t < s; t += .05) { r.step(.05); below.step(.05); } } };
}
test('the key opens the gate and nothing else, and all is as before when everybody has left', () => {
  const g = caves(); g.to(0, CARDS[2]); g.r.asked(0, { do: 'take', n: 2, h: 0 }); assert.equal(g.r.cards[2][0], 0); g.r.asked(0, { do: 'put', n: 2 }); assert.ok(!g.r.gate, 'too far from it'); g.to(0, READERS[2]); g.r.asked(0, { do: 'put', n: 2 }); assert.ok(g.r.gate && !g.r.open); assert.equal(g.r.cards[2][0], SLOT); assert.equal(g.L.at(-1).g[0], 1); g.below.open = true; g.run(20); assert.ok(g.r.gate); g.P.clear(); g.run(EMPTY + 3); assert.ok(!g.r.gate && !g.below.open); assert.equal(g.r.cards[2][0], HOME); assert.ok(TURN < FALL && FALL < CREAK && swung(CREAK) === 0 && swung(CREAK + SWING) === 1);
});
test('both keycards open the blast door without the key', () => { const g = caves(); g.r.cards = [[0, 2], [0, 2], [HOME, 0]]; for (const n of [0, 1]) { g.to(0, READERS[n]); g.r.asked(0, { do: 'put', n }); } assert.ok(g.r.open && !g.r.gate); });

// ---- the pickaxe
test('a swing with the mouse brings the steel tip down in front of you', () => {
  for (const [i, side] of [[0, -1], [1, 1]]) { const w = swipe(SWIPE.at, side), p = tipOf(i).applyAxisAngle(V(1, 0, 0), w.a).add(w.p), h = swipe(.26, side), q = tipOf(i).applyAxisAngle(V(1, 0, 0), h.a).add(h.p); assert.ok(p.z < -.75 && Math.abs(p.x) < .25 && p.y < .15 && p.y > -.5, 'hits at ' + p.toArray().map(v => v.toFixed(2))); assert.ok(q.y > p.y + .3 && q.z > p.z + .3, 'from ' + q.toArray().map(v => v.toFixed(2))); }
});
