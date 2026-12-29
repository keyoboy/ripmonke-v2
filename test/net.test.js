import test from 'node:test'; import assert from 'node:assert';
import { Net, BanList, makeCode, cleanCode, packPose, readPose, packPoses, readPoses, packBodies, readBodies } from '../js/net.js';
const store = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
// in-memory stand-in for PeerJS
function fakePeers() { const reg = new Map(); class E { constructor() { this.h = {}; } on(k, f) { (this.h[k] ??= []).push(f); } emit(k, v) { (this.h[k] || []).forEach(f => f(v)); } }
  class C extends E { send(m) { if (!this.shut) setImmediate(() => this.other.emit('data', structuredClone(m))); } close() { if (this.shut) return; this.shut = this.other.shut = true; setImmediate(() => { this.emit('close'); this.other.emit('close'); }); } get open() { return !this.shut; } }
  return class P extends E { constructor(id) { super(); this.cs = []; if (typeof id === 'string') { this.id = id; reg.set(id, this); } setImmediate(() => this.emit('open')); } connect(id) { const a = new C(), b = new C(); a.other = b; b.other = a; this.cs.push(a); setImmediate(() => { const t = reg.get(id); if (!t) return this.emit('error', { type: 'peer-unavailable' }); t.cs.push(b); t.emit('connection', b); setImmediate(() => a.emit('open')); }); return a; } destroy() { reg.delete(this.id); this.cs.forEach(c => c.close()); } }; }
const wait = (n = 80) => new Promise(r => setTimeout(r, n));
const mk = (Peer, dev, hooks = {}, bans = new BanList(store())) => new Net({ state: () => ({ apes: [] }), ...hooks }, { name: dev.slice(0, 5), device: dev, bans, Peer });
test('codes are easy to read out', () => { for (let i = 0; i < 200; i++) assert.match(makeCode(), /^[A-HJKMNP-Z2-9]{5}$/); assert.equal(cleanCode(' ab-c 2z!'), 'ABC2Z'); });
test('host, join, pose, leave', async () => { const Peer = fakePeers(), seen = []; const h = mk(Peer, 'hosthost1', { pose: (id, p) => seen.push([id, p]) }); h.host(); await wait(); assert.equal(h.role, 'host'); const c = mk(Peer, 'friend001'); c.join(h.code); await wait(); assert.equal(c.role, 'client'); assert.equal(h.others().length, 1); assert.equal(c.everyone().length, 2);
  const o = { p: { x: 1, y: 1, z: 1 }, q: { x: 0, y: 0, z: 0, w: 1 } }; c.send({ t: 'pose', d: packPose(o, [o, o], { gripR: true }) }); await wait(); assert.ok(seen[0][1].gripR && !seen[0][1].gripL); let ended = 0; c.hooks.ended = () => ended++; h.leave(); await wait(); assert.equal(c.role, 'solo'); assert.equal(ended, 1); assert.match(c.message, /CLOSED/); });
test('wrong code explains itself', async () => { const c = mk(fakePeers(), 'friend001'); c.join('ZZZZZ'); await wait(); assert.equal(c.role, 'solo'); assert.match(c.message, /NO ROOM/); });
test('kick and ban: only the host, 1-5 days, expires', async () => { const Peer = fakePeers(); let t = 1e12; const bans = new BanList(store(), () => t), h = mk(Peer, 'hosthost1', {}, bans); h.host(); await wait(); const c = mk(Peer, 'friend001'); c.join(h.code); await wait(); assert.equal(c.kick(0, 'x', 1), false);
  assert.ok(h.kick(1, 'being <b>silly</b>', 0)); await wait(); assert.match(c.message, /KICKED: being bsillyb/); c.join(h.code); await wait(); assert.equal(c.role, 'client'); h.kick(h.others()[0].id, 'again', 99); await wait(); assert.match(c.message, /BANNED/); c.join(h.code); await wait(); assert.equal(c.role, 'solo'); assert.match(c.message, /BANNED FOR 5 DAYS/); t += 5 * 864e5 + 1; c.join(h.code); await wait(); assert.equal(c.role, 'client'); });
test('hostile messages are ignored', async () => { const Peer = fakePeers(), seen = []; const h = mk(Peer, 'hosthost1', { pose: (i, p) => seen.push(p), spawn: () => seen.push('s') }); h.host(); await wait(); const c = mk(Peer, 'friend001'); c.join(h.code); await wait(); for (const d of [null, 5, 'x', { t: 'pose', d: Array(22).fill(NaN) }, { t: 'pose', d: Array(22).fill(1e9) }, { t: 'pose', d: [1] }, { t: 'pose', d: Array(22).fill(0) }, { t: '__proto__' }, { t: 'op' }]) c.conn.send(d); await wait(); assert.equal(seen.length, 0); for (let i = 0; i < 500; i++) c.conn.send({ t: 'spawn' }); await wait(40); assert.equal(seen.length, 1); assert.equal(h.role, 'host'); });
test('room holds six', async () => { const Peer = fakePeers(), h = mk(Peer, 'hosthost1'); h.host(); await wait(); const cs = []; for (let i = 0; i < 6; i++) { const c = mk(Peer, 'friend00' + i); c.join(h.code); await wait(); cs.push(c); } assert.deepEqual(cs.map(c => c.role), ['client', 'client', 'client', 'client', 'client', 'solo']); assert.match(cs[5].message, /FULL/); });
test('body packets survive the trip', () => { const r = readBodies(packBodies([{ a: 3, b: 12, p: { x: -3.25, y: 1.5, z: 20 }, q: { x: 0, y: .6, z: 0, w: .8 } }])); assert.ok(r[0].p.every((v, i) => Math.abs(v - [-3.25, 1.5, 20][i]) < .006), r[0].p.join()); assert.ok(Math.abs(r[0].q[1] - .6) < 1e-3); assert.deepEqual(readBodies('junk'), []); });
test('silent friends are dropped, but not because the host itself was asleep', () => {
  const real = Date.now; let t = 1e6; Date.now = () => t; try {
    const left = [], n = new Net({ left: id => left.push(id) }, { name: 'A', device: 'x', bans: null, Peer: null }); n.role = 'host'; const add = (id, o) => n.peers.set(id, { id, heard: t, c: { send() {} }, gone() { n.peers.delete(id); left.push(id); }, ...o }); add(1); add(2);
    for (let i = 0; i < 6; i++) { t += 3000; n.peers.get(1).heard = t; n.beat(); } assert.deepEqual(left, []); t += 3000; n.peers.get(1).heard = t; n.beat(); assert.deepEqual(left, [2]);
    t += 60000; n.beat(); assert.deepEqual(left, [2], 'nobody dropped after waking up');
  } finally { Date.now = real; }
});
test('a lost connection attempt is tried again by itself', async () => {
  const Peer = fakePeers(), h = mk(Peer, 'hosthost1'); h.host(); await wait(); let n = 0;
  class Flaky extends Peer { connect(id) { return ++n === 1 ? { on() {}, close() {}, open: false } : super.connect(id); } }
  const c = mk(Flaky, 'friend001'); c.join(h.code); await wait(); assert.equal(c.role, 'busy'); await wait(3700); assert.equal(c.role, 'client'); assert.equal(n, 2); assert.equal(h.others().length, 1);
});
test('public lobby: the first one runs it, 20 fit, the next one gets a new lobby, clothes are seen', async () => {
  const Base = fakePeers(), up = new Set(); class Peer extends Base { constructor(id) { super(id); if (typeof id === 'string') up.add(id); } connect(id) { if (!up.has(id)) { setImmediate(() => this.emit('error', { type: 'peer-unavailable' })); return { on() {}, close() {}, open: false }; } return super.connect(id); } }
  const worn = [], all = []; for (let i = 0; i < 21; i++) { const n = mk(Peer, 'player' + String(i).padStart(3, '0'), i ? {} : { wear: (id, w) => worn.push([id, w]) }); n.worn = i; n.joinPublic(); await wait(60); all.push(n); }
  assert.equal(all[0].role, 'host'); assert.equal(all[0].everyone().length, 20); assert.deepEqual(all.slice(1, 20).map(n => n.role + n.room), Array(19).fill('client1')); assert.equal(all[20].role + all[20].room, 'host2'); assert.equal(all[5].roster.size, 20); assert.equal([...all[5].roster.values()].find(p => p.id === 7).worn, 7);
  await wait(300); all[3].wear(9); await wait(); assert.ok(worn.some(([id, w]) => id === 3 && w === 9)); all.forEach(n => n.leave());
});
test('a room can have whoever joins sign something, and does not wait forever', async () => {
  const Peer = fakePeers(), said = [], h = mk(Peer, 'hosthost1'); h.patience = 60; h.gate = async (card, ask) => { const s = await ask('n1'); said.push(s); return s === undefined ? null : { p: 'p1', n: card, m: 0 }; }; h.host(); await wait();
  const c = mk(Peer, 'friend001'); c.card = 'ANNA'; c.prove = async (n, room) => `${n} for ${room}`; c.join(h.code); await wait(); assert.equal(c.role, 'client'); assert.equal(said[0], 'n1 for ' + h.peer.id); assert.equal(h.others()[0].name, 'ANNA'); c.send({ t: 'card', card: 'ANNA2' }); await wait(); assert.equal(said.length, 2, 'a new card, too'); assert.equal([...h.peers.values()][0].card, 'ANNA2');
  const d = mk(Peer, 'friend002'); d.card = 'THIEF'; d.join(h.code); await wait(200); assert.equal(d.role, 'solo'); assert.match(d.message, /COULD NOT CONFIRM/); assert.equal(h.others().length, 1);
});
test('every new card counts, even when two come right after each other, and one that changed while joining is sent along', async () => {
  const Peer = fakePeers(), suited = [], seen = [], h = mk(Peer, 'hosthost1', { suited: id => suited.push(h.peers.get(id).suit) }); h.patience = 60; h.gate = async card => { seen.push(card); if (card === 'E') await wait(40); return { p: 'p1', n: 'ANNA', g: /G/.test(card) ? 1 : /T/.test(card) ? 2 : 0 }; }; h.host(); await wait();
  const c = mk(Peer, 'friend001'); c.card = 'A'; c.join(h.code); await wait(); const P = [...h.peers.values()][0]; assert.equal(P.suit, 0); c.send({ t: 'card', card: 'BG' }); c.send({ t: 'card', card: 'C' }); c.send({ t: 'card', card: 'DT' }); await wait(2300); assert.equal(P.card, 'DT'); assert.deepEqual(suited, [1, 2]); assert.deepEqual(seen, ['A', 'BG', 'DT'], 'only the newest one'); assert.equal(P.suit, 2);
  const d = mk(Peer, 'friend002'); d.card = 'E'; d.join(h.code); while (!seen.includes('E')) await wait(2); d.card = 'FG'; await wait(120); assert.ok([...h.peers.values()].some(p => p.card === 'FG' && p.suit === 1));
});
const still = { p: { x: 1, y: 1, z: 1 }, q: { x: 0, y: 0, z: 0, w: 1 } };
test('the camera in a hand and the MOD bar travel with the pose, in both kinds of packet', () => {
  for (const f of [{ cam: -1 }, { cam: 0 }, { cam: 1, flip: true, rec: true }, { cam: 0, flip: true, bar: true, spear: true, hurt: true }, { bar: true }]) { const a = packPose(still, [still, still], f); for (const d of [a, readPoses(packPoses([[3, a]]))[0][1]]) { const r = readPose(d); assert.deepEqual([r.cam, r.flip, r.rec, r.bar, r.spear, r.hurt], [f.cam ?? -1, !!f.flip, !!f.rec, !!f.bar, !!f.spear, !!f.hurt], JSON.stringify(f)); } }
  assert.equal(readPose([...packPose(still, [still, still], {})].map((x, i) => (i > 21 ? 0 : x))).cam, -1, 'nothing said, nothing held');
});
test('only moderators wear the MOD bar', async () => {
  const Peer = fakePeers(), seen = [], h = mk(Peer, 'hosthost1', { pose: (id, p) => seen.push(p) }); h.host(); await wait(); const c = mk(Peer, 'friend001'); c.join(h.code); await wait(); const P = h.peers.get(c.me), say = async () => { c.send({ t: 'pose', d: packPose(still, [still, still], { bar: true, cam: 1, spear: true }) }); await wait(); return [seen.at(-1).bar, readPose(P.pose).bar, seen.at(-1).cam, readPose(P.pose).spear]; };
  P.mod = false; assert.deepEqual(await say(), [false, false, 1, true]); P.mod = true; assert.deepEqual(await say(), [true, true, 1, true]); h.leave(); await wait();
});
test('somebody hit by lightning says so, but not over and over', async () => { const Peer = fakePeers(), hit = [], h = mk(Peer, 'hosthost1', { smitten: id => hit.push(id) }); h.host(); await wait(); const c = mk(Peer, 'friend001'); c.join(h.code); await wait(); for (let i = 0; i < 5; i++) c.send({ t: 'smitten' }); await wait(); assert.deepEqual(hit, [c.me]); h.peers.get(c.me).struck -= 4000; c.send({ t: 'smitten' }); await wait(); assert.equal(hit.length, 2); });
