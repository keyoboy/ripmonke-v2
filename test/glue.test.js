import test from 'node:test'; import assert from 'node:assert/strict'; import { Vector3 as V3, Quaternion as Q4, Group } from '../vendor/three.module.js'; import { loadTestBodies } from './util.js'; import { Ape, SHAPES } from '../js/ape.js'; import { Glue, GLUE } from '../js/glue.js'; import { spot, cleanRank, parseBadges, RANKS } from '../js/badge.js'; import { readFileSync } from 'node:fs'; import { packBodies } from '../js/net.js';
const asset = loadTestBodies(), V = (...a) => new V3(...a);
const view = m => ({ model: m, parts: new Map([...m.bodies.values()].map(B => [B.id, { g: Object.assign(new Group(), {}), fresh: false }])) });
const put = v => { for (const [b, P] of v.parts) { P.g.position.set(...v.model.body(b).center); P.g.quaternion.identity(); } }, where = (v, b, r) => { const P = v.parts.get(b); return V(...r).sub(V(...v.model.body(b).center)).applyQuaternion(P.g.quaternion).add(P.g.position); };
test('what a hand holds is drawn at the hand, all of it, and is put back before the next frame', () => {
  const m = new Ape(asset, 1), v = view(m), views = new Map([[1, v]]), G = new Glue(), r = m.body(6).center, hand = { p: V(...r).add(V(.1, .05, 0)), q: new Q4() }; put(v); G.set(0, 1, { a: 1, b: 6, r, q: [0, 0, 0, 1] });
  let last = 9; for (let i = 0; i < 40; i++) { G.undo(); assert.ok(where(v, 0, m.body(0).center).distanceTo(V(...m.body(0).center)) < 1e-9); G.draw(1 / 72, views, (id, i) => (id === 0 && i === 1 ? hand : null)); const d = where(v, 6, r).distanceTo(hand.p); assert.ok(d <= last + 1e-9); last = d; } assert.ok(last < .002, 'at the hand ' + last);
  assert.ok(where(v, 0, m.body(0).center).distanceTo(V(...m.body(0).center).add(V(.1, .05, 0))) < .003, 'the whole ape comes along'); G.set(0, 1, null); for (let i = 0; i < 90; i++) { G.undo(); G.draw(1 / 72, views, () => null); } assert.equal(G.holds.size, 0); G.undo(); assert.ok(where(v, 6, r).distanceTo(V(...r)) < 1e-9);
});
test('two hands still stretch it, and what is stuck far away stays there', () => {
  const m = new Ape(asset, 1), v = view(m), views = new Map([[1, v]]), G = new Glue(), a = m.body(6).center, b = m.body(7).center; put(v); const H = [{ p: V(...a).add(V(.1, 0, 0)), q: new Q4() }, { p: V(...b).add(V(-.1, 0, 0)), q: new Q4() }]; G.set(0, 0, { a: 1, b: 6, r: a, q: [0, 0, 0, 1] }); G.set(0, 1, { a: 1, b: 7, r: b, q: [0, 0, 0, 1] });
  for (let i = 0; i < 40; i++) { G.undo(); G.draw(1 / 72, views, (id, i) => H[i]); } assert.ok(where(v, 6, a).distanceTo(H[0].p) < .004); assert.ok(where(v, 7, b).distanceTo(H[1].p) < .004); assert.ok(where(v, 0, m.body(0).center).distanceTo(V(...m.body(0).center)) < .03, 'the middle stays');
  H[0].p.x += GLUE.near.none; G.undo(); G.draw(1 / 72, views, (id, i) => H[i]); assert.ok(where(v, 6, a).distanceTo(V(...a)) < .01, 'too far');
});
test('four badges, and a flat place for them on the left of every chest', () => {
  assert.equal(RANKS.length, 4); for (const x of [-1, 5, 1.5, '2', null, NaN]) assert.equal(cleanRank(x), 0); assert.equal(cleanRank(4), 4);
  const b = readFileSync(new URL('../assets/badges.bin', import.meta.url)), L = parseBadges(JSON.parse(readFileSync(new URL('../assets/badges.json', import.meta.url))), b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); assert.equal(L.length, 4);
  for (const g of L) { g.computeBoundingBox(); const s = g.boundingBox.getSize(V()); assert.ok(Math.abs(s.x - .1) < .001 && Math.abs(s.y - .0427) < .001 && s.z < .007); assert.ok(Math.max(...g.index.array) < g.attributes.position.count); }
  for (let s = 0; s < SHAPES.length; s++) { const o = spot(asset.shapes?.[s] || asset.meshes, s); assert.ok(o.p.x > .04 && o.p.y > .28 && o.p.z > .05 && o.p.z < .4, SHAPES[s] + ' ' + o.p.toArray()); assert.ok(V(0, 0, 1).applyQuaternion(o.q).z > .6, SHAPES[s] + V(0, 0, 1).applyQuaternion(o.q).toArray()); }
});
