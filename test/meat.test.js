import test from 'node:test'; import assert from 'node:assert';
import { loadTestApe } from './util.js'; import { Ape } from '../js/ape.js'; import { MADE, madeOf, cutLook, tornCap, rags, strands, skinFace, cutFace } from '../js/meat.js'; import { clipGeometry } from '../js/slice.js';
const asset = loadTestApe(), sound = (g, why) => { const n = g.pos.length / 3; assert.ok(n > 2 && g.idx.length > 2, why + ' has something in it'); for (const k of ['pos', 'nrm', 'uv', 'col']) if (g[k]) assert.ok(g[k].every(Number.isFinite), `${why} ${k}`); assert.ok(g.idx.every(i => i < n), why + ' index'); };
const mess = [{ t: 'tear', j: 1 }, { t: 'tear', j: 0 }, { t: 'slice', b: 2, n: [.2, .95, .24], d: 0, id: 20 }, { t: 'slice', b: 0, n: [.1, .98, .17], d: .17, id: 21 }, { t: 'slice', b: 1, n: [.96, .1, .26], d: 0, id: 22 }], wreck = () => { const a = new Ape(asset, 3); for (const o of mess) { const op = { ...o }; if (op.t === 'slice' && !op.d) { const c = a.body(op.b).center; op.d = op.n.reduce((s, x, i) => s + x * c[i], 0); } assert.ok(a.apply(op), JSON.stringify(op)); } return a; };
const raw = a => [...a.bodies.values()].flatMap(B => B.meshes.map(m => [m.name, m.kind, m.geo]));
test('everybody in a room sees exactly the same wounds', () => {
  const a = raw(wreck()), b = raw(wreck()); assert.equal(a.length, b.length); a.forEach(([name, kind, g], i) => { assert.equal(name, b[i][0]); assert.deepEqual(g.idx, b[i][2].idx, name + kind); assert.deepEqual(g.pos, b[i][2].pos, name + kind); });
});
test('torn and sliced apes have no broken geometry', () => { for (const [name, , g] of raw(wreck())) sound(g, name); });
test('a torn joint leaves meat and hanging skin on both sides, and sewing takes both away', () => {
  const a = new Ape(asset, 1); a.apply({ t: 'tear', j: 1 }); for (const b of [0, 2]) { const k = a.body(b).meshes.filter(m => m.name === 'stump').map(m => m.kind).sort(); assert.equal(k.length, 2, 'body ' + b); assert.ok(k.includes('rag')); }
  a.apply({ t: 'join', j: 1 }); assert.ok([0, 2].every(b => !a.body(b).meshes.some(m => m.name === 'stump')));
});
test('a cut through skin shows depth under it and a cut through bone shows marrow', () => {
  const m = asset.meshes.UpperArmL_skin, n = [.6, .8, 0], d = n[0] * m.center[0] + n[1] * m.center[1], r = clipGeometry(m.geo, n, d), f = skinFace(r.cap.flat(), n, { wall: .02 }); sound(f, 'arm'); const deep = f.uv.filter((_, i) => i % 2 === 0); assert.ok(Math.min(...deep) < .002 && Math.max(...deep) > .015, 'from the skin to the middle'); assert.ok(f.uv.every((x, i) => i % 2 === 0 || Math.round(x) === MADE.limb));
  assert.equal(cutLook('humerusL').made, MADE.marrow); assert.equal(cutLook('skull').fill, true); const h = asset.meshes.humerusL, H = clipGeometry(h.geo, [0, 1, 0], h.center[1]); sound(cutFace(H.cap.flat(), [0, 1, 0], cutLook('humerusL')), 'bone');
});
test('every part of the ape knows what it is made of', () => { for (const [name, code] of [['heart', 'heart'], ['lungL', 'lung'], ['guts', 'gut'], ['brain', 'brain'], ['eyeL', 'eye'], ['humerusL', 'bone'], ['ribs', 'bone'], ['liver', 'organ']]) assert.equal(madeOf(name), MADE[code], name); });
test('flesh with nothing to hold on to is left out instead of crashing', () => { for (const f of [() => tornCap([], [0, 1, 0]), () => strands([], [0, 1, 0], () => .5), () => rags([], [0, 1, 0]), () => skinFace([], [0, 1, 0]), () => cutFace([], [0, 1, 0])]) assert.doesNotThrow(f); });
