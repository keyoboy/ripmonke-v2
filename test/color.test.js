import test from 'node:test'; import assert from 'node:assert'; import { Vector3 } from '../vendor/three.module.js'; import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim } from '../js/apesim.js'; import { COLORS, cleanColor } from '../js/ape.js';
test('apes spawn in different colours, and players stay purple', async () => {
  const w = await makeWorld(), s = new ApeSim(w, loadTestApe()), ops = []; s.onop = (id, o) => ops.push(o); for (let i = 0; i < 8; i++) s.spawn(new Vector3(i * 2, 1, 0), 0);
  const c = [...s.apes.values()].map(a => a.model.color); assert.equal(new Set(c).size, 8, c.join()); assert.deepEqual(ops.map(o => o.c), c); assert.equal(s.addSelf(0).model.color, 0);
  for (const bad of [-1, 99, 1.5, '2', null, undefined, {}]) assert.equal(cleanColor(bad), 0); assert.equal(cleanColor(COLORS.length - 1), COLORS.length - 1);
});
