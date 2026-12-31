import test from 'node:test'; import assert from 'node:assert/strict'; import * as T from '../vendor/three.module.js';
const ctx = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true }); globalThis.document ??= { createElement: () => ({ getContext: () => ctx, width: 0, height: 0 }) };
const { Fx } = await import('../js/fx.js'), { bleedOn } = await import('../js/gore.js'), V = (...a) => new T.Vector3(...a), dt = 1 / 72; let seed = 1; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; const mute = new Proxy({}, { get: () => () => {} });
/** An ape that stands still on flat ground (or over a hole), seen by the part of the game that draws the blood. work: how often one picture asked for the ground, roughly and exactly. */
function yard(floor = 0) {
  seed = 7;   const n = { fast: 0, exact: 0 }, work = []; let thrown = 0; const fx = new Fx(new T.Scene(), (x, z, y, exact) => { n[exact ? 'exact' : 'fast']++; return floor; }, mute), drop = fx.drop; fx.drop = function (...a) { thrown++; return drop.apply(this, a); }; fx.look = () => null;
  const at = (a, b, r) => V(r[0], r[1] + .15, r[2]), run = s => { for (let i = 0; i < Math.round(s / dt); i++) { n.fast = n.exact = 0; bleedOn(dt); fx.update(dt, at); work.push({ ...n }); } }, sets = () => [fx.marks, fx.specks].filter(Boolean);
  const marks = () => sets().flatMap(o => { const M = new T.Matrix4(), L = []; for (let i = 0; i < o.mesh.count; i++) { o.mesh.getMatrixAt(i, M); const e = M.elements; L.push({ x: e[12], z: e[14], s: Math.hypot(e[0], e[1], e[2]) }); } return L; });
  /** How many marks cover each spot, 5 cm apart, 2 m around. */
  const layers = () => { const L = marks(), out = []; for (let x = -2; x <= 2; x += .05) for (let z = -2; z <= 2; z += .05) out.push(L.filter(m => (m.x - x) ** 2 + (m.z - z) ** 2 < (m.s * .33) ** 2).length); return out; };
  return { fx, run, work, marks, layers, thrown: () => thrown, hit: (k, more = {}) => fx.event({ k, p: [.2, .7, .1], d: [.6, .3, .5], a: 1, b: [0, 2], r: [.2, .5, 0], ...more }, () => [0, .3, 0]) };
}
const BEFORE = { rip: 78, slice: 78, smash: 248, squelch: 24 };
test('ripping, cutting, smashing and pulling things out throw far more blood than they used to', () => {
  for (const [k, was] of Object.entries(BEFORE)) { const y = yard(); y.hit(k); assert.ok(y.thrown() >= was * 2.2, `${k}: ${y.thrown()} drops, it was ${was}`); }
  let y = yard(); y.hit('punch', { s: 7, bloody: true }); assert.ok(y.thrown() >= 70, 'punch ' + y.thrown()); y = yard(); y.hit('slam', { s: 11, n: [0, 1, 0] }); assert.ok(y.thrown() >= 200, 'slam ' + y.thrown());
  y = yard(); y.hit('punch', { s: 3, bloody: false }); assert.equal(y.thrown(), 0, 'a light tap draws no blood');
});
test('a torn stump keeps pumping, less and less, and stops in the end', () => {
  const y = yard(); y.hit('rip'); const a = y.thrown(); y.run(3); const b = y.thrown() - a; y.run(12); const c = y.thrown(); y.run(3); const d = y.thrown() - c; assert.ok(b > 500, 'first three seconds: ' + b); assert.ok(d > 15 && d < b / 3, 'after fifteen seconds: ' + d); y.run(25); const e = y.thrown(); y.run(5); assert.equal(y.thrown(), e);
});
test('it soaks the ground', () => { const y = yard(); y.hit('rip'); y.run(9); const m2 = y.layers().filter(n => n).length * .0025; assert.ok(m2 > 2, m2.toFixed(2) + ' square metres, it was .79'); });
test('a massacre in one place stays quick to draw: only a few layers, and never too much work for one picture', () => {
  const y = yard(); for (let i = 0; i < 40; i++) { y.hit(['rip', 'slice', 'smash', 'squelch'][i % 4], { p: [.2 + (i % 5) * .08, .7, (i % 7) * .07] }); y.run(.5); } y.run(3); const deep = Math.max(...y.layers()), fast = Math.max(...y.work.map(w => w.fast)), exact = Math.max(...y.work.map(w => w.exact)), mean = y.work.reduce((t, w) => t + w.fast, 0) / y.work.length;
  console.log(`# ${deep} layers, ground asked for ${fast} times at most, ${mean.toFixed(0)} on average, ${exact} exactly, ${y.marks().length} marks`); assert.ok(deep <= 12, deep + ' layers'); assert.ok(fast <= 420, fast + ' looks at the ground in one picture'); assert.ok(exact <= 90, exact + ' exact ones');
});
test('a puddle comes even where the ground is bloody already, and a full floor takes no more splashes', () => {
  const y = yard(), M = y.fx.marks, p = V(0, 0, 0); for (let i = 0; i < 30; i++) M.add(p, .8); assert.ok(M.n >= 1 && M.n <= 4, M.n + ' splashes'); const n = M.made; M.add(p, 1.4, { cell: 6, grow: 5 }); assert.equal(M.made, n + 1); y.run(6); M.add(p, .8); assert.equal(M.made, n + 2, 'later a fresh one takes the place of an old one'); assert.ok(M.n <= 5, String(M.n));
});
test('over a hole it just falls', () => { const y = yard(-1e9); y.hit('smash'); y.run(6); assert.equal(y.marks().length, 0); assert.equal(y.fx.p.filter(o => o.on && o.t > 3.1).length, 0); });
