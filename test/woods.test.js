import test from 'node:test'; import assert from 'node:assert/strict';
import { Vector3 } from '../vendor/three.module.js'; import { Locomotion } from '../js/locomotion.js'; import { WOODS } from '../js/areas.js';
import { height, path, away, fence, room, PLACES } from '../js/land.js'; import { shows } from '../js/bigtree.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), H = V(0, 1.5, 0), HS = [V(-.25, 1.2, -.3), V(.25, 1.2, -.3)], C = V(WOODS.x, 0, WOODS.z);

test('the floor of the giant tree is level, and the old clearing is still flat', () => {
  for (let a = 0; a < 6.28; a += .1) for (const r of [0, 2, 4, 5.4]) assert.equal(Math.abs(height(C.x + Math.cos(a) * r, C.z + Math.sin(a) * r)), 0);
  for (let a = 0; a < 6.28; a += .1) for (const r of [0, 1, 2.5]) assert.ok(Math.abs(height(Math.cos(a) * r, Math.sin(a) * r)) < .3);
  for (let x = -50; x < 46; x += 1.7) for (let z = -68; z < 26; z += 1.7) assert.ok(Number.isFinite(height(x, z)));
});
test('a path leads to every place in the forest', () => {
  for (const [n, [x, z, r]] of Object.entries(PLACES)) { assert.ok(away(x, z) + r < WOODS.r, n); if (n === 'walk2' || n === 'walk3') continue; /* you get to those over the rope bridges */ let best = 9; for (let a = 0; a < 6.28; a += .1) for (let d = 0; d <= r + 1; d += .5) best = Math.min(best, path(x + Math.cos(a) * d, z + Math.sin(a) * d)); assert.ok(best < .8, `${n} ${best}`); }
});
test('nobody gets past the edge of the forest, at any height and any speed', () => {
  for (let i = 0; i < 60; i++) {
    const l = new Locomotion(() => null, height, fence), a = i * .7, d = V(Math.cos(a), 0, Math.sin(a)); l.teleport(C.clone().addScaledVector(d, 44).setY(3 + i), H); l.vel.set(d.x * 11, 4, d.z * 11); let far = 0;
    for (let k = 0; k < 200; k++) { l.update(1 / 72, H, HS); far = Math.max(far, away(l.offset.x, l.offset.z)); } assert.ok(far > 45 && far <= WOODS.r - .149, far);
  }
});
test('you slide along the edge instead of sticking to it', () => {
  const l = new Locomotion(() => null, height, fence); l.teleport(V(C.x + 45, 30, C.z), H); l.vel.set(6, 0, 6); for (let k = 0; k < 72; k++) l.update(1 / 72, H, HS); assert.ok(l.offset.z - C.z > 5, l.offset.z); assert.ok(away(l.offset.x, l.offset.z) < WOODS.r);
});
test('the edge leaves everybody else alone', () => { const p = V(C.x + 30, 4, C.z - 20), q = p.clone(); assert.equal(fence(p), null); assert.ok(p.equals(q)); });
test('a limp body thrown over the wall gets up inside', () => {
  const l = new Locomotion(() => null, height, fence); l.teleport(V(C.x + 45, 1, C.z), H); l.lie(1 / 72, H, HS, { p: V(C.x + 45, 1, C.z), q: { x: 0, y: 0, z: 0, w: 1 }, eye: V(0, .4, 0) }); for (let k = 0; k < 300; k++) l.lie(1 / 72, H, HS, { p: V(C.x + 45 + Math.min(6, k * .05), 1, C.z), q: { x: 0, y: 0, z: 0, w: 1 }, eye: V(0, .4, 0) });
  assert.ok(away(l.offset.x, l.offset.z) > 50); l.rise(H); assert.ok(away(l.offset.x, l.offset.z) < WOODS.r); l.update(1 / 72, H, HS); assert.ok(l.vel.length() < 1);
});
test('apes appear inside the tree or outside it, never in its wood or beyond the wall', () => {
  for (let i = 0; i < 400; i++) { const a = i * .37, r = (i % 50) + .3, p = V(C.x + Math.cos(a) * r, 9, C.z + Math.sin(a) * r), out = i % 2, q = room(p.clone(), out ? V(C.x, 0, C.z + 9) : V(C.x, 0, C.z + 1)), e = away(q.x, q.z); assert.ok(out ? e >= 7.19 && e <= WOODS.r - 1.5 : e <= 3.61, `${r} ${e}`); assert.equal(q.y, height(q.x, q.z)); }
});
test('from inside the tree you see what is in front of a door, not what is behind the wall', () => {
  const d = [V(-.3, 0, -1).normalize(), V(.3, 0, -1).normalize()], p = V(1, .5, 2); // an opening straight ahead
  for (const [x, z, r, sees] of [[1, -10, 1, true], [-1, -8, 1, true], [8, -10, 1, false], [8, -10, 7, true], [1, 12, 3, false], [-20, 2, 4, false]]) assert.equal(shows([d], p, x, z, r), sees, `${x} ${z} ${r}`);
});
