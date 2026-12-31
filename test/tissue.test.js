import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTestApe } from './util.js';
import { Ape } from '../js/ape.js';
import { tagged } from '../js/apeview.js';
import { MADE } from '../js/meat.js';
import { tissueTexture } from '../js/tissue.js';

test('one shared tissue texture has four distinct detail channels', () => {
  const atlas = tissueTexture(), { data, width, height } = atlas.image;
  assert.equal(tissueTexture(), atlas);
  assert.equal(data.length, width * height * 4);
  const channels = Array.from({ length: 4 }, (_, k) => data.filter((_, i) => i % 4 === k));
  for (const [i, ch] of channels.entries()) {
    assert.ok(new Set(ch).size > 8);
    for (const other of channels.slice(i + 1)) assert.notDeepEqual(ch, other);
  }
});

test('organ vessels are render-only and do not bridge a cut or change the original mesh', () => {
  const ape = new Ape(loadTestApe(), 1);
  for (const [b, name, mat] of [[0,'heart',MADE.heart], [0,'lungL',MADE.lung], [0,'liver',MADE.liver], [1,'brain',MADE.brain]]) {
    const B = ape.body(b), m = B.meshes.find(m => m.name === name), n = m.geo.pos.length;
    const g = tagged(m, B);
    assert.equal(g.uv[1], mat);
    assert.ok(g.pos.length > n, name);
    assert.ok(g.pos.every(Number.isFinite) && g.nor.every(Number.isFinite));
    assert.equal(g.uv.at(-1), MADE.vessel);
    assert.equal(tagged(m, { ...B, flags: { sliced: true } }).pos.length, n);
    assert.equal(m.geo.pos.length, n);
  }
});
