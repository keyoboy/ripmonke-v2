// The long steel spikes (SPEAR in the menu): thrust one into something and it sticks. Lift it, wave it about, stack another one on, or pull back fast to drop it. Host only.
import { Vector3 as V3, Quaternion as Q4 } from '../vendor/three.module.js';
import { GROUP, groups, RAPIER } from './physics.js';
import { v, q, arr } from './apesim.js';
export const SPEAR = { tip: 1.05, near: .3, gap: .22, thrust: 1.5, drop: 2.6, most: 3 };
const TOUCH = groups(7, GROUP.APE | GROUP.GIB | GROUP.SELF), HURT = { 0: 34, 1: 70 };

export function unspear(h) { if (h.stuck) h.stuck.length = 0; }
export function spear(H, h, dt) {
  const { sim } = H, f = new V3(0, 0, -1).applyQuaternion(h.q), along = h.vel.dot(f); h.stuck ||= []; let far = Infinity;
  for (let i = h.stuck.length - 1; i >= 0; i--) {
    const s = h.stuck[i], { a, id } = s, rb = a.rb.get(id); s.t += dt; if (!rb || !rb.isDynamic() || sim.get(a.model.id) !== a) { h.stuck.splice(i, 1); continue; }
    if (s.t > .15 && along < -SPEAR.drop) s.at -= along * dt; else if (along > SPEAR.thrust) s.at = Math.max(SPEAR.near, s.at - along * dt * .5);
    if (s.at > SPEAR.tip) { sim.onfx({ k: 'squelch', p: arr(sim.toWorld(a, id, s.rest)), d: arr(f), who: h.player, h: h.i }); h.stuck.splice(i, 1); h.cool = .25; continue; }
    if (along > -SPEAR.drop) s.at = Math.max(SPEAR.near, Math.min(s.at, far - SPEAR.gap)); far = s.at;
    const at = sim.toWorld(a, id, s.rest), err = h.p.clone().addScaledVector(f, s.at).sub(at); if (err.length() > 1.6) { h.stuck.splice(i, 1); continue; }
    const M = H.mass(a, id), w = v(rb.angvel()), arm = at.clone().sub(v(rb.translation())), vel = v(rb.linvel()).add(w.clone().cross(arm));
    if (M < 6.5) { const want = err.clone().multiplyScalar(24).add(h.vel); if (want.length() > 14) want.setLength(14); rb.setLinvel(want.sub(w.cross(arm).multiplyScalar(.5)), true); } else H.haul(h, a, rb, at, err, vel, M, 2200, dt);
    sim.steer(rb, q(rb.rotation()), h.q.clone().multiply(s.rel), M < 6.5 ? .5 : .22, 14); a.held.set(id, sim.time); a.stun = Math.max(a.stun, .3);
  }
  if (h.cool || h.hold || along < SPEAR.thrust || h.stuck.length >= SPEAR.most) return;
  let hit = null; sim.phys.world.intersectionsWithRay(new RAPIER.Ray(h.p, f), SPEAR.tip, true, r => { const o = sim.byCollider.get(r.collider.handle); if (o && r.timeOfImpact > SPEAR.near - .1 && !h.stuck.some(s => s.a === o[0]) && (!hit || r.timeOfImpact < hit.t)) hit = { o, t: r.timeOfImpact, c: r.collider }; return true; }, undefined, TOUCH, undefined, undefined, H.filter(h, 'stab'));
  if (hit) stab(H, h, f, along, hit);
}
function stab(H, h, f, speed, { o: [a, id], t, c }) {
  const { sim } = H, p = h.p.clone().addScaledVector(f, t), rb = a.rb.get(id), B = a.model.body(id), player = a.owner !== undefined && rb.isKinematic(); h.cool = player ? .35 : .15;
  const back = c.castRay(new RAPIER.Ray(p.clone().addScaledVector(f, .7), f.clone().negate()), .7, true), out = back !== null && back >= 0 && back < .7 ? p.clone().addScaledVector(f, .7 - back) : null;
  const inn = arr(sim.toRest(a, id, p)), end = out && arr(sim.toRest(a, id, out)), deep = arr(sim.toRest(a, id, out ? p.clone().lerp(out, .5) : p.clone().addScaledVector(f, .05)));
  if (!B.item) { sim.op(a, { t: 'wound', b: id, p: inn, r: .042, k: 1 }); if (end) sim.op(a, { t: 'wound', b: id, p: end, r: .05, k: 1 }); }
  sim.onfx({ k: 'punch', p: arr(p), d: arr(f), s: 6.5, bloody: true, who: h.player, h: h.i }); sim.onfx({ k: 'squelch', p: arr(out || p), d: arr(f.clone().multiplyScalar(3)), who: h.player, h: h.i, a: a.model.id, b: [id], r: end || inn });
  if (player) { // a player keeps standing, but a hard thrust takes the limb or the head along, on the spear
    const j = a.model.jointsOf(id).find(j => j.b === id && j.state < 2); if (!j || speed < 4.5) return; const w = sim.toWorld(a, id, j.anchor); if (!sim.op(a, { t: 'tear', j: j.i })) return; sim.onfx({ k: 'rip', p: arr(w), d: arr(f), who: h.player, h: h.i, a: a.model.id, b: [j.a, j.b], r: j.anchor }); if (!rb.isDynamic()) return;
  } else { const alive = a.model.alive, on = a.model.connected(0).has(id); if (on) { a.bleed += 8; sim.hurt(a, HURT[id] || 12, 1.5); if (alive && a.model.alive && a.owner === undefined) sim.ouch(a, 'scream', 20); } }
  h.stuck.push({ a, id, rest: deep, at: Math.min(SPEAR.tip - .06, t + .06), rel: h.q.clone().invert().multiply(q(rb.rotation())), t: 0 });
}
