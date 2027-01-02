import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Quaternion, Group, Box3 } from '../vendor/three.module.js';
import { loadTestBodies } from './util.js';
import { Mini } from '../js/mini.js';
import { HELD } from '../js/props.js';
import { dress, showOutfit } from '../js/cosmetics.js';
import { ITEMS } from '../js/wallet.js';
import { packPose, readPose, packPoses, readPoses } from '../js/net.js';

const V = (...v) => new Vector3(...v), pose = (...p) => ({ p: V(...p), q: new Quaternion() });
const asset = loadTestBodies();

function setup() {
  const m = new Mini(asset), parent = new Group();
  parent.position.y = 1;
  parent.add(m.root);
  m.sit(asset, 0);
  const head = pose(0, 1.5, 0), hands = [pose(-.2, 1, -.6), pose(.2, 1, -.6)];
  const ctx = { head, hands, floor: () => 0, wall: () => null };
  const run = n => { for (let i = 0; i < n; i++) m.tick(1 / 72, null, ctx); };
  const grip = (i, available = true) => m.grip(hands, [i === 0, i === 1], [available, available], ctx.floor);
  run(2);
  return { m, parent, ctx, head, hands, run, grip };
}

test('iris stays in Fleshy shader coordinates, with independent blinking on shared heads', () => {
  const { m, run } = setup(), other = new Mini(asset);
  const face = m.head.children[0], g = face.geometry, { position, uv } = g.attributes;
  assert.equal(g, other.head.children[0].geometry);
  const eye = new Box3();
  for (let i = 0; i < uv.count; i++) if (uv.getY(i) === 5) eye.expandByPoint(V().fromBufferAttribute(position, i));
  assert.ok(eye.getCenter(V()).distanceTo(V(0,.498,.14)) < .002);
  assert.ok(eye.getSize(V()).x > .12);
  const blink = face.morphTargetDictionary.blink;
  m.blinkIn = 1 / 72;
  run(1);
  assert.equal(face.morphTargetInfluences[blink], 1);
  assert.equal(other.head.children[0].morphTargetInfluences[blink], 0);
  run(10);
  assert.equal(face.morphTargetInfluences[blink], 0);
});

for (const i of [0, 1]) test('lift, balance, hang, put down, follow and retrieve with the ' + (i ? 'right' : 'left') + ' hand', () => {
  const { m, parent, hands, grip, run, head } = setup(), h = hands[i];
  const reach = () => h.p.copy(m.body.localToWorld(V(0,.32,0)));
  const tilt = radians => h.q.setFromAxisAngle(V(0,0,1), (i ? -1 : 1) * radians);
  assert.equal(grip(i), -1);
  reach();
  assert.equal(grip(i), -1, 'holding a grip already does not take him');
  grip();
  assert.equal(grip(i, false), -1);
  grip();
  assert.equal(grip(i), i);
  h.p.set(i ? .2 : -.2, 1.2, -.42);
  tilt(Math.PI / 2);
  run(24);
  grip();
  assert.equal(m.act, 'palm');
  assert.equal(m.hand, i);
  tilt(-Math.PI / 2);
  run(1);
  assert.ok(m.hang > 0 && m.hang < .5);
  run(54);
  const pin = () => m.paw[1-i].localToWorld(V(0,-.023,.024));
  const tip = () => V(i ? .012 : -.012,.026,-.117).applyQuaternion(h.q).add(h.p);
  assert.equal(m.act, 'hang');
  assert.ok(m.paw[1-i].children[0].morphTargetInfluences[0] > .74);
  assert.ok(pin().distanceTo(tip()) < .002);
  h.p.x += .17;
  run(4);
  assert.ok(Math.abs(m.swing) > .01);
  assert.ok(pin().distanceTo(tip()) < .002);
  tilt(0);
  run(3);
  assert.equal(m.act, 'hang', 'a slight wrist tremor does not break the hold');
  tilt(Math.PI / 2);
  run(35);
  assert.equal(m.act, 'palm');
  h.p.y = .12;
  grip(i);
  assert.equal(m.following, false, 'closed hand keeps him off the floor');
  grip();
  run(50);
  assert.equal(m.hand, -1);
  assert.equal(m.following, true);
  assert.equal(m.floorPos.y, 0);
  for (let n = 0; n < 100; n++) {
    head.p.x += .025;
    parent.position.x = head.p.x;
    run(1);
  }
  assert.equal(m.act, 'run');
  run(90);
  assert.ok(Math.abs(m.floorPos.x - head.p.x) < .6);
  assert.ok(m.root.getWorldPosition(V()).distanceTo(m.floorPos) < .001);
  reach();
  assert.equal(grip(i), i);
  h.p.set(.25, 1.1, -.45);
  run(30);
  grip();
  assert.equal(m.following, false);
  h.p.copy(m.shoulder());
  grip();
  run(30);
  assert.equal(m.hand, -1);
  assert.ok(m.root.getWorldPosition(V()).distanceTo(m.shoulder()) < .001);
});

test('a blocked follower stops at a wall, then catches up after a map change', () => {
  const { m, ctx, head, run } = setup();
  m.move(-1, true);
  run(25);
  const before = m.floorPos.clone();
  ctx.wall = () => ({ d: .01 });
  head.p.x = 2;
  run(33);
  assert.ok(before.distanceTo(m.floorPos) < .001);
  head.p.x = 55;
  ctx.floor = () => null;
  run(5);
  assert.ok(before.distanceTo(m.root.getWorldPosition(V())) < .001, 'wait at the last safe location while there is no ground');
  ctx.floor = () => -6;
  head.p.y = -4.5;
  run(2);
  assert.ok(Math.abs(m.floorPos.x - 55) < .7);
  assert.equal(m.floorPos.y, -6);
});

test('changing another accessory keeps Mini in hand and unequipping removes him', () => {
  const root = new Group(), parts = { Head: new Group(), Body: new Group() };
  for (const part of Object.values(parts)) { root.add(part); part.userData.pivot = V(); }
  const av = { root, shape: 0, parts }, mask = 1 << ITEMS.findIndex(o => o.id === 'mini');
  dress(av, mask, asset);
  const m = av.mini;
  m.move(0);
  dress(av, mask | 1, asset);
  showOutfit(av, .016, { pet: setup().ctx });
  assert.equal(av.mini, m);
  assert.equal(m.act, 'palm');
  dress(av, 0, asset);
  assert.equal(av.mini, null);
  assert.equal(root.getObjectById(m.root.id), undefined);
});

test('both pose formats carry the companion without clipping other flags or expanding packets', () => {
  const a = pose(0, 1.4, 0);
  for (const follow of [true, false]) {
    const held = [follow ? 0 : HELD.mini, HELD.hammer];
    const packed = packPose(a, [a, a], { follow, held, pack: true, cart: 2, smash: true, spear: true });
    const bin = packPoses([[1, packed]]);
    assert.equal(bin.byteLength, 64);
    for (const raw of [packed, readPoses(bin)[0][1]]) {
      const f = readPose(raw);
      assert.equal(f.follow, follow);
      assert.deepEqual(f.held, held);
      assert.ok(f.pack && f.spear && f.smash);
      assert.equal(f.cart, 2);
    }
  }
});
