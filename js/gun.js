// What a bullet of the Desert Eagle does. Only whoever runs the room works this out.
import { Vector3 as V3 } from '../vendor/three.module.js';
import { GROUP, groups, RAPIER } from './physics.js';
import { v, arr } from './apesim.js';
import { isHull } from './ape.js';

/** range: metres. every: seconds between two shots of one hand. hole: how wide the way in is, the way out is wider. small: in a hand, where a finger has to stay on. most: so many body parts one bullet goes through. off: so many holes take a limb off, or burst a head. */
export const GUN = { range: 90, every: .2, hole: .014, small: .006, most: 4, off: 3, ears: 11 };
/** Where the barrel ends, seen from the hand. */
export const MUZZLE = new V3(0, .112, -.246);
const TOUCH = groups(7, GROUP.APE | GROUP.GIB | GROUP.SELF), HURT = { 0: 45, 1: 999 };
export const holes = B => B.wounds.filter(w => w[3] > 5).length;

/** hurt: players can be hit too. Your own body and the monster never are. An invincible player stops the bullet, and the hand that fired it bursts. Returns where it ended. */
export function bullet(H, { p, d, player, i, hurt = false }) {
  const { sim } = H, W = sim.phys.world; d = d.clone().normalize(); const wall = sim.phys.look(p, d, GUN.range), far = wall ? wall.d : GUN.range, who = { who: player, h: i, far: 1 /* no blood gets on that hand */ }, hits = new Map();
  const may = c => { const o = sim.byCollider.get(c.handle); if (!o) return false; const [a, id] = o; return a.owner === undefined || !a.rb.get(id)?.isKinematic() || (hurt && a.owner !== player && a.owner !== H.safe()); };
  W.intersectionsWithRay(new RAPIER.Ray(p, d), far, true, r => { const [a, id] = sim.byCollider.get(r.collider.handle); hits.set(a.model.id + ':' + id, { a, id, t: r.timeOfImpact, c: r.collider }); return true; }, undefined, TOUCH, undefined, undefined, may);
  const all = [...hits.values()].sort((x, y) => x.t - y.t), at0 = all.findIndex(o => o.a.owner !== undefined && sim.ward(o.a.owner) && o.a.rb.get(o.id).isKinematic()), shield = at0 >= 0 && at0 < GUN.most ? all[at0] : null; if (shield) all.length = at0;
  const list = all.slice(0, GUN.most), stopped = all.length > GUN.most, end = p.clone().addScaledVector(d, shield ? shield.t : stopped ? list.at(-1).t : far);
  sim.onfx({ k: 'shot', p: arr(p), d: arr(d), e: arr(end).map(x => Math.round(x * 1e3) / 1e3), ...(shield ? { n: arr(d.clone().negate()) } : wall && !stopped && { n: arr(wall.n) }), ...who }); if (shield) { const h = H.list.find(h => h.player === player && h.i === i); if (h) H.burst(h, d.clone().negate()); }
  for (const a of sim.apes.values()) { const b = a.rb.get(0); if (b && a.model.alive && v(b.translation()).distanceTo(p) < GUN.ears) a.fear = Math.max(a.fear, 4); } // that was loud
  for (const { a, id, t, c } of list) {
    const rb = a.rb.get(id), B = a.model.body(id); if (!rb || !B) continue; // an earlier hit already took it away
    const at = p.clone().addScaledVector(d, t), back = (from, way, max) => { const x = c.castRay(new RAPIER.Ray(from, way), max, true); return x !== null && x >= 0 && x < max ? x : null; };
    const out = back(at.clone().addScaledVector(d, 1.2), d.clone().negate(), 1.2), B1 = out === null ? at.clone().addScaledVector(d, .06) : at.clone().addScaledVector(d, 1.2 - out);
    if (t < .001) { const x = back(at.clone().addScaledVector(d, -1.2), d, 1.2); if (x !== null) at.addScaledVector(d, x - 1.2); } // the barrel is inside of it
    const inn = sim.toRest(a, id, at), way = sim.toRest(a, id, B1).sub(inn); if (way.length() < .01) way.setLength(.01);
    const linked = a.model.connected(0).has(id), alive = a.model.alive, tin = isHull(B), rest = arr(inn), exit = arr(inn.clone().add(way));
    if (!B.item) sim.fracture(a, id, at, 7);
    if (!B.item) sim.op(a, { t: 'wound', b: id, p: rest, r: B.part[0] === 'H' && id > 1 ? GUN.small : GUN.hole, k: 2, n: arr(way) });
    if (rb.isDynamic()) { rb.applyImpulseAtPoint(d.clone().multiplyScalar(B.gib ? B.mass * 5 : Math.min(26, B.mass * 7)), at, true); const T = a.rb.get(0); if (T && id !== 0 && linked && T.isDynamic()) T.applyImpulse(d.clone().multiplyScalar(18), true); }
    sim.onfx({ k: 'punch', p: arr(at), d: arr(d.clone().negate()), s: 4, bloody: true, ...who, ...(tin && { tin: 1 }) }); sim.onfx({ k: 'squelch', p: arr(B1), d: arr(d.clone().multiplyScalar(3)), ...who, a: a.model.id, b: [id], r: exit });
    if (a.owner === undefined && linked) { a.bleed += 10; sim.hurt(a, HURT[id] || 20, id > 1 ? .7 : 1.6); if (alive && a.model.alive) sim.ouch(a, 'scream', 20); }
    if (holes(B) < GUN.off || B.item) continue;
    if (id === 1) { if (sim.smash(a, 1, d, player, i) && a.owner !== undefined) H.killed(a.owner); continue; }
    const j = id > 1 && a.model.jointsOf(id).find(j => j.b === id && j.state < 2); if (!j) continue; const w = sim.toWorld(a, id, j.anchor);
    if (sim.op(a, { t: 'tear', j: j.i })) sim.onfx({ k: 'rip', p: arr(w), d: arr(d), ...who, a: a.model.id, b: [j.a, j.b], r: j.anchor });
  }
  return end;
}
