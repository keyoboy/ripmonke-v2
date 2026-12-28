// Players in somebody's hand: the monster picks them up during its round, and so do moderators with PICK UP PLAYERS switched on.
// Whoever runs the room decides who hangs in whose hand and tells the others. The one who is carried goes along on their own device. That takes a moment
// to get back to everybody else, so in the meantime they are simply drawn in that hand.
import { Vector3 as V3 } from '../vendor/three.module.js';

/** reach: how close a hand has to be to pick a player up. claw: the same for the monster. late: for how long a closed hand still picks up what it touches. throw: so much faster than the hand they fly off, but not faster than most. lost: whoever stays that far behind for a second is not in that hand any more. leap: a hand that is suddenly that far away was put somewhere else. ease: how long it takes until they are drawn in the hand. */
export const CARRY = { reach: .2, claw: .3, late: .8, throw: 1.35, most: 13, lost: 4, leap: 2.5, ease: .15 };
const UP = new V3(0, 1, 0), mm = x => Math.round(x * 1e3) / 1e3, half = a => Math.atan2(Math.sin(a), Math.cos(a)), sane = a => Array.isArray(a) && a.length === 3 && a.every(x => typeof x === 'number' && Number.isFinite(x));
/** Which way that hand is from its player's head. null: right above or below, where this says nothing. */
const side = (P, h) => { const x = P.hands[h].p.x - P.head.p.x, z = P.hands[h].p.z - P.head.p.z; return Math.hypot(x, z) > .14 ? Math.atan2(x, z) : null; };

export class Carry {
  /** pose(id): { head: { p }, hands: [{ p }, { p }] } or null. tell(m): news for everybody else, only from whoever runs the room. on(m): the same news, here. free(a, b): b, or as far as there is room on the way from a to b. */
  constructor({ pose, tell = () => {}, on = () => {}, free = (a, b) => b }) { Object.assign(this, { pose, tell, on, free }); this.list = new Map(); /* who is carried: { by, h: in which hand, gap: from there to their head as seen by whoever holds them, yaw, lag: for how long they have been too far away, age, at: where that was, off: for how long that hand counts as gone } */ }
  of(id) { return this.list.get(id) || null; }
  /** Whoever that player holds. */
  load(by) { return [...this.list].filter(([, c]) => c.by === by).map(([id]) => id); }

  // ---- whoever runs the room
  /** point: where the hand got hold of them. */
  take(id, by, h, point) {
    const P = this.pose(by), O = this.pose(id); if (!P || !O || id === by || this.of(id) || this.of(by)) return null; for (const o of this.load(id)) this.drop(o); // no chains and no circles
    const yaw = side(P, h) ?? 0; this.say({ t: 'held', id, by, h, o: O.head.p.clone().sub(point).applyAxisAngle(UP, -yaw).toArray().map(mm), y: mm(yaw) }); return this.of(id);
  }
  drop(id, v = new V3()) { if (this.of(id)) this.say({ t: 'held', id, v: v.toArray().map(mm) }); }
  say(m) { this.news(m); this.tell(m); }
  /** For players who come later. */
  snapshot() { return [...this.list].map(([id, c]) => ({ t: 'held', id, by: c.by, h: c.h, o: c.gap.toArray().map(mm), y: mm(c.yaw) })); }

  // ---- everybody
  news(m) {
    if (m.by === undefined) { if (!this.list.delete(m.id)) return; } else { if (!sane(m.o) || !Number.isFinite(m.y) || m.by === m.id) return; this.list.set(m.id, { by: m.by, h: m.h ? 1 : 0, gap: new V3(...m.o).clampLength(0, 1.6), yaw: m.y, lag: 0, age: 0, at: null, off: 0 }); }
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
    const P = this.pose(c.by); if (!P) return null; const s = side(P, c.h); c.age += dt; if (s !== null) c.yaw += half(s - c.yaw) * (1 - Math.exp(-dt * 14));
    const hand = this.free(P.head.p, P.hands[c.h].p), at = this.free(hand, c.gap.clone().applyAxisAngle(UP, c.yaw).add(hand)); if (c.at?.distanceTo(at) > CARRY.leap) c.off = .6; else c.off -= dt; c.at = at; return c.off > 0 ? null : at.clone();
  }
  /** The same for drawing them: on the way there from where they are. */
  drawn(c, from, dt = 0) { const at = this.spot(c, dt); return at && from.clone().lerp(at, Math.min(1, c.age / CARRY.ease)); }
}
/** How a player flies off when that hand lets go. */
export const toss = (v, k = CARRY.throw) => (v.length() < .6 ? new V3() : v.clone().multiplyScalar(k).clampLength(0, CARRY.most));
