import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Quaternion } from '../vendor/three.module.js'; import { Locomotion, SWIM } from '../js/locomotion.js'; import { makeWorld } from '../js/physics.js';
const V = (x, y, z) => new Vector3(x, y, z), H = V(0, 1.5, 0), dt = 1 / 72, REST = [V(-.2, 1.2, -.3), V(.2, 1.2, -.3)];
/** A pool 9 m deep with its surface at 0, a shore at x > 6 that is .3 above the water. */
async function pool(y = 1) {
  const w = await makeWorld(); w.addBox(V(0, -10, 0), [60, 1, 60]); w.addBox(V(36, -4.85, 0), [30, 5.15, 60]); w.step(1 / 72); const l = new Locomotion(w.cast); l.teleport(V(0, y, 0), H); return l;
}
const eye = l => H.y + l.offset.y, run = (l, s, o = {}) => { for (let i = 0, t = 0; t < s; i++, t += dt) { l.swim(eye(l) < 3 ? 0 : null, ...(o.keys || [0, 0, 0]), o.q || new Quaternion(), !!o.fast, o.palms || null); l.update(dt, H, o.hands ? o.hands(t) : REST); o.each?.(t); } };
test('you float with your head just above the water', async () => {
  const l = await pool(1); run(l, 8); assert.ok(eye(l) > .02 && eye(l) < .14, 'floats at ' + eye(l)); assert.ok(l.wet > .9 && !l.under); let lo = 9, hi = -9; run(l, 4, { each: () => { lo = Math.min(lo, eye(l)); hi = Math.max(hi, eye(l)); } }); assert.ok(hi - lo < .03, 'bobs by ' + (hi - lo));
});
test('a drop from the top of the shaft takes five seconds, goes deep and never reaches the bottom', async () => {
  const l = await pool(104); l.fall = 30; let hit = 0, low = 9, top = 0; run(l, 14, { each: t => { if (!hit && eye(l) < .3) hit = t; low = Math.min(low, eye(l)); top = Math.max(top, -l.vel.y); } });
  assert.ok(hit > 4.7 && hit < 5.3, 'fell for ' + hit); assert.ok(top <= 30.001 && top > 29.9, 'as fast as ' + top); assert.ok(low < -2.5 && low > -7.5, 'went down to ' + low); assert.ok(eye(l) > -.4, 'and came up again to ' + eye(l));
});
test('hands slip off the wall in a fast fall but hold on in a slow one', async () => {
  const w = await makeWorld(); w.addBox(V(0, 0, -1), [5, 200, .6]); w.step(1 / 72); for (const [v, stays] of [[-25, false], [-3, true]]) { const l = new Locomotion(w.cast); l.fall = 30; l.teleport(V(0, 100, 0), H); l.update(dt, H, REST); l.vel.set(0, v, 0); for (let i = 0; i < 12; i++) l.update(dt, H, [V(-.2, 1.2, -.5), V(.2, 1.2, -.5)]); assert.equal(l.vel.y > -2, stays, v + ' became ' + l.vel.y); }
});
test('strokes with your hands take you forwards, and the way back does not undo them', async () => {
  const l = await pool(-2); const stroke = t => { const k = t % 1, z = k < .4 ? -.55 + k / .4 * .8 : .25 - (k - .4) / .6 * .8; return [V(-.25, 1.35, z), V(.25, 1.35, z)]; };
  run(l, 6, { hands: stroke, palms: [V(0, 0, 1), V(0, 0, 1)] }); const far = -l.offset.z; assert.ok(far > 4, 'swam ' + far); assert.ok(l.vel.length() < SWIM.max + .1);
  const s = await pool(-2); run(s, 6, { hands: stroke, palms: [V(1, 0, 0), V(-1, 0, 0)] }); assert.ok(-s.offset.z > .8 && -s.offset.z < far * .75, 'with the edge of the hand ' + -s.offset.z); const still = await pool(-2); run(still, 6); assert.ok(Math.abs(still.offset.z) < .01);
});
test('strokes in the air above the water do nothing', async () => { const l = await pool(.3); run(l, 5); run(l, 3, { hands: t => { const z = -.5 + (t % .5); return [V(-.2, 1.75, z), V(.2, 1.75, z)]; } }); assert.ok(Math.abs(l.offset.z) < .02, 'moved ' + l.offset.z); });
test('stick and keys swim where you look, along the surface or down', async () => {
  const l = await pool(.1); run(l, 1); const slight = new Quaternion().setFromAxisAngle(V(1, 0, 0), -.3); run(l, 3, { keys: [0, 1, 0], q: slight }); assert.ok(-l.offset.z > 3.5, 'swam ' + -l.offset.z); assert.ok(eye(l) > -.1, 'stays up at ' + eye(l));
  const steep = new Quaternion().setFromAxisAngle(V(1, 0, 0), -1.1); run(l, 2.5, { keys: [0, 1, 0], q: steep }); assert.ok(eye(l) < -2 && l.under, 'dived to ' + eye(l)); const y = eye(l); run(l, 1.5, { keys: [0, 0, 1] }); assert.ok(eye(l) > y + 1.5, 'and up again'); const z = l.offset.z; run(l, 2, { keys: [0, -1, 0] }); assert.ok(l.offset.z > z + 1.5, 'backwards too');
});
test('deep down the water hardly lifts you while you swim, and brings you up when you just drift', async () => {
  const l = await pool(-5), busy = t => { const z = .25 * Math.sin(t * 9); return [V(-.25, 1.35, z), V(.25, 1.35, -z)]; }; run(l, 4, { hands: busy }); assert.ok(eye(l) > -5.2 && eye(l) < -4, 'at ' + eye(l)); run(l, 9); assert.ok(eye(l) > -.2, 'drifted up to ' + eye(l));
});
test('you can swim to the shore and climb out', async () => { const l = await pool(.1); l.teleport(V(4, .1, 0), H); l.handsSolid = false; const right = new Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2); run(l, 5, { keys: [0, 1, 1], q: right, each: () => { if (l.wet < .5) l.vel.x += (3 - l.vel.x) * .07; } }); assert.ok(l.offset.x > 6.4, 'at ' + l.offset.x); assert.ok(eye(l) > .6, 'stands at ' + eye(l)); });
test('moving the whole player keeps speed, hands and height', async () => { const l = await pool(60); l.fall = 30; run(l, 1.5); const v = l.vel.clone(), y = eye(l), hand = l.hands[0].pos.clone(); l.shift(V(0, -20, 0)); assert.ok(l.vel.equals(v)); assert.ok(Math.abs(eye(l) - y + 20) < 1e-6); assert.ok(Math.abs(l.hands[0].pos.y - hand.y + 20) < 1e-6); run(l, dt); assert.ok(l.vel.y < v.y && Math.abs(l.vel.y - v.y + 9.8 * dt) < .01, 'still falling the same way'); });
test('out of the water nothing has changed', async () => { const l = await pool(5); for (let i = 0; i < 20; i++) l.update(dt, H, REST); assert.equal(l.wet, 0); assert.ok(Math.abs(l.vel.y + 9.8 * 20 * dt) < .01); });
