import test from 'node:test'; import assert from 'node:assert';
import { Patience } from '../js/patience.js';
const DONE = 0x91B1, LINK = 0x8B82;
/** A graphics card that needs a while for every program, and a renderer that uses them the way three.js does. */
const world = (parallel = true) => {
  const w = { ready: new Set(), waited: 0, drawn: [], shadows: 0, lost: false, on: {} }, gl = { getExtension: () => (parallel ? {} : null), createProgram: () => ({}), linkProgram() {}, getProgramInfoLog(p) { if (!w.ready.has(p)) w.waited++; return ''; }, getProgramParameter(p, k) { if (k === DONE) return w.ready.has(p); if (!w.ready.has(p)) w.waited++; return true; }, isContextLost: () => w.lost };
  const r = { shadowMap: { needsUpdate: false }, getContext: () => gl, domElement: { addEventListener: (n, f) => { w.on[n] = f; } }, renderBufferDirect(camera, scene, geo, m) { if (!m.program) { const p = gl.createProgram(); gl.linkProgram(p); m.program = p; } if (!m.used) { gl.getProgramInfoLog(m.program); gl.getProgramParameter(m.program, LINK); m.used = true; } w.drawn.push(m.name); }, render(list, camera) { if (r.shadowMap.needsUpdate) { r.shadowMap.needsUpdate = false; w.shadows++; for (const m of list) if (m.shadow) r.renderBufferDirect(camera, null, null, m.shadow); } for (const m of list) r.renderBufferDirect(camera, {}, null, m); } };
  const P = new Patience(r); return { w, gl, r, P, draw: L => { w.drawn.length = 0; r.render(L, {}); return w.drawn.join(); } };
};
const mats = n => Array.from({ length: n }, (_, i) => ({ name: 'abcdefghij'[i] }));

test('nobody waits: what is not ready is left out, and comes when it is', () => {
  const { w, P, draw } = world(), L = mats(2); assert.equal(draw(L), ''); assert.equal(P.made, 2); assert.equal(draw(L), ''); w.ready.add(L[1].program); assert.equal(draw(L), 'b'); assert.equal(P.calm, false); w.ready.add(L[0].program); assert.equal(draw(L), 'a,b'); draw(L); draw(L); assert.equal(P.calm, true); assert.equal(w.waited, 0); assert.equal(P.open.size, 0);
});
test('only a few new ones in one picture, and only a few first uses', () => {
  const { w, P, draw } = world(), L = mats(8); draw(L); assert.equal(P.made, 3); draw(L); assert.equal(P.made, 6); draw(L); assert.equal(P.made, 8); for (const m of L) w.ready.add(m.program); assert.equal(draw(L), 'a,b,c'); assert.equal(draw(L), 'a,b,c,d,e,f'); assert.equal(draw(L), 'a,b,c,d,e,f,g,h'); assert.equal(w.waited, 0);
});
test('shadows that were left out are drawn again', () => {
  const { w, r, draw } = world(), L = mats(1); L[0].shadow = { name: 'dark' }; r.shadowMap.needsUpdate = true; draw(L); assert.equal(r.shadowMap.needsUpdate, true); w.ready.add(L[0].program).add(L[0].shadow.program); assert.equal(draw(L), 'dark,a'); assert.equal(r.shadowMap.needsUpdate, false); draw(L); assert.equal(w.shadows, 2);
});
test('outside of a picture it answers like always, and real errors still come through', () => {
  const { w, gl, r } = world(), p = gl.createProgram(); gl.linkProgram(p); gl.getProgramParameter(p, LINK); assert.equal(w.waited, 1); assert.throws(() => r.renderBufferDirect({}, {}, null, null), TypeError);
});
test('when the graphics restart it starts again', async () => {
  const { w, P, draw } = world(), L = mats(1); draw(L); w.lost = true; w.on.webglcontextlost(); draw([]); draw([]); draw([]); assert.equal(P.calm, false); w.lost = false; L[0].program = null; draw(L); assert.equal(P.made, 1); w.ready.add(L[0].program); for (let i = 0; i < 4; i++) draw(L); assert.equal(await P.settle(100), true);
});
test('settle says how far it is, and gives up in the end', async () => { const { P, draw } = world(), L = mats(2), said = []; draw(L); assert.equal(await P.settle(150, (n, of) => said.push([n, of])), false); assert.deepEqual(said, [[0, 2]]); });
test('a browser that cannot tell is asked like before', () => { const { w, P, draw } = world(false), L = mats(5); assert.equal(draw(L), 'a,b,c,d,e'); assert.equal(P.calm, true); assert.ok(w.waited > 0); });
