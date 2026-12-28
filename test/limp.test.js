import test from 'node:test'; import assert from 'node:assert';
import { Vector3, Quaternion } from '../vendor/three.module.js'; import { loadTestApe, loadTestBodies } from './util.js'; import { makeWorld } from '../js/physics.js'; import { ApeSim, SELF, v, q } from '../js/apesim.js'; import { Hands } from '../js/interact.js'; import { Ape, headless, carried } from '../js/ape.js'; import { Locomotion } from '../js/locomotion.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), asset = loadTestApe(), dt = 1 / 72, Q = () => new Quaternion(), UP = V(0, 1, 0);
const LOST = { torn: { t: 'tear', j: 0 }, smashed: { t: 'smash', b: 1 }, 'cut through the neck': { t: 'slice', b: 1, n: [0, 1, 0], d: .40 }, 'cut in half': { t: 'slice', b: 1, n: [1, 0, 0], d: .001 } };
async function setup(bodies = asset, shape = 0) {
  const phys = await makeWorld(); phys.addBox(V(0, -1, 0), [60, 1, 60]); const sim = new ApeSim(phys, bodies), fx = []; sim.onfx = f => fx.push(f);
  const s = { phys, sim, fx, me: sim.addSelf(0, shape), H: new Hands(sim), base: V(0, .01, 0) }; s.hs = s.H.add(0); s.inp = { hands: [0, 1].map(i => ({ p: V(i ? -2 : 2, 1, 1), q: Q(), grip: false })) };
  s.run = (n, f) => { for (let i = 1; i <= n; i++) { f?.(i / n); const a = sim.selves.get(SELF); sim.drive(a, B => ({ p: V(...B.center).add(s.base), q: Q() })); s.H.update(s.hs, s.inp, dt); for (const [hs, inp] of s.others || []) s.H.update(hs, inp, dt); sim.step(dt); } }; s.run(5);
  s.op = o => sim.op(s.me, { ...o, ...(o.t !== 'tear' && { id: s.me.model.next }) }); s.torso = () => v(s.me.rb.get(0).translation()); s.lean = () => UP.angleTo(UP.clone().applyQuaternion(q(s.me.rb.get(0).rotation()))); return s;
}
test('without a head the whole body goes limp and falls over', async () => {
  for (const [how, op] of Object.entries(LOST)) {
    const s = await setup(), m = s.me.model; assert.ok(!headless(m)); assert.ok(s.op(op), how); assert.ok(headless(m) && s.me.limp && !carried(m).size, how);
    for (const [id, rb] of s.me.rb) assert.ok(rb.isDynamic(), `${how}: ${id}`); for (const j of m.joints) assert.equal(!!s.me.joints[j.i], j.state < 2, `${how}: ${j.name}`);
    let fast = 0; s.run(180, () => { for (const id of m.connected(0)) fast = Math.max(fast, v(s.me.rb.get(id).linvel()).length()); }); assert.ok(fast < 7, `${how}: nothing flies off, ${fast}`);
    assert.ok(s.lean() > .9, `${how}: lies down, ${s.lean()}`); assert.ok(s.torso().y > .03 && s.torso().y < .22, `${how}: on the floor, ${s.torso().y}`); assert.ok(s.torso().setY(0).length() < 1.2);
    for (const j of m.joints) if (!j.state) assert.ok(s.sim.toWorld(s.me, j.a, j.anchor).distanceTo(s.sim.toWorld(s.me, j.b, j.anchor)) < .06, `${how}: ${j.name} holds`);
  }
});
test('every kind of player goes limp', async () => {
  const all = loadTestBodies(); for (const shape of [1, 2, 3]) for (const how of ['torn', 'smashed']) { const s = await setup(all, shape); assert.equal(s.me.model.shape, shape); assert.ok(s.op(LOST[how]), how); s.run(150); assert.ok(s.me.limp && s.lean() > .7 && s.torso().y < .3, `${shape} ${how} ${s.lean()} ${s.torso().y}`); }
});
test('losing an arm, the face or a bit off the top is not enough', async () => {
  for (const op of [{ t: 'tear', j: 1 }, { t: 'flap', b: 1 }, { t: 'slice', b: 1, n: [0, 1, 0], d: .57 }, { t: 'slice', b: 1, n: [1, 0, 0], d: .10 }]) { const s = await setup(); assert.ok(s.op(op), JSON.stringify(op)); s.run(30); assert.ok(!headless(s.me.model) && !s.me.limp && s.me.rb.get(0).isKinematic() && s.H.armed(s.hs[1]), JSON.stringify(op)); }
});
test('hands do nothing until the player heals', async () => {
  const s = await setup(); s.op(LOST.torn); assert.ok(!s.H.armed(s.hs[0]) && !s.H.armed(s.hs[1])); s.inp.hands[1].grip = true; s.inp.hands[1].p.copy(v(s.me.rb.get(1).translation())); s.run(20); assert.equal(s.hs[1].hold, null);
  s.me = s.sim.addSelf(0); s.run(3); assert.ok(s.H.armed(s.hs[0]) && s.H.armed(s.hs[1]) && !s.me.limp); for (const rb of s.me.rb.values()) assert.ok(rb.isKinematic()); assert.ok(s.torso().distanceTo(V(...s.me.model.body(0).center).add(s.base)) < .02);
});
test('putting the head back gets the player up again', async () => {
  const s = await setup(); s.op({ t: 'tear', j: 4 }); s.op(LOST.torn); s.run(120); assert.ok(s.me.limp); assert.ok(s.op({ t: 'join', j: 0 })); s.run(3); assert.ok(!s.me.limp && !headless(s.me.model)); for (const id of [0, 1, 2, 4, 6]) assert.ok(s.me.rb.get(id).isKinematic(), String(id)); for (const id of [3, 5, 7]) assert.ok(s.me.rb.get(id).isDynamic(), 'the other arm still lies there'); assert.ok(s.lean() < .01);
});
test('a friend can do that by hand, and can drag the body about', async () => {
  const s = await setup(), other = s.H.add(5), inp = { hands: [0, 1].map(i => ({ p: V(i ? -3 : 3, 1, 3), q: Q(), grip: false })) }; s.others = [[other, inp]]; s.op(LOST.torn); s.run(150);
  { const t = s.torso(); s.me.rb.get(1).setTranslation({ x: t.x - .9, y: .3, z: t.z - .7 }, true); s.run(60); } // the head lies where the body will not be dragged across it: that would put it back on
  const go = (to, n) => { const a = inp.hands[1].p.clone(), b = to(); s.run(n, k => inp.hands[1].p.lerpVectors(a, b, k)); }, hold = id => { inp.hands[1].p.copy(v(s.me.rb.get(id).translation())).add(V(0, .6, 0)); s.H.jumped(other); s.run(12); go(() => v(s.me.rb.get(id).translation()), 40); inp.hands[1].grip = true; s.run(12); };
  hold(0); assert.equal(other[1].hold?.a, s.me, 'held'); const was = s.torso(); go(() => V(1.6, .9, 1.2), 110); s.run(40); assert.ok(s.torso().distanceTo(was) > .8, 'dragged'); inp.hands[1].grip = false; s.run(100);
  hold(1); assert.equal(other[1].hold?.id, 1); const neck = far => { const a = s.sim.toWorld(s.me, 0, s.me.model.joints[0].anchor), up = a.clone().sub(s.torso()).normalize(); return a.addScaledVector(up, far).add(other[1].p).sub(s.sim.toWorld(s.me, 1, s.me.model.joints[0].anchor)); };
  const follow = (far, up, n) => s.run(n, () => { inp.hands[1].p.add(neck(far).add(V(0, up, 0)).sub(inp.hands[1].p).clampLength(0, .02)); }); // the way a hand does it: from above, and the body may move meanwhile
  follow(.3, .45, 170); for (let i = 0; i < 6 && s.me.limp; i++) { follow(.3, .45, 45); follow(0, 0, 60); } assert.ok(!s.me.limp, 'head back on');
});
test('nobody can hurt the monster', async () => {
  const s = await setup(), other = s.H.add(5); for (const h of other) h.hurt = h.mod = h.trig = true; assert.ok(s.H.can(other[0], [s.me, 1])); s.H.safe = () => 0; for (const why of [undefined, 'cut', 'stab']) assert.ok(!s.H.can(other[0], [s.me, 1], why)); const h = other[1], c = v(s.me.rb.get(1).translation()); h.last = c.clone().add(V(0, 0, .1)); h.p = c.clone(); h.vel = V(0, 0, -6); assert.ok(!s.H.headshot(h, V(0, 0, -.1))); assert.ok(!headless(s.me.model)); s.H.safe = () => -1; assert.ok(s.H.headshot(h, V(0, 0, -.1))); assert.ok(s.me.limp);
});
test('the body keeps the speed the player had, and comes along when they are put somewhere else', async () => {
  const s = await setup(); s.run(40, () => { s.base.x += .05; }); s.op(LOST.smashed); const x = s.torso().x; s.run(20); assert.ok(s.torso().x > x + .35, String(s.torso().x - x)); s.run(100);
  const at = V(-20, 1, 7); s.sim.lay(s.me, B => ({ p: V(...B.center).add(at), q: Q() })); assert.ok(s.torso().distanceTo(V(...s.me.model.body(0).center).add(at)) < .001); s.run(160); assert.ok(s.torso().y < .25 && s.torso().setY(0).distanceTo(V(-20, 0, 7)) < 1.5 && s.lean() > .7, `${s.torso().toArray()} ${s.lean()}`);
});

// ---- what the player sees meanwhile
const EYES = V(0, .48, .1);
function lying(s) { const loco = new Locomotion(s.phys.cast, () => 0), head = V(0, 1.5, 0), hands = [V(.2, 1.1, -.3), V(-.2, 1.1, -.3)]; loco.teleport(V(0, .49, .1), head); s.step = n => { let moved = 0; for (let i = 0; i < n; i++) { s.run(1); const B = s.me.model.body(0), rb = s.me.rb.get(0); if (loco.lie(dt, head, hands, { p: v(rb.translation()), q: q(rb.rotation()), eye: EYES.clone().sub(V(...B.center)) })) moved++; } return moved; }; return { loco, head, hands, view: () => head.clone().add(loco.offset) }; }
test('the view goes down with the body and stays above the floor', async () => {
  const s = await setup(), { loco, head, hands, view } = lying(s); s.op(LOST.torn); s.step(1); assert.ok(view().distanceTo(V(0, .49, .1)) < .05, 'starts where the head was'); let low = 9; for (let i = 0; i < 160; i++) { s.step(1); low = Math.min(low, view().y); } assert.ok(low > .12 && view().y < .4, `${low} ${view().y}`); assert.ok(view().setY(0).distanceTo(s.torso().setY(0)) < .6);
  const at = view(); loco.vel.set(5, 5, 5); hands[0].set(.6, 1.6, -.4); s.step(30); assert.ok(view().distanceTo(at) < .03, 'neither hands nor keys move you'); assert.ok(loco.hands[0].pos.distanceTo(hands[0].clone().add(loco.offset)) < 1e-6);
  head.x += .1; s.step(1); assert.ok(Math.abs(view().x - at.x - .1) < .02, 'but your real head does'); head.y -= 1; s.step(40); assert.ok(view().y > .05, `never under the floor, ${view().y}`); head.x += 2; s.step(5); assert.ok(view().distanceTo(s.torso()) < 1.2, 'and it can not walk away');
});
test('turning keeps the view, a teleport takes the body along', async () => {
  const s = await setup(), { loco, head, view } = lying(s); s.op(LOST.torn); s.step(150); head.set(.3, 1.5, .2); s.step(1); const at = view(), turned = V(-.2, 1.5, .3); loco.offset.add(head).sub(turned); head.copy(turned); assert.equal(s.step(1), 0); assert.ok(view().distanceTo(at) < .02, 'snap turn');
  loco.teleport(V(9, 1, 9), head); assert.equal(s.step(1), 1); assert.ok(view().distanceTo(V(9, 1, 9)) < .01); assert.equal(s.step(30), 0); assert.ok(view().distanceTo(V(9, 1, 9)) < .01, 'waits for the body'); s.sim.lay(s.me, B => ({ p: V(...B.center).add(V(9, .5, 9)), q: Q() })); s.step(120); assert.ok(view().y < .45 && view().setY(0).distanceTo(V(9, 0, 9)) < 1.3, String(view().toArray()));
});
test('back on your feet you can move, even right beside a wall or under a low roof', async () => {
  for (const wall of [null, [V(.9, 1, 0), [.5, 1, 3]], [V(0, 1, -.5), [3, 1, .5]], [V(0, 1.12, 0), [3, .5, 3]]]) {
    const s = await setup(), { loco, head, hands, view } = lying(s); s.me.vel = V(-1, 0, 1); s.op(LOST.torn); s.step(110); if (wall) s.phys.addBox(...wall); s.step(40); const lay = view(); loco.rise(head); assert.ok(!loco.limp); assert.ok(view().setY(0).distanceTo(lay.setY(0)) < .35); if (!wall || wall[0].y === 1) assert.ok(view().y > .46 && view().y < .56, String(view().y));
    loco.handsSolid = false; loco.off = [false, false]; const from = view(), way = wall && wall[0].x ? V(-1, 0, 0) : V(0, 0, 1); let y = 9; for (let i = 0; i < 90; i++) { loco.vel.x = way.x * 2; loco.vel.z = way.z * 2; loco.update(dt, head, hands); y = Math.min(y, view().y); } assert.ok(view().sub(from).dot(way) > 1, `${JSON.stringify(wall)} ${view().sub(from).toArray()}`); assert.ok(y > .2);
  }
});
