import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 as V3 } from '../vendor/three.module.js';
import { loadTestApe, loadTestBodies } from './util.js';
import { Ape, PARTS, SHAPES, FLESHY, GIGA } from '../js/ape.js';
import { Whole, GIGA_HAND, pieces, bend, gesture, nameOf, local, turnClaws, THUMB, INDEX, OUTER } from '../js/fingers.js';
import { packPose, readPose, packPoses, readPoses } from '../js/net.js';

const asset = loadTestApe();
const hand = (name, side, opt) => { const g = asset.meshes[name].geo; return { g, side, part: pieces(g.pos, g.idx, side, opt) }; };
const middle = (H, k, curl) => { const M = bend(curl, H.side, undefined, asset.thumb), c = new V3(), v = new V3(); let n = 0; H.part.forEach((p, i) => { if (p === k) { c.add(v.fromArray(H.g.pos, i * 3).applyMatrix4(M[p])); n++; } }); assert.ok(n > 5, 'piece ' + k + ' exists'); c.divideScalar(n); return local(c.x, c.y, c.z, H.side); };

test('both hands have a thumb and two fingers that curl into the palm', () => {
  for (const [name, side] of [['HandL_skin', 1], ['HandR_skin', -1]]) {
    const H = hand(name, side); for (const k of [INDEX + 1, OUTER + 1]) { const open = middle(H, k, [0, 0, 0]), fist = middle(H, k, [1, 1, 1]); assert.ok(open[0] > .12, 'reaches forward'); assert.ok(fist[0] < .09 && fist[2] < -.02, 'curls to the palm side ' + fist); }
    const up = middle(H, THUMB, [-1, 1, 1]), rest = middle(H, THUMB, [0, 1, 1]), fold = middle(H, THUMB, [1, 1, 1]); assert.ok(up[1] < rest[1] - .005 && up[0] < rest[0], 'thumb up'); assert.ok(fold[2] < rest[2] - .01, 'thumb over the fingers');
  }
});
test('both Amethyst thumbs start on the palm side and cross the curled index finger', () => {
  for (const [name, side] of [['HandL_skin', 1], ['HandR_skin', -1]]) {
    const H = hand(name, side), tip = new V3(), v = new V3();
    let count = 0;
    H.part.forEach((part, i) => {
      if (part !== THUMB + 1) return;
      v.fromArray(H.g.pos, i * 3);
      if (local(v.x, v.y, v.z, side)[0] > .11) { tip.add(v); count++; }
    });
    assert.ok(count > 5);
    tip.divideScalar(count);
    const pose = curl => {
      const p = tip.clone().applyMatrix4(bend(curl, side, undefined, asset.thumb)[THUMB + 1]);
      return local(p.x, p.y, p.z, side);
    };
    const open = pose([0, 0, 0]), up = pose([-1, 1, 1]), fist = pose([1, 1, 1]);
    const index = middle(H, INDEX + 1, [1, 1, 1]);
    assert.ok(open[2] < -.02, 'pad sits in front of palm');
    assert.ok(up[1] < -.11 && up[0] < .06, 'thumb extends up beside the fist');
    assert.ok(fist[1] > index[1] && fist[2] < index[2] - .012, 'tip wraps over the index');
    for (let i = 0; i <= 10; i++) assert.ok(pose([i / 10, 0, 1])[2] < 0, 'stays on the palm side when pointing');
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

test('whatever is cut off a hand, the rest of every finger stays in one piece when it bends', () => {
  const all = loadTestBodies(), n = Math.hypot(.76, .65), F = [0, -.76 / n, .65 / n], B = [0, .65 / n, .76 / n], CURLS = [[1, 1, 1], [-1, 0, 1], [0, .2, .16]], v = new V3(), put = (g, i, M, k) => v.fromArray(g.pos, i * 3).applyMatrix4(M[k]).toArray(), gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), at = (g, i) => [0, 1, 2].map(j => Math.round(g.pos[i * 3 + j] * 2e4)).join();
  for (let s = 0; s < SHAPES.length; s++) for (const [part, side] of [['HandL', 1], ['HandR', -1]]) {
    const W = new Whole(Object.values(s ? all.shapes[s] : all.meshes).filter(m => m.part === part), side, s), size = s === GIGA ? GIGA_HAND.size : 1; for (const [dir, f, b, x] of [[F, .05, 0, 0], [F, .11, 0, 0], [F, .13, 0, 0], [[side * .45, F[1] * .89, F[2] * .89], .09, 0, 0], [B, 0, .01, 0], [[1, 0, 0], 0, 0, .01]]) {
      const a = new Ape(all, 1, 0, s), id = PARTS.indexOf(part), o = [side * (.31 + x), -.2294, .155].map((q, k) => q + F[k] * f * size + B[k] * b), d = dir.reduce((q, w, k) => q + w * o[k], 0); if (!a.apply({ t: 'slice', b: id, n: dir, d, id: 90 })) continue;
      const K = a.body(id).meshes, N = W.numbers(K), name = `${SHAPES[s]} ${part} ${f} ${b} ${x}`; for (const m of K) { const k = N.get(m), g = m.geo; assert.equal(k.length, g.pos.length / 3); assert.ok(k.every(q => q < 10), name); if (m.fur) for (let i = 0; i < k.length; i++) { const was = W.at.get(at(g, i)); if (was !== undefined) assert.equal(k[i], was, name + ': the same finger as before'); } }
      for (const c of CURLS) { const M = bend(c, side, s === GIGA ? GIGA_HAND.bends : undefined, (!s || s === FLESHY) && all.thumb); for (const m of K) { const k = N.get(m), g = m.geo; if (!m.fur && m.kind !== 'gore') continue; for (let t = 0; t < g.idx.length; t += 3) for (let e = 0; e < 3; e++) { const i = g.idx[t + e], j = g.idx[t + (e + 1) % 3], was = gap([...g.pos.slice(i * 3, i * 3 + 3)], [...g.pos.slice(j * 3, j * 3 + 3)]); assert.ok(Math.abs(gap(put(g, i, M, k[i]), put(g, j, M, k[j])) - was) < 2e-4, `${name}: ${m.name} is not torn apart`); } } }
      // where a finger ends, something closes it
      const cut = K.filter(m => m.name === 'cut' && m.geo.uv[1] !== 14), ends = new Set(cut.flatMap(m => [...N.get(m)])); if (s < 2 && f === .11) assert.ok(ends.size >= 2, `${name}: every finger has its own end, ${[...ends]}`);
    }
  }
});
