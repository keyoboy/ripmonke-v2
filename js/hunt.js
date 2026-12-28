// Be the monster: one player is picked to hunt the others through the backrooms. Only the host runs this.
import { Round, OVER } from './rounds.js';
import { areaAt } from './areas.js';
import { CARRY } from './carry.js';
export const PICK = 5, HEAD = 12, LONG = 240, TRY = 90; // seconds: countdown, head start, round, practice alone
const REACH = .34, SWING = .5, BITE = .27, FAR = 4; // metres: a swung fist gets further than a touch, its teeth are close to its eyes, and nobody's arms are as long as FAR
const TOUCH = .3, OPEN = .18, CHEW = .8, CALM = .7; // seconds: how long a touch takes, how long a hand that hits somebody while it is open may still close around them, how long it has to hold somebody before it bites, and how long it leaves them alone after letting go

export class Hunt extends Round {
  constructor(o) { super('monster', o); this.who = -1; this.close = new Map(); }
  info() { return { ...super.info(), ids: [...this.ids].map(([id, s]) => [id, s.alive ? 1 : 0, s.slot || 0]), who: this.who, n: this.n0 || 0 }; }
  /** The room is always open. Whoever comes during a round waits there for the next one. */
  enter(id) { if (!this.ids.has(id)) { this.ids.set(id, { alive: false }); this.tell(); } return true; }
  leave(id) { const s = this.ids.get(id); if (!s) return; if (s.alive) this.out(id, 'left'); this.ids.delete(id); if (!this.ids.size) { this.ph = 'idle'; this.who = -1; } this.tell(); }
  press(id) { if (!this.ids.has(id) || this.ph !== 'idle') return false; this.ph = 'wait'; this.time = 0; this.tell(); return true; }
  start() {
    const all = [...this.ids.keys()], pool = all.filter(id => all.length < 2 || id !== this.was), slots = Array.from({ length: 24 }, (_, i) => i); this.ph = 'play'; this.time = 0; this.n0 = all.length; this.still.clear(); this.close.clear();
    this.who = this.was = pool[Math.floor(this.rnd() * pool.length)]; this.renew(this.who); /* the monster starts in one piece */ for (const s of this.ids.values()) { s.alive = true; s.slot = slots.splice(Math.floor(this.rnd() * slots.length), 1)[0] || 0; } this.tell();
  }
  prey() { return this.alive().filter(id => id !== this.who); }
  end(ids, text) { this.ph = 'over'; this.overAt = 0; this.last = text; this.emit({ t: 'won', m: 'monster', id: -1, ids, text }); this.tell(); }
  /**
   * Which way the monster bursts the head h of this player, or null if it doesn't. A swung fist does it at once. An open hand and a touch take a moment, so that there is time to squeeze grip and pick them up instead.
   * Whoever is in its hand only dies from its other fist or its teeth.
   */
  caught(id, h, M, dt) {
    const F = this.fists().filter(f => f.player === this.who), busy = i => F.some(f => f.i === i && (f.man || f.since < CARRY.late)), C = this.carried(id), S = this.close.get(id) || { t: 0, calm: 0, held: 0 }, by = C?.by === this.who ? F.find(f => f.i === C.h) : null; this.close.set(id, S);
    const speed = f => (by ? f.vel.clone().sub(by.vel) : f.vel.clone()), swung = f => { const v = speed(f), s = f.last && f !== by && !busy(f.i) ? v.length() : 0; return s > 2.3 && s < 25 && f.p.distanceTo(h) < SWING && v.dot(h.clone().sub(f.p)) > 0; };
    if (by) { S.held += dt; S.calm = CALM; S.t = 0; } else { S.held = 0; if ((S.calm -= dt) > 0) return null; }
    const hit = F.find(swung); if (hit && (by || hit.since !== Infinity)) { S.fist = hit.i; return speed(hit); } if (hit) S.hit ||= { i: hit.i, way: speed(hit), t: OPEN };
    if (S.hit) { if (by || busy(S.hit.i)) S.hit = null; else if ((S.hit.t -= dt) <= 0) { S.fist = S.hit.i; return S.hit.way.clone(); } } if (by) S.fist = -1; if (by) return S.held > CHEW && M.head.p.distanceTo(h) < BITE ? h.clone().sub(M.head.p) : null;
    S.fist = M.hands.findIndex((o, i) => !busy(i) && Math.min(o.p.distanceTo(h), Math.hypot(o.p.x - h.x, o.p.y - h.y + .3, o.p.z - h.z)) < REACH); const near = [M.head, ...M.hands.filter((_, i) => !busy(i))].some(o => Math.min(o.p.distanceTo(h), Math.hypot(o.p.x - h.x, o.p.y - h.y + .3, o.p.z - h.z)) < REACH);
    S.t = near ? S.t + dt : Math.max(0, S.t - dt / 2); return S.t > TOUCH ? h.clone().sub(M.head.p) : null;
  }
  step(dt) {
    if (this.ph === 'idle') return; this.time += dt; this.talk -= dt; if (this.talk < 0) this.tell();
    if (this.ph === 'wait') { if (this.time >= PICK) this.start(); return; }
    if (this.ph === 'over') { if ((this.overAt += dt) > OVER) { this.ph = 'idle'; this.who = -1; for (const s of this.ids.values()) s.alive = false; this.tell(); } return; }
    for (const id of this.alive()) { const P = this.pose(id), t = P && areaAt(P.head.p.y) === 'monster' ? 0 : (this.still.get(id) || 0) + dt; this.still.set(id, t); if (t > 6) this.out(id, 'left'); }
    const M = this.ids.get(this.who)?.alive && this.pose(this.who); if (this.n0 < 2) { if (!M || this.time >= TRY) this.end([], 'PRACTICE OVER'); return; }
    if (!M) return this.end(this.prey(), 'THE MONSTER LEFT');
    if (this.time > HEAD) for (const id of this.prey()) {
      const P = this.pose(id); if (!P) continue; const h = P.head.p, S = this.close.get(id);
      if (M.head.p.distanceTo(h) > FAR || this.plan.wall(M.head.p.x, M.head.p.z, h.x, h.z)) { if (S) { S.t = 0; S.hit = null; S.calm -= dt; } continue; } // a touch through a wall is none, not even the beginning of one
      const way = this.caught(id, h, M, dt); if (way && this.ward(id)) { const S = this.close.get(id); S.t = 0; S.hit = null; S.calm = 1.5; if (S.fist >= 0) this.spite(this.who, S.fist, way.negate()); } else if (way) { this.smash(id, way.normalize(), this.who); this.out(id, 'monster'); }
    }
    const left = this.prey(); if (!left.length) this.end([this.who], `${this.name(this.who)} CAUGHT EVERYONE`); else if (this.time >= LONG) this.end(left, left.length > 1 ? 'THE SURVIVORS WIN' : `${this.name(left[0])} SURVIVED`);
  }
}
