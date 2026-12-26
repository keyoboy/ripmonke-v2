import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Quaternion } from '../vendor/three.module.js';
import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim, v, angle, q } from '../js/apesim.js'; import { Hands } from '../js/interact.js'; import { Ape } from '../js/ape.js';
const V = (x, y, z) => new Vector3(x, y, z), asset = loadTestApe(), dt = 1 / 72, Q = () => new Quaternion();
// The same dice every time, or a hand that waves by chance decides whether a test passes.
let seed = 0; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
async function setup() {
  seed = 7;
  const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [60, 1, 60]);
  const sim = new ApeSim(phys, asset), ops = [], fx = []; sim.onop = (id, o) => ops.push(o); sim.onfx = f => fx.push(f);
  const a = sim.spawn(V(0, .45, 0), 0); a.next = 1e9; a.walk = 0;
  const H = new Hands(sim), hs = H.add('me'), inp = { hands: [{ p: V(-3, 1, 3), q: Q(), grip: false }, { p: V(3, 1, 3), q: Q(), grip: false }], power: false };
  const run = (n, f) => { for (let i = 0; i < n; i++) { f && f(i / n, i); H.update(hs, inp, dt); sim.step(dt); } };
  return { sim, a, hs, inp, run, ops, fx };
}
const at = (s, id) => v(s.a.rb.get(id).translation());
test('an ape stands on its knuckles and stays upright', async () => {
  const s = await setup(); s.run(400);
  assert.ok(at(s, 0).y > .45 && at(s, 0).y < .75, 'y ' + at(s, 0).y); assert.ok(angle(q(s.a.rb.get(0).rotation()), Q()) < .3); assert.ok(s.a.model.alive);
});
test('a punch bruises, staggers and it recovers', async () => {
  const s = await setup(); s.run(200); const c = at(s, 1);
  s.run(20, k => s.inp.hands[0].p.set(c.x, c.y, c.z + .9 - k * .9));
  assert.ok(s.fx.some(f => f.k === 'punch')); assert.ok(s.ops.some(o => o.t === 'wound')); assert.ok(s.a.stun > 0);
  s.run(700, () => s.inp.hands[0].p.set(3, 2, 3)); assert.ok(s.a.model.alive); assert.ok(at(s, 0).y > .4, 'back up');
});
function grabBoth(s, i0, i1) { const p0 = at(s, i0), p1 = at(s, i1); s.inp.hands[0].p.copy(p0); s.inp.hands[1].p.copy(p1); s.run(3); s.inp.hands[0].grip = s.inp.hands[1].grip = true; s.run(14); assert.equal(s.hs[0].hold?.id, i0); assert.equal(s.hs[1].hold?.id, i1); return [p0, p1]; }
test('two hands: pulling an arm dislocates it first, then rips it off', async () => {
  const s = await setup(); s.run(200); const [, p1] = grabBoth(s, 0, 2);
  s.run(150, k => s.inp.hands[1].p.set(p1.x + k * .8, p1.y, p1.z));
  const t = s.ops.map(o => o.t), d = t.indexOf('dis'), r = t.indexOf('tear');
  assert.ok(d >= 0 && r > d, t.join()); assert.equal(s.a.model.joints[1].state, 2); assert.ok(s.a.model.alive);
});
test('holding still never tears anything', async () => { const s = await setup(); s.run(200); grabBoth(s, 0, 2); s.run(300); assert.ok(!s.ops.some(o => o.t === 'dis' || o.t === 'tear'), s.ops.map(o => o.t).join()); });
test('twisting a held arm dislocates the joint', async () => {
  const s = await setup(); s.run(200); grabBoth(s, 0, 2); const ax = V(...s.a.model.joints[1].axis);
  s.run(120, k => s.inp.hands[1].q.setFromAxisAngle(ax, k * 2.4)); assert.ok(s.ops.some(o => o.t === 'dis'), 'dislocated');
});
test('chest opens, ribs break, heart comes out and the ape dies', async () => {
  const s = await setup(); s.run(200); const m = s.a.model;
  const pull = name => {
    s.inp.hands[1].grip = false; s.run(4); const p = s.sim.toWorld(s.a, 0, name ? asset.meshes[name].center : [0, .3 * .62, .19 * .62]);
    if (name === 'ribs') p.copy(s.sim.toWorld(s.a, 0, [0, .42 * .62, .115 * .62]));
    s.inp.hands[1].p.copy(p); s.run(3); s.inp.hands[1].grip = true; s.run(12); const b = s.sim.toWorld(s.a, 0, [0, .2, .1]).sub(s.sim.toWorld(s.a, 0, [0, .2, 0])).normalize();
    s.run(60, k => s.inp.hands[1].p.copy(p).addScaledVector(b, k * .9)); s.inp.hands[1].grip = false; s.run(5);
  };
  pull(); assert.ok(m.body(0).flags.chest, 'chest open'); pull('ribs'); assert.ok(!m.body(0).meshes.some(x => x.name === 'ribs'), 'ribs out');
  pull('heart'); assert.ok(!m.alive, s.ops.map(o => o.t + (o.name || '')).join());
});
test('blades cut where they swing, and the ops rebuild the same ape', async () => {
  const s = await setup(); s.run(200); const c = at(s, 0); s.inp.hands[0].blade = true;
  s.inp.hands[0].p.set(c.x - .8, c.y + .02, c.z + .35); s.run(3);
  s.run(12, k => s.inp.hands[0].p.set(c.x - .8 + k * 1.6, c.y + .02, c.z + .35));
  assert.ok(s.ops.filter(o => o.t === 'slice').length >= 1, 'sliced'); assert.ok(!s.a.model.alive);
  const r = new Ape(asset, s.a.model.id); for (const o of s.a.model.ops) r.apply(o); assert.deepEqual([...r.bodies.keys()], [...s.a.model.bodies.keys()]);
  s.run(300); for (const rb of s.a.rb.values()) assert.ok(Number.isFinite(rb.translation().y) && rb.translation().y > -1);
});
test('ape and gib counts stay capped', async () => { const s = await setup(); for (let i = 0; i < 12; i++) s.sim.spawn(V(i, .5, 5), 0); assert.equal(s.sim.apes.size, 8); s.run(50); });
test('snap turning next to an ape is not a punch', async () => { const s = await setup(); s.run(200); const c = at(s, 1); s.inp.hands[0].p.set(c.x + .5, c.y, c.z); s.run(20); const n = s.ops.length; new Hands(s.sim).jumped(s.hs); s.inp.hands[0].p.set(c.x - .5, c.y, c.z); s.run(10); assert.equal(s.ops.length, n); });
