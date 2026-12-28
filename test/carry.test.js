import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Quaternion } from '../vendor/three.module.js'; import { loadTestApe } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim, SELF, v } from '../js/apesim.js'; import { Hands } from '../js/interact.js'; import { Carry, CARRY, toss } from '../js/carry.js'; import { Locomotion } from '../js/locomotion.js';
import { Hunt, PICK, HEAD } from '../js/hunt.js'; import { AREA } from '../js/areas.js'; import { packPose, readPose, packPoses, readPoses } from '../js/net.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), asset = loadTestApe(), dt = 1 / 72, Q = () => new Quaternion(), UP = V(0, 1, 0);
let seed = 0; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Players who stand still in a row, two metres apart. The bodies go wherever their heads are carried. */
async function room(n = 2) {
  seed = 7; const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [60, 1, 60]); const sim = new ApeSim(phys, asset), P = [], news = [], fx = []; sim.onfx = f => fx.push(f);
  const carry = new Carry({ pose: id => P[id], tell: m => news.push(m), free: (a, b) => { const d = b.clone().sub(a), c = phys.cast(a, d, .1); return c ? a.clone().addScaledVector(d, c.t * .97) : b; } }), H = new Hands(sim, carry);
  for (let id = 0; id < n; id++) { const a = sim.addSelf(id), base = V(id * 2, .01, 0), eye = V(...a.model.body(1).center); P.push({ base, eye, head: { p: base.clone().add(eye) }, hands: [0, 1].map(i => ({ p: base.clone().add(V(i ? .3 : -.3, .3, .5)), q: Q(), grip: false })), hs: H.add(id), o: {} }); }
  const run = (n, f) => { for (let i = 1; i <= n; i++) { f?.(i / n); P.forEach((p, id) => { const c = carry.of(id), at = c && carry.spot(c, dt), a = sim.selves.get(SELF + id); if (at) { p.base.copy(at).sub(p.eye); p.head.p.copy(at); } if (!a.limp) sim.drive(a, B => ({ p: V(...B.center).add(p.base), q: Q() })); }); for (const p of P) H.update(p.hs, { hands: p.hands, ...p.o }, dt); sim.step(dt); } };
  const gap = (id, h) => Math.min(...[...sim.selves.get(SELF + id).rb.values()].map(rb => v(rb.collider(0).projectPoint(h.p, true).point).distanceTo(h.p))); // from a hand to that player's body
  /** Hand i of player 0 goes to the chest of player `id` from the front and closes. */
  const take = (id = 1, i = 0) => { const h = P[0].hands[i], c = v(sim.selves.get(SELF + id).rb.get(0).translation()); h.p.set(c.x - .05, c.y + .05, c.z + .26); run(4); h.grip = true; run(12); return h; };
  run(5); return { phys, sim, carry, H, P, news, fx, run, gap, take, walk: d => { P[0].head.p.add(d); for (const h of P[0].hands) h.p.add(d); } };
}
const MOD = { take: CARRY.reach, mod: true }, BEAST = { take: CARRY.claw, light: true };

test('a player is picked up, hangs in that hand, goes along and flies off when it lets go', async () => {
  for (const o of [MOD, BEAST]) {
    const s = await room(), h = (Object.assign(s.P[0].o, o), s.take()), c = s.carry.of(1); assert.ok(c && c.by === 0 && c.h === 0); assert.equal(s.news.length, 1); assert.ok(s.fx.some(f => f.k === 'grab' && f.who === 0)); assert.ok(s.gap(1, h) < .02, 'in the hand ' + s.gap(1, h));
    const from = h.p.clone(), low = s.P[1].head.p.y; s.run(60, k => h.p.set(from.x + k * .5, from.y + k * .7, from.z)); assert.ok(s.gap(1, h) < .03, 'still ' + s.gap(1, h)); assert.ok(s.P[1].head.p.y > low + .65, 'lifted off the ground'); s.run(40, () => s.walk(V(.05, 0, .02))); assert.ok(s.gap(1, h) < .03, 'walks along');
    s.run(20, () => { h.p.x += .06; }); h.grip = false; s.run(1); assert.equal(s.carry.of(1), null); const w = s.news.at(-1).v, fast = .06 / dt; assert.ok(w[0] > fast * 1.1 && w[0] < fast * 1.5 && Math.abs(w[1]) < .4, 'thrown ' + w); assert.equal(s.news.length, 2);
  }
  assert.equal(toss(V(.3, .2, 0)).length(), 0, 'put down gently'); assert.ok(Math.abs(toss(V(90, 0, 0)).length() - CARRY.most) < 1e-6);
});
test('whoever hangs in a hand stays on its far side when that player turns around', async () => {
  const s = await room(), h = (Object.assign(s.P[0].o, MOD), s.take()), out = () => { const a = h.p.clone().sub(s.P[0].head.p).setY(0).normalize(), b = s.P[1].head.p.clone().sub(h.p).setY(0); return [a.dot(b), a.cross(UP).dot(b), s.P[1].head.p.y - h.p.y]; }, was = out();
  const eye = s.P[0].head.p.clone(), arm = h.p.clone().sub(eye); s.run(110, k => h.p.copy(arm).applyAxisAngle(UP, k * Math.PI).add(eye)); s.run(40); out().forEach((x, i) => assert.ok(Math.abs(x - was[i]) < .03, `${i}: ${x} was ${was[i]}`));
  const y = s.carry.of(1).yaw; s.run(20, k => h.p.lerp(eye.clone().add(V(0, .6, 0)), k)); assert.ok(Math.abs(s.carry.of(1).yaw - y) < .4, 'does not spin overhead');
});
test('only the monster and moderators who switched it on can do it, and never with the monster', async () => {
  let s = await room(); s.take(); assert.equal(s.carry.of(1), null, 'switched off'); s = await room(); s.P[0].o = MOD; s.H.safe = () => 1; s.take(); assert.equal(s.carry.of(1), null, 'not the monster'); assert.equal(s.news.length, 0);
  s = await room(); s.P[0].o = { ...MOD }; const h = s.take(); assert.ok(s.carry.of(1)); s.P[0].o.take = 0; s.run(1); assert.equal(s.carry.of(1), null, 'switched off while carrying'); assert.equal(h.grip, true); s.P[0].o.take = CARRY.reach; s.run(5); assert.equal(s.carry.of(1), null, 'and a hand that has been closed for long takes nobody by itself');
});
test('a hand that closes a moment too early still gets them, but not one that has been closed for long', async () => {
  for (const [wait, got] of [[.4, true], [1.1, false]]) { const s = await room(), h = s.P[0].hands[0], c = v(s.sim.selves.get(SELF + 1).rb.get(0).translation()); s.P[0].o = MOD; h.p.set(c.x, c.y, c.z + 1); s.run(3); h.grip = true; s.run(Math.round(wait / dt)); s.run(15, k => { h.p.z = c.z + 1 - k * .75; }); assert.equal(!!s.carry.of(1), got, `${wait} s`); }
});
test('nobody hangs in two hands, and there are no chains and no circles', async () => {
  const s = await room(3); for (const p of s.P) p.o = { ...MOD }; s.take(1); const c = s.carry.of(1); // player 2 wants the same one
  const g = s.P[2].hands[0]; g.p.copy(s.P[0].hands[0].p).add(V(0, .05, 0)); s.run(3); g.grip = true; s.run(10); assert.equal(s.carry.of(1), c); g.grip = false; s.run(2);
  const x = s.P[1].hands[1]; const b = v(s.sim.selves.get(SELF + 2).rb.get(0).translation()); x.p.set(b.x, b.y, b.z + .24); s.run(2); x.grip = true; s.run(10); assert.equal(s.carry.of(2), null, 'a carried player picks up nobody'); x.grip = false; s.P[0].hands[0].grip = false; s.run(60);
  s.P[1].base.set(2, .01, 0); s.P[1].head.p.copy(s.P[1].base).add(s.P[1].eye); x.p.set(b.x, b.y, b.z + .24); s.run(3); x.grip = true; s.run(10); assert.equal(s.carry.of(2)?.by, 1); s.P[0].hands[0].p.set(0, 1, 2); s.run(3); s.take(1); assert.equal(s.carry.of(1)?.by, 0); assert.equal(s.carry.of(2), null, 'whoever is picked up lets go'); assert.equal(s.carry.take(0, 1, 0, V()), null, 'not the one who carries you');
});
test('a snap turn keeps them, a portal or leaving does not', async () => {
  const s = await room(); s.P[0].o = MOD; const h = s.take(), eye = s.P[0].head.p, a = h.p.clone().sub(eye).applyAxisAngle(UP, Math.PI / 4).add(eye); s.H.jumped(s.P[0].hs); h.p.copy(a); s.run(3); assert.ok(s.carry.of(1), 'turned'); s.H.jumped(s.P[0].hs); s.walk(V(0, 0, 9)); s.run(3); assert.equal(s.carry.of(1), null, 'portal'); assert.ok(s.P[1].head.p.z < 1, 'stays behind'); assert.equal(V(...s.news.at(-1).v).length(), 0, 'and nobody is flung away by it');
  const t = await room(); t.P[0].o = MOD; t.take(); t.H.drop(0); assert.equal(t.carry.of(1), null, 'the one who carried them left'); const u = await room(); u.P[0].o = MOD; u.take(); u.H.drop(1); assert.equal(u.carry.of(1), null); u.run(2); assert.equal(u.P[0].hs[0].man, null);
});
test('a carried player hits nobody by accident, but still can hurt themselves on purpose', async () => {
  const s = await room(), a = s.sim.spawn(V(0, .45, 2), 0); a.next = 1e9; a.walk = 0; s.P[0].o = MOD; s.run(100); s.take(); const c = v(a.rb.get(1).translation()), x = s.P[1].hands[1]; s.fx.length = 0; s.run(20, k => x.p.set(c.x, c.y, c.z + .9 - k * .9)); assert.ok(!s.fx.some(f => f.k === 'punch')); assert.ok(s.carry.of(1));
});
test('with HURT PLAYERS on as well the other hand rips a limb off whoever hangs in the first one', async () => {
  for (const hurt of [true, false]) {
    const s = await room(); s.P[0].o = { ...MOD, hurt }; const h = s.take(), o = h.p.clone(), a = s.sim.selves.get(SELF + 1), at = i => v(a.rb.get(i).translation()), x = s.P[0].hands[1]; s.run(30, k => { h.p.y = o.y + k * .5; }); x.p.copy(at(2)); s.run(3); x.grip = true; s.run(12); assert.equal(s.P[0].hs[1].hold?.id, hurt ? 2 : undefined);
    const from = x.p.clone(), d = at(2).sub(at(0)).normalize(); s.run(150, k => x.p.copy(from).addScaledVector(d, k * .8)); assert.equal(a.model.joints[1].state === 2, hurt); assert.equal(s.carry.of(1)?.h, 0, 'and still hangs there'); assert.ok(s.gap(1, h) < .05);
  }
});
test('without a head the body hangs on in the hand like a dead ape, and healing gets the player out of it', async () => {
  const s = await room(); s.P[0].o = BEAST; const h = s.take(), p = h.p.clone(); s.run(40, k => { h.p.y = p.y + k * .8; }); const a = s.sim.selves.get(SELF + 1); s.sim.smash(a, 1, V(0, 0, 1), 0, 1); s.run(3); assert.ok(a.limp); assert.equal(s.carry.of(1), null); assert.equal(s.P[0].hs[0].hold?.a, a); s.run(100); assert.ok(s.gap(1, h) < .05 && v(a.rb.get(0).translation()).y > .5, 'dangles');
  s.sim.addSelf(1); s.P[1].base.set(3, .01, 0); s.run(3); assert.equal(s.P[0].hs[0].hold, null); assert.equal(s.carry.of(1), null);
});
test('nobody is held into a wall or below the ground', async () => {
  const s = await room(); s.phys.addBox(V(-1.2, 1, 0), [.1, 2, 3]); s.P[0].o = MOD; const h = s.take(); assert.ok(s.carry.of(1)); s.run(50, k => h.p.lerp(V(-.95, .5, .1), k)); s.run(40); assert.ok(s.P[1].head.p.x > -1.01, 'this side of it ' + s.P[1].head.p.x); s.run(50, k => h.p.lerp(V(.2, .06, .6), k)); s.run(20); assert.ok(s.carry.of(1) && s.P[1].head.p.y > .08, 'above it ' + s.P[1].head.p.y);
});
test('a hand that leaps away is not believed at once, and the game goes on if it was only a hiccup', () => {
  const P = { 0: { head: { p: V(0, 1, 0) }, hands: [{ p: V(0, .8, .5) }, { p: V() }] } }, c = new Carry({ pose: id => P[id] || null }); c.news({ t: 'held', id: 1, by: 0, h: 0, o: [0, .2, .3], y: 0 }); const m = c.of(1); assert.ok(c.spot(m, dt).distanceTo(V(0, 1, .8)) < 1e-6);
  for (const o of [P[0].head, P[0].hands[0]]) o.p.x += 40; for (let i = 0; i < 40; i++) { assert.equal(c.spot(m, dt), null); assert.equal(c.drawn(m, V(), 0), null); } for (let i = 0; i < 10; i++) c.spot(m, dt); assert.ok(c.spot(m, dt).distanceTo(V(40, 1, .8)) < 1e-6); delete P[0]; assert.equal(c.spot(m, dt), null, 'nobody there');
});
test('everybody else hears who hangs where, also whoever comes later', async () => {
  const s = await room(); s.P[0].o = MOD; s.take(); const heard = [], far = new Carry({ pose: id => s.P[id], on: m => heard.push(m) }), send = m => far.news(JSON.parse(JSON.stringify(m))); s.news.forEach(send); const late = new Carry({ pose: id => s.P[id] }); JSON.parse(JSON.stringify(s.carry.snapshot())).forEach(m => late.news(m));
  for (const c of [far, late]) assert.ok(c.spot(c.of(1)).distanceTo(s.carry.spot(s.carry.of(1))) < .005); assert.deepEqual(far.load(0), [1]); s.P[0].hands[0].grip = false; s.run(1); send(s.news.at(-1)); assert.equal(far.of(1), null); assert.equal(heard.length, 2); late.forget(0); assert.equal(late.of(1), null, 'their carrier left');
  for (const m of [{ id: 1, by: 0, h: 0, o: [0, 0], y: 0 }, { id: 1, by: 0, h: 0, o: [0, NaN, 0], y: 0 }, { id: 1, by: 0, h: 0, o: 'abc', y: 0 }, { id: 1, by: 0, h: 0, o: [0, 0, 0], y: 'x' }, { id: 1, by: 1, h: 0, o: [0, 0, 0], y: 0 }, { id: 1, by: null, h: 0 }]) { far.news({ t: 'held', ...m }); assert.equal(far.of(1), null, JSON.stringify(m)); } far.news({ t: 'held', id: 1, by: 0, h: 0, o: [900, 0, 0], y: 0 }); assert.ok(far.of(1).gap.length() < 2);
  const from = V(5, 0, 0), c = late.list.get(1) || (send(s.carry.snapshot()[0] || { t: 'held', id: 1, by: 0, h: 0, o: [0, .3, 0], y: 0 }), far.of(1)); c.age = 0; assert.ok(far.drawn(c, from).distanceTo(from) < 1e-6, 'eased into the hand'); c.age = CARRY.ease; assert.ok(far.drawn(c, from).distanceTo(far.spot(c)) < 1e-6);
});
test('the switches travel with the pose, in both kinds of packet', () => {
  const o = { p: V(1, 1, 1), q: Q() }; for (const f of [{}, { take: true }, { light: true }, { take: true, light: true, bar: true, rec: true, cam: 1 }]) { const a = packPose(o, [o, o], { cam: -1, ...f }); for (const d of [a, readPoses(packPoses([[3, a]]))[0][1]]) { const r = readPose(d); assert.deepEqual([r.take, r.light, r.bar, r.rec, r.spear], [!!f.take, !!f.light, !!f.bar, !!f.rec, false]); } }
});

// ---- effortless pick up
async function ape(light) {
  seed = 7; const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [60, 1, 60]); const sim = new ApeSim(phys, asset), ops = []; sim.onop = (i, o) => ops.push(o.t); const a = sim.spawn(V(0, .45, 0), 0); a.next = 1e9; a.walk = 0; const H = new Hands(sim), hs = H.add(0), inp = { light, mod: light, hands: [0, 1].map(i => ({ p: V(i ? 3 : -3, 1, 3), q: Q(), grip: false })) };
  const run = (n, f) => { let far = 0; for (let i = 1; i <= n; i++) { f?.(i / n, i); H.update(hs, inp, dt); sim.step(dt); const h = hs[0].hold; far = Math.max(far, h ? sim.toWorld(h.a, h.id, h.rest).distanceTo(inp.hands[0].p) : 9); } return far; }, at = id => v(a.rb.get(id).translation()), grab = (i, id) => { inp.hands[i].p.copy(at(id)); run(3); inp.hands[i].grip = true; run(14); assert.equal(hs[i].hold?.id, id); return inp.hands[i].p; }; run(200); return { sim, a, H, hs, inp, run, at, grab, ops };
}
test('effortless: an ape weighs nothing, keeps up with every shake and stays in one piece', async () => {
  for (const id of [0, 1, 2, 6]) { const s = await ape(true), p = s.grab(0, id), o = p.clone(); s.ops.length = 0; assert.ok(s.run(30, k => { p.y = o.y + k * 1.1; }) < .05, 'lift'); const top = p.clone(); assert.ok(s.run(200, (k, i) => { p.x = top.x + Math.sin(i * dt * 7) * .5; }) < .08, 'wave'); s.run(150, (k, i) => p.set(top.x + Math.sin(i * dt * 14) * .4, top.y + Math.cos(i * dt * 9) * .2, top.z)); assert.deepEqual(s.ops.filter(t => ['dis', 'tear', 'flap', 'item'].includes(t)), [], 'body ' + id); assert.equal(s.hs[0].hold?.id, id); }
  const n = await ape(false), p = n.grab(0, 0), o = p.clone(); n.run(30, k => { p.y = o.y + k * 1.1; }); const top = p.clone(); assert.ok(n.run(200, (k, i) => { p.x = top.x + Math.sin(i * dt * 7) * .5; }) > .04, 'without it, it trails a little');
});
test('effortless: it can be thrown far, and two hands still rip it apart', async () => {
  const s = await ape(true), p = s.grab(0, 0), o = p.clone(); s.run(30, k => { p.y = o.y + k * .8; }); s.run(18, () => { p.z += .08; }); s.inp.hands[0].grip = false; s.run(1); const w = v(s.a.rb.get(0).linvel()); assert.ok(w.z > 4, 'thrown ' + w.z);
  const r = await ape(true); r.grab(0, 0); const q = r.grab(1, 2), q0 = q.clone(); r.run(150, k => { q.x = q0.x + k * .8; }); assert.ok(r.ops.includes('dis') && r.ops.includes('tear'), r.ops.join());
});
test('effortless: a snap turn takes the ape along, a portal does not', async () => {
  for (const light of [true, false]) { const s = await ape(light), p = s.grab(0, 0), o = p.clone(); s.run(30, k => { p.y = o.y + k * .8; }); s.H.jumped(s.hs); p.x += .8; const far = s.run(6); assert.equal(!!s.hs[0].hold, light); if (light) assert.ok(far < .06, 'lag ' + far); s.H.jumped(s.hs); p.x += 6; s.run(2); assert.equal(s.hs[0].hold, null); assert.ok(s.at(0).x < 2, 'left behind'); }
});

// ---- the one who is carried
async function rider() { const w = await makeWorld(); w.addBox(V(0, -1, 0), [50, 1, 50]); w.addBox(V(3, 5, 0), [.1, 10, 5]); w.step(dt); const l = new Locomotion(w.cast), head = V(0, 1.5, 0), hands = [V(-.2, 1.1, -.3), V(.2, 1.1, -.3)]; l.teleport(V(0, .5, 0), head); return { l, head, hands, view: () => head.clone().add(l.offset) }; }
test('your view goes where they hold you, and your own hands move nothing', async () => {
  const s = await rider(), at = V(0, 1.2, 0); for (let i = 0; i < 60; i++) assert.ok(s.l.ride(dt, s.head, s.hands, at)); assert.ok(s.view().distanceTo(at) < .01); for (let i = 0; i < 100; i++) { at.x += .02; s.hands[0].y -= .02; s.l.ride(dt, s.head, s.hands, at); } assert.ok(s.view().distanceTo(at) < .13, 'behind by ' + s.view().distanceTo(at)); assert.ok(s.l.hands[0].pos.distanceTo(s.hands[0].clone().add(s.l.offset)) < 1e-6);
  s.head.x += .2; s.l.ride(dt, s.head, s.hands, at); const a = s.view().x - s.l.held.at.x; assert.ok(a > .19 && a < .21, 'looks around ' + a); s.head.x += 3; s.l.ride(dt, s.head, s.hands, at); assert.ok(s.view().x - s.l.held.at.x < .31, 'but does not walk off');
});
test('turning keeps you in the hand, a portal gets you out of it, and walls hold you back for a moment', async () => {
  const s = await rider(), at = V(1, 1.2, 0), go = n => { let ok = true; for (let i = 0; i < n; i++) ok = s.l.ride(dt, s.head, s.hands, at) && ok; return ok; }; go(60); const h = s.head.clone(); s.head.set(1.5, 1.5, 0); s.l.offset.add(h).sub(s.head); /* a snap turn */ assert.ok(go(5)); assert.ok(s.view().distanceTo(at) < .02);
  at.x = 3.6; go(20); assert.ok(s.view().x < 2.85, 'in front of the wall'); at.x = 6; go(40); assert.ok(s.view().x > 5.5, 'then behind it, with them'); s.l.teleport(V(-20, 1, 0), s.head); assert.equal(s.l.ride(dt, s.head, s.hands, at), false); assert.equal(s.l.held, null); assert.ok(s.view().distanceTo(V(-20, 1, 0)) < 1e-6);
});
test('let go: you fly on and land', async () => {
  const s = await rider(), at = V(-1, 1.4, 0); for (let i = 0; i < 40; i++) s.l.ride(dt, s.head, s.hands, at); s.l.unhand(V(-4, 3, 0)); assert.equal(s.l.held, null); s.l.handsSolid = false; let top = 0; for (let i = 0; i < 200; i++) { s.l.update(dt, s.head, s.hands); top = Math.max(top, s.view().y); } assert.ok(top > 1.7 && s.view().x < -3, `${top} ${s.view().x}`); assert.ok(s.view().y > .4 && s.view().y < .56); s.l.unhand(V(9, 9, 9)); assert.ok(s.l.vel.length() < .5, 'nobody held you');
});

// ---- what the monster may do with them
function hunt() {
  const got = [], held = new Map(), poses = new Map(), fists = [], y = AREA.monster + 1, put = (id, x) => poses.set(id, { head: { p: V(x, y, 0) }, hands: [{ p: V(x, y - .4, .9) }, { p: V(x, y - .4, -.9) }] });
  const r = new Hunt({ plan: { wall: () => false, spawns: [] }, emit() {}, pose: id => poses.get(id), name: String, fists: () => fists, carried: id => held.get(id) || null, smash: id => got.push(id) }), run = t => { for (let k = 0; k < t * 72; k++) r.step(1 / 72); }; for (const i of [0, 1, 2]) { r.enter(i); put(i, i * 9); } r.press(0); run(PICK + HEAD + .2);
  const [a] = r.prey(), who = r.who, X = poses.get(a).head.p, M = poses.get(who); M.head.p.copy(X).add(V(1, .2, 0)); /* an arm's length away */ for (const i of [0, 1]) fists.push({ player: who, i, p: M.hands[i].p, last: V(), vel: V(), since: Infinity, man: null }); return { r, got, held, run, fists, M, X, a, who, put, y };
}
test('there is time to squeeze grip before a touch kills, and a closing hand never does', () => {
  const s = hunt(); s.M.hands[0].p.copy(s.X).add(V(.2, 0, 0)); s.run(.2); assert.deepEqual(s.got, []); s.run(.2); assert.deepEqual(s.got, [s.a], 'held against them'); const t = hunt(); t.M.hands[0].p.copy(t.X).add(V(.2, 0, 0)); t.fists[0].since = .1; t.fists[0].vel.set(-5, 0, 0); t.run(.7); assert.deepEqual(t.got, [], 'closing'); t.fists[0].since = 2; t.run(.05); assert.deepEqual(t.got, [t.a], 'a fist that was closed all along');
});
test('an open hand that hits somebody may still close around them, a fist kills at once', () => {
  const go = since => { const s = hunt(), f = s.fists[0]; s.M.hands[0].p.copy(s.X).add(V(.45, 0, 0)); f.vel.set(-6, 0, 0); f.since = since; return { ...s, f }; }; let s = go(2); s.run(.03); assert.deepEqual(s.got, [s.a], 'fist'); s = go(Infinity); s.run(.1); assert.deepEqual(s.got, []); s.f.vel.set(0, 0, 0); s.run(.12); assert.deepEqual(s.got, [s.a], 'a slap');
  s = go(Infinity); s.run(.1); s.f.since = 0; s.run(.5); assert.deepEqual(s.got, [], 'it closed'); s = go(Infinity); s.run(.1); s.f.since = 0; s.f.man = { id: s.a }; s.held.set(s.a, { by: s.who, h: 0 }); s.run(1); assert.deepEqual(s.got, [], 'and got them');
});
test('somebody in its hand only dies from the other fist or its teeth', () => {
  const grab = () => { const s = hunt(); s.held.set(s.a, { by: s.who, h: 0 }); s.fists[0].man = { id: s.a }; s.M.head.p.copy(s.X).add(V(.7, 0, 0)); s.M.hands[0].p.copy(s.X).add(V(.25, -.2, 0)); s.M.hands[1].p.copy(s.X).add(V(.2, 0, .1)); return s; };
  let s = grab(); s.run(5); assert.deepEqual(s.got, [], 'just carried'); s.fists[0].vel.set(-6, 0, 0); s.fists[1].vel.set(-6, 0, -1); s.run(.5); assert.deepEqual(s.got, [], 'both hands swing together'); s.fists[0].vel.set(0, 0, 0); s.run(.05); assert.deepEqual(s.got, [s.a], 'hit');
  s = grab(); s.M.head.p.copy(s.X).add(V(.2, 0, 0)); s.run(.5); assert.deepEqual(s.got, []); s.run(.5); assert.deepEqual(s.got, [s.a], 'bitten'); s = grab(); s.run(1); s.held.clear(); s.fists[0].man = null; s.M.hands[0].p.copy(s.X); s.run(.6); assert.deepEqual(s.got, [], 'let go: a moment to get away'); s.run(.6); assert.deepEqual(s.got, [s.a]);
  s = hunt(); s.held.set(s.a, { by: 77, h: 0 }); s.M.hands[0].p.copy(s.X); s.run(.5); assert.deepEqual(s.got, [s.a], 'in a moderator\'s hand the monster still gets them');
});
