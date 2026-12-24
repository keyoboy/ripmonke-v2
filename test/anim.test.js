import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Group, MeshBasicMaterial, BufferGeometry, BufferAttribute } from '../vendor/three.module.js'; import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim } from '../js/apesim.js'; import { Spine } from '../js/spine.js';
const V = (...a) => new Vector3(...a), asset = loadTestApe(), dt = 1 / 72;
async function ape(near) {
  const ph = await makeWorld(); ph.addBox(V(0, -1, 0), [60, 1, 60]); const s = new ApeSim(ph, asset), a = s.spawn(V(0, .55, 0), 0); a.next = 1e9; s.players = () => (near ? [near] : []);
  const at = i => { const t = a.rb.get(i).translation(); return V(t.x, t.y, t.z); }, up = () => { const q = a.rb.get(0).rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z); };
  const run = (n, f) => { for (let i = 0; i < n; i++) { s.step(dt); f?.(i); } }; run(72); return { s, a, at, up, run, ph };
}
test('apes walk and run on their hands without falling over', async () => {
  for (const [walk, far] of [[.6, 1.2], [1.6, 3.2]]) {
    const { a, at, up, run } = await ape(); const z = at(0).z; a.walk = walk; let low = 1, steps = [0, 0], air = [false, false]; run(216, () => { low = Math.min(low, up()); [6, 7].forEach((b, i) => { const u = at(b).y > .09; if (u && !air[i]) steps[i]++; air[i] = u; }); });
    assert.ok(at(0).z - z > far, `went ${(at(0).z - z).toFixed(2)} m`); assert.ok(low > .85, 'upright ' + low.toFixed(2)); assert.ok(steps[0] >= 2 && steps[1] >= 2, 'steps ' + steps);
  }
});
test('gestures: waving hand goes up, chest beating sits down first', async () => {
  let r = await ape(); r.a.anim.play('wave', 0); r.run(90); assert.ok(r.at(6).y > .95 && r.at(7).y < .1); r.run(150); assert.ok(r.at(6).y < .12, 'hand comes back down');
  r = await ape(); r.a.anim.play('beat', 0); r.run(90); assert.ok(r.at(0).y < .36, 'sits ' + r.at(0).y.toFixed(2)); r.run(150); assert.ok(r.at(0).y > .55 && r.up() > .97);
});
test('knocked over apes get back up, one-armed apes still move', async () => {
  let r = await ape(); r.a.stun = 1.2; r.a.rb.get(0).applyImpulse({ x: 40, y: 0, z: 10 }, true); r.run(400); assert.ok(r.up() > .95 && r.at(0).y > .5);
  r = await ape(); r.s.op(r.a, { t: 'tear', j: 1 }); r.a.stun = 0; r.a.bleed = 0; r.a.fear = 0; r.run(60); const z = r.at(0).clone(); r.a.walk = .6; r.run(200); assert.ok(r.at(0).distanceTo(z) > .4);
});
test('the spine dangles, follows the head and comes to rest', () => {
  const m = asset.meshes.spine, g = new Group(), c = [0, .5, 0]; g.position.set(0, 1.5, 0); const s = new Spine(m.geo, new BufferGeometry().setAttribute('position', new BufferAttribute(m.geo.pos, 3)), new MeshBasicMaterial(), c), top = () => s.p[0], tip = () => s.p.at(-1), len = s.len.reduce((a, b) => a + b);
  const run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); s.update(dt, g, () => 0); } }; run(300); assert.ok(top().y - tip().y > len * .85, 'hangs down');
  let lag = 0; run(20, () => { g.position.x += .03; lag = Math.max(lag, top().x - tip().x); }); assert.ok(lag > .1, 'trails ' + lag.toFixed(2)); run(400); let was = tip().clone(); run(30); assert.ok(was.distanceTo(tip()) < .01, 'settles in the air');
  g.rotation.set(1.6, .4, 0); g.position.y = .12; run(400); was = s.p.map(p => p.clone()); run(60); assert.ok(Math.max(...was.map((p, i) => p.distanceTo(s.p[i]))) < .01, 'settles on the ground'); assert.ok(s.p.every(p => p.y > 0)); assert.ok(s.p.slice(1).every((p, i) => Math.abs(p.distanceTo(s.p[i]) - s.len[i]) < s.len[i] * .25), 'keeps its length');
});
