import test from 'node:test'; import assert from 'node:assert'; import { Vector3, Quaternion, Scene } from '../vendor/three.module.js';
import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim } from '../js/apesim.js'; import { AREA, areaAt } from '../js/areas.js'; import { buildFacility, spawnCells, toWorld } from '../js/facility.js'; import { HOLE } from '../js/caveplan.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), asset = loadTestApe(), at = a => a.rb.get(0).translation();
const world = async boxes => { const ph = await makeWorld(), ground = boxes.map(([p, h]) => ph.addBox(p, h)); ph.step(1 / 72); const s = new ApeSim(ph, asset); s.fx = []; s.ops = []; s.onfx = f => s.fx.push(f.k); s.onop = (id, o) => s.ops.push(o.t); s.run = (t, each) => { for (let i = 0; i < t * 72; i++) { each?.(i); s.step(1 / 72); } }; return { ph, s, ground }; };
const places = { forest: 0, ...AREA };
test('apes live in every map, each on its own ground', async () => {
  const { s } = await world(Object.values(places).map(y => [V(0, y - 1, 0), [4, 1, 4]])), L = Object.entries(places).map(([k, y]) => [k, y, s.spawn(V(0, y + .55, 0), 0)]).slice(-8); s.run(4);
  for (const [k, y, a] of L) { assert.equal(a.area, k); assert.ok(s.get(a.model.id) === a && a.standing && a.model.alive, k); assert.ok(at(a).y > y + .12 && at(a).y < y + .9, k + ' ' + at(a).y); /* low while it beats its chest or cries */ }
});
test('they stop at an edge, calm or scared, and stay put where there is no room to walk', async () => {
  const Y = AREA.parkour, { s } = await world([[V(0, Y - 1, 0), [1.6, 1, 1.6]], [V(10, Y - 1, 0), [.5, 1, .5]], [V(-10, Y - 1, 0), [3, 1, 3]]]), a = s.spawn(V(0, Y + .55, 0), 0), b = s.spawn(V(10, Y + .55, 0), 0); let far = 0;
  s.run(45, () => { far = Math.max(far, Math.abs(at(a).x), Math.abs(at(a).z)); }); assert.ok(s.get(a.model.id) && a.standing, 'still up there'); assert.ok(far > .4, 'it did walk around: ' + far); assert.ok(s.get(b.model.id) && Math.abs(at(b).x - 10) < .4 && Math.abs(at(b).z) < .4, 'the small one');
  const c = s.spawn(V(-10, Y + .55, 0), 0), p = V(0, 0, 0); s.players = () => [p]; let ran = 0; s.run(12, i => { c.fear = 6; ran = Math.max(ran, Math.hypot(c.rb.get(0).linvel().x, c.rb.get(0).linvel().z)); p.set(at(c).x + Math.sin(i / 90) * .8, Y + .9, at(c).z + Math.cos(i / 90) * .8); }); assert.ok(ran > .9 && s.get(c.model.id), 'chased around, and still up there: ' + ran);
});
test('they walk around the hole in the floor of the giant tree, and still fall in when somebody throws them', async () => {
  const { x, z, r } = HOLE, R = 4, m = (R + r) / 2, h = (R - r) / 2, wall = [[R + .2, 0, .2, R], [-R - .2, 0, .2, R], [0, R + .2, R, .2], [0, -R - .2, R, .2]].map(([X, Z, a, b]) => [V(x + X, 1, z + Z), [a, 1, b]]), { s } = await world([[V(x - m, -1, z), [h, 1, R]], [V(x + m, -1, z), [h, 1, R]], [V(x, -1, z - m), [r, 1, h]], [V(x, -1, z + m), [r, 1, h]], ...wall]);
  const L = [0, 1.6, 3.2, 4.8].map(a => s.spawn(V(x + Math.sin(a) * 2.4, .55, z + Math.cos(a) * 2.4), a + Math.PI)), low = () => Math.min(...L.map(a => at(a).y)); let y = 9, near = 9; s.run(60, () => { y = Math.min(y, low()); near = Math.min(near, ...L.map(a => Math.hypot(at(a).x - x, at(a).z - z))); }); assert.ok(y > .1 && L.every(a => a.standing), 'calm: ' + y); assert.ok(near < 1.9, 'they did come close: ' + near);
  s.players = () => [V(x + 3.4, .9, z)]; s.run(12, () => { for (const a of L) a.fear = 6; y = Math.min(y, low()); }); assert.ok(y > .1, 'scared: ' + y);
  const a = L[0], d = V(x, 1, z).sub(at(a)); for (const rb of a.rb.values()) { const p = rb.translation(); rb.setTranslation({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z }, true); rb.setLinvel({ x: 0, y: -2, z: 0 }, true); } s.run(1.5); assert.ok(at(a).y < -.4, 'thrown in: ' + at(a).y);
});
test('outside the forest an ape stays around the place where it appeared', async () => {
  const Y = AREA.monster, { s } = await world([[V(0, Y - 1, 0), [80, 1, 80]]]), a = s.spawn(V(50, Y + .55, -40), 0); let far = 0; s.run(100, () => { far = Math.max(far, Math.hypot(at(a).x - 50, at(a).z + 40)); }); assert.ok(far > 2 && far < 18, String(far));
});
test('whatever falls out of a map is gone, and only that', async () => {
  const Y = AREA.hex + 24, { s } = await world([[V(0, Y - 1, 0), [1, 1, 1]]]), a = s.spawn(V(0, Y + .55, 0), 0); s.run(1); s.op(a, { t: 'tear', j: 1 }); for (const id of a.model.connected(2)) a.rb.get(id).setTranslation({ x: 9, y: Y, z: 0 }, true); const n = a.rb.size; s.run(4);
  assert.ok(a.rb.size < n && s.ops.filter(o => o === 'gone').length >= 3, 'the arm'); assert.ok(s.get(a.model.id) && a.model.alive, 'not the ape'); for (const rb of a.rb.values()) if (rb.translation().y > Y - 1) rb.setTranslation({ x: 9, y: Y, z: 0 }, true); s.run(4); assert.equal(s.apes.size, 0); assert.equal(areaAt(Y), 'hex');
  const b = s.spawn(V(0, AREA.monster + .55, 0), 0); s.run(3); assert.ok(!s.get(b.model.id), 'below the lowest map there is nothing at all');
});
test('a dead ape that lies still falls when its ground goes', async () => {
  for (const how of ['drop', 'remove']) { const Y = AREA.hex, { ph, s, ground } = await world([[V(0, Y - .15, 0), [2, .15, 2]]]), a = s.spawn(V(0, Y + .5, 0), 0); s.op(a, { t: 'die' }); s.run(1); for (let i = 0; i < 40 && [...a.rb.values()].some(r => !r.isSleeping()); i++) s.run(.5); assert.ok([...a.rb.values()].every(r => r.isSleeping()), 'asleep'); const y = at(a).y; ph[how](ground[0]); s.run(1); assert.ok(at(a).y < y - 2, `${how}: ${at(a).y - y}`); }
});
test('apes die in the acid and are gone a moment later', async () => {
  const Y = AREA.acid, { s } = await world([[V(0, Y - 1, 0), [4, 1, 4]], [V(3, Y + 1, 0), [.9, 1, .9]], [V(0, -1, 0), [4, 1, 4]]]), low = s.spawn(V(0, Y + .55, 0), 0), high = s.spawn(V(3, Y + 2.55, 0), 0), home = s.spawn(V(0, .55, 0), 0), step = (y, t) => s.run(t, () => s.flood(y, 1 / 72));
  step(Y - 1, 1); assert.ok(low.model.alive); step(Y + .6, .1); assert.ok(!low.model.alive); assert.equal(s.fx.filter(f => f === 'melt').length, 1); step(Y + .6, 3); assert.ok(!s.get(low.model.id)); assert.ok(high.model.alive && home.model.alive);
});
test('the lidar paints an ape in the shape that it has', async () => {
  const ph = await makeWorld(), F = buildFacility(new Scene(), ph); ph.step(1 / 72); const [x, z] = spawnCells(F.plan)[0], o = V(toWorld(x), AREA.blackout + .5, toWorld(z)), dir = [V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1)].find(d => !ph.look(o, d, 2.2)); assert.ok(dir, 'room to look');
  const c = o.clone().addScaledVector(dir, 1.5), q = new Quaternion().setFromAxisAngle(dir, .7), h = V(.05, .4, .05), dots = () => Array.from({ length: F.heat.count }, (_, i) => V().fromBufferAttribute(F.heat.p, i)); F.scan(o, dir, .4, 3000, [], [{ p: c, q, h }]); const L = dots(); assert.ok(L.length > 60, 'dots: ' + L.length);
  for (const p of L) { const l = p.clone().sub(c).applyQuaternion(q.clone().invert()); assert.ok(Math.abs((l.x / h.x) ** 2 + (l.y / h.y) ** 2 + (l.z / h.z) ** 2 - 1) < .01, 'on its skin'); assert.ok(V(l.x / h.x ** 2, l.y / h.y ** 2, l.z / h.z ** 2).applyQuaternion(q).dot(p.clone().sub(o)) < 1e-3, 'on the near side'); } assert.ok(Math.max(...L.map(p => p.y)) - Math.min(...L.map(p => p.y)) > .45, 'long and thin');
  F.reset(); F.scan(o, dir, .4, 1500, [c], []); const M = dots(); assert.ok(M.length > 100); for (const p of M) assert.ok(Math.min(Math.abs(p.distanceTo(c) - .16), Math.abs(p.distanceTo(c.clone().setY(c.y - .3)) - .2)) < .001, 'players as before'); F.reset(); F.scan(o, dir, .4, 500); assert.equal(dots().length, 0);
});
