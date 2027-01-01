import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Group, Vector3 } from '../vendor/three.module.js';
import { Ape, FLESHY, PARTS } from '../js/ape.js';
import { ApeView, Avatar } from '../js/apeview.js';
import { pieces } from '../js/fingers.js';
import { Suit } from '../js/monster.js';
import { setMood } from '../js/mood.js';
import { loadTestBodies } from './util.js';

const asset = loadTestBodies(), skin = asset.shapes[FLESHY];

test('Fleshy uses the Amethyst body and one fitted claw per fingertip', () => {
  for (const [name, mesh] of Object.entries(asset.meshes)) assert.equal(skin[name], mesh);
  for (const [part, sign] of [['HandL', 1], ['HandR', -1]]) {
    const { pos, idx } = skin[part + '_shell'].geo;
    const finger = pieces(pos, idx, sign);
    assert.deepEqual([...new Set(finger)].sort(), [3, 6, 9]);
    for (let i = 0; i < idx.length; i += 3) {
      assert.equal(finger[idx[i]], finger[idx[i + 1]]);
      assert.equal(finger[idx[i]], finger[idx[i + 2]]);
    }
  }
});

test('the single eyelid closes over the iris while Amethyst’s jaw speaks', () => {
  const v = new ApeView(new Scene(), new Ape(asset, 7, 0, FLESHY));
  const eye = skin.Head_face.geo, face = v.parts.get(1).fur;
  const offset = face.geometry.attributes.position.array.length - eye.pos.length;
  const keys = face.morphTargetDictionary, targets = face.geometry.morphAttributes.position;
  assert.equal(Object.keys(keys).length, 4);
  const blink = targets[keys.blink].array;
  assert.deepEqual(blink.subarray(offset), eye.morphs[0].pos);
  const iris = [];
  for (let i = 0; i < eye.uv.length; i += 2) if (eye.uv[i + 1] === 5) iris.push(i / 2 * 3 + 1);
  const height = blend => {
    const y = iris.map(i => eye.pos[i] + blend * blink[i + offset]);
    return Math.max(...y) - Math.min(...y);
  };
  assert.ok(height(0) > .06 && height(1) < .002);
  assert.ok(targets[keys.jaw].array.some(y => y < -.02));
  v.expression = { wait: 0, open: 0 };
  setMood(v, .08, .2);
  assert.equal(face.morphTargetInfluences[keys.blink], 1);
  assert.ok(face.morphTargetInfluences[keys.jaw] > .9);
  const op = { t: 'flap', b: 1, id: 8 };
  v.changed(op, v.model.apply(op));
  assert.equal(v.parts.get(1).fur.morphTargetInfluences, undefined);
  assert.ok(v.parts.get(8).fur.morphTargetInfluences.every(x => x === 0));
  assert.ok(v.model.body(1).meshes.some(m => m.geo === skin.Head_shell.geo));
  v.dispose();
});

test('the hunter shares Fleshy’s look, follows the avatar and hides missing hands', () => {
  const scene = new Scene(), hunter = new Suit(scene, asset);
  // Just the tracking groups. The full avatar also needs a DOM for its props.
  const avatar = { parts: {}, curl: [null, [0, 0, 0]], place: Avatar.prototype.place };
  for (const part of PARTS) {
    const g = avatar.parts[part] = new Group();
    g.userData.pivot = new Vector3(0, .5, 0);
  }
  const other = new ApeView(scene, new Ape(asset, 2, 0, FLESHY), true);
  const head = hunter.view.parts.get(1), left = hunter.view.parts.get(6), right = hunter.view.parts.get(7);
  assert.equal(hunter.mesh.visible, false);
  avatar.parts.Head.position.set(1, 2, 3);
  avatar.parts.Head.rotation.y = .7;
  avatar.curl[0] = [1, 1, 1];
  hunter.wear(avatar, false);
  assert.ok(hunter.mesh.visible && head.g.visible);
  assert.equal(head.fur.geometry, other.parts.get(1).fur.geometry);
  assert.equal(head.fur.material, other.parts.get(1).fur.material);
  assert.notEqual(head.fur.morphTargetInfluences, other.parts.get(1).fur.morphTargetInfluences);
  assert.ok(head.g.position.equals(avatar.place('Head', head.center).p));
  assert.equal(left.fur.userData.fingers.thumb, asset.thumb);
  assert.deepEqual(left.fur.userData.fingers.was, [1, 1, 1]);
  hunter.wear(avatar, true, [true, false]);
  assert.ok(!head.g.visible && !left.g.visible && right.g.visible);
  hunter.wear(null);
  assert.equal(hunter.mesh.visible, false);
  hunter.view.dispose();
  other.dispose();
});
