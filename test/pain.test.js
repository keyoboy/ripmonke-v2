import test from 'node:test'; import assert from 'node:assert'; import { Vector3 } from '../vendor/three.module.js'; import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim } from '../js/apesim.js';
const V = (...a) => new Vector3(...a), dt = 1 / 72, asset = loadTestApe();
async function setup() { const w = await makeWorld(); w.addBox(V(0, -1, 0), [60, 1, 60]); const s = new ApeSim(w, asset), fx = []; s.onfx = f => fx.push(f); const a = s.spawn(V(0, .55, 0), 0), run = (n, f) => { for (let i = 0; i < n; i++) { f?.(); s.step(dt); } }; run(60); return { s, a, fx, run, said: () => fx.filter(f => f.k === 'voice').map(f => f.v) }; }
test('dislocating yelps, stretching whimpers, ripping screams, then it cries and sits with its hands on its face', async () => {
  const t = await setup(); t.run(30); assert.deepEqual(t.said(), []); t.s.op(t.a, { t: 'dis', j: 1 }); assert.deepEqual(t.said(), ['yelp']); t.run(50); const j = t.a.model.joints[1]; t.run(40, () => t.s.strain(t.a, j, 1)); assert.ok(t.said().includes('whimper')); t.s.op(t.a, { t: 'tear', j: 1 }); assert.equal(t.said().at(-1), 'scream');
  t.a.blood = 1e4; let cried = false, low = 9; t.fx.length = 0; t.run(72 * 9, () => { if (t.a.anim.act === 'cry') { cried = true; low = Math.min(low, t.a.rb.get(0).translation().y); } }); assert.ok(t.said().filter(v => v === 'sob' || v === 'wail').length >= 3, t.said().join()); assert.ok(cried && low < .4, 'sits ' + low.toFixed(2));
  t.run(72 * 20); t.fx.length = 0; t.run(72 * 5); assert.deepEqual(t.said(), [], 'calms down in the end');
});
test('no voice from the dead, from loose pieces or from players', async () => {
  let t = await setup(); t.s.op(t.a, { t: 'tear', j: 0 }); t.run(200); assert.deepEqual(t.said(), []); assert.ok(t.fx.some(f => f.k === 'die' && f.a === t.a.model.id));
  t = await setup(); t.s.op(t.a, { t: 'tear', j: 1 }); t.fx.length = 0; t.a.pain = 0; t.a.hush = 0; t.s.op(t.a, { t: 'tear', j: 2 }); assert.deepEqual(t.said(), [], 'an arm on the floor feels nothing');
  t = await setup(); const me = t.s.addSelf(0); t.s.op(me, { t: 'tear', j: 1 }); t.run(100); assert.deepEqual(t.said(), []);
});
