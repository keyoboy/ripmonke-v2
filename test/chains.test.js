import test from 'node:test'; import assert from 'node:assert';
import { Vector3 } from '../vendor/three.module.js'; import { Locomotion, SWING } from '../js/locomotion.js'; import { Rope, CHAIN } from '../js/chains.js'; import { pack, kindOf, moreOf, HELD } from '../js/props.js';
const V = (x, y, z) => new Vector3(x, y, z), dt = 1 / 72, H = V(0, 1.5, 0);
const wide = r => { let l = 0; for (let i = 1; i <= r.k; i++) l += Math.hypot(...[0, 1, 2].map(c => r.P[i * 3 + c] - r.P[i * 3 - 3 + c])); return l; };
/** Somebody who hangs with the right hand 6 m down a chain of 8 m, whose hand is .3 m over their head. */
function hanger({ s = 6, top = 20, cast = () => null, floor } = {}) { const l = new Locomotion(cast, floor), a = V(0, top, 0), hand = V(.1, 1.8, -.25); l.teleport(V(-.1, top - s - .3, .25), H); l.grasp(1, a, V(0, top - s, 0), s); return { l, a, s, hs: [V(-.2, 1.2, -.2), hand], go(n, f) { for (let i = 0; i < n; i++) { f?.(i); l.update(dt, H, this.hs); } return l.hands[1].pos; } }; }

// ---- the chain itself
test('a chain hangs straight down until somebody takes it, and is as long as it is whatever they do', () => {
  const r = new Rope([1, 10, 2, 0], 0), p = r.at(4); assert.ok(p.distanceTo(V(1, 6, 2)) < 1e-6); assert.ok(Math.abs(r.near(V(1.2, 3, 2)).s - 7) < 1e-6 && Math.abs(r.near(V(1.2, 3, 2)).d - .2) < 1e-6);
  let far = 0; for (let i = 0; i < 600; i++) { const a = i * dt, at = V(1 + 4 * Math.sin(a * 1.3), 10 - Math.sqrt(36 - 16 * Math.sin(a * 1.3) ** 2), 2); r.holds = [{ s: 6, p: at }]; r.awake = true; r.step(dt); far = Math.max(far, Math.abs(wide(r) - 10)); assert.ok(r.at(6).distanceTo(at) < .02, 'the hand is on it'); } assert.ok(far < .12, 'stretched by ' + far);
  r.holds = []; let low = 0; for (let i = 0; i < 72 * 3; i++) { r.step(dt); far = Math.max(far, Math.abs(wide(r) - 10)); low = Math.max(low, Math.hypot(r.at(10).x - 1, r.at(10).z - 2)); } assert.ok(low > 1, 'it swings on by itself ' + low); assert.ok(far < .12, 'stretched by ' + far); let n = 0; while (r.awake && n++ < 72 * 90) r.step(dt); assert.ok(!r.awake, 'and comes to rest'); assert.ok(r.at(10).distanceTo(V(1, 0, 2)) < 1e-6);
});
test('held loosely it hangs through, and two hands hold it in two places', () => {
  const r = new Rope([0, 10, 0, 0], 0); r.awake = true; for (let i = 0; i < 72 * 25; i++) { r.holds = [{ s: 6, p: V(1, 5, 0) }]; r.step(dt); } assert.ok(r.at(6).distanceTo(V(1, 5, 0)) < .02); assert.ok(r.at(5.4).y < 5.2, 'hangs through'); assert.ok(Math.abs(r.at(10).y - 1) < .1 && Math.abs(r.at(10).x - 1) < .15, 'the rest hangs down from the hand ' + r.at(10).toArray());
  for (let i = 0; i < 300; i++) { r.holds = [{ s: 4, p: V(.5, 6.1, 0) }, { s: 6.2, p: V(-.4, 4.4, .2) }]; r.step(dt); } assert.ok(r.at(4).distanceTo(V(.5, 6.1, 0)) < .02 && r.at(6.2).distanceTo(V(-.4, 4.4, .2)) < .02); assert.ok(Math.abs(wide(r) - 10) < .2, 'length ' + wide(r));
});
test('the very end of it is where the hand is, too', () => { const r = new Rope([0, 10, 0, 0], 0); r.awake = true; for (let i = 0; i < 60; i++) { r.holds = [{ s: 9.8, p: V(3, .8, 0) }]; r.step(dt); assert.ok(r.at(9.8).distanceTo(V(3, .8, 0)) < .03, r.at(9.8).toArray().join()); } });
test('where you look finds it', () => { const r = new Rope([0, 10, 0, 0], 0), o = V(2, 4, 0), d = V(-1, .1, 0).normalize(), h = r.seen(o, d, 3.1); assert.ok(h && Math.abs(h.s - 5.8) < .1 && h.d < .1 && Math.abs(h.far - 2) < .1, JSON.stringify(h)); assert.equal(r.seen(V(5, 4, 0), d, 3.1), null); assert.equal(r.seen(o, V(1, 0, 0), 3.1), null); });

// ---- you on it
test('you hang from your hand, still, and as high as you hold on', () => { const h = hanger(); h.go(200); assert.ok(h.l.vel.length() < .05, 'v ' + h.l.vel.length()); const p = h.go(72); assert.ok(Math.abs(p.y - 14) < .02 && Math.hypot(p.x, p.z) < .1, p.toArray().join()); assert.ok(h.l.lastHead.y < 13.75); });
test('a swing goes on for a while and never gets stronger by itself', () => {
  const h = hanger(); h.l.vel.set(4, 0, 0); h.l.hang[1].v.set(4, 0, 0); let a = 0, b = 0, up = 0; h.go(72 * 5, () => { a = Math.max(a, Math.abs(h.l.hands[1].pos.x)); }); h.go(72 * 20, i => { if (i > 72 * 14) b = Math.max(b, Math.abs(h.l.hands[1].pos.x)); up = Math.max(up, h.l.hands[1].pos.y); }); const want = 4 * Math.sqrt(6 / SWING.g); assert.ok(a > want * .85 && a < want * 1.15, `swings ${a} instead of ${want}`); assert.ok(b > a * .3 && b < a * 1.02, `after 20 seconds ${b} of ${a}`);
  let far = 0; h.go(720, () => { far = Math.max(far, h.l.hands[1].pos.distanceTo(h.a)); }); assert.ok(far < h.s + .002, 'the chain does not get longer');
});
test('a trembling hand and slow frames do not shake you off', () => {
  let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647 - .5, h = hanger(), at = h.hs[1].clone(); let fast = 0; for (let i = 0; i < 4000; i++) { h.hs[1].copy(at).add(V(R() * .006, R() * .006, R() * .006)); h.l.update(i % 40 ? dt : .09, H, h.hs); fast = Math.max(fast, h.l.vel.length()); } assert.ok(fast < 1.4, 'v ' + fast); assert.ok(h.l.hang[1] && h.l.hands[1].pos.distanceTo(V(0, 14, 0)) < .8, h.l.hands[1].pos.toArray().join());
});
test('pulling yourself up lifts you, one hand after the other', () => {
  const h = hanger(), l = h.l, y0 = l.offset.y; h.go(20); for (let i = 0; i < 40; i++) { h.hs[1].y -= .6 / 40; l.update(dt, H, h.hs); } assert.ok(l.offset.y - y0 > .5, 'up by ' + (l.offset.y - y0)); let y = l.offset.y;
  h.hs[0].set(-.1, 1.9, -.25); l.update(dt, H, h.hs); const p = h.hs[0].clone().add(l.offset); l.grasp(0, h.a, p, h.a.distanceTo(p)); l.letGo(1); for (let i = 0; i < 40; i++) { h.hs[0].y -= .6 / 40; l.update(dt, H, h.hs); } assert.ok(l.offset.y - y > .5, 'and up again by ' + (l.offset.y - y)); assert.ok(l.hang[0] && !l.hang[1]);
});
test('you swing yourself on, and the more often the higher', () => {
  const h = hanger(), w = V(0, 0, -1), L = []; let m = 0, was = 0; h.go(72 * 16, () => { h.l.pump(dt, w); const z = h.l.hands[1].pos.z, v = h.l.vel.z; m = Math.min(m, z); if (was < 0 && v >= 0) { L.push(-m); m = 0; } was = v; }); assert.ok(L.length >= 3 && L[0] > 1.2 && L[2] > L[0] * 1.15, L.map(x => x.toFixed(2)).join()); assert.ok(h.l.vel.length() <= SWING.max);
});
test('letting go throws you the way you were going', () => {
  const h = hanger(); h.l.vel.set(5, 0, 0); h.l.hang[1].v.set(5, 0, 0); h.go(6); const v = h.l.vel.clone(); h.l.letGo(1); assert.ok(h.l.vel.x > v.x * .95 && h.l.vel.x < v.x * 1.15, `${v.x} ${h.l.vel.x}`); const x = h.l.offset.x; h.go(30); assert.ok(h.l.offset.x - x > 1.6, 'flies ' + (h.l.offset.x - x)); assert.ok(h.l.vel.y < -2, 'and falls');
});
test('a wall stops you, and what is stuck behind it slips out of your hand', () => {
  const cast = (p, d, r) => { const x = 1.5 - r; return p.x + d.x > x && d.x > 0 ? { t: Math.max(0, (x - p.x) / d.x), n: V(-1, 0, 0) } : null; }, h = hanger({ cast }); h.l.vel.set(6, 0, 0); h.l.hang[1].v.set(6, 0, 0); let x = 0; h.go(300, () => { x = Math.max(x, h.l.lastHead?.x || 0); }); assert.ok(x < 1.4, 'x ' + x); assert.ok(h.l.hang[1], 'still holding on');
  h.l.hang[1].a.set(40, 20, 0); h.go(60); assert.equal(h.l.hang[1], null);
});
test('blows, portals and a missing arm end it', () => { let h = hanger(); h.l.shove(V(3, 0, 0)); assert.ok(!h.l.hang[1]); h = hanger(); h.l.teleport(V(0, 0, 0), H); assert.ok(!h.l.hang[1]); h = hanger(); h.l.off = [false, true]; h.go(1); assert.ok(!h.l.hang[1]); h = hanger(); const y = h.l.offset.y; h.l.shift(V(0, -100, 0)); h.go(10); assert.ok(h.l.hang[1] && Math.abs(h.l.offset.y - y + 100) < .1); });
test('others hear which chain you hold', () => { const n = pack(HELD.chain, 777); assert.equal(kindOf(n), HELD.chain); assert.equal(moreOf(n), 777); assert.ok(n < 16384); });
