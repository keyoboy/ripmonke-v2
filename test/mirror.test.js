import test from 'node:test'; import assert from 'node:assert';
import { Mirror, Share } from '../js/mirror.js'; import { Quaternion, Vector3 } from '../vendor/three.module.js';
// a headset that shows hz pictures a second; cost(share): how many of them it misses while the window is drawn that often
const play = (s, seconds, hz, cost = () => 1) => { let n = 0; for (let t = 0; t < seconds;) { const dt = cost(s) / hz; t += dt; if (s.tick(dt)) n++; } return n / seconds; };

test('it draws about 30 times a second, whatever the headset does', () => { for (const hz of [72, 90, 120, 144]) { const s = new Share(); play(s, 8, hz); const n = play(s, 20, hz); assert.ok(n > 24 && n < 32, `${hz}: ${n}`); assert.equal(s.n, 0); } });
test('at first it only looks', () => { const s = new Share(); assert.ok(play(s, 5.5, 90) < 3); });
test('when it costs the headset frames, it gives way', () => { const s = new Share(); play(s, 6.5, 90); play(s, 20, 90, s => (s.n < 2 ? 2 : 1)); assert.equal(s.n, 2); assert.equal(play(s, 10, 90), 0); });
test('half the pictures can be enough', () => { const s = new Share(); play(s, 6.5, 90); play(s, 20, 90, s => (s.n < 1 ? 1.5 : 1)); assert.equal(s.n, 1); const n = play(s, 6, 90); assert.ok(n > 9 && n < 14, String(n)); });
test('a slow moment is forgiven, but not for ever', () => { const s = new Share(); play(s, 6.5, 90); for (let i = 0; i < 6; i++) { play(s, 4, 90, () => 2); play(s, 40, 90); } assert.equal(s.n, 2); assert.equal(s.tries, 0); });
test('a headset that is slow from the start is left alone', () => { const s = new Share(); play(s, 6.5, 45); play(s, 30, 45); assert.equal(s.n, 0); });
const fake = () => { const log = [], r = { domElement: { width: 4000, height: 2200, style: {} }, xr: { enabled: true, isPresenting: true }, target: 'eyes', getRenderTarget: () => r.target, setRenderTarget: t => { r.target = t; }, view: 'before', getViewport: v => v, setViewport: (...a) => { r.view = a.join(); }, render: (s, c) => { if (r.broken) throw new Error('lost'); log.push([r.target, r.xr.enabled, r.view, c.position.x]); } }; return { r, log }; };
const at = (x = 0) => ({ p: new Vector3(x, 1, 0), q: new Quaternion() }), PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143', QUEST = 'Mozilla/5.0 (X11; Linux x86_64; Quest 3) OculusBrowser/40.0 Chrome/138';
test('on a computer it draws into the window and leaves the headset alone', () => {
  Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080, document: { hidden: false } }); const { r, log } = fake(), m = new Mirror(r, 'scene', PC); m.tick(.1, at()); assert.equal(log.length, 0); m.open(); assert.deepEqual([r.domElement.width, r.domElement.height, r.domElement.style.width], [1280, 720, '1920px']);
  m.share.skip = m.share.rest = 0; m.tick(.05, at(3)); assert.deepEqual(log, [[null, false, '0,0,1280,720', 3]]); assert.equal(r.target, 'eyes'); assert.equal(r.xr.enabled, true); document.hidden = true; m.tick(.05, at(3)); assert.equal(log.length, 1); document.hidden = false;
  r.broken = true; assert.throws(() => m.tick(.05, at(3))); assert.equal(r.target, 'eyes'); assert.equal(r.xr.enabled, true); r.broken = false; innerWidth = 1000; innerHeight = 1000; m.tick(.05, at(3)); assert.deepEqual([r.domElement.width, m.cam.aspect], [800, 1]); m.close(); const n = log.length; m.tick(.05, at(3)); assert.equal(log.length, n);
});
test('on a Quest nothing changes', () => { const { r, log } = fake(), m = new Mirror(r, 'scene', QUEST); m.open(); m.tick(.1, at()); assert.equal(log.length, 0); assert.equal(r.domElement.width, 4000); });
