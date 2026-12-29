import test from 'node:test'; import assert from 'node:assert';
import { Pads, kindOf } from '../js/pads.js';

// the controllers as Chrome hands them over: which buttons they have and how many axes
const B = (value = 0, touched = value > 0, pressed = value > .5) => ({ value, touched, pressed }), pad = (n, axes) => ({ mapping: 'xr-standard', buttons: Array.from({ length: n }, () => B()), axes: Array(axes).fill(0) });
const TOUCH = ['meta-quest-touch-plus', 'oculus-touch-v3', 'generic-trigger-squeeze-thumbstick'], INDEX = ['valve-index', 'generic-trigger-squeeze-touchpad-thumbstick'], VIVE = ['htc-vive', 'generic-trigger-squeeze-touchpad'], WMR = ['microsoft-mixed-reality', 'windows-mixed-reality', 'generic-trigger-squeeze-touchpad-thumbstick'];
const make = { touch: () => pad(7, 4), index: () => pad(5, 4), wand: () => pad(3, 2), motion: () => pad(4, 4) }, names = { touch: TOUCH, index: INDEX, wand: VIVE, motion: WMR };
const quiet = { x: 0, y: 0, menu: false, camera: false, heal: false, talk: false, squeeze: false, trig: false };

test('every controller is told apart', () => {
  for (const k of Object.keys(make)) assert.equal(kindOf(make[k](), names[k]), k); assert.equal(kindOf(pad(6, 4), ['hp-mixed-reality', 'oculus-touch', 'generic-trigger-squeeze']), 'touch'); assert.equal(kindOf(pad(7, 4), ['htc-vive-cosmos']), 'touch'); assert.equal(kindOf(pad(6, 4), ['pico-4']), 'touch'); assert.equal(kindOf(pad(1, 0), ['generic-button']), 'touch');
});
test('nothing is pressed on a controller that lies still', () => { for (const k of Object.keys(make)) for (const h of [0, 1]) { const o = new Pads().read(h, make[k](), names[k]); for (const [n, v] of Object.entries(quiet)) assert.equal(o[n], v, `${k} ${h} ${n}`); } });
test('trigger and grip work on all of them', () => {
  for (const k of Object.keys(make)) for (const h of [0, 1]) { const P = new Pads(), G = make[k](); G.buttons[0] = B(1); let o = P.read(h, G, names[k]); assert.equal(o.trig, true, k); assert.equal(o.squeeze, false); assert.equal(o.feel.point, false); G.buttons[0] = B(); G.buttons[1] = B(1); o = P.read(h, G, names[k]); assert.equal(o.squeeze, true, k); assert.equal(o.trig, false); assert.equal(o.feel.point, true); }
});
test('Touch: letters, both sticks and their clicks', () => {
  const P = new Pads(), G = make.touch(); for (const i of [4, 5]) { G.buttons[i] = B(1); assert.equal(P.read(0, G, TOUCH).menu, true); assert.equal(P.read(1, G, TOUCH).heal, true); assert.equal(P.read(1, G, TOUCH).menu, false); G.buttons[i] = B(); }
  G.buttons[3] = B(1); assert.equal(P.read(0, G, TOUCH).camera, true); assert.equal(P.read(1, G, TOUCH).talk, true); G.buttons[3] = B(); G.axes = [0, 0, -.9, -.6]; let o = P.read(1, G, TOUCH); assert.deepEqual([o.x, o.y], [-.9, .6]); G.axes = [0, 0, .1, -.1]; o = P.read(0, G, TOUCH); assert.deepEqual([Math.abs(o.x), Math.abs(o.y)], [0, 0]); assert.equal(P.name('menu'), 'Y'); assert.equal(P.name('heal', false), 'H');
});
test('Index: holding it is not squeezing it, and letting go has to be meant', () => {
  const P = new Pads(), G = make.index(), hold = f => { G.buttons[1] = { value: f, pressed: true, touched: true }; return P.read(1, G, INDEX); }; let o = hold(0); assert.equal(o.squeeze, false); assert.equal(o.feel.squeeze, .8); assert.equal(hold(.1).squeeze, false); assert.equal(hold(.2).squeeze, true); assert.equal(hold(.1).squeeze, true); assert.equal(hold(.03).squeeze, false);
  G.buttons[4] = B(1); assert.equal(P.read(1, G, INDEX).heal, true); assert.equal(P.read(0, G, INDEX).menu, true); G.buttons[4] = B(); G.buttons[2] = B(1); o = P.read(1, G, INDEX); assert.equal(o.heal, false); assert.equal(o.feel.thumb, true); assert.match(P.name('menu'), /^A /);
});
test('Windows Mixed Reality: the touchpads stand in for the letters', () => { const P = new Pads(), G = make.motion(); G.buttons[2] = B(1); assert.equal(P.read(0, G, WMR).menu, true); assert.equal(P.read(1, G, WMR).heal, true); G.buttons[2] = B(); G.axes = [.9, .9, 1, 0]; assert.equal(P.read(1, G, WMR).x, 1); assert.match(P.name('heal'), /RIGHT TOUCHPAD/); });
test('Vive: a thumb that only rests on the right pad turns nobody', () => { const P = new Pads(), G = make.wand(); G.axes = [-1, 0]; G.buttons[2] = { value: 0, pressed: false, touched: true }; const o = P.read(1, G, VIVE); for (const n of ['x', 'y']) assert.equal(Math.abs(o[n]), 0); assert.equal(o.feel.thumb, true); });
test('Vive: every part of the right pad does something', () => {
  const at = (x, y, busy) => { const P = new Pads(), G = make.wand(); G.axes = [x, -y]; G.buttons[2] = B(1); return P.read(1, G, VIVE, busy); }, is = (o, want) => { for (const n of ['menu', 'camera', 'heal', 'talk']) assert.equal(o[n], n === want, n); };
  let o = at(-.8, .2); is(o); assert.deepEqual([o.x, o.y], [-1, 0]); o = at(.6, -.1); is(o); assert.equal(o.x, 1); is(at(0, 0), 'heal'); is(at(.1, .9), 'heal'); is(at(.1, -.9), 'talk'); o = at(0, .8, true); is(o); assert.ok(Math.abs(o.y - 1) < 1e-9 && Math.abs(o.x) < 1e-9); is(at(.1, .1, true), 'heal');
});
test('Vive: the left pad steers by touch, and its buttons stay out of the way while it does', () => {
  const P = new Pads(), G = make.wand(), set = (x, y, down) => { G.axes = [x, -y]; G.buttons[2] = { value: +down, pressed: down, touched: true }; }; set(.5, .8, false); let o = P.read(0, G, VIVE, true); assert.deepEqual([o.x, o.y], [.5, .8]); set(0, .9, true); o = P.read(0, G, VIVE, true); assert.equal(o.menu, false); assert.equal(o.y, .9); set(0, 0, false); P.read(0, G, VIVE, true); set(0, 0, true); assert.equal(P.read(0, G, VIVE, true).menu, true); set(0, 0, false); P.read(0, G, VIVE);
  set(0, .9, true); assert.equal(P.read(0, G, VIVE).menu, true); set(0, 0, false); P.read(0, G, VIVE); set(0, -.9, true); assert.equal(P.read(0, G, VIVE).camera, true);
});
test('Vive: sliding while you press does not turn one thing into another', () => { const P = new Pads(), G = make.wand(); G.buttons[2] = B(1); G.axes = [0, 0]; assert.equal(P.read(1, G, VIVE).heal, true); G.axes = [.9, 0]; const o = P.read(1, G, VIVE); assert.equal(o.heal, true); assert.equal(o.x, 0); G.buttons[2] = B(); P.read(1, G, VIVE); G.buttons[2] = B(1); assert.equal(P.read(1, G, VIVE).x, 1); });
test('two different controllers: every hint names the one in that hand, and nothing flickers', () => {
  const P = new Pads(); let n = 0; P.changed = () => n++; for (let i = 0; i < 5; i++) { P.read(0, make.wand(), VIVE); P.read(1, make.index(), INDEX); } assert.equal(n, 2); assert.match(P.name('menu'), /LEFT PAD/); assert.match(P.name('camera'), /LEFT PAD/); assert.equal(P.name('heal'), 'A ON THE RIGHT'); assert.equal(P.name('right'), 'RIGHT STICK');
});
