// Be the monster: one player is picked to hunt the others through the backrooms. Only the host runs this.
import { Round, OVER } from './rounds.js';
import { areaAt } from './areas.js';
export const PICK = 5, HEAD = 12, LONG = 240, TRY = 90; // seconds: countdown, head start, round, practice alone
const REACH = .34, SWING = .5; // a swung fist gets further than a touch

export class Hunt extends Round {
  constructor(o) { super('monster', o); this.who = -1; }
  info() { return { ...super.info(), ids: [...this.ids].map(([id, s]) => [id, s.alive ? 1 : 0, s.slot || 0]), who: this.who, n: this.n0 || 0 }; }
  /** The room is always open. Whoever comes during a round waits there for the next one. */
  enter(id) { if (!this.ids.has(id)) { this.ids.set(id, { alive: false }); this.tell(); } return true; }
  leave(id) { const s = this.ids.get(id); if (!s) return; if (s.alive) this.out(id, 'left'); this.ids.delete(id); if (!this.ids.size) { this.ph = 'idle'; this.who = -1; } this.tell(); }
  press(id) { if (!this.ids.has(id) || this.ph !== 'idle') return false; this.ph = 'wait'; this.time = 0; this.tell(); return true; }
  start() {
    const all = [...this.ids.keys()], pool = all.filter(id => all.length < 2 || id !== this.was), slots = Array.from({ length: 24 }, (_, i) => i); this.ph = 'play'; this.time = 0; this.n0 = all.length; this.still.clear();
    this.who = this.was = pool[Math.floor(this.rnd() * pool.length)]; this.renew(this.who); /* the monster starts in one piece */ for (const s of this.ids.values()) { s.alive = true; s.slot = slots.splice(Math.floor(this.rnd() * slots.length), 1)[0] || 0; } this.tell();
  }
  prey() { return this.alive().filter(id => id !== this.who); }
  end(ids, text) { this.ph = 'over'; this.overAt = 0; this.last = text; this.emit({ t: 'won', m: 'monster', id: -1, ids, text }); this.tell(); }
  step(dt) {
    if (this.ph === 'idle') return; this.time += dt; this.talk -= dt; if (this.talk < 0) this.tell();
    if (this.ph === 'wait') { if (this.time >= PICK) this.start(); return; }
    if (this.ph === 'over') { if ((this.overAt += dt) > OVER) { this.ph = 'idle'; this.who = -1; for (const s of this.ids.values()) s.alive = false; this.tell(); } return; }
    for (const id of this.alive()) { const P = this.pose(id), t = P && areaAt(P.head.p.y) === 'monster' ? 0 : (this.still.get(id) || 0) + dt; this.still.set(id, t); if (t > 6) this.out(id, 'left'); }
    const M = this.ids.get(this.who)?.alive && this.pose(this.who); if (this.n0 < 2) { if (!M || this.time >= TRY) this.end([], 'PRACTICE OVER'); return; }
    if (!M) return this.end(this.prey(), 'THE MONSTER LEFT');
    if (this.time > HEAD) for (const id of this.prey()) {
      const P = this.pose(id); if (!P) continue; const h = P.head.p, hit = this.fists().find(f => { const s = f.last && f.player === this.who ? f.vel.length() : 0; return s > 2.3 && s < 25 && f.p.distanceTo(h) < SWING && f.vel.dot(h.clone().sub(f.p)) > 0; }), near = hit || [M.head, ...M.hands].some(o => Math.min(o.p.distanceTo(h), Math.hypot(o.p.x - h.x, o.p.y - h.y + .3, o.p.z - h.z)) < REACH);
      if (near && !this.plan.wall(M.head.p.x, M.head.p.z, h.x, h.z)) { this.smash(id, hit ? hit.vel.clone().normalize() : h.clone().sub(M.head.p).normalize(), this.who); this.out(id, 'monster'); }
    }
    const left = this.prey(); if (!left.length) this.end([this.who], `${this.name(this.who)} CAUGHT EVERYONE`); else if (this.time >= LONG) this.end(left, left.length > 1 ? 'THE SURVIVORS WIN' : `${this.name(left[0])} SURVIVED`);
  }
}
