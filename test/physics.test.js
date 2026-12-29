import test from 'node:test'; import assert from 'node:assert'; import { makeWorld, RAPIER } from '../js/physics.js';
const at = (x, y, z) => ({ x, y, z });
/** A row of boxes to stand on, as many as you like. */
const row = async n => { const w = await makeWorld(), all = Array.from({ length: n }, (_, i) => w.addBox(at(i * 3, -1, 0), [1, 1, 1])); w.step(1 / 72); return { w, all }; };
/** Counts how often Rapier asks about one single solid thing. */
const spy = w => { let n = 0; for (const [set, ks] of [[w.world.colliders.raw, ['contains', 'coParent', 'forEachColliderHandle']], [w.world.bodies.raw, ['contains', 'forEachRigidBodyHandle']]]) for (const k of ks) { const was = set[k].bind(set); set[k] = f => (typeof f === 'function' ? was(h => { n++; return f(h); }) : (n++, was(f))); } return () => { const x = n; n = 0; return x; }; };

test('a step does not go through everything solid in all the maps', async () => {
  const { w } = await row(800), asked = spy(w); for (let i = 0; i < 10; i++) w.step(1 / 72); assert.ok(asked() < 40, 'every step is as much work as there are things in the world, and leaves as much rubbish behind');
});

test('taking one body away does not either', async () => {
  const { w } = await row(800), L = Array.from({ length: 12 }, (_, i) => { const b = w.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(i * 3, 1, 0)); w.world.createCollider(RAPIER.ColliderDesc.ball(.2), b); return b; }); w.step(1 / 72); const asked = spy(w); for (const b of L) w.world.removeRigidBody(b); assert.ok(asked() < 100, 'an ape that heals is a dozen bodies');
});

test('what is there and what is gone stays right', async () => {
  const { w, all } = await row(6), W = w.world, drop = x => { const b = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, 1.2, 0)), c = W.createCollider(RAPIER.ColliderDesc.ball(.2).setFriction(.9), b); return { b, c, h: c.handle }; }, run = n => { for (let i = 0; i < n; i++) w.step(1 / 72); };
  const a = drop(0), b = drop(3), J = W.createImpulseJoint(RAPIER.JointData.rope(9, at(0, 0, 0), at(0, 0, 0)), a.b, b.b, true); run(120); assert.ok(Math.abs(a.b.translation().y - .2) < .02 && Math.abs(b.b.translation().y - .2) < .02, 'they lie on their boxes'); assert.equal(W.colliders.len(), 8); assert.equal(W.bodies.len(), 2); assert.equal(W.impulseJoints.len(), 1);
  W.removeRigidBody(a.b); assert.equal(W.bodies.len(), 1); assert.equal(W.colliders.len(), 7); assert.equal(W.impulseJoints.len(), 0, 'and its joint'); assert.equal(W.colliders.get(a.h) ?? null, null); assert.ok(W.colliders.get(b.h)); assert.ok(W.getImpulseJoint(J.handle) == null);
  w.remove(all[1]); assert.equal(W.colliders.len(), 6); run(60); assert.ok(b.b.translation().y < -1, 'nothing under it any more'); const c = drop(6); run(120); assert.ok(Math.abs(c.b.translation().y - .2) < .02); assert.equal(W.bodies.len(), 2); assert.equal(W.colliders.len(), 7); let hit = 0; W.contactPairsWith(all[2], o => { hit++; assert.equal(o.handle, c.h); }); assert.equal(hit, 1);
  assert.ok(Math.abs(w.ground(at(9, 3, 0)) - 3) < 1e-3); assert.equal(w.ground(at(3, 3, 0)), null);
});
