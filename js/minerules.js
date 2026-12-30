// What happens in the third level of the mine and in the Rift under it, for whoever runs the room: whether the flying saucer is open, which ores have been mined, and the
// boulder. Like caverules.js, it only has to know where everybody's head and hands are.
import { Vector3, Quaternion, Euler } from '../vendor/three.module.js';
import { BASE } from './caveplan.js';
import { SAUCER, HATCH, LEVERS, PIT, BOULDER, PRINTS } from './abyssplan.js';
import { inWay } from './riftplan.js';
import { PLACES, Lode, draw } from './oreplan.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
/** Hits until an ore breaks, seconds between two hits, seconds until another one has grown instead of it (the last of them you see it grow), how far from it your head may be, and seconds until one that nobody goes on with is whole again. */
export const VEIN = { hits: 4, wait: .2, back: 180, grow: 25, reach: 4.2, whole: 30 };
/** Seconds the hatch of the saucer needs, and how far it is open (0 to 1) t seconds after it began to open or to shut. */
export const FOLD = 2.6, folded = (open, t) => (open ? ease(t / FOLD) : 1 - ease(t / FOLD));
/** How big what is left of an ore is after n hits, t seconds after the last one. Of a broken one there is only a stump, and that crumbles. */
export const sizeOf = (n, t = 0) => (n < VEIN.hits ? 1 - n * .09 : .2 * (1 - ease((t - 2) / 4)));
/** How big the next one is by then. It grows somewhere else. */
export const grown = t => ease((t - VEIN.back + VEIN.grow) / VEIN.grow);

/** From the saucer into the world: it lies there crooked. */
export const SHIP = { p: V(SAUCER.x, SAUCER.y + BASE, SAUCER.z), q: new Quaternion().setFromEuler(new Euler(SAUCER.tilt[0], SAUCER.turn, SAUCER.tilt[1], 'YXZ')) };
const back = SHIP.q.clone().invert();
export const aboard = p => p.clone().sub(SHIP.p).applyQuaternion(back), ashore = (x, y, z) => V(x, y, z).applyQuaternion(SHIP.q).add(SHIP.p);
export const lever = i => ashore(...LEVERS[i].slice(0, 3));
/** Would the hatch squash somebody whose head is at p when it shuts? */
export const underfoot = p => { const l = aboard(p); return Math.abs(l.x) < HATCH.w / 2 + .3 && l.y > -1.6 && l.y < 2.7 && l.z > HATCH.z - .45 && l.z < HATCH.z + 2.7; };

/** The boulder on the pit. hold: how long two players have to push, near: how close to a print the middle of a hand has to be, and how close it has to stay. */
export const SHOVE = { hold: 1.4, near: .20, stay: .32 };
/** Where the prints are as long as it has not moved. */
export const prints = PRINTS.map(L => L.map(o => V(PIT.x + o.p[0], PIT.y + BOULDER.up + o.p[1] + BASE, PIT.z + o.p[2])));
/** Do these two hands lie on pair k? Either way round. */
export const presses = (hands, k, r = SHOVE.near) => { const [a, b] = prints[k], [p, q] = hands.map(h => h.p); return (p.distanceTo(a) < r && q.distanceTo(b) < r) || (p.distanceTo(b) < r && q.distanceTo(a) < r); };
/** Is somebody whose head is at p down in the pit, or on the way up to it from the Rift? */
export const inPit = p => (Math.hypot(p.x - PIT.x, p.z - PIT.z) < PIT.wide + .4 && p.y < PIT.y + BASE - .9 && p.y > PIT.low + BASE - 2) || (p.z > -91 && inWay(p.x, p.y - BASE, p.z, .6));
/** How long it rocks in its hollow until it lies still. */
export const ROCK = 2.4;
/** t seconds after it was pushed: how far it has rolled (metres), where its middle is, and how far it has turned (radians). */
export function rolled(t) {
  const { r, to, far, way, secs } = BOULDER, k = Math.max(0, Math.min(1, t / secs)), u = t - secs, s = far * k ** 1.9 + (u > 0 && u < ROCK ? .13 * Math.sin(u * 5.4) * Math.exp(-u * 1.7) * (1 - u / ROCK) : 0), at = i => way[Math.max(0, Math.min(way.length - 1, i))], x = s / .2, i = Math.floor(x), f = x - i, over = Math.min(s, PIT.r);
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], y = b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); return { s, p: V(PIT.x + to[0] * s, PIT.y + BASE + y, PIT.z + to[1] * s), turn: Math.asin(PIT.r / r) - Math.asin((PIT.r - over) / r) + (s - over) / r };
}

/** Time goes by for the ores that were hit: a broken one makes room for the next, and one that nobody goes on with is whole again after a while. */
export function mend(worn, dt) { for (const [i, w] of worn) if (w.n && (w.t += dt) > (w.n < VEIN.hits ? VEIN.whole : VEIN.back)) { const g = w.n < VEIN.hits ? w.g : w.g + 1; if (g) worn.set(i, { g, n: 0, t: 0 }); else worn.delete(i); } }

export class MineRules {
  /** o: { emit(message), pose(id) -> { head, hands } or null, here() -> everybody in the caves } */
  constructor(o) { Object.assign(this, o); this.plant(); this.open = false; this.t = 99; this.gone = false; this.rt = 99; this.push = 0; this.by = [null, null]; /* who has their hands on the boulder */ this.worn = new Map(); /* slot -> { g: how many ores were mined there before, n: hits, t: seconds since the last one } */ this.last = new Map(); this.time = 0; this.sync = 0; }
  /** Draws what grows where, for as long as somebody is down there. */
  plant() { this.seed = draw(); this.lode = new Lode(this.seed); }
  /** Is anything not the way it was at the start? */
  get used() { return this.open || this.gone || this.worn.size > 0; }
  info(more) { const r = x => Math.round(x * 100) / 100; return { t: 'mine', s: this.seed, h: [this.open ? 1 : 0, r(Math.min(this.t, 99))], v: [...this.worn].map(([i, w]) => [i, w.g, w.n, r(w.t)]), b: [this.gone ? 1 : 0, r(Math.min(this.rt, 99))], ...more }; }
  tell(more) { this.sync = 0; this.emit(this.info(more)); }
  /** Everything as it was, but for the ores: those are drawn anew. */
  clear() { this.worn.clear(); this.plant(); if (this.open) this.t = 0; this.open = false; this.gone = false; this.rt = 99; this.push = 0; this.tell(); }
  asked(id, m) {
    const P = this.pose(id); if (!P) return; const near = (p, r) => P.head.p.distanceTo(p) < r || P.hands.some(h => h.p.distanceTo(p) < r);
    if (m.do === 'lever') { const i = m.i === 1 ? 1 : 0; if (!near(lever(i), 2.8) || this.t < FOLD) return; if (this.open && this.crowded()) { this.tell({ no: [id, i] }); return; } this.open = !this.open; this.t = 0; this.tell({ pull: [id, i] }); }
    else if (m.do === 'mine') {
      if (!Number.isInteger(m.n) || !PLACES[m.n] || this.time - (this.last.get(id) ?? -9) < VEIN.wait) return; const w = this.worn.get(m.n) || { g: 0, n: 0, t: 0 }; if (w.g !== m.g || w.n >= VEIN.hits || !near(this.lode.ore(m.n, w.g).p, VEIN.reach)) return;
      this.last.set(id, this.time); w.n++; w.t = 0; this.worn.set(m.n, w); this.emit({ t: 'mine', hit: [id, m.n, w.g, w.n] });
    }
  }
  crowded() { return this.here().some(id => { const P = this.pose(id); return P && underfoot(P.head.p); }); }
  /** Two players have to push at the same time, each with both hands on a pair of prints. */
  heave(dt) {
    const L = this.here(), on = (id, k, r) => { const P = this.pose(id); return !!P && L.includes(id) && presses(P.hands, k, r); }; for (const k of [0, 1]) { if (this.by[k] !== null && !on(this.by[k], k, SHOVE.stay)) this.by[k] = null; this.by[k] ??= L.find(id => id !== this.by[1 - k] && on(id, k)) ?? null; }
    this.push = this.by.includes(null) ? Math.max(0, this.push - dt * 2) : this.push + dt; if (this.push >= SHOVE.hold) { this.gone = true; this.rt = 0; this.push = 0; const by = this.by; this.by = [null, null]; this.tell({ heave: by }); }
  }
  step(dt) {
    if (!this.gone) { if (this.here().some(id => { const P = this.pose(id); return P && inPit(P.head.p); })) { this.gone = true; this.rt = 99; this.tell(); /* a new room, while somebody is down there: it must not shut them in */ } else this.heave(dt); } this.rt += dt;
    this.time += dt; this.t += dt; this.sync += dt; mend(this.worn, dt);
    if (!this.open && this.t < FOLD * .85 && this.crowded()) { this.open = true; this.t = FOLD * (1 - Math.min(1, this.t / FOLD)); this.tell(); } // somebody is in the way: it goes back down
    if (this.used && this.sync > 5) this.tell();
  }
}
