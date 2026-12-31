import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 as V, Quaternion as Q } from '../vendor/three.module.js';
import { loadTestApe } from './util.js';
import { Ape, carried } from '../js/ape.js';
import { makeWorld } from '../js/physics.js';
import { ApeSim, v } from '../js/apesim.js';
import { Hands } from '../js/interact.js';

const asset = loadTestApe(), dt = 1 / 72;
const items = r => r.added.filter(b => b.item).map(b => b.item).sort();
const burst = (a, b) => a.apply({ t: 'burst', b, id: a.next });

test('a burst frees the actual contents once and replays from the same short op', () => {
  for (const b of [0, 2, 3, 4, 5, 6, 7]) {
    const a = new Ape(asset, 21);
    const contents = a.body(b).meshes.filter(m => ['item', 'frame'].includes(m.kind));
    const r = burst(a, b);
    assert.deepEqual(items(r), contents.map(m => m.name).sort());
    assert.equal(a.ops.length, 1);
    assert.equal(burst(a, b), null);
    assert.ok(r.added.filter(N => !N.item && N.meshes.some(m => m.name === 'rupture')).length >= 2);
    assert.ok(r.added.every(N => N.gib && !N.from && N.mass > 0 && N.center.every(Number.isFinite)));
    for (const J of a.joints) if (J.a === b || J.b === b) {
      assert.equal(J.state, 2);
      assert.equal(a.apply({ t: 'join', j: J.i }), null);
    }
    const copy = new Ape(asset, 21);
    for (const op of JSON.parse(JSON.stringify(a.ops))) assert.ok(copy.apply(op));
    assert.equal(copy.next, a.next);
    assert.deepEqual(copy.joints, a.joints);
    assert.deepEqual(copy.bodies, a.bodies);
    assert.ok(a.body(0));
    assert.equal(!carried(a).size, b === 0);
  }
});

test('a removed heart, ribs or spine cannot come out again', () => {
  const a = new Ape(asset, 1);
  for (const [t, name] of [['flap'], ['item','ribs'], ['item','heart']]) assert.ok(a.apply({ t, b: 0, name, id: a.next }));
  assert.ok(a.apply({ t: 'tear', j: 0 }));
  const r = burst(a, 0);
  assert.ok(items(r).includes('lungL'));
  for (const name of ['ribs', 'spine', 'heart']) {
    assert.ok(!items(r).includes(name));
    assert.equal([...a.bodies.values()].flatMap(B => B.meshes).filter(m => m.name === name).length, 1);
  }
  assert.equal(a.apply({ t: 'merge', b: 0, id: 8 }), null);
  assert.equal(burst(a, 10), null);
});

test('a sliced limb gives up only its remaining bone fragment', () => {
  const a = new Ape(asset, 8);
  assert.ok(a.apply({ t: 'slice', b: 2, n: [0, 1, 0], d: .17, id: a.next }));
  const bone = a.body(2).meshes.find(m => m.name === 'humerusL');
  const r = burst(a, 2);
  assert.equal(r.added.find(B => B.item === 'humerusL').meshes[0], bone);
  for (const B of r.added) for (const m of B.meshes) assert.ok(m.geo.pos.every(Number.isFinite));
});

async function rig() {
  const phys = await makeWorld(), sim = new ApeSim(phys, asset), hands = new Hands(sim);
  sim.still = true;
  phys.addBox(new V(0,-1,0), [20,1,20]);
  const fx = []; sim.onfx = e => fx.push(e);
  return { sim, hands, phys, fx };
}

async function swing(surface) {
  const { sim, hands, phys, fx } = await rig(), pair = hands.add(0);
  const inputs = [0,1].map(k => ({ p: new V(8,4,8+k), q: new Q(), grip: false }));
  const hand = inputs[0], hurt = ['hurt','protected'].includes(surface);
  if (surface === 'wall') phys.addBox(new V(0,2,-1.4), [10,3,.1]);
  const a = sim.spawn(new V(0,1.6,0), 0);
  const player = (hurt || surface === 'player') && sim.addSelf(1);
  if (surface === 'protected') sim.ward = id => id === 1;
  const run = (n, move) => {
    for (let k = 1; k <= n; k++) {
      if (player) sim.drive(player, B => ({ p: new V(...B.center).add(new V(0,1.5,-1.25)), q: new Q() }));
      move?.(k);
      hands.update(pair, { hands: inputs, mod: hurt, hurt }, dt);
      sim.step(dt); hands.slam.step(dt);
    }
  };
  run(1);
  const start = v(a.rb.get(0).translation());
  hand.p.copy(start); run(2); hand.grip = true; run(3);
  assert.equal(pair[0].hold?.id, 0);
  run(surface === 'gentle' ? 85 : 22, k => {
    if (surface === 'gentle' || surface === 'floor') hand.p.y = start.y - k * (surface === 'floor' ? .20 : .02);
    else hand.p.z = start.z - k * .19;
  });
  return { a, sim, player, fx };
}

for (const surface of ['wall', 'floor', 'player', 'protected', 'hurt']) {
  test('ordinary grip into ' + surface + ' breaks the struck area and preserves damage permissions', async () => {
    const { a, fx, player } = await swing(surface);
    const hit = fx.find(f => f.k === 'slam');
    assert.ok(hit && hit.n[surface === 'floor' ? 1 : 2] > .8);
    assert.ok(a.model.ops.some(o => o.t === 'burst' && o.b === 0));
    assert.ok(a.gibs.some(id => a.model.body(id).item === 'heart'));
    for (const rb of a.rb.values()) assert.ok(Number.isFinite(rb.translation().y));
    if (player) assert.equal(!!player.limp, surface === 'hurt');
  });
}
test('putting a normal grip down gently does not cause a burst', async () => {
  const { a, fx } = await swing('gentle');
  assert.ok(a.model.alive);
  assert.ok(!fx.some(f => f.k === 'slam' || f.k === 'smash'));
});

test('a player can lose one arm, still move, then heal after a torso burst', async () => {
  const { sim, hands } = await rig(), a = sim.addSelf(2), down = [];
  hands.killed = id => down.push(id);
  sim.drive(a, B => ({ p: new V(...B.center).add(new V(0,2,0)), q: new Q() }));
  sim.step(dt);
  const d = new V(1,0,0);
  assert.ok(hands.slam.breakPart(a, 2, d, 1, 1));
  assert.ok(!a.limp && !a.rb.has(2) && a.rb.get(4).isDynamic() && a.rb.get(3).isKinematic());
  assert.ok(hands.slam.breakPart(a, 0, d, 1, 1));
  assert.ok(a.limp && a.model.connected(0).size === 1);
  for (const J of a.model.joints) assert.equal(!!a.joints[J.i], J.state !== 2);
  assert.deepEqual(down, [2]);
  for (let k = 0; k < 90; k++) sim.step(dt);
  assert.ok([...a.rb.values()].every(rb => Number.isFinite(rb.translation().y)));
  const healed = sim.addSelf(2);
  assert.equal(carried(healed.model).size, 8);
  assert.equal(healed.gibs.length, 0);
});

test('a direct smash strikes the hand and leaves the rest of the arm', async () => {
  const { sim, hands } = await rig(), [,h] = hands.add(0);
  const a = sim.spawn(new V(0,1.2,0), 0);
  sim.step(dt);
  const at = v(a.rb.get(6).translation());
  h.last = at.clone().add(new V(0,0,.22)); h.p.copy(at); h.vel.set(0,0,-6);
  hands.punch(h, false, true);
  assert.ok(!a.rb.has(6) && a.rb.has(4) && a.model.alive);
  assert.ok(a.gibs.some(b => a.model.body(b).item === 'handbonesL'));
});

test('a high-speed throw still breaks on a wall after the grip is released', async () => {
  const { sim, hands, phys } = await rig();
  phys.addBox(new V(0,2,-2), [10,3,.1]);
  const a = sim.spawn(new V(0,1.5,0), 0);
  sim.op(a, { t: 'tear', j: 2 });
  hands.slam.mark(a, 0, 0, 2, 4, false);
  hands.slam.step(dt);
  for (const b of a.model.connected(4)) a.rb.get(b).setLinvel(new V(0,0,-12), true);
  for (let k = 0; k < 25; k++) { sim.step(dt); hands.slam.step(dt); }
  const hit = a.model.ops.find(o => o.t === 'burst');
  assert.ok(hit && [4,6].includes(hit.b));
  assert.ok(a.model.alive && a.rb.has(2));
});

test('a carried player can burst against another player without harming the bystander', async () => {
  const { sim, hands, fx } = await rig();
  const thrown = sim.addSelf(2), bystander = sim.addSelf(3);
  const pose = (a, z) => sim.drive(a, B => ({ p: new V(...B.center).add(new V(0,2,z)), q: new Q() }));
  const down = []; hands.killed = id => down.push(id);
  pose(thrown, 0); pose(bystander, -1.5); sim.step(dt);
  hands.slam.mark(thrown, 1, 0, 2);
  for (let k = 1; k <= 12; k++) {
    if (!thrown.limp) pose(thrown, -k * .14);
    pose(bystander, -1.5);
    sim.step(dt); hands.slam.step(dt);
  }
  assert.ok(fx.some(f => f.k === 'slam'));
  assert.ok(thrown.limp && thrown.gibs.length);
  assert.deepEqual(down, [2]);
  assert.equal(bystander.model.ops.length, 0);
});
