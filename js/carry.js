// Players in somebody's hand: the monster picks them up during its round, and so do moderators with PICK UP PLAYERS switched on. Players with the OP menu
// do it from far away: whoever they point at stops, flies to them and then hangs in front of that hand.
// Whoever runs the room decides who hangs in whose hand and tells the others. The one who is carried goes along on their own device. That takes a moment
// to get back to everybody else, so in the meantime they are simply drawn in that hand.
import { Vector3 as V3 } from '../vendor/three.module.js';

/** reach: how close a hand has to be to pick a player up. claw: the same for the monster. late: for how long a closed hand still picks up what it touches. throw: so much faster than the hand they fly off, but not faster than most. lost: whoever stays that far behind for a second is not in that hand any more. leap: a hand that is suddenly that far away was put somewhere else. ease: how long it takes until they are drawn in the hand. */
export const CARRY = { reach: .2, claw: .3, late: .8, throw: 1.35, most: 13, lost: 4, leap: 2.5, ease: .15 };
/** The pull of the OP menu. wait: how long they hang where they were before they come. speed: metres a second. near: how far in front of the hand they end up. far: how long it may be. */
export const PULL = { wait: .35, speed: 13.5, near: .85, far: 90 };
const UP = new V3(0, 1, 0), mm = x => Math.round(x * 1e3) / 1e3, half = a => Math.atan2(Math.sin(a), Math.cos(a)), sane = a => Array.isArray(a) && a.length === 3 && a.every(x => typeof x === 'number' && Number.isFinite(x));
/** For `free` below: b, or as far on the way there as a head fits, a finger's breadth away from whatever is in the way. phys: see physics.js. */
export const headroom = phys => (a, b) => { const d = b.clone().sub(a), c = d.lengthSq() > 1e-12 && phys.cast(a, d, .1); return c ? a.clone().addScaledVector(d, c.t).addScaledVector(c.n, .012) : b; };
/** Which way that hand is from its player's head. null: right above or below, where this says nothing. */
const side = (P, h) => { const x = P.hands[h].p.x - P.head.p.x, z = P.hands[h].p.z - P.head.p.z; return Math.hypot(x, z) > .14 ? Math.atan2(x, z) : null; };

export class Carry {
  /** pose(id): { head: { p }, hands: [{ p }, { p }] } or null. tell(m): news for everybody else, only from whoever runs the room. on(m): the same news, here. free(a, b): b, or as far as there is room on the way from a to b. */
  constructor({ pose, tell = () => {}, on = () => {}, free = (a, b) => b }) { Object.assign(this, { pose, tell, on, free }); this.list = new Map(); /* who is carried: { by, h: in which hand, gap: from there to their head as seen by whoever holds them, yaw, lag: for how long they have been too far away, age, at: where that was, off: for how long that hand counts as gone, pull: from far away } */ }
  of(id) { return this.list.get(id) || null; }
  /** Whoever that player holds. */
  load(by) { return [...this.list].filter(([, c]) => c.by === by).map(([id]) => id); }

  // ---- whoever runs the room
  /** point: where the hand got hold of them. pull: from far away, without touching them. */
  take(id, by, h, point, pull = false) {
    const P = this.pose(by), O = this.pose(id); if (!P || !O || id === by || this.of(id) || this.of(by)) return null; for (const o of this.load(id)) this.drop(o); // no chains and no circles
    if (pull) { const o = O.head.p.clone().sub(P.hands[h].p); if (o.length() > PULL.far) return null; this.say({ t: 'held', id, by, h, o: o.toArray().map(mm), y: 0, f: 1 }); return this.of(id); }
    const yaw = side(P, h) ?? 0; this.say({ t: 'held', id, by, h, o: O.head.p.clone().sub(point).applyAxisAngle(UP, -yaw).toArray().map(mm), y: mm(yaw) }); return this.of(id);
  }
  drop(id, v = new V3()) { if (this.of(id)) this.say({ t: 'held', id, v: v.toArray().map(mm) }); }
  say(m) { this.news(m); this.tell(m); }
  /** For players who come later. */
  snapshot() { return [...this.list].map(([id, c]) => ({ t: 'held', id, by: c.by, h: c.h, o: (c.pull && c.at && this.pose(c.by) ? c.at.clone().sub(this.pose(c.by).hands[c.h].p) : c.gap).toArray().map(mm), y: mm(c.yaw), ...(c.pull ? { f: 1 } : {}) })); }

  // ---- everybody
  news(m) {
    if (m.by === undefined) { if (!this.list.delete(m.id)) return; } else { if (!sane(m.o) || !Number.isFinite(m.y) || m.by === m.id) return; this.list.set(m.id, { by: m.by, h: m.h ? 1 : 0, gap: new V3(...m.o).clampLength(0, m.f ? PULL.far + 10 : 1.6), pull: !!m.f, yaw: m.y, lag: 0, age: 0, at: null, off: 0 }); }
    this.on(m);
  }
  /** That player left, or was put somewhere else. */
  forget(id) { this.news({ t: 'held', id }); for (const o of this.load(id)) this.news({ t: 'held', id: o }); }
  clear() { for (const id of [...this.list.keys()]) this.news({ t: 'held', id }); }
  /**
   * Where the head of a carried player belongs right now. They stay on the far side of the hand when whoever holds them turns around, and on this side of every wall.
   * null: nowhere. That is also what it says for a moment when the hand leaps to some other place, for example through a portal: whoever runs the room is about to say that they let go.
   */
  spot(c, dt = 0) {
    const P = this.pose(c.by); if (!P) return null; if (c.pull) return this.reel(c, P.hands[c.h], dt); const s = side(P, c.h); c.age += dt; if (s !== null) c.yaw += half(s - c.yaw) * (1 - Math.exp(-dt * 14));
    const hand = this.free(P.head.p, P.hands[c.h].p), at = this.free(hand, c.gap.clone().applyAxisAngle(UP, c.yaw).add(hand)); if (c.at?.distanceTo(at) > CARRY.leap) c.off = .6; else c.off -= dt; c.at = at; return c.off > 0 ? null : at.clone();
  }
  /** From far away: first they stop, then they fly to a point in front of that hand and stay there, wherever it points. What is in the way they fly over. */
  reel(c, H, dt) {
    if (!c.at) c.at = H.p.clone().add(c.gap); const to = new V3(0, 0, -PULL.near).applyQuaternion(H.q).add(H.p).sub(c.at), l = to.length(); if (l > PULL.far + 20) return null; c.age += dt; if (!dt || c.age < PULL.wait || l < 1e-3) return c.at.clone();
    const s = Math.min(l * (1 - Math.exp(-dt * 12)), PULL.speed * Math.min(1, (c.age - PULL.wait) * 3) * dt), d = to.clone().divideScalar(l), go = (a, x, y, z) => this.free(a, a.clone().add(new V3(x, y, z)));
    if (l > 1.2) { const see = Math.min(l, s + .6), room = this.free(c.at, c.at.clone().addScaledVector(d, see)).distanceTo(c.at); if (room < see - .03) { const f = Math.min(s, Math.max(0, room - .25)); c.at.copy(go(go(c.at, 0, s, 0), d.x * f, d.y * f, d.z * f)); return c.at.clone(); } } // up along it, and on as soon as there is nothing in front of them
    const next = this.free(c.at, c.at.clone().addScaledVector(d, s)); if (next.distanceTo(c.at) < s * .5) next.copy(go(go(next, d.x * s, 0, d.z * s), 0, d.y * s, 0)); // close by they slide along the floor and the walls
    c.at.copy(next); return next.clone();
  }
  /** The same for drawing them: on the way there from where they are. */
  drawn(c, from, dt = 0) { const at = this.spot(c, dt); return at && from.clone().lerp(at, Math.min(1, c.age / CARRY.ease)); }
}
/** How a player flies off when that hand lets go. */
export const toss = (v, k = CARRY.throw) => (v.length() < .6 ? new V3() : v.clone().multiplyScalar(k).clampLength(0, CARRY.most));
