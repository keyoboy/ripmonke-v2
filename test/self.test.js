import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Quaternion } from '../vendor/three.module.js'; import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim, SELF, v } from '../js/apesim.js'; import { Hands } from '../js/interact.js'; import { Ape } from '../js/ape.js';
const V = (x, y, z) => new Vector3(x, y, z), asset = loadTestApe(), dt = 1 / 72, Q = () => new Quaternion();
async function setup() {
  const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [60, 1, 60]); const sim = new ApeSim(phys, asset), ops = [], fx = []; sim.onop = (id, o) => ops.push(o); sim.onfx = f => fx.push(f);
  const me = sim.addSelf(0), H = new Hands(sim), hs = H.add(0), base = V(0, .5, 0), inp = { hands: [0, 1].map(i => ({ p: V(i ? -2 : 2, 1, 1), q: Q(), grip: false })), power: false };
  const drive = () => sim.drive(me, B => ({ p: V(...B.center).add(base), q: Q() }));
  const run = (n, f) => { for (let i = 1; i <= n; i++) { f && f(i / n); drive(); H.update(hs, inp, dt); sim.step(dt); } }; run(3); ops.length = 0;
  const go = (i, to, n) => { const a = inp.hands[i].p.clone(); run(n, k => inp.hands[i].p.lerpVectors(a, to, k)); };
  return { sim, me, H, hs, inp, run, go, ops, fx, at: id => V(...me.model.body(id).center).add(base) };
}
test('ripping a head off brings the backbone, for every player', () => {
  const a = new Ape(asset, 1), had = a.body(0).meshes.some(m => m.name === 'spine'); a.apply({ t: 'tear', j: 0 });
  assert.ok(had && a.body(1).meshes.some(m => m.name === 'spine') && !a.body(0).meshes.some(m => m.name === 'spine')); assert.ok(a.body(0).meshes.some(m => m.name === 'cage'), 'ribs stay');
});
test('you can punch yourself, but swinging your arms past does nothing', async () => {
  const s = await setup(); s.inp.hands[1].p.set(-.3, .75, .6); s.run(3); s.go(1, V(-.3, .75, -.5), 14); assert.equal(s.ops.length, 0, s.ops.map(o => o.t).join());
  s.inp.hands[1].p.copy(s.at(0)).add(V(0, 0, .8)); s.H.jumped(s.hs); s.run(12); s.go(1, s.at(0), 10); assert.ok(s.ops.some(o => o.t === 'wound')); assert.ok(s.me.model.alive);
});
test('opening your own chest and pulling out your heart', async () => {
  const s = await setup(), m = s.me.model; const pull = p => { s.inp.hands[1].grip = false; s.run(3); s.go(1, p, 60); s.inp.hands[1].grip = true; s.run(12); s.go(1, p.clone().add(V(0, 0, .6)), 40); s.inp.hands[1].grip = false; s.run(3); };
  pull(V(0, .5 + .186, .118)); assert.ok(m.body(0).flags.chest, 'chest'); pull(V(0, .5 + .26, .071)); pull(V(...asset.meshes.heart.center).add(V(0, .5, 0))); assert.ok([...m.bodies.values()].some(b => b.item === 'heart'), s.ops.map(o => o.t + (o.name || '')).join());
});
test('pulling your own arm off: it falls, the hand stops working, healing brings it back', async () => {
  const s = await setup(), m = s.me.model; s.go(1, s.at(2), 80); s.inp.hands[1].grip = true; s.run(14); assert.equal(s.hs[1].hold?.id, 2); s.go(1, s.at(2).add(V(-.1, .2, .75)), 90);
  assert.equal(m.joints[1].state, 2, s.ops.map(o => o.t).join()); assert.ok(!s.me.rb.get(4).isKinematic() && !s.me.rb.get(6).isKinematic() && s.me.rb.get(3).isKinematic()); assert.ok(!s.H.armed(s.hs[0]) && s.H.armed(s.hs[1]));
  s.inp.hands[1].grip = false; s.run(150); assert.ok(v(s.me.rb.get(6).translation()).y < .5, 'arm fell');
  s.sim.addSelf(0); assert.ok(s.H.armed(s.hs[0])); assert.equal(s.sim.selves.size, 1); assert.equal(s.sim.get(SELF).model.ops.length, 0);
});
test("nobody else can hurt your body, and your own blade needs the trigger", async () => {
  const s = await setup(), other = s.H.add(5), inp = { hands: [{ p: V(-.9, .7, .3), q: Q(), blade: true, trig: true }, { p: V(3, 1, 3), q: Q() }] };
  for (let i = 0; i < 14; i++) { inp.hands[0].p.x += .13; s.H.update(other, inp, dt); s.sim.step(dt); } assert.equal(s.ops.length, 0);
  const cut = () => { s.inp.hands[1].p.set(-.8, .7, .35); s.H.jumped(s.hs); s.run(12); s.go(1, V(.5, .7, .35), 12); }; s.inp.hands[1].blade = true; cut(); assert.ok(!s.ops.some(o => o.t === 'slice')); s.inp.hands[1].trig = true; cut(); assert.ok(s.ops.some(o => o.t === 'slice'));
});
