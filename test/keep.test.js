import test from 'node:test'; import assert from 'node:assert';
import * as T from '../vendor/three.module.js';
import { Keep } from '../js/keep.js';
const keep = new Keep().start(); clearInterval(keep.timer); globalThis.createImageBitmap = async b => ({ ...b, close() {} });
/** A canvas that remembers what was painted on it, like the real one until the graphics restart. */
const canvas = () => { const c = { width: 64, height: 64, ink: 'paint', packed: 0, wait: false, addEventListener(n, f) { c.lost = f; }, toBlob(done) { c.packed++; const b = { ink: c.ink }; c.wait ? (c.done = () => done(b)) : done(b); }, getContext: () => x }, x = { away: 0, isContextLost: () => x.away-- > 0, save() {}, restore() {}, resetTransform() {}, drawImage(b) { c.ink = b.ink; } }; c.x = x; return c; };
const later = () => performance.now() + 2000, wipe = (...L) => { keep.gone(); for (const c of L) { c.ink = null; c.x.away = 2; c.lost(); } };

test('a painted texture is copied once it has been left alone for a while, and again after a change', () => {
  const c = canvas(), t = new T.CanvasTexture(c); keep.copy(performance.now()); assert.equal(c.packed, 0); keep.copy(later()); keep.copy(later()); assert.equal(c.packed, 1); t.needsUpdate = true; keep.copy(performance.now()); assert.equal(c.packed, 1); keep.copy(later()); assert.equal(c.packed, 2);
});
test('after the graphics restarted everything is painted again', async () => {
  const a = canvas(), t = new T.CanvasTexture(a), b = canvas(), u = new T.CanvasTexture(b); let own = 0; u.repaint = () => { own++; b.ink = 'own'; }; keep.copy(later()); keep.copy(later()); assert.equal(b.packed, 0); const v = t.version; wipe(a, b); assert.equal(await keep.back(), 0); assert.equal(a.ink, 'paint'); assert.equal(t.version, v + 1); assert.deepEqual([own, b.ink], [1, 'own']);
  const n = a.packed; keep.copy(later()); assert.equal(a.packed, n, 'the same picture is not copied twice');
});
test('what the game painted in the meantime stays', async () => { const c = canvas(), t = new T.CanvasTexture(c); keep.copy(later()); wipe(c); await new Promise(r => setTimeout(r, 5)); c.ink = 'newer'; t.needsUpdate = true; await keep.back(); assert.equal(c.ink, 'newer'); keep.copy(later()); });
test('it says when there was no copy yet, and never copies a blank canvas', async () => { const c = canvas(), t = new T.CanvasTexture(c); wipe(c); keep.copy(later()); assert.equal(c.packed, 0); assert.equal(await keep.back(), 1); assert.ok(t); c.ink = 'x'; t.needsUpdate = true; keep.copy(later()); assert.equal(c.packed, 1); });
test('three at a time, and a copy that is still being packed when it happens counts for nothing', async () => {
  const L = Array.from({ length: 5 }, canvas), K = L.map(c => { c.wait = true; return new T.CanvasTexture(c); }); for (let i = 0; i < 9; i++) keep.copy(later()); assert.equal(L.reduce((n, c) => n + c.packed, 0), 3); assert.equal(keep.busy, 3); wipe(...L); for (const c of L) c.done?.(); assert.equal(keep.busy, 0); assert.equal(await keep.back(), 5); assert.equal(K.length, 5);
});
test('when only the game lost the graphics card, nothing is painted again', async () => { const c = canvas(), t = new T.CanvasTexture(c), u = new T.CanvasTexture(canvas()); let own = 0; u.repaint = () => { own++; }; const v = t.version; keep.gone(); assert.equal(await keep.back(), 0); assert.deepEqual([t.version, own], [v, 0]); });
