import test from 'node:test'; import assert from 'node:assert';
import { loadTestApe } from './util.js'; import { Ape, canReach, pickInside } from '../js/ape.js';
const asset = loadTestApe(); const mk = () => new Ape(asset, 1);
const print = a => JSON.stringify([...a.bodies.values()].map(b => [b.id, b.open, b.center.map(x => +x.toFixed(5)), b.meshes.map(m => [m.name, m.geo.idx.length])]).concat(a.joints.map(j => [j.a, j.b, j.state])));
test('tearing the shoulder frees the whole arm and exposes both sides', () => {
  const a = mk(); a.apply({ t: 'tear', j: 1 });
  assert.deepEqual([...a.connected(2)].sort(), [2, 4, 6]);
  for (const id of [0, 2]) { assert.ok(a.body(id).open); assert.ok(a.body(id).meshes.some(m => m.name === 'stump')); }
  assert.ok(a.alive); assert.equal(a.apply({ t: 'tear', j: 1 }), null);
});
test('organs are reached in layers', () => {
  const a = mk(), B = a.body(0);
  assert.ok(!canReach(B, 'heart'));
  a.apply({ t: 'flap', b: 0, id: a.next }); assert.ok(canReach(B, 'ribs') && canReach(B, 'guts') && !canReach(B, 'heart'));
  const h = asset.meshes.heart.center;
  a.apply({ t: 'item', b: 0, name: 'ribs', id: a.next }); assert.equal(pickInside(B, h).name, 'heart');
  a.apply({ t: 'item', b: 0, name: 'heart', id: a.next }); assert.ok(!a.alive);
});
test('head comes off or is cut: ape dies', () => { const a = mk(); a.apply({ t: 'tear', j: 0 }); assert.ok(!a.alive); });
test('slicing the torso shares out the joints', () => {
  const a = mk(); const y = .3 * .62; const r = a.apply({ t: 'slice', b: 0, n: [0, 1, 0], d: y, id: 8 });
  assert.ok(r); assert.equal(r.moved.length, 0); // arms and neck are all above the cut
  const b = mk(); const q = b.apply({ t: 'slice', b: 0, n: [1, 0, 0], d: .1, id: 8 });
  assert.deepEqual(q.moved.map(j => j.name), ['shoulderL']); assert.ok(b.connected(8).has(6));
});
test('a late friend replaying the ops sees the same ape', () => {
  const a = mk();
  a.apply({ t: 'wound', b: 1, p: [0, .5, .1], r: .05, k: 1 }); a.apply({ t: 'dis', j: 2 }); a.apply({ t: 'tear', j: 1 }); a.apply({ t: 'flap', b: 0, id: a.next });
  a.apply({ t: 'slice', b: 2, n: [0, 1, 0], d: .2, id: a.next }); a.apply({ t: 'item', b: 0, name: 'ribs', id: a.next }); a.apply({ t: 'slice', b: 0, n: [.6, .8, 0], d: .2, id: a.next });
  const c = mk(); for (const o of JSON.parse(JSON.stringify(a.ops))) c.apply(o);
  assert.equal(print(c), print(a));
});
test('bad ops are ignored', () => { const a = mk(); for (const o of [{ t: 'nope' }, { t: 'tear', j: 99 }, { t: 'slice', b: 77, n: [0, 1, 0], d: 0, id: 9 }, { t: 'item', b: 0, name: 'x', id: 9 }]) assert.equal(a.apply(o), null); });
test('forty random slices stay sane', () => {
  const a = mk(); let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40; i++) {
    const ids = [...a.bodies.keys()], B = a.body(ids[Math.floor(R() * ids.length)]);
    let n = [R() - .5, R() - .5, R() - .5]; const l = Math.hypot(...n); n = n.map(x => x / l);
    a.apply({ t: 'slice', b: B.id, n, d: n[0] * B.center[0] + n[1] * B.center[1] + n[2] * B.center[2] + (R() - .5) * .05, id: a.next });
  }
  assert.ok(a.bodies.size > 30);
  for (const b of a.bodies.values()) { assert.ok(b.meshes.length && b.center.every(Number.isFinite) && b.mass > 0); }
});
