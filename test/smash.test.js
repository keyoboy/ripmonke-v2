import test from 'node:test'; import assert from 'node:assert'; import { Vector3, Quaternion } from '../vendor/three.module.js';
import { loadTestApe } from './util.js'; import { Ape } from '../js/ape.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim } from '../js/apesim.js'; import { Hands } from '../js/interact.js';
import { Hunt, PICK, HEAD } from '../js/hunt.js'; import { Round } from '../js/rounds.js'; import { AREA } from '../js/areas.js'; import { packPose, readPose, packPoses, readPoses } from '../js/net.js'; import { thrifty, Voice } from '../js/voice.js';
const asset = loadTestApe(), V = (x, y, z) => new Vector3(x, y, z), dt = 1 / 72, names = B => B.meshes.map(m => m.name);
test('a smashed head flies apart, only the neck stays, and everyone gets the same pieces', () => {
  const run = () => { const a = new Ape(asset, 3), r = a.apply({ t: 'smash', b: 1, id: a.next }); return [a, r]; }, [a, r] = run(), [b] = run();
  assert.ok(r && !a.alive); assert.ok(a.connected(0).has(1)); for (const n of ['skull', 'brain', 'eyeL', 'jaw']) assert.ok(!names(a.body(1)).includes(n), n); assert.ok(names(a.body(1)).includes('neck') && names(a.body(1)).includes('stump'));
  assert.equal(r.added.length, 8); for (const N of r.added) assert.ok(N.gib && N.center.every(Number.isFinite)); for (const N of r.added.slice(4)) assert.ok(N.meshes.some(m => m.fur) && N.meshes.some(m => m.name.startsWith('skull')), 'skin and bone');
  const top = Math.max(...a.body(1).meshes.filter(m => m.kind === 'skin').map(m => { let y = -9; for (let i = 1; i < m.geo.pos.length; i += 3) y = Math.max(y, m.geo.pos[i]); return y; })); assert.ok(top < .39, String(top));
  for (const B of a.bodies.values()) assert.ok(!names(B).some(n => n.startsWith('face_')), 'no face left');
  assert.deepEqual([...a.bodies.values()].map(B => [B.id, names(B)]), [...b.bodies.values()].map(B => [B.id, names(B)])); assert.equal(a.apply({ t: 'smash', b: 1, id: a.next }), null, 'once'); assert.equal(new Ape(asset, 1).apply({ t: 'smash', b: 0, id: 8 }), null, 'heads only');
});
test('smashing works after other injuries, and the neck can still be torn and sewn', () => {
  for (const before of [[{ t: 'flap', b: 1, id: 8 }], [{ t: 'flap', b: 1, id: 8 }, { t: 'item', b: 1, name: 'skullcap', id: 9 }, { t: 'item', b: 1, name: 'brain', id: 10 }], [{ t: 'slice', b: 1, n: [0, 1, 0], d: .5, id: 8 }], [{ t: 'slice', b: 1, n: [1, 0, 0], d: .01, id: 8 }], [{ t: 'tear', j: 0 }]]) {
    const a = new Ape(asset, 2); for (const o of before) assert.ok(a.apply(o), JSON.stringify(o)); const r = a.apply({ t: 'smash', b: 1, id: a.next }); assert.ok(r, JSON.stringify(before)); for (const B of a.bodies.values()) { assert.ok(B.meshes.length); for (const m of B.meshes) assert.ok(m.geo.pos.every(Number.isFinite)); }
    if (a.joints[0].state < 2) assert.ok(a.apply({ t: 'tear', j: 0 })); if (a.body(1)) { assert.ok(a.apply({ t: 'join', j: 0 })); assert.ok(!names(a.body(1)).includes('skull')); }
  }
});
async function fight(smash) {
  const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [20, 1, 20]); const sim = new ApeSim(phys, asset), fx = []; sim.onfx = f => fx.push(f); sim.still = true; const H = new Hands(sim), hs = H.add(0), a = sim.spawn(V(0, .5, 0), 0), inp = { smash, power: false, hands: [0, 1].map(i => ({ p: V(i ? 1 : -1, 1, 1), q: new Quaternion(), grip: false })) };
  const run = (n, f) => { for (let i = 0; i < n; i++) { f?.(i / n); H.update(hs, inp, dt); sim.step(dt); } }; run(40); const h = a.rb.get(1).translation(); inp.hands[1].p.set(h.x, h.y, h.z + .6); H.jumped(hs); run(12); run(12, k => { inp.hands[1].p.set(h.x, h.y, h.z + .6 - .6 * k); }); run(60); return { a, fx, sim };
}
test('the switch makes one punch burst a head; without it the head stays on', async () => {
  const on = await fight(true); assert.ok(on.a.model.body(1)?.flags.smashed); assert.ok(!on.a.model.alive); assert.equal(on.fx.filter(f => f.k === 'smash').length, 1); for (const [, rb] of on.a.rb) assert.ok(Number.isFinite(rb.translation().y) && rb.translation().y > -1);
  const off = await fight(false); assert.ok(off.fx.some(f => f.k === 'punch')); assert.ok(!off.a.model.body(1).flags.smashed);
});
test('brushing an arm on the way does not save the head', async () => {
  const phys = await makeWorld(), sim = new ApeSim(phys, asset), H = new Hands(sim), [, h] = H.add(0), a = sim.spawn(V(0, .5, 0), 0); phys.step(dt); const c = a.rb.get(1).translation(); h.cool = .2; h.last = V(c.x, c.y, c.z + .2); h.p = V(c.x, c.y, c.z + .1); h.vel = V(0, 0, -6); H.punch(h, false, false); assert.ok(!a.model.body(1).flags.smashed); H.punch(h, false, true); assert.ok(a.model.body(1).flags.smashed);
});
const wide = { wall: () => false, spawns: [] };
test('the monster smashes whoever it catches, and a swung fist reaches further than a touch', () => {
  const got = [], out = [], fists = [], poses = new Map(), y = AREA.monster + 1, put = (id, x) => poses.set(id, { head: { p: V(x, y, 0) }, hands: [{ p: V(x, y - .4, 0) }, { p: V(x, y - .4, 0) }] });
  const r = new Hunt({ plan: wide, emit: m => m.t === 'out' && out.push(m.id), pose: id => poses.get(id), name: String, fists: () => fists, smash: (id, d, by) => got.push([id, by, d.length()]) }), run = t => { for (let k = 0; k < t * 36; k++) r.step(1 / 36); };
  for (const i of [0, 1, 2]) { r.enter(i); put(i, i * 9); } r.press(0); run(PICK + HEAD + .2); const [a, b] = r.prey(), x = poses.get(a).head.p.x; put(r.who, x + 1); const f = { player: r.who, p: V(x + .45, y, 0), last: V(x + .6, y, 0), vel: V(0, 0, 0) }; fists.push(f); run(.2); assert.equal(got.length, 0, 'a still hand at .45 m');
  f.vel.set(-5, 0, 0); run(.1); assert.equal(got.length, 1); assert.equal(got[0][0], a); assert.equal(got[0][1], r.who); assert.ok(Math.abs(got[0][2] - 1) < 1e-6); assert.deepEqual(out, [a]); fists.length = 0; put(r.who, poses.get(b).head.p.x + .2); run(.2); assert.equal(got.length, 1, 'time to pick them up instead'); run(.2); assert.equal(got.length, 2);
});
test('head smash fist knocks players out in the acid mode', () => {
  for (const smash of [true, false]) { const got = [], out = [], y = AREA.acid + 30, poses = new Map([0, 1].map(i => [i, { head: { p: V(i, y, 0) }, hands: [] }])), fists = []; const r = new Round('acid', { emit: m => m.t === 'out' && out.push(m.id), pose: id => poses.get(id), name: String, fists: () => fists, mods: () => ({ smash }), smash: id => got.push(id) }); r.enter(0); r.enter(1); while (r.ph !== 'play') r.step(1 / 36); fists.push({ player: 0, p: V(.85, y, 0), last: V(.7, y, 0), vel: V(5, 0, 0) }); r.step(1 / 36); assert.deepEqual(got, smash ? [1] : []); assert.deepEqual(out, smash ? [1] : []); }
});
test('the switch travels with the pose', () => { const o = { p: V(1, 1, 1), q: new Quaternion() }, d = packPose(o, [o, o], { smash: true, thumbR: true }); assert.ok(readPose(d).smash && readPose(d).thumbR && !readPose(d).gripL); assert.ok(readPose(readPoses(packPoses([[4, d]]))[0][1]).smash); });

// ---- voices
function line(me, list, o = {}) {
  const made = [], peer = { call: at => { const c = call(at); made.push(c); return c; } }, node = () => ({ gain: {}, connect() {}, disconnect() {}, fftSize: 0, getFloatTimeDomainData: b => b.fill(0) }), where = new Map(list.map(p => [p.id, V(p.x || 0, 0, 0)]));
  const net = { me, role: 'client', peer, everyone: () => list }, g = { net, sound: { c: { currentTime: 0, destination: {}, createMediaStreamDestination: () => ({ stream: {} }), createGain: node, createAnalyser: node } }, say() {}, hint: () => '', where: id => where.get(id) || null, key: p => p.name, me: () => V(0, 0, 0), changed() {}, ...o }; return { v: new Voice(g), made, where, net };
}
const call = peer => ({ peer, type: 'media', h: {}, on(k, f) { this.h[k] = f; }, close() { this.shut = true; }, answer() { this.said = true; } }), who = (id, x = 0) => ({ id, name: 'P' + id, peer: 'peer' + id, x });
test('voices: one call per pair, only nearby, hung up when somebody leaves or is muted', () => {
  const list = [who(0), who(1), who(2), who(3, 60), { id: 4, name: 'P4', peer: '' }], { v, made, where } = line(1, list); v.tick(.01); assert.deepEqual(made.map(c => c.peer), ['peer2'], 'host calls us, 3 is far away');
  v.mute(list[2], true); assert.ok(made[0].shut); v.at = 0; v.tick(.01); assert.equal(made.length, 1); v.mute(list[2], false); v.at = 0; v.tick(.01); assert.equal(made.length, 2); list.splice(2, 1); v.at = 0; v.tick(.01); assert.ok(made[1].shut); assert.equal(v.calls.size, 0);
  where.set(3, V(5, 0, 0)); v.at = 0; v.tick(.01); assert.equal(made.at(-1).peer, 'peer3'); v.setHear(false); assert.ok(made.at(-1).shut);
});
test('voices: strangers, muted and far players do not get through', () => {
  const list = [who(0), who(1), who(2, 90), who(5)], { v, net } = line(5, list); const ring = p => { const c = call(p); v.ring(c); return c; }; assert.ok(ring('peer0').said); assert.ok(ring('nobody').shut); assert.ok(ring('peer2').shut); v.mute(list[1], true); const c = ring('peer1'); assert.ok(c.shut && !c.said); net.role = 'solo'; assert.ok(ring('peer0').shut); v.tick(.01); assert.equal(v.calls.size, 0);
});
test('speech is asked for in few bits', () => { const s = thrifty('a=rtpmap:111 opus/48000/2\r\na=fmtp:111 minptime=10;useinbandfec=1\r\na=fmtp:63 111/111\r\n'); assert.match(s, /fmtp:111 minptime=10;useinbandfec=1;usedtx=1;maxaveragebitrate=28000;stereo=0\r\n/); assert.match(s, /fmtp:63 111\/111\r\n/); });
