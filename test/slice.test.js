import test from 'node:test'; import assert from 'node:assert';

import { loadTestApe } from "./util.js";
import { clipGeometry, mergeGeometry, volume } from '../js/slice.js';
import { cutFace, skinFace } from '../js/meat.js';

const ape = loadTestApe();
test('both halves with their raw faces keep the original volume', () => {
  for (const name of ['UpperArmL_skin', 'lungL', 'liver']) {
    const m = ape.meshes[name], n = [.6, .8, 0], d = n[0] * m.center[0] + n[1] * m.center[1];
    const r = clipGeometry(m.geo, n, d);
    const face = name.endsWith('_skin') ? skinFace : cutFace, P = mergeGeometry([r.pos, face(r.cap.flat(), n.map(x => -x))]), N = mergeGeometry([r.neg, face(r.cap.flat(), n)]);
    const V = volume(m.geo);
    assert.ok(Math.abs(volume(P) + volume(N) - V) < Math.abs(V) * .05, name);
    assert.ok(volume(P) > V * .1 && volume(N) > V * .1);
  }
});
test('a plane that misses returns null', () => assert.equal(clipGeometry(ape.meshes.heart.geo, [0, 1, 0], 99), null));
test('repeated and grazing cuts never make bad numbers', () => {
  let g = ape.meshes.torso_skin.geo;
  for (let i = 0; i < 40 && g; i++) {
    const a = i * 1.7, n = [Math.cos(a) * .8, .6, Math.sin(a) * .8], p = g.pos;
    const d = n[0] * p[0] + n[1] * p[1] + n[2] * p[2];
    const r = clipGeometry(g, n, d);
    if (!r) continue;
    for (const q of [r.pos, r.neg, skinFace(r.cap.flat(), n), cutFace(r.cap.flat(), n, { lift: .001 })]) if (q) { assert.ok(q.pos.every(Number.isFinite)); assert.ok(q.idx.every(k => k < q.pos.length / 3)); }
    g = r.pos.idx.length > r.neg.idx.length ? r.pos : r.neg;
  }
});
