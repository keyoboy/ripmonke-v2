// What happens in the caves, for whoever runs the room: who has the two keycards and the key to the third level, whether the blast door
// and the gate are open and when the mine train leaves. It only has to know where everybody's head and hands are.
import { Vector3 } from '../vendor/three.module.js';
import { BASE, CARDS, READERS, BELLS, LAVA } from './caveplan.js';
import { READY, LINGER, STAY, RIDE } from './train.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), at = a => V(a[0], a[1] + BASE, a[2]);
/** Where a card can be besides with a player: where it is found, or in its reader. On a player it is in the left hand (0), the right hand (1) or around the neck. Cards 0 and 1 open the blast door; number 2 is the key, and its reader is the padlock on the gate. */
export const HOME = -1, SLOT = -2, NECK = 2;
/** Seconds without anybody down there until everything is as it was at the start. */
export const EMPTY = 90;
/** Seconds the blast door needs: it hisses first, and then it slides. */
export const HISS = 1.4, SLIDE = 5.2;
/** How far the door stands open (0 to 1), t seconds after it began to open or to shut. */
export const ajar = (open, t) => { const k = Math.max(0, Math.min(1, open ? (t - HISS) / SLIDE : 1 - t / 3)); return k * k * (3 - 2 * k); };
/** The gate to the third level: seconds until the key has turned, until the padlock falls, and until the wings begin to swing, and how long they do that. */
export const TURN = .5, FALL = .6, CREAK = 1.2, SWING = 3.2;
/** How far its wings are open (0 to 1), t seconds after the key went into the lock. */
export const swung = t => { const k = Math.max(0, Math.min(1, (t - CREAK) / SWING)); return k * k * (3 - 2 * k); };

/** The mining hat drifts around on the lava, past the low stones and out again. */
const DRIFT = [[33.4, -56.2], [36.7, -55.1], [37.4, -52.7], [34.9, -51.5], [33.7, -49.7], [33.3, -48.05], [31.5, -49.65], [29.1, -51.45], [28.2, -53.7], [30.2, -55.9]], ROUND = 78;
export function hatAt(t, out = V()) {
  const n = DRIFT.length, u = ((t / ROUND) % 1 + 1) % 1 * n, i = Math.floor(u), f = u - i, P = k => DRIFT[(i + k + n) % n], [a, b, c, d] = [P(-1), P(0), P(1), P(2)], mix = k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3);
  return out.set(mix(0), BASE + LAVA + .05 + .022 * Math.sin(t * 1.3), mix(1));
}
/** Where a card waits to be found. t: the time in the caves. */
export const lies = (n, t) => (n === 1 ? hatAt(t).add(V(0, .34, 0)) : at(CARDS[n]).add(V(0, (n ? .03 : .06) * Math.sin(t * .8), 0)));
export const reader = n => at(READERS[n]), bell = i => at(BELLS[i]);
/** Where a card hangs on somebody, roughly. */
export const chestOf = P => P.head.p.clone().add(V(0, -.34, 0));

export class CaveRules {
  /** o: { train: the carts (see Train), emit(message), pose(id) -> { head, hands } or null, here() -> the ids of everybody in the caves, below: the rules of the third level (see MineRules), which start over at the same time } */
  constructor(o) { Object.assign(this, o); this.cards = [[HOME, 0], [HOME, 0], [HOME, 0]]; this.open = false; this.t = 0; this.gate = false; this.gt = 99; this.time = 0; this.alone = 0; this.empty = 0; this.sync = 0; this.in = new Map(); this.stayed = new Set(); }
  /** Everything a game has to know, in one message. */
  info(more) { const A = this.train.at, r = x => Math.round(x * 1000) / 1000; return { t: 'cave', c: this.cards.map(c => [...c]), d: [this.open ? 1 : 0, r(this.t)], g: [this.gate ? 1 : 0, r(Math.min(this.gt, 99))], r: [A.ph, r(A.t), A.go === null ? null : r(A.go)], w: r(this.time), ...more }; }
  tell(more) { this.sync = 0; this.emit(this.info(more)); }
  // ---- what players ask for
  asked(id, m) {
    const P = this.pose(id), near = (p, r, only) => !!P && (P.head.p.distanceTo(p) < (only ? 0 : r) || P.hands.some(h => h.p.distanceTo(p) < (only || r))); if (!P) return; const n = m.n === 1 || m.n === 2 ? m.n : 0, c = this.cards[n];
    if (m.do === 'take') {
      const h = m.h === 1 ? 1 : m.h === 0 ? 0 : NECK, had = c[0]; if (had === SLOT || (had === id && c[1] === h)) return;
      if (had !== id) { const O = had >= 0 && this.pose(had), p = had === HOME ? lies(n, this.time) : O ? chestOf(O) : null; if (!p) { if (had >= 0) this.home(n); return; } if (!near(p, 2.6, had === HOME ? 0 : 1)) return; }
      for (const o of this.cards) if (o !== c && o[0] === id && o[1] === h && h !== NECK) o[1] = NECK; // one hand holds one card
      this.cards[n] = [id, h]; this.tell(had === id ? {} : { got: [id, n] });
    } else if (m.do === 'wear') { if (c[0] === id && c[1] !== NECK) { c[1] = NECK; this.tell(); } }
    else if (m.do === 'put') { if (c[0] !== id || !near(reader(n), 2.6)) return; this.cards[n] = [SLOT, 0]; if (n === 2) { this.gate = true; this.gt = 0; } else if (this.cards[1 - n][0] === SLOT) { this.open = true; this.t = 0; } this.tell({ put: [id, n] }); }
    else if (m.do === 'bell') { const i = m.i === 1 ? 1 : 0; if (!near(bell(i), 2.8)) return; const w = { top: 0, low: 1 }[this.train.at.ph]; if (w !== undefined && (w !== i || this.in.size)) this.leave({ ding: i }); else this.tell({ ding: i }); }
  }
  /** A card goes back to where it is found. */
  home(n) { this.cards[n] = [HOME, 0]; }
  /** Somebody left the caves, or the room. */
  gone(id) { const L = this.cards.map((c, n) => (c[0] === id ? n : -1)).filter(n => n >= 0); for (const n of L) this.home(n); if (L.length) this.tell({ lost: L }); }
  // ---- the train
  leave(more) { const A = this.train.at; if (A.ph !== 'top' && A.ph !== 'low') return; this.train.hear({ ph: A.ph === 'top' ? 'down' : 'up', t: 0, go: null }, true); this.empty = 0; this.stayed.clear(); this.tell(more); }
  step(dt) {
    const L = this.here(), A = this.train.at, was = this.in; this.time += dt; this.t += dt; this.gt += dt; this.sync += dt;
    for (const [n, c] of this.cards.entries()) if (c[0] >= 0 && !L.includes(c[0])) { c[2] = (c[2] || 0) + dt; if (c[2] > 1) { this.home(n); this.tell({ lost: [n] }); } } else c.length = 2;
    if (L.length) this.alone = 0; else if ((this.alone += dt) > EMPTY && (this.open || this.gate || this.below?.used || this.cards.some(c => c[0] !== HOME) || A.ph !== 'top')) { for (const n of this.cards.keys()) this.home(n); if (this.open) this.t = 0; this.open = this.gate = false; this.gt = 99; if (this.below?.used) this.below.clear(); if (A.ph === 'low') this.leave(); else this.tell(); this.alone = 0; }
    this.in = new Map(); for (const id of L) { const p = this.pose(id)?.head.p, i = p ? this.train.seat(p, was.get(id) ?? -1) : -1; if (i >= 0) this.in.set(id, i); } for (const id of this.stayed) if (!this.in.has(id)) this.stayed.delete(id);
    const now = this.train.at; if (now.ph === 'down' || now.ph === 'up') { const over = now.t - RIDE[now.ph]; if (over >= 0) { this.train.hear({ ph: now.ph === 'down' ? 'low' : 'top', t: over, go: null }, true); this.stayed = new Set(this.in.keys()); this.empty = 0; this.tell(); } else if (this.sync > 2) this.tell(); return; }
    const fresh = [...this.in.keys()].some(id => !this.stayed.has(id)); this.empty = this.in.size ? 0 : this.empty + dt;
    if (now.go === null) { if (fresh) { now.go = READY; this.tell(); } else if (this.in.size ? now.t > STAY : now.ph === 'low' && this.empty > LINGER) this.leave(); } // they got in, they stayed in, or nobody is there to bring back up
    else if (!this.in.size) { now.go = null; this.tell(); } else if (now.go <= 0) this.leave();
  }
}
