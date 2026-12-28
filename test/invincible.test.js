import test from 'node:test'; import assert from 'node:assert'; import { Vector3, Quaternion } from '../vendor/three.module.js';
import { loadTestApe, loadTestBodies } from './util.js'; import { Ape, headless, GIGA } from '../js/ape.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim, SELF, v } from '../js/apesim.js'; import { Hands } from '../js/interact.js'; import { bullet } from '../js/gun.js';
import { Round } from '../js/rounds.js'; import { Hunt, PICK, HEAD } from '../js/hunt.js'; import { AREA } from '../js/areas.js';
const asset = loadTestApe(), bodies = loadTestBodies(), V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), dt = 1 / 72, Q = () => new Quaternion(), names = B => B.meshes.map(m => m.name);
test('a hand bursts into the same pieces everywhere, for every body', () => {
  for (const shape of [0, 1, 2, GIGA]) for (const b of [6, 7]) {
    const mk = () => { const a = new Ape(bodies, 5, 0, shape), r = a.apply({ t: 'pop', b, id: a.next }); return [a, r]; }, [a, r] = mk(), [c] = mk(); assert.ok(r, `shape ${shape}`); assert.ok(r.added.length >= 4, `${shape}: ${r.added.length} pieces`); assert.ok(!a.body(b) && a.alive && !headless(a)); assert.equal(a.joints.find(j => j.b === b).state, 2);
    for (const N of r.added) { assert.ok(N.gib && N.meshes.length && N.center.every(Number.isFinite) && a.body(N.id) === N); for (const m of N.meshes) assert.ok(m.geo.pos.every(Number.isFinite)); } assert.ok(names(r.changed[0]).includes('stump')); assert.equal(new Set(r.added.map(N => N.id)).size, r.added.length); assert.ok(Math.max(...a.bodies.keys()) < a.next);
    const say = m => JSON.stringify([...m.bodies.values()].map(B => [B.id, names(B)])); assert.equal(say(a), say(c)); assert.equal(a.apply({ t: 'pop', b, id: a.next }), null, 'once'); assert.equal(a.apply({ t: 'join', j: a.joints.find(j => j.b === b).i }), null, 'not sewn back on');
  }
  assert.equal(new Ape(asset, 1).apply({ t: 'pop', b: 1, id: 8 }), null, 'hands only'); const t = new Ape(asset, 1); t.apply({ t: 'slice', b: 6, n: [0, 1, 0], d: t.body(6).center[1], id: 8 }); assert.ok(t.apply({ t: 'pop', b: 6, id: t.next }), 'half a hand too');
});
async function yard(safe = [1]) {
  const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [60, 1, 60]); const sim = new ApeSim(phys, asset), fx = []; sim.onfx = f => fx.push(f); sim.ward = id => safe.includes(id); const H = new Hands(sim), hs = H.add(0), me = sim.addSelf(0), foe = sim.addSelf(1); me.base = V(0, .01, 1.2); foe.base = V(0, .01, 0);
  const inp = { head: V(0, 1, 1.2), hands: [0, 1].map(i => ({ p: V(i ? .5 : -.5, 1, 1), q: Q(), grip: false })) }, run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i / n); for (const a of [me, foe]) if (!a.limp) sim.drive(a, B => ({ p: V(...B.center).add(a.base), q: Q() })); H.update(hs, inp, dt); sim.step(dt); } };
  const at = (a, id) => v(a.rb.get(id).translation()), punch = (id, k = 10) => { const p = at(foe, id), h = inp.hands[1]; h.p.copy(p).add(V(0, 0, .7)); H.jumped(hs); run(20); run(k, x => h.p.copy(p).add(V(0, 0, .7 - .7 * x))); run(3); };
  run(5) /* now they stand where they belong */; return { sim, H, hs, me, foe, fx, inp, run, at, punch };
}
test('hitting an invincible player bursts the hand that did it, and nothing happens to them', async () => {
  for (const id of [0, 1, 3]) { const s = await yard(); s.run(10); s.punch(id); assert.ok(!s.me.model.body(7), 'right hand, part ' + id); assert.ok(s.me.model.body(6) && !headless(s.me.model)); assert.equal(s.foe.model.ops.length, 0); const f = s.fx.filter(f => f.k === 'smash'); assert.equal(f.length, 1); assert.ok(f[0].who === 0 && f[0].h === 1 && f[0].a === SELF); s.punch(id); assert.equal(s.fx.filter(f => f.k === 'smash').length, 1, 'no hand, no punch'); s.run(100); for (const rb of s.me.rb.values()) assert.ok(Number.isFinite(rb.translation().y)); }
});
test('others, touching, high fives, walking past and invincible fists are fine', async () => {
  let s = await yard([]); s.punch(0); assert.ok(s.me.model.body(7), 'nobody is invincible'); s = await yard([0, 1]); s.punch(0); assert.ok(s.me.model.body(7) && !s.me.model.ops.length && !s.foe.model.ops.length, 'both');
  s = await yard(); s.punch(0, 90); assert.ok(s.me.model.body(7), 'a slow touch'); s = await yard(); s.punch(7); assert.ok(s.me.model.body(7), 'a high five');
  s = await yard(); const p = s.at(s.foe, 0), h = s.inp.hands[1]; h.p.copy(p).add(V(0, 0, 1.2)); s.inp.head.copy(p).add(V(0, .4, 1.4)); s.H.jumped(s.hs); s.run(20); s.run(20, x => { h.p.copy(p).add(V(0, 0, 1.2 - 1.2 * x)); s.inp.head.copy(p).add(V(0, .4, 1.4 - 1.2 * x)); }); assert.ok(s.me.model.body(7), 'running past');
});
test('blades, spikes and bullets cost the hand too', async () => {
  let s = await yard(); const h = s.inp.hands[1]; h.blade = true; const p = s.at(s.foe, 0); h.p.copy(p).add(V(.6, 0, .55)); s.H.jumped(s.hs); s.run(20); s.run(14, x => h.p.copy(p).add(V(.6 - 1.2 * x, 0, .55))); assert.ok(!s.me.model.body(7), 'blade'); assert.equal(s.foe.model.ops.length, 0);
  s = await yard(); const g = s.inp.hands[1], c = s.at(s.foe, 0); g.spear = true; g.p.copy(c).add(V(0, 0, 1.7)); s.H.jumped(s.hs); s.run(20); s.run(16, x => g.p.copy(c).add(V(0, 0, 1.7 - 1.1 * x))); assert.ok(!s.me.model.body(7), 'spikes'); assert.equal(s.foe.model.ops.length, 0);
  s = await yard(); s.run(5); const o = s.at(s.foe, 0), end = bullet(s.H, { p: o.clone().add(V(.02, 0, .8)), d: V(0, 0, -1), player: 0, i: 1, hurt: true }); assert.ok(!s.me.model.body(7), 'the gun'); assert.ok(end.z > o.z - .05, 'the bullet stops there'); assert.equal(s.foe.model.ops.length, 0);
});
test('nothing at all gets through', async () => {
  const s = await yard(), f = s.foe; s.run(5); assert.equal(s.sim.smash(f, 1, V(0, 0, 1), 0), false); for (const o of [{ t: 'tear', j: 1 }, { t: 'dis', j: 1 }, { t: 'flap', b: 0, id: 8 }, { t: 'slice', b: 0, n: [0, 1, 0], d: .2, id: 8 }, { t: 'smash', b: 1, id: 8 }, { t: 'pop', b: 6, id: 8 }, { t: 'wound', b: 0, p: [0, .2, 0], r: .02 }, { t: 'die' }]) assert.equal(s.sim.op(f, o), null, o.t); assert.equal(f.model.ops.length, 0); assert.ok(s.sim.op(s.me, { t: 'dis', j: 1 }), 'only them');
});
const put = (P, id, x, y) => P.set(id, { head: { p: V(x, y, 0) }, hands: [{ p: V(x - .3, y, 0) }, { p: V(x + .3, y, 0) }] });
test('in the game modes: acid and punches do nothing, the hand of the puncher bursts, and a round still ends', () => {
  const L = [], P = new Map(), fists = [], spite = [], y = AREA.acid + 30, r = new Round('acid', { emit: m => L.push(m), pose: id => P.get(id), name: String, fists: () => fists, ward: id => id === 1, spite: (id, i, d) => spite.push([id, i, d.length()]) }); for (const i of [0, 1]) { put(P, i, i, y); r.enter(i); } while (r.ph !== 'play') r.step(1 / 36);
  fists.push({ player: 0, i: 1, p: V(.85, y, 0), last: V(.7, y, 0), vel: V(5, 0, 0) }); r.step(1 / 36); assert.equal(spite.length, 1); assert.deepEqual(spite[0].slice(0, 2), [0, 1]); assert.ok(!L.some(m => m.t === 'hit' && m.id === 1)); fists.length = 0;
  put(P, 1, 1, AREA.acid - 5); for (let k = 0; k < 72; k++) r.step(1 / 36); assert.ok(!L.some(m => m.t === 'out'), 'they stand in the acid'); put(P, 0, 0, AREA.acid - 5); for (let k = 0; k < 36; k++) r.step(1 / 36); assert.deepEqual(L.filter(m => m.t === 'out').map(m => m.id), [0]); let k = 0; while (r.ph === 'play' && k++ < 36 * 60) r.step(1 / 36); assert.notEqual(r.ph, 'play');
  const M = [], Z = new Map(), z = new Round('acid', { emit: m => M.push(m), pose: id => Z.get(id), name: String, fists: () => [], ward: () => true }); put(Z, 0, 0, AREA.acid - 5); put(Z, 1, 3, AREA.acid - 5); z.enter(0); z.enter(1); while (z.ph !== 'play') z.step(1 / 36); k = 0; while (z.ph === 'play' && k++ < 36 * 90) z.step(1 / 36); assert.notEqual(z.ph, 'play'); assert.ok(k > 36 * 25, 'not at once: ' + k / 36); assert.ok(!M.some(m => m.t === 'out'));
});
test('the monster loses its hand on an invincible player and never gets them', () => {
  const got = [], out = [], spite = [], P = new Map(), y = AREA.monster + 1, fists = []; let who = -1; const r = new Hunt({ plan: { wall: () => false, spawns: [] }, emit: m => m.t === 'out' && out.push(m.id), pose: id => P.get(id), name: String, fists: () => fists, smash: id => got.push(id), ward: id => id === who, spite: (id, i, d) => spite.push([id, i]) }), run = t => { for (let k = 0; k < t * 36; k++) r.step(1 / 36); };
  for (const i of [0, 1, 2]) { r.enter(i); put(P, i, i * 9, y); } r.press(0); run(PICK + HEAD + .2); who = r.prey()[0]; const x = P.get(who).head.p.x; put(P, r.who, x + 1, y); fists.push({ player: r.who, i: 1, p: V(x + .45, y, 0), last: V(x + .6, y, 0), vel: V(-5, 0, 0) }); run(.2); assert.deepEqual(got, []); assert.deepEqual(out, []); assert.ok(spite.length === 1 && spite[0][0] === r.who && spite[0][1] === 1, JSON.stringify(spite));
});
