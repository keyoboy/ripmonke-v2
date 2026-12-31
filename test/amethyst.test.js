import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh } from '../vendor/three.module.js';
import { Ape } from '../js/ape.js';
import { mergeGeometry } from '../js/slice.js';
import { toBuffer } from '../js/apeview.js';
import { faceTargets, setMood } from '../js/mood.js';
import { Voice } from '../js/voice.js';
import { loadTestBodies } from './util.js';

const asset = loadTestBodies();
function head(model, id = 1) {
  const skin = model.body(id).meshes.filter(m => m.fur);
  const geo = toBuffer(mergeGeometry(skin.map(m => m.geo)));
  return new Mesh(faceTargets(geo, skin));
}
function view(model, fur = head(model)) {
  return { model, parts: new Map([[1, { fur }]]) };
}
const amount = (mesh, key) => mesh.morphTargetInfluences[mesh.morphTargetDictionary[key]];

test('Amethyst uses all original body slots, severable flaps and anatomical items', () => {
  assert.equal(asset.shapes[0], asset.meshes);
  for (const [name, original] of Object.entries(asset.classic)) {
    const mesh = asset.meshes[name];
    assert.equal(mesh.part, original.part);
    assert.equal(mesh.kind, original.kind);
    if (original.fur) assert.notEqual(mesh, original);
    else if (mesh.kind === 'item' || mesh.kind === 'frame') assert.deepEqual(mesh.geo.idx, original.geo.idx, name);
  }
  assert.equal(asset.meshes.heart, asset.classic.heart);
  assert.notEqual(asset.meshes.skull, asset.classic.skull);
  assert.equal(asset.shapes[2].face_skin, asset.classic.face_skin);
});

test('blinks close both lids and speech responds per player without altering physics or other heads', () => {
  const a = view(new Ape(asset, 2000)), mesh = a.parts.get(1).fur;
  const b = view(new Ape(asset, 2001), new Mesh(mesh.geometry));
  const rest = mesh.geometry.attributes.position.array.slice();
  const offsets = mesh.geometry.morphAttributes.position;
  const blink = offsets[mesh.morphTargetDictionary.blink].array;
  for (const sign of [-1, 1]) {
    assert.ok(blink.some((x, i) => i % 3 === 1 && rest[i-1] * sign > .02 && x < -.015));
  }
  assert.ok(offsets[mesh.morphTargetDictionary.jaw].array.some((x, i) => i % 3 === 1 && x < -.02));
  setMood(a, 0, 0);
  assert.ok(a.expression.wait >= 2 && a.expression.wait <= 6);
  a.expression.wait = .01;
  setMood(a, .09, .03);
  assert.equal(amount(mesh, 'blink'), 1);
  const soft = amount(mesh, 'jaw');
  assert.ok(soft > 0 && soft < .6);
  setMood(a, .12, .15);
  assert.equal(amount(mesh, 'blink'), 0);
  assert.ok(amount(mesh, 'jaw') > .9);
  assert.ok(b.parts.get(1).fur.morphTargetInfluences.every(v => v === 0));
  for (let i = 0; i < 24; i++) setMood(a, 1/60, .005);
  assert.equal(amount(mesh, 'jaw'), 0);
  assert.deepEqual(mesh.geometry.attributes.position.array, rest);
  assert.deepEqual(a.model.ops, []);
});

test('removing the face stops the expression, sewing restores it, dead NPCs keep their last reaction', () => {
  const model = new Ape(asset, 5);
  model.apply({ t: 'flap', b: 1, id: 8 });
  const detached = head(model, 8), a = view(model);
  setMood(a, .2, .15);
  assert.equal(a.parts.get(1).fur.morphTargetInfluences, undefined);
  assert.ok(detached.morphTargetInfluences.every(x => x === 0));
  model.apply({ t: 'merge', b: 1, id: 8 });
  const attached = head(model);
  setMood(view(model, attached), .1, .15);
  assert.ok(amount(attached, 'jaw') > .9);
  model.apply({ t: 'tear', j: 0 });
  const torn = head(model), dead = view(model, torn);
  setMood(dead, .1, .15, 'cry');
  assert.equal(amount(torn, 'cry'), 1);
  assert.equal(amount(torn, 'blink'), 0);
  assert.ok(amount(torn, 'jaw') < .2);
  setMood(dead, .05, .15);
  assert.equal(amount(torn, 'jaw'), 0);
});

test('the mouth uses the current local or incoming voice, with silence after mute, disconnect or headset removal', () => {
  const voice = new Voice({ net: { role: 'host', me: 0 }, sound: {}, where: () => null, changed() {}, key: o => o.id });
  const analyser = v => ({ getFloatTimeDomainData: data => data.fill(v) });
  Object.assign(voice, { was: true, mic: true, own: analyser(.125), at: Infinity });
  voice.calls.set(2, { live: true, ear: analyser(.0625), level: 0, c: { close() {} } });
  voice.tick(.016, false);
  assert.equal(voice.speech(0), .125);
  assert.equal(voice.speech(2), .0625);
  assert.equal(voice.speech(3), 0);
  voice.tick(.016, true);
  assert.equal(voice.speech(0), 0);
  voice.mute({ id: 2 }, true);
  assert.equal(voice.speech(2), 0);
  voice.tick(.016, false);
  voice.drop();
  assert.equal(voice.speech(0), 0);
});
