import test from 'node:test'; import assert from 'node:assert/strict';
import { Ape, PARTS, JOINTS, SHAPES, FLESHY, ROBOT, cleanShape, isHull } from '../js/ape.js'; import { MADE } from '../js/meat.js'; import { loadTestBodies } from './util.js'; import { robotEnd } from '../js/models.js'; import { readFileSync } from 'node:fs';
const asset = loadTestBodies(), all = SHAPES.map((_, i) => i), box = B => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const m of B.meshes) if (m.fur) for (let i = 0; i < m.geo.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.geo.pos[i]); hi[i % 3] = Math.max(hi[i % 3], m.geo.pos[i]); } return { lo, hi, size: hi.map((v, k) => v - lo[k]) }; };
const sane = a => { for (const B of a.bodies.values()) for (const m of B.meshes) { const { pos, nor, uv, col, idx } = m.geo, n = pos.length / 3; assert.equal(nor.length, n * 3); assert.equal(uv.length, n * 2); assert.equal(col.length, n * 4); assert.ok(idx.length % 3 === 0 && idx.every(i => i < n), m.name); assert.ok(pos.every(Number.isFinite) && nor.every(Number.isFinite) && uv.every(Number.isFinite), m.name); } };
const same = (a, b) => { assert.deepEqual([...a.bodies.keys()], [...b.bodies.keys()]); for (const [k, B] of a.bodies) { const C = b.bodies.get(k); assert.deepEqual(B.meshes.map(m => [m.name, m.kind, m.geo.idx.length]), C.meshes.map(m => [m.name, m.kind, m.geo.idx.length])); } };

test('three bodies, and anything else is an ape', () => {
  assert.deepEqual(SHAPES, ['APE', 'FLESHY', 'ROBOT']); for (const x of [-1, 3, 1.5, '1', null, undefined, NaN, {}, 1e9]) assert.equal(cleanShape(x), 0); assert.equal(cleanShape(2), 2);
  for (const s of all) { const a = new Ape(asset, 1, 0, s); assert.equal(a.shape, s); assert.equal(a.bodies.size, PARTS.length); sane(a); } assert.equal(new Ape({ ...asset, shapes: [asset.meshes, null, undefined] }, 1, 0, 1).shape, 0, 'did not load'); assert.equal(new Ape({ ...asset, shapes: undefined }, 1, 0, 2).shape, 0);
});
test('Fleshy is the ape with more on it, the robot has metal where the ape had an arm and hands', () => {
  const [ape, f, r] = all.map(s => new Ape(asset, 1, 0, s)); for (let id = 0; id < PARTS.length; id++) { const A = box(ape.body(id)), F = box(f.body(id)), G = box(r.body(id)); for (let k = 0; k < 3; k++) { assert.ok(F.size[k] >= A.size[k] - .035, PARTS[id] + ' shrank'); assert.ok(F.size[k] < A.size[k] + .34, PARTS[id] + ' too big'); assert.ok(Math.abs((G.lo[k] + G.hi[k]) - (A.lo[k] + A.hi[k])) / 2 < .06, PARTS[id] + ' moved'); } }
  const metal = [...r.bodies.values()].filter(isHull).map(B => B.part).sort(); assert.deepEqual(metal, ['ForearmR', 'HandL', 'HandR', 'UpperArmR']); assert.ok(![...f.bodies.values(), ...ape.bodies.values()].some(isHull)); for (const p of metal) assert.equal(r.body(PARTS.indexOf(p)).meshes.length, 1, 'no bones in there');
  assert.ok(f.body(1).meshes.some(m => m.name === 'Head_face') && f.body(1).meshes.some(m => m.name === 'Head_shell'), 'face and horns apart'); for (const a of [f, r]) for (const [b, n] of [[1, 'brain'], [1, 'skull'], [0, 'heart'], [0, 'guts'], [2, 'humerusL']]) assert.ok(a.body(b).meshes.some(m => m.name.startsWith(n.replace(/L$/, ''))), 'no ' + n);
});
test('every joint of every body tears off and grows back', () => {
  for (const s of all) for (let j = 0; j < JOINTS.length; j++) {
    const a = new Ape(asset, 7, 0, s), n = a.bodies.size, r = a.apply({ t: 'tear', j }); assert.ok(r, `${SHAPES[s]} joint ${j}`); sane(a); const [A, B] = [a.body(a.joints[j].a), a.body(a.joints[j].b)]; for (const S of [A, B]) assert.ok(S.meshes.some(m => m.name === 'stump' && m.geo.idx.length), `${SHAPES[s]} ${S.part} has no stump`);
    for (const S of [A, B]) { const c = new Set(); for (const m of S.meshes) if (m.name === 'stump' && m.kind !== 'rag') for (let i = 1; i < m.geo.uv.length; i += 2) c.add(m.geo.uv[i]); if (isHull(S)) { assert.ok(c.has(MADE.wire) && c.has(MADE.scrap) && !c.has(MADE.torn), 'cables, no meat'); assert.ok(!S.meshes.some(m => m.kind === 'rag')); } else assert.ok(c.has(MADE.torn) && !c.has(MADE.wire), 'meat, no cables'); }
    assert.equal(a.bodies.size, n); assert.ok(a.apply({ t: 'join', j })); assert.equal(a.connected(0).size, n);
  }
});
test('blades go through every part of every body', () => {
  for (const s of all) for (let b = 0; b < PARTS.length; b++) { const a = new Ape(asset, 7, 0, s), B = a.body(b), at = B.center, n = [0, 0, 0]; n[b > 1 ? 0 : 1] = 1; const r = a.apply({ t: 'slice', b, n, d: n[0] * at[0] + n[1] * at[1], id: 100 }); assert.ok(r, `${SHAPES[s]} ${PARTS[b]}`); sane(a); assert.equal(isHull(a.body(100)), isHull(a.body(b))); if (isHull(a.body(b))) { const c = a.body(b).meshes.filter(m => !m.hull); assert.ok(c.length && c.every(m => { for (let i = 1; i < m.geo.uv.length; i += 2) if (m.geo.uv[i] !== MADE.scrap) return false; return true; }), 'cut metal'); } }
});
test('faces come off, heads burst without leaving a face, chests open', () => {
  for (const s of all) {
    const a = new Ape(asset, 7, 0, s); assert.ok(a.apply({ t: 'flap', b: 1, id: 100 })); assert.ok(!a.body(1).meshes.some(m => m.name === 'face_skin' || m.name === 'Head_face')); assert.equal(a.body(100).meshes.some(m => m.name === 'Head_face'), s === FLESHY); assert.ok(a.apply({ t: 'flap', b: 0, id: 101 })); assert.ok(a.apply({ t: 'item', b: 0, name: 'heart', id: 102 })); sane(a);
    const b = new Ape(asset, 7, 0, s); assert.ok(b.apply({ t: 'smash', b: 1, d: [0, 0, 1], id: 100 })); assert.ok(!b.alive); for (const B of b.bodies.values()) assert.ok(!B.meshes.some(m => m.name === 'Head_face'), 'a face is left'); sane(b);
  }
});
test('everybody builds the same body from the same orders', () => {
  const ops = [{ t: 'tear', j: 5 }, { t: 'slice', b: 0, n: [0, 1, 0], d: .2, id: 100 }, { t: 'flap', b: 1, id: 101 }, { t: 'tear', j: 0 }, { t: 'slice', b: 4, n: [1, 0, 0], d: asset.meshes && new Ape(asset, 1, 0, ROBOT).body(4).center[0], id: 102 }, { t: 'join', j: 5 }];
  for (const s of all) { const a = new Ape(asset, 9, 0, s), b = new Ape(asset, 9, 0, s); for (const o of ops) { a.apply(o); } for (const o of JSON.parse(JSON.stringify(a.ops))) b.apply(o); same(a, b); }
});
test('the robot file is whole', () => { const m = JSON.parse(readFileSync('assets/robot.json')); assert.equal(robotEnd(m), readFileSync('assets/robot.bin').length); });
