import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, ShaderLib } from '../vendor/three.module.js';
import { Ape, ROBOT, SHAPES, isHull } from '../js/ape.js';
import { ApeView } from '../js/apeview.js';
import { furMaterial } from '../js/gore.js';
import { setMood } from '../js/mood.js';
import { loadTestBodies } from './util.js';

const asset = loadTestBodies(), parts = asset.shapes[ROBOT];

test('Robot wears the lens over Amethyst’s animated face and keeps its organic head', () => {
  for (const name of ['face_skin', 'head_skin', 'chest_skin', 'torso_skin', 'ForearmL_skin', 'skull', 'jaw']) {
    assert.equal(parts[name], asset.meshes[name], name);
  }
  const model = new Ape(asset, 1, 0, ROBOT), view = new ApeView(new Scene(), model);
  const head = view.parts.get(1).fur, keys = head.morphTargetDictionary;
  assert.equal(keys.blink, 0, 'shutter uses the blink channel');
  assert.ok(!isHull(model.body(1)));
  assert.ok(parts.Head_face.geo.uv.some((x, i) => i % 2 === 1 && x === 8), 'red lens');
  view.expression = { wait: 0, open: 0 };
  setMood(view, .08, .2);
  assert.equal(head.morphTargetInfluences[keys.blink], 1);
  assert.ok(head.morphTargetInfluences[keys.jaw] > .9);
  const flap = { t: 'flap', b: 1, id: 8 };
  view.changed(flap, model.apply(flap));
  assert.ok(model.body(8).meshes.some(m => m.name === 'Head_face'));
  assert.ok(model.body(1).meshes.some(m => m.name === 'Head_shell'));
  assert.equal(view.parts.get(1).fur.morphTargetDictionary, undefined);
  const sew = { t: 'merge', b: 1, id: 8 };
  view.changed(sew, model.apply(sew));
  assert.equal(view.parts.get(1).fur.morphTargetDictionary.blink, 0);
  view.dispose();
});

test('a grip bends both mechanical hands at the joints and keeps the palm plates together', () => {
  const a = new Ape(asset, 1, 0, ROBOT), v = new ApeView(new Scene(), a, true);
  for (const i of [6, 7]) {
    const hand = v.parts.get(i), body = a.body(i), data = body.meshes[0].geo;
    const rest = data.pos.slice();
    v.fingers(hand, body, [1, 1, 1]);
    const fingers = hand.fur.userData.fingers, bent = hand.fur.geometry.attributes.position.array;
    assert.deepEqual([...new Set(fingers.part)].sort(), [0, 1, 4, 5, 7, 8]);
    const moved = new Set();
    for (const [j, joint] of fingers.part.entries()) {
      assert.equal(joint, data.uv[j * 2]);
      const at = j * 3;
      const d = Math.hypot(...rest.slice(at, at + 3).map((x, k) => x - bent[at + k]));
      if (d > .002) moved.add(joint);
    }
    assert.deepEqual([...moved].sort(), [1, 4, 5, 7, 8]);
    v.fingers(hand, body, [0, 0, 0]);
    assert.deepEqual(bent, rest);
    assert.deepEqual(data.pos, rest, 'the shared model is still in its rest pose');
  }
  v.dispose();
});

test('Robot and all other shapes generate valid coat snippets in the shared shader warmup', () => {
  for (const [shape, name] of SHAPES.entries()) {
    const m = furMaterial(null, [], 0, shape);
    const shader = { ...ShaderLib.lambert, uniforms: {} };
    m.onBeforeCompile(shader);
    assert.doesNotMatch(shader.vertexShader + shader.fragmentShader, /undefined/, name);
    if (shape === ROBOT) {
      assert.match(shader.vertexShader, /morphTargetInfluences\[0\]/);
      assert.match(shader.fragmentShader, /shutter/);
    }
    m.dispose();
  }
});
