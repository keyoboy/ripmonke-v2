import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Quaternion } from '../vendor/three.module.js'; import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim, SELF, v } from '../js/apesim.js'; import { Hands } from '../js/interact.js';
import { bullet, GUN, holes } from '../js/gun.js'; import { SLAM } from '../js/slam.js'; import { packPose, readPose, packPoses, readPoses, Net } from '../js/net.js'; import { Ape } from '../js/ape.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), asset = loadTestApe(), dt = 1 / 72, Q = () => new Quaternion();
let seed = 0; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
async function range() {
  seed = 5; const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [60, 1, 60]); phys.addBox(V(0, 2, -6), [20, 3, .2]); const sim = new ApeSim(phys, asset), fx = []; sim.onfx = f => fx.push(f); const H = new Hands(sim), run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i / n); for (const a of sim.selves.values()) if (!a.limp) sim.drive(a, B => ({ p: V(...B.center).add(a.base), q: Q() })); sim.step(dt); H.slam.step(dt); } };
  const ape = (x = 0, z = 0) => { const a = sim.spawn(V(x, .5, z), 0); a.next = 1e9; a.walk = 0; return a; }, at = (a, id) => v(a.rb.get(id).translation()), shoot = (a, id, o = {}) => { const t = at(a, id); return bullet(H, { p: t.clone().add(V(0, 0, 2.5)), d: V(0, 0, -1), player: 0, i: 1, ...o }); };
  const self = (id, x = 0, z = 0) => { const a = sim.addSelf(id); a.base = V(x, .01, z); return a; }; return { phys, sim, H, fx, run, ape, at, shoot, self };
}
test('a bullet bores a hole through an ape and goes on into the wall behind it', async () => {
  const s = await range(), a = s.ape(); s.run(60); const end = s.shoot(a, 0), w = a.model.body(0).wounds.at(-1), B = a.model.body(0); assert.equal(holes(B), 1); assert.ok(Math.abs(w[3] - 10 - GUN.hole) < 1e-9);
  const long = Math.hypot(w[4], w[5], w[6]); assert.ok(long > .1 && long < .5, 'all the way through: ' + long); assert.ok(Math.abs(end.z + 5.8) < .02, 'the wall ' + end.z); const f = s.fx.find(f => f.k === 'shot'); assert.ok(f.n[2] > .99 && f.who === 0 && f.h === 1); assert.ok(s.fx.some(f => f.k === 'squelch') && s.fx.some(f => f.k === 'voice' && f.v === 'scream'));
  assert.ok(a.model.alive && a.blood < 60); s.run(2); assert.ok(v(a.rb.get(0).linvel()).z < -.3, 'knocked back');
});
test('a shot in the head kills, three holes burst it, and three take a limb off', async () => {
  const s = await range(), a = s.ape(); s.run(60); s.shoot(a, 1); assert.equal(a.model.alive, false); assert.ok(!a.model.body(1).flags.smashed); s.shoot(a, 1); s.shoot(a, 1); assert.ok(s.fx.some(f => f.k === 'smash')); 
  const b = s.ape(3); s.run(60); const J = b.model.joints.find(j => j.b === 4); for (let i = 0; i < 3; i++) { assert.ok(J.state < 2, 'still on after ' + i); s.shoot(b, 4); } assert.equal(J.state, 2); assert.ok(s.fx.some(f => f.k === 'rip'));
});
test('one bullet goes through several apes, but not through a wall', async () => {
  const s = await range(), a = s.ape(0, 0), b = s.ape(0, -1.6), c = s.ape(0, -8); s.run(40); const y = s.at(a, 0).y; bullet(s.H, { p: V(0, y, 3), d: V(0, 0, -1), player: 0, i: 0 }); const n = x => [...x.model.bodies.values()].reduce((t, B) => t + holes(B), 0); assert.ok(n(a) > 0 && n(b) > 0, `${n(a)} ${n(b)}`); assert.equal(n(c), 0);
});
test('the barrel right inside of an ape still makes a hole', async () => { const s = await range(), a = s.ape(); s.run(60); bullet(s.H, { p: s.at(a, 0), d: V(0, 0, -1), player: 0, i: 0 }); const w = a.model.body(0).wounds.at(-1); assert.ok(w[3] > 10 && Math.hypot(w[4], w[5], w[6]) > .1); });
test('players are only hit with HURT PLAYERS on, and never yourself or the monster', async () => {
  const s = await range(), me = s.self(0), o = s.self(1, 2); s.run(5); const n = a => [...a.model.bodies.values()].reduce((t, B) => t + holes(B), 0);
  s.shoot(o, 0); assert.equal(n(o), 0); s.shoot(o, 0, { hurt: true }); assert.ok(n(o) > 0); s.shoot(me, 0, { hurt: true }); assert.equal(n(me), 0); const was = n(o); s.H.safe = () => 1; s.shoot(o, 0, { hurt: true }); assert.equal(n(o), was);
  s.H.safe = () => -1; for (let i = 0; i < 3; i++) s.shoot(o, 1, { hurt: true }); s.run(3); assert.ok(o.limp, 'without a head they lie down'); s.shoot(o, 0); assert.ok(n(o) > was, 'and then they are like any dead ape');
});
test('friends get the same holes, also when they come later', async () => { const s = await range(), a = s.ape(); s.run(60); s.shoot(a, 0); s.shoot(a, 1); const m = new Ape(asset, a.model.id); for (const o of JSON.parse(JSON.stringify(a.model.ops))) m.apply(o); for (const id of [0, 1]) assert.deepEqual(m.body(id).wounds.map(w => [...w]), a.model.body(id).wounds.map(w => [...w])); });
test('guns and SLAM travel with the pose, and only moderators have and fire guns', () => {
  const o = { p: V(0, 1, 0), q: Q() }, d = packPose(o, [o, o], { gunL: true, slam: true }); let p = readPose(d); assert.ok(p.gunL && !p.gunR && p.slam && !p.light); p = readPose(readPoses(packPoses([[3, d]]))[0][1]); assert.ok(p.gunL && !p.gunR && p.slam); p = readPose(packPose(o, [o, o], { gunR: true })); assert.ok(p.gunR && !p.gunL && !p.slam);
});

// ---- SLAM
/** Swings a hand that holds something from where it is to a point, that many metres per second, and lets go at the end or not. */
const hand = s => { const hs = s.H.add(0), I = [0, 1].map(i => ({ p: V(9, 3 + i, 9), q: Q(), grip: false })), go = (o, n, f) => { for (let i = 1; i <= n; i++) { f?.(i / n); s.H.update(hs, { hands: I, mod: true, ...o }, dt); s.run(1); } }; return { hs, I, go }; };
const hurt = a => a.model.ops.map(o => o.t);
test('an ape that is smashed into the floor breaks, and only with SLAM on', async () => {
  for (const slam of [true, false]) {
    const s = await range(), a = s.ape(), { I, go } = hand(s), o = { slam, light: true }; s.run(60); I[0].p.copy(s.at(a, 0)).add(V(0, .05, .14)); go(o, 3); I[0].grip = true; go(o, 5); const f = I[0].p.clone(); go(o, 60, k => I[0].p.set(f.x, f.y + k * 1.2, f.z)); s.fx.length = 0; const n = a.model.ops.length; go(o, 12, k => { I[0].p.y = f.y + 1.2 - k * 1.25; }); go(o, 20);
    assert.equal(s.fx.some(f => f.k === 'slam'), slam); if (slam) assert.ok(a.model.ops.length > n && !a.model.alive, 'dead: ' + hurt(a)); else assert.equal(a.model.ops.length, n);
  }
});
test('an ape flies off faster than the hand and is hurt by the wall', async () => {
  const s = await range(), a = s.ape(0, -1), { I, go } = hand(s), o = { slam: true, light: true }; s.run(60); I[0].p.copy(s.at(a, 0)).add(V(0, .05, .14)); go(o, 3); I[0].grip = true; go(o, 5); const f = I[0].p.clone(); go(o, 60, k => I[0].p.set(f.x, f.y + k * .9, f.z)); go(o, 14, k => { I[0].p.z = f.z - k * 1.2; }); I[0].grip = false; go(o, 1); const sp = v(a.rb.get(0).linvel()).length(); assert.ok(sp > 7 && sp <= SLAM.most + .1, 'speed ' + sp); s.fx.length = 0; go(o, 80);
  const hit = s.fx.find(f => f.k === 'slam'); assert.ok(hit && Math.abs(hit.n[2]) > .9, JSON.stringify(hit)); assert.ok(!a.model.alive && hurt(a).some(t => ['tear', 'smash', 'dis'].includes(t)), String(hurt(a)));
});
test('putting an ape down gently does nothing to it', async () => { const s = await range(), a = s.ape(), { I, go } = hand(s), o = { slam: true, light: true }; s.run(60); I[0].p.copy(s.at(a, 0)).add(V(0, .05, .14)); go(o, 3); I[0].grip = true; go(o, 5); const f = I[0].p.clone(); go(o, 60, k => { I[0].p.y = f.y + k * .5; }); go(o, 60, k => { I[0].p.y = f.y + .5 - k * .5; }); I[0].grip = false; go(o, 60); assert.ok(!s.fx.some(f => f.k === 'slam')); });
test('a player who is slammed into a wall dies, the monster does not, and slow bumps do nothing', async () => {
  for (const safe of [-1, 1]) { const s = await range(), a = s.self(1, 0, 0); s.H.safe = () => safe; const dead = []; s.H.killed = id => dead.push(id); s.run(10); s.H.slam.mark(a, 0, 1, 2); s.run(60, () => { if (a.base.z > -5.6) a.base.z -= 11 * dt; }); assert.equal(s.fx.some(f => f.k === 'slam'), safe < 0); assert.equal(!!a.limp, safe < 0); assert.deepEqual(dead, safe < 0 ? [1] : []); }
  const s = await range(), a = s.self(1, 0, 0); s.run(10); s.H.slam.mark(a, 0, 1, 2); s.run(100, () => { if (a.base.z > -5.6) a.base.z -= 3 * dt; }); assert.ok(!s.fx.some(f => f.k === 'slam') && !a.limp);
});
