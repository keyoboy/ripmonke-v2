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
/** How fast somebody swims once they are going, in metres a second. */
const pace = async o => { const l = await pool(-3); run(l, 2, o); const z = l.offset.z; run(l, 4, o); return (z - l.offset.z) / 4; }, W = { keys: [0, 1, 0] };
/** Relaxed strokes: both hands come back over 65 cm in .4 s, and go forward again in .65 s. */
const easy = t => { const x = t % 1.05, k = .5 - .5 * Math.cos(Math.PI * (x < .4 ? x / .4 : 1 - (x - .4) / .65)); return [-1, 1].map(i => V(i * .28, 1.2, -.62 + .65 * k)); };
test('the stick and the keys swim four metres a second, and more with a boost', async () => { const v = await pace(W), b = await pace({ ...W, fast: true }); assert.ok(v > 3.8 && v < 4.3, 'swims ' + v); assert.ok(b > 6 && b < 7, 'with a boost ' + b); });
test('relaxed strokes are enough, however you hold your controllers', async () => { const flat = await pace({ hands: easy, palms: [V(0, 0, 1), V(0, 0, 1)] }), side = await pace({ hands: easy, palms: [V(1, 0, 0), V(-1, 0, 0)] }); assert.ok(flat > 2.4, 'palms back ' + flat); assert.ok(side > 1.7 && side < flat, 'palms inwards ' + side); });
test('strokes make you faster than the stick alone, but there is a limit', async () => { const both = await pace({ ...W, hands: easy, palms: [V(0, 0, 1), V(0, 0, 1)] }); assert.ok(both > 4.6, 'both ' + both); let top = 0; const l = await pool(-3); run(l, 8, { ...W, hands: t => { const x = t % .5, z = x < .2 ? -.6 + x * 3.6 : .12 - (x - .2) * 2.4; return [V(-.28, 1.2, z), V(.28, 1.2, z)]; }, each: () => { top = Math.max(top, l.vel.length()); } }); assert.ok(top > 5.5 && top < SWIM.max + .1, 'at most ' + top); });
test('after a stroke you glide on, but whoever lets go of the stick stops soon', async () => {
  const stop = async o => { const l = await pool(-3); run(l, 3.2, o); const z = l.offset.z; let t = 0; run(l, 4, { each: () => { if (Math.hypot(l.vel.x, l.vel.z) > .5) t += dt; } }); return [z - l.offset.z, t]; };
  const [far, t] = await stop(W), [on, s] = await stop({ hands: easy, palms: [V(0, 0, 1), V(0, 0, 1)] }); assert.ok(far > .7 && far < 2.2 && t < 1.3, `the stick: ${far} m in ${t} s`); assert.ok(on > 1.3 && on < 3.5 && s > 1 && s < 2.5, `a stroke: ${on} m in ${s} s`);
});
test('who wants up at the surface stays there instead of jumping out again and again', async () => { const l = await pool(-4); let hi = -9; run(l, 3, { keys: [0, 0, 1] }); run(l, 4, { keys: [0, 0, 1], each: () => { hi = Math.max(hi, eye(l)); } }); assert.ok(hi < .4, 'jumps up to ' + hi); });
/** The same pool with a wall along the right side, .4 m from your head. */
const lane = async y => { const w = await makeWorld(); w.addBox(V(0, -10, 0), [60, 1, 60]); w.addBox(V(1.4, -4.6, 0), [1, 5, 60]); w.step(1 / 72); const l = new Locomotion(w.cast); l.teleport(V(0, y, 0), H); return l; }, WIDE = [V(-.2, 1.2, -.3), V(.55, 1.2, -.3)];
test('while the stick swims for you under water, a hand that brushes the wall does not stop you', async () => {
  const l = await lane(-3); let far = 0, step = 0, was = l.offset.clone(); const each = () => { far = Math.max(far, l.hands[1].pos.x - l.offset.x); step = Math.max(step, was.distanceTo(l.offset)); was.copy(l.offset); }; run(l, 1.5, { ...W, hands: () => WIDE, each }); const z = l.offset.z; run(l, 2, { ...W, hands: () => WIDE, each }); assert.ok((z - l.offset.z) / 2 > 3.6, 'swims ' + (z - l.offset.z) / 2); assert.ok(far < .41, 'and the hand stays out of the rock: ' + far);
  run(l, 2, { hands: () => WIDE, each }); assert.ok(step < .07, 'and no jolt, also not when you let go of the stick: ' + step);
});
test('strokes along a wall get you on as well, and gliding past it you do not get caught', async () => {
  const l = await lane(-3), near = t => { const [a, b] = easy(t); return [a, b.setX(.5)]; }, o = { hands: near, palms: [V(1, 0, 0), V(-1, 0, 0)] }; run(l, 2, o); const z = l.offset.z; run(l, 4, o); assert.ok((z - l.offset.z) / 4 > 1.6, 'swims ' + (z - l.offset.z) / 4);
  const g = await lane(-3); g.vel.set(0, 0, -3); run(g, .5, { hands: () => WIDE }); assert.ok(-g.offset.z > .7, 'glides ' + -g.offset.z);
});
test('strokes at a wall in front of you do not push you back', async () => { const w = await makeWorld(); w.addBox(V(0, 0, -4), [9, 20, .5]); w.step(1 / 72); const l = new Locomotion(w.cast); l.teleport(V(0, -3, -2.6), H); let back = -9; run(l, 6, { hands: easy, palms: [V(1, 0, 0), V(-1, 0, 0)], each: () => { back = Math.max(back, H.z + l.offset.z); } }); assert.ok(H.z + l.offset.z < -3.1, 'at the wall: ' + (H.z + l.offset.z)); assert.ok(back < -2.4, 'and never further away than ' + back); });
test('under water you can still pull yourself along an edge, and push off a wall', async () => {
  const e = await makeWorld(); e.addBox(V(.35, 0, -.42), [.08, 20, .04]); e.step(1 / 72); const l = new Locomotion(e.cast); l.teleport(V(0, -3, 0), H); run(l, .5); for (let i = 0; i < 70; i++) { const k = i / 70, x = Math.min(.35, k * 1.6), z = k < .3 ? -.6 : -.6 + (k - .3) / .7 * .6; l.swim(0); l.update(dt, H, [REST[0], V(k < .1 ? .1 : x, 1.2, z)]); } assert.ok(-l.offset.z > .35, 'pulled along ' + -l.offset.z);
  const w = await makeWorld(); w.addBox(V(0, 0, -4), [9, 20, .5]); w.step(1 / 72); const s = new Locomotion(w.cast); s.teleport(V(0, -3, -3.1), H); run(s, .5, { hands: () => [V(-.2, 1.2, -.1), V(.2, 1.2, -.1)] }); const z = s.offset.z; for (let i = 0; i < 60; i++) { const k = -.1 - Math.min(.55, i * .055); s.swim(0); s.update(dt, H, [V(-.2, 1.2, k), V(.2, 1.2, k)]); } assert.ok(s.offset.z - z > .5, 'pushed off by ' + (s.offset.z - z));
});
test('at the surface your hands hold on to the edge, also with the stick', async () => { const l = await pool(.07); l.teleport(V(5.5, .07, 0), H); const right = new Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2); let held = 0; for (let i = 0; i < 72; i++) { const k = Math.min(1, i / 40); l.swim(eye(l) < 3 ? 0 : null, 0, 1, 0, right); l.update(dt, H, [V(.62, 2.1 - k * .95, -.2), V(.62, 2.1 - k * .95, .2)]); if (l.hands.some(h => h.touching)) held++; } assert.ok(held > 10, 'held on for ' + held); assert.ok(eye(l) > .35, 'and pulled up to ' + eye(l)); });
