import test from 'node:test'; import assert from 'node:assert'; import { gunzipSync } from 'node:zlib'; import { readFileSync } from 'node:fs';
import { Vector3, Quaternion } from '../vendor/three.module.js'; import { makeWorld } from '../js/physics.js'; import { Locomotion } from '../js/locomotion.js'; import { AREA, TOP, areaAt } from '../js/areas.js';
import { OPEN, HOLE, BASE, DROP, TREE, LID, WATER, LAVA, CARDS, READERS, BELLS, DOOR, LAB, LINE, FALLS, lands } from '../js/caveplan.js'; import { unpack, pack, LAYOUT } from '../js/cavefile.js'; import { depth, LAKES } from '../js/caveview.js';
import { Train, TOP as UP, LOW, RIDE, READY, LINGER, STAY, CARTS, LINK, whereabouts, stand, aloft } from '../js/train.js'; import { CaveRules, HOME, SLOT, NECK, EMPTY, ajar, hatAt, lies, HISS, SLIDE } from '../js/caverules.js'; import { filmic, seaAt, overLava, Caves } from '../js/caves.js'; import { plates } from '../js/train.js';
import { packPose, readPose, packPoses, readPoses, packBodies, readBodies } from '../js/net.js'; import { loadTestApe } from './util.js'; import { ApeSim } from '../js/apesim.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), dt = 1 / 72, H = V(0, 1.5, 0), REST = [V(-.2, 1.2, -.2), V(.2, 1.2, -.2)];

// ---- the file: the same one the game loads
let F; for (const r of unpack(new Uint8Array(gunzipSync(readFileSync(new URL('../assets/caves.bin', import.meta.url)))))) F = r; const { head, lists } = F, S = head.spots;
const ph = await makeWorld(), all = []; { let i = 0; for (const c of head.chunks) { for (const k of ['rock', 'prop', 'pane']) if (c[k]) i += LAYOUT.length + (k === 'rock' ? 0 : 1) + 1; if (c.hit) { const q = lists[i++], I = lists[i++], p = new Float32Array(q.length); for (let k = 0; k < q.length; k++) p[k] = q[k] / 512 + c.hit[k % 3] + (k % 3 === 1 ? BASE : 0); ph.addMesh(p, Uint32Array.from(I)); all.push(I.length / 3); } } ph.step(dt); }
const ground = (x, y, z, d = 4) => { const h = ph.look(V(x, y + BASE, z), V(0, -1, 0), d); return h && y - h.d; };

/** Walks like somebody with a keyboard, who jumps when they get stuck. Points [x, y, z] in plan heights. */
function walk(P) {
  const l = new Locomotion(ph.cast, () => -1e9); l.handsSolid = false; l.maxJump = 6.5; l.teleport(V(P[0][0], P[0][1] + BASE, P[0][2]), H); let still = 0, jumps = 0, was = null, n;
  for (let i = 1, t = 0; i < P.length; i++) for (;;) { n = H.clone().add(l.offset); const d = V(P[i][0] - n.x, 0, P[i][2] - n.z); if (d.length() < .35) break; assert.ok(t < 150 && jumps < 14 && n.y > BASE - 58, `stuck at ${[n.x, n.y - BASE, n.z].map(v => v.toFixed(1))} on the way to ${P[i]}`); d.setLength(2.6); l.vel.x = d.x; l.vel.z = d.z; if (still > .35 && l.grounded) { l.vel.y = 4.6; jumps++; still = 0; } l.swim(seaAt(n)); l.update(dt, H, REST); t += dt; const m = H.clone().add(l.offset); still = was && Math.hypot(m.x - n.x, m.z - n.z) < .5 * dt ? still + dt : Math.max(0, still - 2 * dt); was = m; }
  return jumps;
}

/** How far one swims from a place under water to the air, in steps of half a metre. */
function swim(from) {
  const D = .5, best = new Map([['0,0,0', 0]]), Q = [[0, 0, 0]], at = c => V(from[0] + c[0] * D, from[1] + c[1] * D + BASE, from[2] + c[2] * D); for (let c; (c = Q.shift());) { const a = at(c), n = best.get(c.join()); if (seaAt(a) !== null && a.y > seaAt(a) - .3) return n * D; if (n > 90) break; for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const e = c.map((v, k) => v + d[k]), k = e.join(); if (best.has(k)) continue; if (ph.cast(a, V(...d).multiplyScalar(D), .22)) continue; best.set(k, n + 1); Q.push(e); } } return Infinity;
}

test('the hole is open', () => { assert.equal(OPEN, true); });
test('the caves lie below every other map, and nothing else is there', () => { assert.equal(areaAt(BASE), 'caves'); assert.equal(areaAt(BASE - 45), 'caves'); assert.equal(areaAt(TREE - 1), 'caves'); assert.ok(TREE < LID && TOP.caves < LID && TOP.caves > TREE - 2); assert.equal(areaAt(LID + 1), 'monster'); for (const [k, y] of Object.entries(AREA)) if (k !== 'caves') assert.ok(y > LID, k); });
test('numbers survive being packed', () => { const a = Uint16Array.from([0, 65535, 3, 40000, 12, 9]), b = Int8Array.from([-128, 127, 0, -1]), c = Uint32Array.from([0, 1, 2, 2, 60000, 5]); let r; for (const x of unpack(pack({ hi: 1 }, [[a, 3], [b, 2], [c, 1]]))) r = x; assert.deepEqual(r, { head: { hi: 1 }, lists: [a, b, c] }); });
test('the plan and the file name the same places', () => {
  const near = (a, b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < .03, a + ' and ' + b); near(S.card1[0], CARDS[0]); near(S.hat[0], CARDS[1]); near(S.reader1[0], READERS[0]); near(S.reader2[0], READERS[1]); S.bell.forEach((b, i) => near(b, BELLS[i])); assert.ok(Math.abs(S.door[0][0] - DOOR.x) < .03 && Math.abs(S.door[0][2] - DOOR.z) < .03);
});
test('nothing is in the way of the drop, and it ends in deep water', () => {
  for (const [x, z] of [[0, 0], [.35, 0], [-.35, 0], [0, .35], [0, -.35]]) { const h = ph.cast(V(HOLE.x + x, TREE - 1, HOLE.z + z), V(0, -(DROP - 1.5), 0), .3); assert.equal(h, null, `at ${x}, ${z}: ${h && (h.t * (DROP - 1.5)).toFixed(1)} m down`); }
  assert.ok(depth(HOLE.x, -.1, HOLE.z) > 0); assert.ok(WATER.pool - ground(HOLE.x, -.5, HOLE.z, 30) > 5.5, 'the pool is ' + (WATER.pool - ground(HOLE.x, -.5, HOLE.z, 30)) + ' m deep');
});
test('the fall itself takes five seconds and hurts nobody', () => {
  const l = new Locomotion(ph.cast, () => -1e9); l.fall = 30; l.teleport(V(HOLE.x, TREE + .3, HOLE.z), H); let t = 0, wet = 0, low = 0; for (; t < 14; t += dt) { const e = H.y + l.offset.y; l.swim(seaAt(V(HOLE.x, e, HOLE.z))); l.update(dt, H, REST); if (!wet && l.wet > 0) wet = t; low = Math.min(low, H.y + l.offset.y - BASE); } assert.ok(wet > 4.6 && wet < 5.6, 'fell for ' + wet); assert.ok(low < -2 && low > -5.2, 'dived ' + low); assert.ok(Math.abs(H.y + l.offset.y - BASE) < .4, 'floats again');
});
test('you can walk to the train, and from the end of the line to the lava, and all through the lab', () => {
  const f = -38.4; walk([[S.station1[0][0], S.station1[0][1] + .6, S.station1[0][2]], [S.bell[0][0] - .4, 6, S.bell[0][2] - .6]]);
  assert.equal(walk([[11, f, -57.6], [6, f, -58], [-2, f, -58], [-20, f, -58], [-34, f, -58.4], [-47, f, -58], [-53, f, -58], [-59, f, -58]]), 0, 'through the blast door to the way out without a jump'); walk([[-12, f, -58], [-12, f, -53.6], [-9, f, -52]]); walk([[-20, f, -58], [-26, f, -57.6], [-26, f, -53], [-29, f, -47], [-36, f, -46], [-40, f, -50]]); walk([[-20, f, -58], [-14, f, -58.6], [-14, f, -63], [-22, f, -65.5], [-27.5, f, -69], [-33, f, -69], [-37, f, -69]]);
});
/** Like walk(), but for the stones in the lava: jumps where the ground ends. */
function hop(P) {
  const l = new Locomotion(ph.cast, () => -1e9); l.handsSolid = false; l.maxJump = 6.5; l.teleport(V(P[0][0], P[0][1] + BASE, P[0][2]), H); let t = 0, still = 0, was = null; const deep = (n, d) => { const h = ph.look(V(n.x + d.x * .5, n.y, n.z + d.z * .5), V(0, -1, 0), 3); return !h || h.n.y < .4; };
  for (let i = 1; i < P.length; i++) for (;;) { const n = H.clone().add(l.offset), d = V(P[i][0] - n.x, 0, P[i][2] - n.z), far = d.length(); if (far < .55 && l.grounded) break; assert.ok(t < 200 && n.y > BASE + LAVA + .5, `${t < 200 ? 'in the lava' : 'stuck'} at ${[n.x, n.y - BASE, n.z].map(v => v.toFixed(1))} on the way to ${P[i]}`); d.normalize(); const v = Math.min(2.6, far * 6); l.vel.x = d.x * v; l.vel.z = d.z * v; if (l.grounded && ((far > .7 && deep(n, d)) || still > .35)) { l.vel.x = d.x * 2.6; l.vel.z = d.z * 2.6; l.vel.y = 4.6; still = 0; } l.update(dt, H, REST); t += dt; const m = H.clone().add(l.offset); still = was && Math.hypot(m.x - n.x, m.z - n.z) < .5 * dt ? still + dt : 0; was = m; }
}
test('nothing is in the way: on foot from the pool to the train, and from the end of the line over the lava to the blast door, and back', () => {
  const there = [[-6, .3, -22], [-15, .9, -24.6], [-19, 1.4, -26.5], [-26, 1.8, -29], [-32, 2.3, -33.4], [-38, 2.8, -38], [-46, 3.4, -36.5], [-49, 3.3, -34], [-54.6, 4, -29.4], [-60, 4.6, -24.4], [-58.6, 4.5, -17.6], [-60, 4.6, -8], [-59, 4.6, 2], [-58, 4.6, 9], [-61.6, 5, 16], [-60.4, 5.5, 23], [-55, 5.6, 29.6], [-50, 5.6, 38], [-48.6, 5.6, 42]]; assert.ok(walk(there) < 4); assert.ok(walk(there.slice(1).reverse()) < 4);
  const on = [[24.8, -29.2, 9.4], [28.6, -29.2, 9.9], [31, -29.4, 10.2], [36.5, -29.3, 8.6], [41, -29.2, 5.4], [44.6, -29.2, 1.4], [49, -29.2, -3.4], [50, -29.2, -5], [47, -30, -13], [49.4, -33, -20], [46, -36.6, -26.4], [42.4, -38.6, -31.6], [41.6, -39, -35]]; assert.ok(walk(on) < 4); assert.ok(walk([...on].reverse()) < 4); walk([[41, -29.2, 5.4], [42.6, -29.2, 7.6], [46, -29.2, 9.2], [48.3, -29.2, 10.3]]);
  const stones = [[41.5, -40, -36.6], ...[[40.2, -39.2], [42.4, -41.6], [40.4, -44], [37.6, -45.6], [36.6, -48.6], [33.4, -46.6], [30.6, -48.4], [28, -50.4], [25.4, -52.2], [23.4, -52.9], [18, -55.4], [15.5, -57], [9, -58]].map(([x, z]) => [x, -40.6, z]), [5.2, -38.4, -58]]; hop(stones); hop([...stones].reverse());
});
test('one can swim from the jetty to the blue card', () => {
  const D = .4, a = [49.6, -31.4, 11.4], at = c => a.map((v, k) => v + c[k] * D), seen = new Map([['0,0,0', 0]]), Q = [[0, 0, 0]]; let m = Infinity; for (let i = 0; i < Q.length; i++) { const c = Q[i], p = at(c), n = seen.get(c.join()); if (Math.hypot(...p.map((v, k) => v - CARDS[0][k])) < .9) { m = n * D; break; } for (const s of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const e = c.map((v, k) => v + s[k]), k = e.join(), q = at(e); if (seen.has(k) || q[1] > WATER.flood - .1 || q[0] < 38 || q[0] > 82 || q[2] < -8 || q[2] > 52) continue; if (ph.cast(V(p[0], p[1] + BASE, p[2]), V(...s).multiplyScalar(D), .3)) continue; seen.set(k, n + 1); Q.push(e); } } assert.ok(m < 70, 'metres: ' + m);
});
test('every room of the lab is closed: no way to fall out of it', () => {
  for (const [k, [x0, y0, z0, x1, y1, z1]] of Object.entries(LAB)) for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) { const x = x0 + (x1 - x0) * i / 6, z = z0 + (z1 - z0) * j / 6; const g = ground(x, y1 - .4, z, 9); assert.ok(g !== null && g > y0 - .1, `${k} ${x.toFixed(1)}, ${z.toFixed(1)}: ${g}`); }
});
test('light and dust colours come out the way the renderer shows them', () => { const a = filmic([0, 0, 0]), b = filmic([9, 9, 9]), c = filmic([.2, .02, .01]); assert.ok(a.r < .001 && b.r > .95 && c.r > c.g && c.g >= c.b); });
test('water where there is water, lava where there is lava', () => {
  assert.equal(seaAt(V(-6, BASE - 1, -22)), BASE); assert.equal(seaAt(V(-6, BASE + 30, -22)), null); assert.equal(seaAt(V(...CARDS[0]).setY(CARDS[0][1] + BASE)), BASE + WATER.flood); assert.equal(seaAt(V(CARDS[1][0], CARDS[1][1] + BASE, CARDS[1][2])), null); assert.ok(overLava(V(CARDS[1][0], LAVA + BASE + 1, CARDS[1][2]))); assert.ok(!overLava(V(CARDS[0][0], CARDS[0][1] + BASE, CARDS[0][2]))); assert.ok(!overLava(V(-10, BASE - 38, -58)));
  for (const f of FALLS) { const [x, z] = lands(f); assert.ok(f.hot ? overLava(V(x, LAVA + BASE + .5, z)) : seaAt(V(x, BASE - .2, z)) === BASE, 'a fall ends in it'); } assert.equal(LAKES.length, 3);
});
test('the blue card is under water where one can swim to, and the hat never drifts into a stone', () => {
  const [x, y, z] = CARDS[0]; assert.ok(depth(x, y, z) > 4); assert.ok(!ph.world.projectPoint({ x, y: y + BASE, z }, true)?.isInside); const far = swim([x, y + .3, z]); assert.ok(far > 6 && far < 45, 'metres to the air: ' + far); for (let t = 0; t < 80; t += .5) { const p = hatAt(t), g = ground(p.x, LAVA + 1.4, p.z, 1.6); assert.ok(g === null || g < LAVA + .02, `stone at ${t} s: ${g}`); assert.ok(overLava(p)); }
  const near = Math.min(...Array.from({ length: 160 }, (_, i) => { const p = lies(1, i / 2); let b = 9; for (let a = 0; a < 6.28; a += .2) for (const r of [.6, 1, 1.4, 1.8]) { const g = ground(p.x + Math.cos(a) * r, LAVA + 2.4, p.z + Math.sin(a) * r, 2.3); if (g !== null && g > LAVA + .1) b = Math.min(b, r); } return b; })); assert.ok(near < 1.5, 'it comes within reach of a stone: ' + near);
});

// ---- the train
test('the train goes down, waits and comes back, without a jerk', () => {
  assert.deepEqual(whereabouts('top', 9), [UP, 0]); assert.deepEqual(whereabouts('low', 9), [LOW, 0]); assert.ok(RIDE.down > 18 && RIDE.down < 35 && RIDE.up > RIDE.down); for (const ph of ['down', 'up']) { let [s, v] = whereabouts(ph, 0); for (let t = dt; t < RIDE[ph]; t += dt) { const [a, b] = whereabouts(ph, t); assert.ok(Math.abs(a - s) < 14 * dt && Math.abs(b - v) < (t < 2 * dt ? .5 : 6 * dt), ph + ' ' + t.toFixed(2)); s = a; v = b; } assert.ok(Math.abs(s - (ph === 'down' ? LOW : UP)) < .3); }
});
test('the carts stay on the rails, hang together and never turn over', () => {
  for (let s = UP - 4; s < LOW; s += .5) { const a = stand(s), b = stand(s - LINK); assert.ok(a.p.distanceTo(b.p) > LINK * .9 && a.p.distanceTo(b.p) < LINK * 1.02, 'at ' + s); assert.ok(V(0, 1, 0).applyQuaternion(a.q).y > .8, 'upright at ' + s); }
  assert.ok(Array.from({ length: 200 }, (_, i) => UP + (LOW - UP) * i / 200).some(aloft), 'it flies over the gap'); assert.equal(new Train().carts.length, CARTS);
});
test('rock is nowhere in the way of the train or of a head in it', () => {
  let was = null; for (let s = UP - 3.3; s < LOW; s += .25) { const c = stand(s), up = V(0, 1, 0).applyQuaternion(c.q), p = c.p.clone().addScaledVector(up, 1.05); if (was) { const h = ph.cast(was, p.clone().sub(was), .34); assert.equal(h, null, `at ${s.toFixed(1)} m: ${[was.x, was.y - BASE, was.z].map(v => v.toFixed(1))}`); } was = p; }
});
test('who sits in a cart is in it until they really get out', () => { const t = new Train(), c = t.carts[1], at = (x, y, z) => V(x, y, z).applyQuaternion(c.q).add(c.p); assert.equal(t.seat(at(0, .7, 0)), 1); assert.equal(t.seat(at(0, .1, 0)), -1); assert.equal(t.seat(at(.5, .7, 0)), -1); assert.equal(t.seat(at(.5, .7, 0), 1), 1, 'leaning out'); assert.equal(t.seat(at(.7, .7, 0), 1), -1); assert.equal(t.seat(at(0, 1.7, 0)), -1); assert.equal(t.seat(at(0, 1.7, 0), 1), 1, 'standing up'); });

// ---- the rules
function game(n = 1) {
  const L = [], train = new Train(), P = new Map(), r = new CaveRules({ train, emit: m => L.push(m), pose: id => P.get(id) || null, here: () => [...P.keys()] }), put = (id, x, y, z) => { const p = V(x, y + BASE, z); P.set(id, { head: { p }, hands: [{ p: p.clone().add(V(-.2, -.3, 0)) }, { p: p.clone().add(V(.2, -.3, 0)) }] }); }, to = (id, a, up = .3) => put(id, a[0], a[1] + up, a[2]);
  for (let i = 0; i < n; i++) put(i, i, 2, 0); const run = (s, each) => { for (let t = 0; t < s; t += .05) { each?.(); r.step(.05); train.tick(.05); } }, last = k => L.filter(m => m[k] !== undefined).at(-1)?.[k]; return { r, L, P, train, put, to, run, last };
}
test('a card is taken only from close by, and only by one', () => {
  const g = game(2); g.r.asked(0, { do: 'take', n: 0, h: 1 }); assert.deepEqual(g.r.cards[0], [HOME, 0]); g.to(0, CARDS[0]); g.r.asked(0, { do: 'take', n: 0, h: 1 }); assert.deepEqual(g.r.cards[0].slice(0, 2), [0, 1]); assert.deepEqual(g.last('got'), [0, 0]); g.r.asked(1, { do: 'take', n: 0 }); assert.equal(g.r.cards[0][0], 0, 'not out of somebody\'s hand from afar'); g.r.asked(0, { do: 'wear', n: 0 }); assert.equal(g.r.cards[0][1], NECK);
});
test('both cards open the door, one does not, and a card stays in', () => {
  const g = game(1); g.to(0, CARDS[0]); g.r.asked(0, { do: 'take', n: 0 }); const h = hatAt(g.r.time); g.put(0, h.x, h.y - BASE + .5, h.z); g.r.asked(0, { do: 'take', n: 1 }); assert.deepEqual(g.r.cards.map(c => c[0]), [0, 0]); g.r.asked(0, { do: 'put', n: 0 }); assert.equal(g.r.cards[0][0], 0, 'too far from the reader'); g.to(0, READERS[0]); g.r.asked(0, { do: 'put', n: 0 }); assert.equal(g.r.cards[0][0], SLOT); assert.ok(!g.r.open); g.r.asked(0, { do: 'take', n: 0 }); assert.equal(g.r.cards[0][0], SLOT); g.to(0, READERS[1]); g.r.asked(0, { do: 'put', n: 1 }); assert.ok(g.r.open); assert.equal(g.L.at(-1).d[0], 1);
  assert.equal(ajar(true, 0), 0); assert.equal(ajar(true, HISS + SLIDE), 1); assert.equal(ajar(false, 99), 0); assert.ok(ajar(true, HISS + SLIDE / 2) > .4);
});
test('a card goes home when whoever has it leaves, and all is as before when nobody is left', () => {
  const g = game(2); g.to(0, CARDS[0]); g.r.asked(0, { do: 'take', n: 0 }); g.r.gone(0); assert.equal(g.r.cards[0][0], HOME); assert.deepEqual(g.last('lost'), [0]); g.r.asked(0, { do: 'take', n: 0 }); g.P.delete(0); g.run(2); assert.equal(g.r.cards[0][0], HOME); g.r.cards = [[SLOT, 0], [SLOT, 0]]; g.r.open = true; g.run(30); assert.ok(g.r.open, 'somebody is still there'); g.P.clear(); g.run(EMPTY - 5); assert.ok(g.r.open); g.run(8); assert.ok(!g.r.open); assert.deepEqual(g.r.cards.map(c => c[0]), [HOME, HOME]);
});
test('the train leaves when somebody gets in, waits at the bottom and comes back empty', () => {
  const g = game(1), sit = () => { const c = g.train.carts[1]; g.put(0, c.p.x, c.p.y - BASE + .7, c.p.z); }; g.run(3); assert.equal(g.train.at.ph, 'top'); sit(); g.run(READY - .6); assert.equal(g.train.at.ph, 'top'); assert.ok(g.train.at.go > 0); g.run(1); assert.equal(g.train.at.ph, 'down'); g.run(RIDE.down + .3, sit); assert.equal(g.train.at.ph, 'low'); g.run(6, sit); assert.equal(g.train.at.ph, 'low', 'who arrives has time to get out'); g.put(0, 20, -28, 9); g.run(LINGER - 3); assert.equal(g.train.at.ph, 'low'); g.run(5); assert.equal(g.train.at.ph, 'up'); g.run(RIDE.up + 1); assert.equal(g.train.at.ph, 'top');
});
test('getting out in time stops it, staying in brings you back up, and the bell calls it', () => {
  const g = game(1), sit = () => { const c = g.train.carts[0]; g.put(0, c.p.x, c.p.y - BASE + .7, c.p.z); }; sit(); g.run(2); g.put(0, 0, 2, 0); g.run(1); assert.equal(g.train.at.go, null); assert.equal(g.train.at.ph, 'top'); sit(); g.run(READY + 1); g.run(RIDE.down + STAY + 2, sit); assert.equal(g.train.at.ph, 'up'); g.run(RIDE.up + 1, () => g.put(0, 0, 2, 0)); assert.equal(g.train.at.ph, 'top');
  g.r.asked(0, { do: 'bell', i: 1 }); assert.equal(g.train.at.ph, 'top', 'not from here'); g.to(0, BELLS[1]); g.r.asked(0, { do: 'bell', i: 1 }); assert.equal(g.train.at.ph, 'down', 'it comes when you ring at the other end'); assert.equal(g.last('ding'), 1);
});
test('nonsense from others does no harm', () => { const g = game(1); for (const m of [{}, { do: 'take' }, { do: 'take', n: 7, h: 9 }, { do: 'put', n: -1 }, { do: 'bell' }, { do: 'wear', n: 'x' }, { do: '__proto__' }]) { g.r.asked(0, m); g.r.asked(9, m); } assert.deepEqual(g.r.cards.map(c => c.slice(0, 2)), [[HOME, 0], [HOME, 0]]); assert.equal(g.train.at.ph, 'top'); });

// ---- what goes over the net
test('poses and apes down here arrive where they were sent from, and so does the cart somebody sits in', () => {
  const q = new Quaternion(), o = (x, y, z) => ({ p: V(x, y, z), q }), y = BASE - 42, one = readPose(packPose(o(70, y, -60), [o(70.2, y - .3, -60), o(69.8, y - .3, -60)], { cart: 2, gripL: true })); assert.ok(V(...one.head.p).distanceTo(V(70, y, -60)) < .01); assert.equal(one.cart, 2); assert.equal(readPose(packPose(o(0, 1, 0), [o(0, 1, 0), o(0, 1, 0)], { cart: -1 })).cart, -1);
  const many = readPoses(packPoses([[3, packPose(o(70, y, -60), [o(70.2, y - .3, -60), o(69.8, y - .3, -60)], { cart: 0 })]])); const P = readPose(many[0][1]); assert.ok(V(...P.head.p).distanceTo(V(70, y, -60)) < .03, P.head.p.join()); assert.equal(P.cart, 0);
  for (const y of [BASE - 44, TREE, 0, 231, 262]) { const [b] = readBodies(packBodies([{ a: 1, b: 0, p: V(5, y, -7), q }])); assert.ok(V(...b.p).distanceTo(V(5, y, -7)) < .03, y + ' became ' + b.p[1]); }
});
// ---- apes
test('apes in a cart ride along, dead or alive, down over the gap and back up', async () => {
  for (const [name, dead, up] of [['alive', false, false], ['dead', true, false], ['back up', false, true]]) {
    const w = await makeWorld(), s = new ApeSim(w, loadTestApe()), X = new Train(), H = plates(); s.onfx = s.onop = () => {}; if (up) X.hear({ ph: 'low', t: 0, go: null }, true); X.tick(0); const F = { whole: true, train: X, carts: X.carts.map(c => ({ body: w.addMover(c.p, c.q, H) })), rules: {}, G: { haul: (...a) => s.haul(...a) }, get rolling() { return X.at.ph === 'down' || X.at.ph === 'up'; } }; w.step(dt);
    const a = s.spawn(X.carts[1].p.clone().add(V(0, .85, 0)), 0); if (dead) s.op(a, { t: 'die' }); const go = t => { for (let i = 0; i < t / dt; i++) { X.tick(dt); Caves.prototype.push.call(F, 0, dt); s.step(dt); } }; go(1.5); X.hear({ ph: up ? 'up' : 'down', t: 0, go: null }, true); go(up ? RIDE.up : RIDE.down); const p = a.rb.get(0)?.translation(); assert.ok(p, name); const l = V(p.x, p.y, p.z).sub(X.carts[1].p).applyQuaternion(X.carts[1].q.clone().invert()); assert.ok(Math.abs(l.x) < .5 && Math.abs(l.z) < .8 && l.y > .2 && l.y < 1.2, name + ' ends up at ' + l.toArray().map(v => v.toFixed(2))); if (!dead) assert.ok(a.standing, 'it sits up'); X.hear({ ph: up ? 'top' : 'low', t: 0, go: null }, true); go(.2); assert.equal(a.base, null, 'and nothing pulls at it any more');
  }
});
test('apes float in the water, sink into the lava and fall down the drop', async () => {
  const w = await makeWorld(), s = new ApeSim(w, loadTestApe()), fx = []; s.onfx = f => fx.push(f.k); s.onop = () => {}; w.addBox(V(0, BASE - 14, 0), [90, 1, 90]); w.step(dt); const a = s.spawn(V(-6, BASE - 2, -22), 0); for (let i = 0; i < 8 * 72; i++) { s.bathe(dt, seaAt); s.step(dt); } const y = a.rb.get(0).translation().y - BASE; assert.ok(s.get(a.model.id) && y > -1.2 && y < .5, 'floats at ' + y);
  s.op(a, { t: 'die' }); for (let i = 0; i < 6 * 72; i++) { s.bathe(dt, seaAt); s.step(dt); } assert.ok(Math.abs(a.rb.get(0).translation().y - BASE) < 1.5, 'dead ones as well');
  const m = s.spawn(V(33, BASE + LAVA + .3, -56), 0); for (let i = 0; i < 4 * 72; i++) { s.flood(BASE + LAVA, dt, 'caves', overLava); s.step(dt); } assert.ok(fx.includes('melt') && !s.get(m.model.id), 'melted');
  const p = s.spawn(V(HOLE.x, -14.5, HOLE.z), 0), n = p.rb.get(0).translation().y; s.pass(HOLE.x, HOLE.z, TREE); assert.ok(Math.abs(p.rb.get(0).translation().y - n - TREE) < .01 && p.area === 'caves', 'at ' + p.rb.get(0).translation().y);
});
