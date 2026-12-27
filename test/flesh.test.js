import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Scene, Quaternion } from '../vendor/three.module.js'; import { loadTestApe, loadTestBodies } from './util.js'; import { Ape, JOINTS, GIGA, jointsFor } from '../js/ape.js'; import { Flesh, rims } from '../js/flesh.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim, v } from '../js/apesim.js'; import { Hands } from '../js/interact.js';
const asset = loadTestApe(), V = (...a) => new Vector3(...a), dt = 1 / 72;
function setup() {
  const model = new Ape(asset, 1), move = new Map(), views = new Map([[1, { model }]]), f = new Flesh(new Scene(), asset); let snaps = 0;
  const run = n => { for (let i = 0; i < n; i++) f.update(dt, views, (id, b, r) => (model.body(b) ? V(...(r.toArray ? r.toArray() : r)).add(move.get(b) || V()) : null), () => -5, () => snaps++); };
  return { model, move, views, f, run, get snaps() { return snaps; } };
}
test('every joint has a matching rim on both sides', () => {
  for (const [M, L] of [[asset.meshes, JOINTS], [loadTestBodies().shapes[GIGA], jointsFor(GIGA)]]) for (const j of L) { const r = rims(M, j); assert.ok(r.A.r > .015 && r.A.r < .16 && r.B.r > .015 && r.B.r < .16, j.name + ' ' + r.A.r + ' ' + r.B.r); assert.ok(r.len.every(l => l < (L === JOINTS ? .2 : .25)), j.name + ' ' + Math.max(...r.len)); }
});
test('dislocated flesh stretches, then the strings snap one by one', () => {
  const s = setup(); s.run(2); assert.equal(s.f.list.length, 0); s.model.apply({ t: 'dis', j: 1 }); s.run(3); const t = s.f.find('1:1'); assert.equal(t.left, 20);
  s.move.set(2, V(.18, 0, 0)); s.run(40); const mid = t.left; assert.ok(mid > 6 && mid < 20, 'stretched: ' + mid);
  const r = s.model.apply({ t: 'tear', j: 1 }); s.f.tear(1, r.torn); const seen = new Set(); for (let i = 0; i < 90; i++) { s.move.set(2, V(.18 + i * .01, 0, 0)); s.run(1); seen.add(t.left); }
  assert.equal(t.left, 0); assert.ok(seen.size >= mid - 1, 'not all at once'); assert.equal(s.snaps, 20); assert.ok([...t.pos].every(Number.isFinite)); s.run(72 * 15); assert.ok(!t.on && !t.mesh.visible);
});
test('healing, losing the piece or a blade cut leaves nothing floating', () => {
  const s = setup(); const go = j => { const r = s.model.apply({ t: 'tear', j }); s.f.tear(1, r.torn); s.run(4); }; go(1); s.model.bodies.delete(2); s.run(3); assert.ok(s.f.find('1:1').left === 0); go(2); s.f.cut(1, 5); s.f.cut(1, 4); assert.ok(!s.f.find('1:2')); go(0); s.f.forget(1); assert.ok(s.f.list.every(t => !t.on));
});
test('a pulled limb visibly stretches before it comes off', async () => {
  const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [60, 1, 60]); const sim = new ApeSim(phys, asset), H = new Hands(sim), hs = H.add(0), a = sim.spawn(V(0, .55, 0), 0); a.next = 1e9; a.walk = 0; sim.players = () => [];
  const inp = { hands: [0, 1].map(i => ({ p: V(i ? -3 : 3, 1, 1), q: new Quaternion(), grip: false })) }; const at = i => v(a.rb.get(i).translation()); let most = 0, torn = 0, n = 0;
  const run = (k, f) => { for (let i = 1; i <= k; i++) { f?.(i / k); H.update(hs, inp, dt); sim.step(dt); n++; const j = a.model.joints[1]; if (j.state === 1) most = Math.max(most, sim.toWorld(a, j.a, j.anchor).distanceTo(sim.toWorld(a, j.b, j.anchor))); if (j.state === 2 && !torn) torn = n; } };
  run(60); const go = (k, f) => { const from = inp.hands.map(h => h.p.clone()); run(k, t => inp.hands.forEach((h, i) => h.p.lerpVectors(from[i], f(i), t))); };
  inp.hands.forEach((h, i) => h.p.copy(at(i ? 0 : 2))); H.jumped(hs); run(12); inp.hands.forEach(h => { h.grip = true; }); run(12); const p = at(2), c = at(0); n = 0; go(70, i => (i ? c : p.clone().add(V(.6, .1, 0)))); run(40);
  assert.ok(torn, 'torn'); assert.ok(most > .14, 'gap before tearing ' + most.toFixed(3)); assert.ok(torn > 40, 'frames ' + torn);
});
