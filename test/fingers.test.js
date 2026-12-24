import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 as V3 } from '../vendor/three.module.js';
import { loadTestApe } from './util.js';
import { pieces, bend, gesture, nameOf, local, turnClaws, THUMB, INDEX, OUTER } from '../js/fingers.js';
import { packPose, readPose, packPoses, readPoses } from '../js/net.js';

const asset = loadTestApe();
const hand = (name, side, opt) => { const g = asset.meshes[name].geo; return { g, side, part: pieces(g.pos, g.idx, side, opt) }; };
const middle = (H, k, curl) => { const M = bend(curl, H.side), c = new V3(), v = new V3(); let n = 0; H.part.forEach((p, i) => { if (p === k) { c.add(v.fromArray(H.g.pos, i * 3).applyMatrix4(M[p])); n++; } }); assert.ok(n > 5, 'piece ' + k + ' exists'); c.divideScalar(n); return local(c.x, c.y, c.z, H.side); };

test('both hands have a thumb and two fingers that curl into the palm', () => {
  for (const [name, side] of [['HandL_skin', 1], ['HandR_skin', -1]]) {
    const H = hand(name, side); for (const k of [INDEX + 1, OUTER + 1]) { const open = middle(H, k, [0, 0, 0]), fist = middle(H, k, [1, 1, 1]); assert.ok(open[0] > .12, 'reaches forward'); assert.ok(fist[0] < .09 && fist[2] < -.02, 'curls to the palm side ' + fist); }
    const up = middle(H, THUMB, [-1, 1, 1]), rest = middle(H, THUMB, [0, 1, 1]), fold = middle(H, THUMB, [1, 1, 1]); assert.ok(up[1] < rest[1] - .005 && up[0] < rest[0], 'thumb up'); assert.ok(fold[2] < rest[2] - .01, 'thumb over the fingers');
  }
});
test('the two hands mirror each other, and the bones move with the skin', () => {
  const L = hand('HandL_skin', 1), R = hand('HandR_skin', -1); for (const c of [[1, 1, 1], [-1, 0, 1], [0, .4, .2]]) for (const k of [THUMB, INDEX, INDEX + 1, OUTER + 1]) middle(L, k, c).forEach((x, i) => assert.ok(Math.abs(x - middle(R, k, c)[i]) < .003, `${k} ${c}`));
  const B = hand('handbonesL', 1, { whole: true }); for (const k of [INDEX + 1, OUTER + 1]) { const a = middle(B, k, [1, 1, 1]), b = middle(L, k, [1, 1, 1]); assert.ok(Math.hypot(...a.map((x, i) => x - b[i])) < .03, 'bone inside finger'); }
});
test('the controller decides the gesture', () => {
  const g = o => nameOf(gesture(o)); assert.equal(g({}), 'open'); assert.equal(g({ squeeze: 1, trigger: 1, thumb: true }), 'fist'); assert.equal(g({ squeeze: 1, trigger: 1 }), 'thumbs up'); assert.equal(g({ squeeze: 1, point: true, thumb: true }), 'point'); assert.equal(g({ squeeze: 1, point: true }), 'finger gun'); assert.equal(g({ trigger: 1, thumb: true }), 'pinch'); assert.deepEqual(gesture({ flat: true }), [-.15, 0, 0]);
});
test('friends get the gesture in the same small packet', () => {
  const o = y => ({ p: new V3(0, y, 0), q: { x: 0, y: 0, z: 0, w: 1 } }), a = packPose(o(1.5), [o(1.2), o(1.2)], { fistL: true, pointR: true, thumbR: true, trigL: true });
  for (const p of [readPose(a), readPose(readPoses(packPoses([[3, a]]))[0]?.[1] ?? readPoses(packPoses([[3, a]]))[0]?.a ?? a)]) assert.deepEqual([p.fistL, p.fistR, p.pointL, p.pointR, p.thumbL, p.thumbR, p.trigL, p.trigR], [true, false, false, true, false, true, true, false]);
});
test('claws are mirrored to curl towards the palm', () => {
  const pt = (f, b) => { const h = Math.hypot(.76, .65), F = [-.76 / h, .65 / h], B = [.65 / h, .76 / h]; return [.31, -.2294 + f * F[0] + b * B[0], .155 + f * F[1] + b * B[1]]; };
  const pos = new Float32Array([...pt(.17, .0), ...pt(.17, .02), ...pt(.23, .05)]), nor = new Float32Array(9), idx = new Uint32Array([0, 1, 2]), part = new Uint8Array(3).fill(INDEX + 2); turnClaws(pos, nor, idx, part, 1); assert.ok(local(pos[6], pos[7], pos[8], 1)[2] < -.02); assert.deepEqual([...idx], [0, 2, 1]);
});
