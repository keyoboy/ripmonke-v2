import test from 'node:test'; import assert from 'node:assert';
import { Vector3 } from '../vendor/three.module.js'; import { Locomotion } from '../js/locomotion.js'; import { makeWorld } from '../js/physics.js';
const V = (x, y, z) => new Vector3(x, y, z);
async function setup() {
  const w = await makeWorld(); w.addBox(V(0, -1, 0), [50, 1, 50]); w.addBox(V(0, 5, -3), [5, 10, .2]); w.step(1 / 72);
  const l = new Locomotion(w.cast); l.teleport(V(0, 1, 0), V(0, 1.5, 0)); return l;
}
const H = V(0, 1.5, 0), dt = 1 / 72;
test('falls and rests just above the ground', async () => {
  const l = await setup(); const hs = [V(-.2, 1.3, -.3), V(.2, 1.3, -.3)];
  for (let i = 0; i < 200; i++) l.update(dt, H, hs);
  const y = H.y + l.offset.y; assert.ok(y > .4 && y < .56, 'eye height ' + y);
});
test('pushing hands down and back launches forward and up, within the speed cap', async () => {
  const l = await setup(); let hs = [V(-.2, 1.2, -.3), V(.2, 1.2, -.3)];
  for (let i = 0; i < 150; i++) l.update(dt, H, hs);
  for (let i = 0; i < 14; i++) { hs = hs.map(h => h.clone().add(V(0, -.055, .045))); l.update(dt, H, hs); }
  assert.ok(l.offset.z < -.1, 'moved forward ' + l.offset.z); assert.ok(l.vel.length() > 1 && l.vel.length() <= 6.51, 'v ' + l.vel.length()); assert.ok(l.vel.z < 0 && l.vel.y > 0);
});
test('hard swings and tracking glitches cannot put you through walls or floor', async () => {
  const l = await setup(); let s = 3; const R = () => (s = (s * 16807) % 2147483647) / 2147483647 - .5;
  for (let i = 0; i < 4000; i++) {
    const was = (l.lastHead || H).clone();
    const k = i % 50 === 0 ? 8 : 1.4; l.update(dt, H.clone().add(V(R() * .1, R() * .1, R() * .1)), [V(R() * k, 1.2 + R() * k, R() * k), V(R() * k, 1.2 + R() * k, R() * k)]);
    const y = H.y + l.offset.y; assert.ok(y > .05, 'fell through at ' + i); assert.ok(l.vel.length() < 60);
    if (Math.abs(l.lastHead.x) < 4.8 && Math.abs(was.x) < 4.8 && y < 14 && was.z > -2.9 && l.lastHead.z < -3) assert.fail('through wall at ' + i);
    if (l.lastHead.length() > 30) l.teleport(V(0, 1, 0), H);
  }
});
test('walking your real head into a wall is blocked', async () => {
  const l = await setup(); for (let i = 0; i < 200; i++) l.update(dt, V(0, 1.5, -i * .03), [V(-.2, 1.3, -.2 - i * .03), V(.2, 1.3, -.2 - i * .03)]);
  assert.ok(l.lastHead.z > -2.8, 'z ' + l.lastHead.z);
});
test('a hand pressing buttons on a wall does not drag you, and is never left inside the wall', async () => {
  const slide = async soft => {
    const l = await setup(); l.teleport(V(0, 1, -2.2), H); if (soft) l.soft = p => p.z < -2.6 && p.z > -3; const L = V(-.2, 1.3, .2); let h = V(.2, 1.4, -.2);
    for (let i = 0; i < 150; i++) l.update(dt, H, [L, h]); const x = l.offset.x, go = d => { for (let i = 0; i < 20; i++) { h = h.clone().add(d); l.update(dt, H, [L, h]); } };
    go(V(0, 0, -.02)); go(V(.015, 0, -.003)); const moved = Math.abs(l.offset.x - x); go(V(0, -.02, .02)); for (let i = 0; i < 20; i++) l.update(dt, H, [L, h]); assert.ok(l.hands[1].pos.z > -2.8, 'hand z ' + l.hands[1].pos.z); return moved;
  };
  const hard = await slide(false), soft = await slide(true); assert.ok(hard > .15, 'a normal hand drags ' + hard); assert.ok(soft < .02, 'a pressing hand does not ' + soft);
});
test('standing on a gentle slope does not slide you downhill, a steep one still does', async () => {
  const drift = async deg => { const { Quaternion } = await import('../vendor/three.module.js'), w = await makeWorld(); w.addBox(V(0, -1, 0), [50, 1, 50], new Quaternion().setFromAxisAngle(V(0, 0, 1), deg * Math.PI / 180)); w.step(dt);
    const l = new Locomotion(w.cast); l.teleport(V(0, .8, 0), H); const hs = [V(-.2, 1.6, -.2), V(.2, 1.6, -.2)]; for (let i = 0; i < 200; i++) l.update(dt, H, hs); const x = l.offset.x; for (let i = 0; i < 360; i++) l.update(dt, H, hs); return Math.abs(l.offset.x - x); };
  const a = await drift(8), b = await drift(20), c = await drift(48); assert.ok(a < .05 && b < .05 && c > .5, [a, b, c].map(x => x.toFixed(2)).join());
});
