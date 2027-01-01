import test from 'node:test'; import assert from 'node:assert'; import { Vector3 } from '../vendor/three.module.js';
import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim } from '../js/apesim.js'; import { Wallet, ITEMS, GIFT, MOST } from '../js/wallet.js'; import { Net } from '../js/net.js';
const V = (x, y, z) => new Vector3(x, y, z);
test('coin gifts: sane amounts only, and endless coins last until taken away', () => {
  const m = {}, s = { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; let w = new Wallet(s); for (const n of [0, -5, 1.5, NaN, Infinity, '9', null, GIFT + 1]) assert.equal(w.gift({ n }), ''); assert.equal(w.gift(), ''); assert.equal(w.coins, 0);
  assert.equal(w.gift({ n: 1000 }), '+1,000 COINS'); w.gift({ inf: true }); w = new Wallet(s); assert.equal(w.purse, '∞'); assert.ok(ITEMS.every((o, i) => w.buy(i) === !o.feat)); assert.equal(w.coins, 1000); w.gift({ inf: false }); assert.equal(new Wallet(s).purse, '1000'); w.coins = MOST; w.gift({ n: 5 }); assert.equal(w.coins, MOST);
  m['rm2-wallet'] = '{"coins":5,"endless":"yes"}'; assert.equal(new Wallet(s).endless, false);
});
test('apes without AI stay put and stand, next to a player too, and wake up again', async () => {
  const ph = await makeWorld(); ph.addBox(V(0, -1, 0), [60, 1, 60]); const s = new ApeSim(ph, loadTestApe()), a = s.spawn(V(0, .55, 0), 0, undefined, 5); assert.equal(a.model.color, 5); s.players = () => [V(.8, .7, .8)];
  const at = () => a.rb.get(0).translation(), run = t => { for (let i = 0; i < t * 72; i++) s.step(1 / 72); }; s.still = true; a.walk = 1; run(2); const p = { ...at() }; a.fear = 6; run(12); assert.ok(Math.hypot(at().x - p.x, at().z - p.z) < .15, 'stays'); assert.ok(a.standing && a.model.alive);
  s.still = false; a.fear = 6; run(3); assert.ok(Math.hypot(at().x - p.x, at().z - p.z) > .5, 'runs away');
});
test('orders from players the server does not call moderators are refused', async () => {
  const got = [], n = new Net({ state: () => ({}), admin: (id, m) => got.push(m.do) }, { name: 'H', device: 'x', bans: { check: () => null }, Peer: null }); n.role = 'host'; n.gate = async c => ({ p: c, n: c, m: c === 'mod' ? 1 : 0 });
  for (const card of ['mod', 'fan']) { const sent = []; let hear; const c = { open: true, send: m => sent.push(m.t), close() {}, on: (k, f) => { if (k === 'data') hear = f; } }; n.accept(c); await hear({ t: 'hello', v: (await import('../js/net.js')).PROTO, name: card, dev: 'device-' + card, card }); await hear({ t: 'admin', do: card, mod: true }); assert.equal(sent.includes('no'), card === 'fan'); }
  assert.deepEqual(got, ['mod']);
});
test('a player who is let in later shows a new card, and rights can be taken back', async () => {
  const got = [], down = [], n = new Net({ state: () => ({}), admin: (id, m) => got.push(m.do), demoted: id => down.push(id) }, { name: 'H', device: 'x', bans: { check: () => null }, Peer: null }); n.role = 'host'; n.gate = async c => (/^[ab]\d$/.test(c) ? { p: c[0], n: c, m: +c[1] } : null);
  let hear; const sent = [], c = { open: true, send: m => sent.push(m.t), close() {}, on: (k, f) => { if (k === 'data') hear = f; } }; n.accept(c); await hear({ t: 'hello', v: (await import('../js/net.js')).PROTO, name: 'A', dev: 'device-aaa', card: 'a0' }); const P = [...n.peers.values()][0], go = async card => { P.carded = 0; P.ruled = 0; await hear({ t: 'card', card }); await hear({ t: 'admin', do: card }); };
  for (const x of ['a0', 'b1', 'fake', 5, 'a1']) await go(x); assert.deepEqual(got, ['a1'], 'only their own card counts'); assert.equal(P.card, 'a1'); n.demote(['b']); assert.ok(P.mod); n.demote(['a']); assert.equal(P.mod, false); assert.deepEqual(down, [P.id]); await go('a1'); assert.ok(P.mod); await go('a0'); assert.deepEqual(got, ['a1', 'a1']); assert.deepEqual(down, [P.id, P.id]);
});
