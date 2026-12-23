import test from 'node:test'; import assert from 'node:assert';
import { Vector3 } from '../vendor/three.module.js'; import { Locomotion } from '../js/locomotion.js'; import { makeWorld } from '../js/physics.js'; import { height } from '../js/forest.js';
const V = (x, y, z) => new Vector3(x, y, z), H = V(0, 1.5, 0), dt = 1 / 72;
// the real forest floor plus a few rocks and roots lying in it
async function setup() {
  const w = await makeWorld(), N = 60, S = 44, p = [], t = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = (i / N - .5) * S, z = (j / N - .5) * S; p.push(x, height(x, z), z); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; t.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  w.addMesh(new Float32Array(p), new Uint32Array(t));
  for (let i = 0; i < 40; i++) { const x = Math.sin(i * 3.7) * 6, z = Math.cos(i * 2.3) * 6; w.addBall(V(x, height(x, z) - .05, z), .25); }
  w.step(dt); const l = new Locomotion(w.cast, height); return { l, w };
}
test('hands always come back off the ground when you lift them', async () => {
  const { l, w } = await setup(); let s = 9; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; let stuck = 0, worst = 0; const N = 120;
  for (let k = 0; k < N; k++) {
    const x = (R() - .5) * 10, z = (R() - .5) * 10; l.teleport(V(x, height(x, z) + .7, z), H);
    let a = V(-.2, 1.2, -.25), b = V(.2, 1.2, -.25); for (let i = 0; i < 30; i++) l.update(dt, H, [a, b]);
    // shove both hands hard into the floor, wiggle, then lift
    const vx = (R() - .5) * .04, vz = (R() - .5) * .04; for (let i = 0; i < 10 + R() * 20; i++) { a = a.clone().add(V(vx, -.05 * R(), vz)); b = b.clone().add(V(-vz, -.05 * R(), vx)); l.update(dt, H, [a, b]); }
    for (let i = 0; i < 25; i++) l.update(dt, H, [a, b]);
    for (let i = 0; i < 30; i++) { a = a.clone().lerp(V(-.25, 1.35, -.35), .18); b = b.clone().lerp(V(.25, 1.35, -.35), .18); l.update(dt, H, [a, b]); }
    [a, b].forEach((q, i) => { const raw = q.clone().add(l.offset), g = raw.distanceTo(l.hands[i].pos); if (g > .05 && !w.cast(l.lastHead, raw.clone().sub(l.lastHead), .045)) { stuck++; worst = Math.max(worst, g); } });
  }
  assert.equal(stuck, 0, `${stuck} of ${N * 2} hands stayed stuck, worst ${worst.toFixed(2)} m away`);
});
test('a hand that ends up under the ground is freed at once', async () => {
  const { l } = await setup(); l.teleport(V(1, height(1, 1) + .6, 1), H); const hs = [V(-.2, 1.3, -.3), V(.2, 1.3, -.3)]; for (let i = 0; i < 20; i++) l.update(dt, H, hs);
  l.hands[0].last.y -= .5; for (let i = 0; i < 4; i++) l.update(dt, H, hs); assert.ok(l.hands[0].pos.distanceTo(hs[0].clone().add(l.offset)) < .06);
});
test('snap turning or respawning with your arms hanging low never traps a hand', async () => {
  const { l } = await setup(); let bad = 0;
  for (let k = 0; k < 60; k++) {
    const x = Math.sin(k) * 5, z = Math.cos(k * 1.7) * 5; l.teleport(V(x, height(x, z) + .55, z), H); let hs = [V(-.25, .75, -.1), V(.25, .75, -.1)]; for (let i = 0; i < 15; i++) l.update(dt, H, hs);
    for (const h of l.hands) { h.last = null; h.touching = false; } l.lastHead = null; // what a snap turn does
    for (let i = 0; i < 5; i++) { l.update(dt, H, hs); for (const h of l.hands) if (h.pos.y < height(h.pos.x, h.pos.z) - .1) bad++; }
    for (let i = 0; i < 25; i++) { hs = hs.map((h, n) => h.clone().lerp(V(n ? .25 : -.25, 1.35, -.35), .2)); l.update(dt, H, hs); }
    hs.forEach((h, i) => { if (h.clone().add(l.offset).distanceTo(l.hands[i].pos) > .06) bad++; });
  } assert.equal(bad, 0);
});
