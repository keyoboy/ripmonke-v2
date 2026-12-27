import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Quaternion } from '../vendor/three.module.js';
import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim, v, SELF } from '../js/apesim.js'; import { Hands } from '../js/interact.js';
const V = (x, y, z) => new Vector3(x, y, z), asset = loadTestApe(), dt = 1 / 72, Q = () => new Quaternion();
let seed = 0; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
async function setup(ape = true) {
  seed = 7; const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [60, 1, 60]);
  const sim = new ApeSim(phys, asset), ops = [], fx = []; sim.onop = (id, o) => ops.push([id, o.t, o.name].filter(x => x !== undefined).join(':')); sim.onfx = f => fx.push(f);
  const a = ape && sim.spawn(V(0, .45, 0), 0); if (a) { a.next = 1e9; a.walk = 0; }
  const H = new Hands(sim), hs = H.add(0), inp = { hands: [0, 1].map(i => ({ p: V(i ? 3 : -3, 1, 3), q: Q(), grip: false })), power: false };
  const run = (n, f) => { for (let i = 0; i < n; i++) { f && f((i + 1) / n, i); for (const s of sim.selves.values()) sim.drive(s, B => ({ p: V(...B.center).add(V(s.owner * 2, .2, 0)), q: Q() })); H.update(hs, inp, dt); sim.step(dt); } };
  return { sim, a, hs, inp, run, ops, fx, H };
}
const at = (s, id, a = s.a) => v(a.rb.get(id).translation());
test('one hand lifts a whole ape off the ground, and it stays in one piece', async () => {
  for (const id of [0, 2, 3]) { const s = await setup(); s.run(200); const p = at(s, id); s.inp.hands[1].p.copy(p); s.run(3); s.inp.hands[1].grip = true; s.run(14); assert.equal(s.hs[1].hold?.id, id);
    s.run(50, k => s.inp.hands[1].p.set(p.x, p.y + k * 1.1, p.z)); s.run(60); assert.ok(s.hs[1].hold, 'still held ' + id); assert.ok(at(s, 0).y > 1, id + ' up ' + at(s, 0).y); assert.ok(at(s, id).distanceTo(s.inp.hands[1].p) < .22, id + ' follows ' + at(s, id).distanceTo(s.inp.hands[1].p)); assert.ok(!s.ops.some(o => /tear/.test(o)), s.ops.join()); }
});
async function stab(s, a, id, speed = 4) { const c = at(s, id, a); s.inp.hands[1].spear = true; s.inp.hands[1].p.set(c.x, c.y, c.z + 2); s.run(4); const n = Math.round(1.2 / speed / dt); s.run(n, k => s.inp.hands[1].p.set(c.x, c.y, c.z + 2 - k * 1.2)); return c; }
test('a thrust skewers an ape; it hangs on the spear and slides off when pulled back', async () => {
  const s = await setup(); s.run(200); const c = await stab(s, s.a, 0); assert.equal(s.hs[1].stuck.length, 1); assert.ok(s.ops.filter(o => /wound/.test(o)).length >= 2, 'in and out');
  const p = s.inp.hands[1].p.clone(); s.run(60, k => s.inp.hands[1].p.set(p.x, p.y + k, p.z)); s.run(50); assert.equal(s.hs[1].stuck.length, 1); assert.ok(at(s, 0).y > 1.1, 'lifted ' + at(s, 0).y);
  const w = s.inp.hands[1].p.clone(); s.run(20, k => s.inp.hands[1].p.set(w.x, w.y, w.z + k * 1.7)); assert.equal(s.hs[1].stuck.length, 0); s.inp.hands[1].spear = false; s.run(150); assert.ok(at(s, 0).y < 1);
  for (const rb of s.a.rb.values()) assert.ok(Number.isFinite(rb.translation().y));
});
test('holding a spear still, or putting it away, hurts nobody and lets go', async () => {
  const s = await setup(); s.run(200); const c = at(s, 0); s.inp.hands[1].spear = true; s.inp.hands[1].p.set(c.x, c.y, c.z + 1); s.run(80); assert.equal(s.hs[1].stuck.length, 0); assert.ok(!s.ops.some(o => /wound/.test(o)));
  await stab(s, s.a, 0); assert.equal(s.hs[1].stuck.length, 1); s.inp.hands[1].spear = false; s.run(2); assert.equal(s.hs[1].stuck.length, 0);
});
test('two apes fit on one spear', async () => { const s = await setup(); s.run(150); await stab(s, s.a, 0); const b = s.sim.spawn(V(4, .45, 0), 0); s.run(120, () => 0); const p = s.inp.hands[1].p.clone(); s.run(150, k => s.inp.hands[1].p.set(p.x + 4 * k, 1.6, p.z + 1.6 * k)); s.run(40); const c = at(s, 0, b); s.run(20); const z = s.inp.hands[1].p.z; s.run(60, k => s.inp.hands[1].p.set(c.x, 1.6 + (c.y + .1 - 1.6) * k, z)); s.run(24, k => s.inp.hands[1].p.set(c.x, c.y + .1, z - k * 1.6)); assert.equal(s.hs[1].stuck.length, 2, s.hs[1].stuck.length); });
const flags = (s, mod, hurt) => Object.assign(s.inp, { mod, hurt });
test('other players can be hurt only by a moderator who switched it on', async () => {
  for (const [mod, hurt, ok] of [[false, true, false], [true, false, false], [true, true, true]]) {
    const s = await setup(false), o = s.sim.addSelf(1); s.run(20); flags(s, mod, hurt); const p = at(s, 2, o), b = at(s, 0, o); s.inp.hands[1].p.copy(p); s.inp.hands[0].p.copy(b); s.run(3); s.inp.hands[1].grip = s.inp.hands[0].grip = true; s.run(6); s.run(150, k => s.inp.hands[1].p.set(p.x + k, p.y, p.z));
    assert.equal(s.ops.some(x => x === SELF + 1 + ':tear'), ok, [mod, hurt, s.ops.join()].join(' ')); assert.ok(!s.ops.some(x => x.startsWith(SELF + ':'))); }
});
test('a moderator pulls the head and the organs out of another player', async () => {
  const s = await setup(false), o = s.sim.addSelf(1), m = o.model; s.run(20); flags(s, true, true);
  const pull = (rest, dir, far = .9) => { s.inp.hands[1].grip = false; s.run(4); const p = s.sim.toWorld(o, 0, rest); s.inp.hands[1].p.copy(p); s.run(3); s.inp.hands[1].grip = true; s.run(12); s.run(60, k => s.inp.hands[1].p.copy(p).addScaledVector(dir, k * far)); s.inp.hands[1].grip = false; s.run(5); };
  pull([0, .3 * .62, .19 * .62], V(0, 0, 1)); assert.ok(m.body(0).flags.chest, 'chest'); pull([0, .42 * .62, .115 * .62], V(0, 0, 1)); pull(asset.meshes.heart.center, V(0, 0, 1)); assert.ok(s.ops.includes(SELF + 1 + ':item:heart'), s.ops.join());
  const h = at(s, 1, o); s.inp.hands[1].p.copy(h); s.run(3); s.inp.hands[1].grip = true; s.run(6); s.run(150, k => s.inp.hands[1].p.set(h.x, h.y + k * 1.2, h.z)); assert.ok(!m.connected(0).has(1), 'head off ' + s.ops.join());
  s.sim.addSelf(1); assert.equal(s.sim.get(SELF + 1).model.ops.length, 0);
});
test('a spear wounds players for moderators only, and a hard thrust takes a limb', async () => {
  for (const mod of [false, true]) { const s = await setup(false), o = s.sim.addSelf(1); s.run(20); flags(s, mod, false); await stab(s, o, 2, 6); assert.equal(s.ops.some(x => x === SELF + 1 + ':tear'), mod, s.ops.join()); assert.equal(s.hs[1].stuck.length, +mod, 'the limb stays on the spear'); }
});
