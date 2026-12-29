import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Quaternion, Scene } from '../vendor/three.module.js'; import { Locomotion, FLY } from '../js/locomotion.js'; import { makeWorld } from '../js/physics.js'; import { AREA, areaAt } from '../js/areas.js'; import { packPose, readPose, packPoses, readPoses } from '../js/net.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), UP = V(0, 1, 0), dt = 1 / 72, H = V(0, 1.5, 0), rest = [V(-.2, 1.3, -.3), V(.2, 1.3, -.3)];
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 10, actualBoundingBoxAscent: 70 }) : k === 'createImageData' || k === 'getImageData' ? (w, h) => ({ data: new Uint8ClampedArray(4 * (w || 1) * (h || 1)) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => (o[k] = v, true) });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx, width: 0, height: 0 }), fonts: { load: async () => [], ready: Promise.resolve() } }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { buildParkour, LEVELS, standing } = await import('../js/parkour.js');
test('places do not overlap', () => { for (const [k, y] of Object.entries(AREA)) assert.equal(areaAt(y + 1), k); assert.equal(areaAt(1), 'forest'); for (const L of LEVELS) for (const o of L) for (const d of [-9, 3]) assert.equal(areaAt(AREA.parkour + o.y + d), 'parkour'); });
test('every level can be finished by somebody who only walks and jumps', async () => {
  const w = await makeWorld(), P = buildParkour(new Scene(), w), O = AREA.parkour; w.step(dt);
  for (let l = 0; l < 3; l++) {
    const L = LEVELS[l], loco = new Locomotion(w.cast), said = []; loco.handsSolid = false; const head = () => H.clone().add(loco.offset), goto = s => loco.teleport(s.p, H); const api = { goto, leave() {}, say: t => said.push(t), sound: { play() {} } };
    goto(P.spawn()); const gate = P.portals['l' + (l + 1)]; P.play(dt, gate.g.localToWorld(V(0, 1, 0)), api); assert.equal(P.run.level, l); let i = 0, jumped = 0;
    for (let n = 0; n < 72 * 90 && !P.run.done; n++) {
      const p = head(), on = standing(l, p); if (loco.grounded && on >= 0) i = on; const A = L[i], B = L[Math.min(i + 1, L.length - 1)], along = loco.grounded && A.d > 1 && A.w < .5 && p.z > A.z - A.d + .2, d = along ? V(A.x - p.x, 0, Math.min(-.3, A.z - A.d - p.z)) : V(B.x - p.x, 0, B.z - p.z), edge = { x: Math.max(0, Math.abs(p.x - B.x) - B.w), z: Math.max(0, Math.abs(p.z - B.z) - B.d) }, gap = Math.hypot(edge.x, edge.z);
      const ahead = d.clone().normalize().multiplyScalar(.16), off = Math.abs(p.x + ahead.x - A.x) > A.w || Math.abs(p.z + ahead.z - A.z) > A.d; if (loco.grounded && off && n - jumped > 20) { loco.vel.y = 4.6; jumped = n; }
      const air = !loco.grounded, want = d.length() < .1 ? V() : d.normalize().multiplyScalar(air ? Math.min(5, Math.max(1, Math.hypot(B.x - p.x, B.z - p.z) * 4)) : 3), k = 1 - Math.exp(-dt * (air ? 5 : 12)); loco.vel.x += (want.x - loco.vel.x) * k; loco.vel.z += (want.z - loco.vel.z) * k; loco.update(dt, H, rest); P.play(dt, head(), api);
    }
    assert.ok(P.run.done, `level ${l + 1}: stuck at ${i} ${JSON.stringify(L[i])} falls ${P.run.falls}`); assert.ok(P.run.falls < 4, `level ${l + 1} falls ${P.run.falls}`); assert.ok(said.some(t => /CHECKPOINT/.test(t)) && said.some(t => /DONE/.test(t))); console.log('level', l + 1, P.run.t.toFixed(1), 's, falls', P.run.falls);
  }
});
test('falling puts you back at the last flag', async () => { const w = await makeWorld(), P = buildParkour(new Scene(), w); let at = null; const api = { goto: s => { at = s; }, leave() {}, say() {}, sound: { play() {} } }; P.play(dt, P.portals.l2.g.localToWorld(V(0, 1, 0)), api); const f = LEVELS[1][6]; P.play(dt, V(f.x, AREA.parkour + f.y + .5, f.z), api); at = null; P.play(dt, V(f.x, AREA.parkour + f.y - 12, f.z), api); assert.ok(at.p.distanceTo(V(f.x, AREA.parkour + f.y + 1, f.z)) < .3); assert.equal(P.run.falls, 1); });
async function flyer() { const w = await makeWorld(); w.addBox(V(0, -1, 0), [50, 1, 50]); w.step(dt); const l = new Locomotion(w.cast); l.teleport(V(0, 1, 0), H); const go = (n, x, y, f) => { for (let i = 0; i < n; i++) { l.flip(dt, x, y, H, 0); l.update(dt, H.clone().applyQuaternion(l.tilt), rest.map(h => h.clone().applyQuaternion(l.tilt))); f?.(i); } }, up = () => UP.clone().applyQuaternion(l.tilt).y; return { l, go, up }; }
test('the stick rolls you over in the air, around your head, and you land upright', async () => {
  const { l, go, up } = await flyer(); go(150, 1, 1); assert.ok(up() > .999, 'never on the ground'); assert.ok(l.grounded); l.vel.set(0, 6.5, 0); l.grounded = false; let low = 1; const head = () => H.clone().applyQuaternion(l.tilt).add(l.offset); go(80, 0, 1, i => { low = Math.min(low, up()); if (i === 30) assert.ok(Math.hypot(head().x, head().z) < .05, 'the head goes straight up'); }); assert.ok(low < -.9, 'upside down ' + low);
  go(200, 0, 0); assert.ok(l.air < .05 && up() > .999, 'upright ' + up()); assert.ok(head().y > .3 && head().y < .6 && l.vel.length() < .5, 'stands ' + head().y); assert.ok(FLY > 0);
  l.vel.set(0, 6.5, 0); l.grounded = false; go(40, 1, 0); assert.ok(up() < .7); const r = V(1, 0, 0).applyQuaternion(l.tilt); assert.ok(r.y < 0 || up() < 0, 'to the right'); l.teleport(V(0, 1, 0), H); assert.ok(up() > .999);
});
test('spear, hurt and the roll go to the others', () => {
  const q = new Quaternion().setFromAxisAngle(V(.6, 0, .8), 2.5), o = p => ({ p, q: new Quaternion() }), f = { spear: true, hurt: true, gripL: true, tilt: q.clone().set(-q.x, -q.y, -q.z, -q.w) }, a = packPose(o(V(1, 250, 2)), [o(V(1, 250, 2)), o(V(1.2, 250, 2))], f); assert.equal(a.length, 28);
  for (const b of [a, readPoses(packPoses([[3, a]]))[0][1]]) { const r = readPose(b); assert.ok(r.spear && r.hurt && r.gripL && !r.blades); assert.ok(new Quaternion(...r.tilt).angleTo(q) < .01); assert.ok(Math.abs(r.head.p[1] - 250) < .01); } const bad = a.slice(); bad[23] = 5; assert.deepEqual(readPose(bad).tilt, [0, 0, 0, 1]);
});
