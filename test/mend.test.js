import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Quaternion } from '../vendor/three.module.js'; import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim, SELF, v } from '../js/apesim.js'; import { Hands } from '../js/interact.js'; import { Ape, PARTS } from '../js/ape.js';
const V = (x, y, z) => new Vector3(x, y, z), asset = loadTestApe(), dt = 1 / 72, Q = () => new Quaternion();
async function setup() {
  const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [60, 1, 60]); const sim = new ApeSim(phys, asset), ops = [], fx = []; sim.onop = (id, o) => ops.push(o); sim.onfx = f => fx.push(f);
  const me = sim.addSelf(0), H = new Hands(sim), hs = H.add(0), base = V(0, .5, 0), inp = { hands: [0, 1].map(i => ({ p: V(i ? -2 : 2, 1, 1), q: Q(), grip: false })), power: false };
  const drive = () => sim.drive(me, B => ({ p: V(...B.center).add(base), q: Q() }));
  const run = (n, f) => { for (let i = 1; i <= n; i++) { f && f(i / n); drive(); H.update(hs, inp, dt); sim.step(dt); } }; run(3); ops.length = 0;
  const go = (i, to, n) => { const a = inp.hands[i].p.clone(); run(n, k => inp.hands[i].p.lerpVectors(a, to, k)); };
  return { sim, me, H, hs, inp, run, go, ops, fx, at: id => V(...me.model.body(id).center).add(base) };
}
const near = (a, b, e) => { assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`); };
const skin = B => B.meshes.filter(m => m.kind === 'skin' || m.kind === 'flap').reduce((s, m) => s + m.geo.idx.length, 0);
test('every joint can be torn and sewn back, in any order, and looks whole again', () => {
  const a = new Ape(asset, 1), was = PARTS.map((_, i) => skin(a.body(i))); for (let j = 0; j < 7; j++) assert.ok(a.apply({ t: 'tear', j })); assert.ok(PARTS.some((_, i) => skin(a.body(i)) !== was[i]));
  for (const j of [2, 0, 5, 1, 6, 3, 4]) { assert.ok(a.apply({ t: 'join', j }), 'joint ' + j); assert.equal(a.apply({ t: 'join', j }), null); }
  assert.deepEqual(PARTS.map((_, i) => skin(a.body(i))), was); assert.equal(a.connected(0).size, 8); assert.ok(a.body(0).meshes.some(m => m.name === 'spine') && !a.body(1).meshes.some(m => m.name === 'spine'));
  assert.ok(a.body(2).meshes.some(m => m.name === 'stitch')); assert.ok([...a.bodies.values()].every(B => B.sealed && !B.meshes.some(m => m.name === 'stump')));
  a.apply({ t: 'tear', j: 1 }); assert.ok(!a.body(2).meshes.some(m => m.name === 'stitch')); assert.ok(!a.body(2).sealed);
  const b = new Ape(asset, 1); for (const o of a.ops) assert.ok(b.apply(o)); assert.deepEqual([...b.bodies.values()].map(skin), [...a.bodies.values()].map(skin));
});
test('slices, faces, bellies and organs go back too', () => {
  const a = new Ape(asset, 1), B = a.body(2), c = B.center.slice(), mass = B.mass; assert.ok(a.apply({ t: 'slice', b: 2, n: [0, 1, 0], d: c[1], id: 20 })); assert.ok(a.apply({ t: 'tear', j: 1 })); assert.ok(!a.connected(0).has(4));
  assert.equal(a.apply({ t: 'merge', b: 3, id: 20 }), null); assert.ok(a.apply({ t: 'join', j: 1 })); assert.ok(a.apply({ t: 'merge', b: 2, id: 20 })); assert.equal(a.connected(0).size, 8); near(B.mass, mass, .01); B.center.forEach((x, i) => near(x, c[i], .002)); assert.ok(!B.meshes.some(m => m.name === 'cut'));
  a.apply({ t: 'flap', b: 0, id: 21 }); a.apply({ t: 'item', b: 0, name: 'ribs', id: 22 }); a.apply({ t: 'item', b: 0, name: 'heart', id: 23 }); for (const id of [23, 22, 21]) assert.ok(a.apply({ t: 'merge', b: 0, id })); assert.ok(!a.body(0).flags.chest && a.body(0).sealed && a.body(0).meshes.some(m => m.name === 'heart')); assert.equal(a.bodies.size, 8);
});
test('holding your torn arm against the shoulder puts it back and the hand works again', async () => {
  const s = await setup(), m = s.me.model; s.go(1, s.at(2), 80); s.inp.hands[1].grip = true; s.run(14); s.go(1, s.at(2).add(V(-.1, .2, .75)), 90); assert.equal(m.joints[1].state, 2); s.run(100); assert.equal(m.joints[1].state, 2, 'does not jump back by itself');
  const h = s.hs[1]; s.inp.hands[1].q = Q(); assert.ok(h.hold); const want = V(...m.joints[1].anchor).add(V(0, .5, 0));
  for (let i = 0; i < 300 && m.joints[1].state; i++) { const p = s.sim.toWorld(s.me, 2, m.joints[1].anchor); s.inp.hands[1].p.add(want.clone().sub(p).clampLength(0, .015)); s.run(1); }
  assert.equal(m.joints[1].state, 0, s.ops.map(o => o.t).join()); s.run(20); assert.ok(s.H.armed(s.hs[0])); for (const b of [2, 4, 6]) { assert.ok(s.me.rb.get(b).isKinematic()); near(v(s.me.rb.get(b).translation()).distanceTo(s.at(b)), 0, .01); } assert.ok(s.fx.some(f => f.k === 'join')); assert.ok(m.joints[1].state === 0);
});
test("an ape's arm goes back on and holds, and the ape stands up on it", async () => {
  const s = await setup(), ape = s.sim.spawn(V(3, .45, 0), 0); ape.next = 1e9; s.run(100); const m = ape.model; s.sim.op(ape, { t: 'tear', j: 1 }); s.run(150); const j = m.joints[1], hold = ape.rb.get(4);
  s.inp.hands[1].p.copy(v(hold.translation())); s.H.jumped(s.hs); s.run(20); s.inp.hands[1].grip = true; s.run(12); assert.ok(s.hs[1].hold && !m.connected(0).has(s.hs[1].hold.id));
  for (let i = 0; i < 700 && j.state; i++) { const p = s.sim.toWorld(ape, 2, j.anchor), w = s.sim.toWorld(ape, 0, j.anchor); s.inp.hands[1].p.add(w.sub(p).clampLength(0, .008)); s.run(1); } assert.equal(j.state, 0, s.ops.map(o => o.t).join());
  s.inp.hands[1].grip = false; s.inp.hands[1].p.set(-3, 2, 2); s.H.jumped(s.hs); s.run(400); assert.equal(m.connected(0).size, 8); const d = s.sim.toWorld(ape, 2, j.anchor).distanceTo(s.sim.toWorld(ape, 0, j.anchor)); assert.ok(d < .02, 'gap ' + d); assert.ok(ape.rb.get(0).translation().y > .4);
});
// The same dice every time, so that a bad case stays a bad case.
const dice = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
async function torn(J, seed, own) {
  const old = Math.random; Math.random = dice(seed); try {
    const s = await setup(); let a = s.me; if (!own) { a = s.sim.spawn(V(3, .45, 0), 0); a.next = 1e9; } s.run(100); const m = a.model, j = m.joints[J], i = own && [3, 5, 7].includes(j.b) ? 0 : 1, H = s.inp.hands[i]; assert.ok(s.sim.op(a, { t: 'tear', j: J })); s.run(150);
    H.p.copy(v(a.rb.get(j.b).translation())); s.H.jumped(s.hs); s.run(20); H.grip = true; s.run(12); assert.ok(s.hs[i].hold && !m.connected(j.a).has(s.hs[i].hold.id));
    const bring = (step = .012) => { let n = 0; for (; n < 500 && j.state; n++) { const p = s.sim.toWorld(a, j.b, j.anchor); H.p.add(s.sim.toWorld(a, j.a, j.anchor).sub(p).clampLength(0, step)); s.run(1); } return n; }; return { s, a, m, j, H, hand: s.hs[i], bring };
  } finally { Math.random = old; }
}
test('a torn hand goes back on, although the grip is on the bones in it', async () => {
  for (const own of [false, true]) for (const J of [3, 6]) { const t = await torn(J, 5, own); assert.equal(t.hand.hold.what.kind, 'item'); t.bring(); assert.equal(t.j.state, 0, (own ? 'own ' : 'ape ') + J); assert.ok(t.m.connected(0).has(t.j.b)); }
});
test('an arm that bumps into the body goes on after being held there for a moment', async () => {
  for (const [J, seed] of [[1, 2 * 31 + 1], [1, 3 * 31 + 1], [4, 31 + 4], [4, 6 * 31 + 4]]) { const t = await torn(J, seed); t.bring(); assert.equal(t.j.state, 0, J + ' ' + seed); }
});
test('a hand picked up right beside its stump can be taken away', async () => {
  const t = await torn(3, 5); assert.equal(t.j.state, 2); for (let i = 0; i < 40; i++) { t.H.p.y += .02; t.s.run(1); } assert.equal(t.j.state, 2, 'jumped back on'); t.s.run(60); assert.equal(t.j.state, 2); t.bring(.02); assert.equal(t.j.state, 0);
});
