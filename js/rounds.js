// The rules of the three game modes. Only the host runs this; poses go in, messages come out.
import { Vector3 } from '../vendor/three.module.js';
import { AREA, areaAt } from './areas.js';
import { acidAt } from './canyon.js';
import { touched, OUT, FALL, TILES } from './hex.js';
import { Brain } from './hound.js';
import { spawnCells, flood, open, N } from './facility.js';
export const WAIT = 10, OVER = 5, FULLHP = 100, BORED = 30;
const SHOVE = { acid: 1, hex: 1 };

export class Round {
  /** mods(id): {power, blades, spear, smash} from the admin menu. smash(id, direction, by): that player's head bursts. renew(id): and this makes them whole again. emit(m): tell everyone. pose(id): {head:{p}, hands:[{p}]} or null. name(id). fists(): [{player, i, p, vel}], for the monster also since (how long that hand has been closed) and man (who hangs in it). carried(id): { by, h } when that player hangs in somebody's hand. ward(id): is that player invincible? spite(id, i, direction): the hand of whoever hit them bursts. */
  constructor(mode, { emit, pose, name, fists, mods = () => null, smash = () => {}, renew = () => {}, carried = () => null, ward = () => false, spite = () => {}, plan, rnd = Math.random }) { Object.assign(this, { mode, emit, pose, name, fists, mods, smash, renew, carried, ward, spite, plan, rnd, ph: 'idle', time: 0, ids: new Map(), last: '', tiles: new Map(), talk: 0, still: new Map(), hits: new Map() }); }
  alive() { return [...this.ids].filter(([, s]) => s.alive).map(([id]) => id); }
  info() { return { t: 'g', m: this.mode, ph: this.ph, time: Math.round(this.time * 100) / 100, ids: [...this.ids].map(([id, s]) => [id, s.alive ? 1 : 0, s.hp]), last: this.last }; }
  tell() { this.talk = 1; this.emit(this.info()); }
  /** True when they are in. Doors shut just before the start. */
  enter(id) { if (this.ids.get(id)?.alive) return true; if (this.ph !== 'idle' && !(this.ph === 'wait' && this.time < WAIT - 1.5)) return false; if (this.ph === 'idle') { this.ph = 'wait'; this.time = 0; this.ids.clear(); } this.ids.set(id, { alive: true, hp: FULLHP }); this.tell(); return true; }
  leave(id) { const s = this.ids.get(id); if (!s) return; if (this.ph === 'play' && s.alive) this.out(id, 'left'); this.ids.delete(id); if (this.ph === 'wait' && !this.ids.size) this.ph = 'idle'; this.tell(); }
  out(id, why) { const s = this.ids.get(id); if (!s?.alive) return; s.alive = false; this.lastOut = id; this.emit({ t: 'out', m: this.mode, id, why, time: Math.round(this.time) }); this.tell(); }
  start() { this.ph = 'play'; this.time = 0; this.n0 = this.ids.size; this.tiles.clear(); this.still.clear(); this.lastOut = null; this.calm = 0; if (this.mode === 'blackout') { const c = spawnCells(this.plan)[0], D = flood(this.plan.grid, ...c), far = []; for (let i = 0; i < N * N; i++) if (D[i] > 38 && D[i] < 60 && open(this.plan.grid, i % N, (i / N) | 0)) far.push(i); const k = far[Math.floor(this.rnd() * far.length)]; this.brain = new Brain(this.plan.grid, [k % N, (k / N) | 0], this.rnd); this.told = 0; } this.tell(); }
  finish() { const a = this.alive(), w = a[0] ?? this.lastOut; this.ph = 'over'; this.secs = Math.round(this.time); this.last = a.length > 1 ? 'NOTHING CAN HURT THE LAST ONES' : this.n0 > 1 && w !== null && w !== undefined ? `${this.name(w)} WON` : `SURVIVED ${Math.floor(this.time / 60)}:${String(Math.floor(this.time % 60)).padStart(2, '0')}`; this.overAt = 0; this.emit({ t: 'won', m: this.mode, id: this.n0 > 1 && a.length < 2 ? w ?? -1 : -1, text: this.last }); this.tell(); }
  noise(id, p) { if (this.brain && this.ph === 'play' && this.ids.get(id)?.alive) this.brain.hear(p.x, p.z); }
  step(dt) {
    if (this.ph === 'idle') return; this.time += dt; this.talk -= dt; if (this.talk < 0) this.tell();
    if (this.ph === 'wait') { if (this.time >= WAIT) this.start(); return; }
    if (this.ph === 'over') { this.overAt += dt; if (this.overAt > OVER) { this.ph = 'idle'; this.brain = null; this.ids.clear(); this.tell(); } return; }
    const here = []; for (const id of this.alive()) { const P = this.pose(id); if (P && areaAt(P.head.p.y) === this.mode) { here.push({ id, P, p: P.head.p }); this.still.set(id, 0); } else { const t = (this.still.get(id) || 0) + dt; this.still.set(id, t); if (this.mode === 'hex' && P && P.head.p.y < AREA.hex && P.head.p.y > 80) this.out(id, 'fell'); else if (t > 4) this.out(id, 'left'); } }
    if (this.mode === 'acid') { const y = AREA.acid + acidAt(this.time); for (const o of here) if (o.p.y - .32 < y) { if (this.ward(o.id)) o.wet = true; else this.out(o.id, 'acid'); } }
    if (this.mode === 'hex') { const hot = new Set(); for (const o of here) { if (o.p.y < OUT + 3) this.out(o.id, 'fell'); else for (const i of touched(o.P)) if (!this.tiles.has(i)) hot.add(i); } if (hot.size) { for (const i of hot) this.tiles.set(i, this.time); this.emit({ t: 'tiles', l: [...hot] }); } }
    if (this.mode === 'blackout') { const got = this.brain.step(dt, here.filter(o => !this.ward(o.id))); if (this.brain.roar) { this.brain.roar = false; this.emit({ t: 'roar' }); } if ((this.told -= dt) < 0) { this.told = 1 / 15; const b = this.brain; this.emit({ t: 'hound', d: [b.x, b.z, b.yaw].map(x => Math.round(x * 1e3) / 1e3), s: b.speed ? b.mode : b.mode === 'chase' ? 'chase' : 'roam' }); } if (got !== null && got !== undefined) { this.out(got, 'hound'); this.brain.mode = 'roam'; this.brain.goal = null; this.brain.wait = 4; } }
    if (SHOVE[this.mode]) this.punches(dt, here);
    // only invincible players are left: nobody can lose any more, so it ends soon
    if (this.mode !== 'hex') { const L = this.alive(); this.calm = L.length && L.every(id => this.ward(id)) && (this.mode === 'acid' ? here.length && here.every(o => o.wet) : this.n0 > 1) ? this.calm + dt : 0; if (this.calm > BORED) return this.finish(); }
    const left = this.alive().length; if (left === 0 || (this.n0 > 1 && left === 1)) this.finish();
  }
  /** Fists shove, and hurt in the acid mode. Speed counts relative to the puncher's own body, so running past is no punch. */
  punches(dt, here) {
    for (const o of here) { const s = this.ids.get(o.id); s.v = s.p ? o.p.clone().sub(s.p).divideScalar(dt).clampLength(0, 15).lerp(s.v || new Vector3(), .7) : new Vector3(); s.p = o.p.clone(); }
    for (const h of this.fists()) { const A = here.find(o => o.id === h.player); if (!A || !h.last) continue; const v = h.vel.clone().sub(this.ids.get(A.id).v || new Vector3()), sp = v.length(); if (sp < 2.4 || sp > 25) continue; const mod = this.mods(A.id) || {}, tip = (mod.blades || mod.spear) && h.q ? new Vector3(0, 0, mod.spear ? -1 : -.6).applyQuaternion(h.q) : null;
      for (const o of here) { if (o === A) continue; const key = A.id + ':' + o.id, low = o.p.clone().add(new Vector3(0, -.3, 0)); let d = Math.min(h.p.distanceTo(o.p), h.p.distanceTo(low)); if (tip) for (const u of mod.spear ? [.2, .4, .6, .8, 1] : [.35, .7, 1]) { const q = h.p.clone().addScaledVector(tip, u); d = Math.min(d, q.distanceTo(o.p), q.distanceTo(low)); } if (d > .3 || (this.hits.get(key) || 0) > this.time) continue; const to = o.p.clone().sub(A.p).setY(0); if (to.lengthSq() < 1e-4) to.set(0, 0, 1); if (!tip && v.dot(o.p.clone().sub(h.p).normalize()) < -sp * .5) continue; this.hits.set(key, this.time + .4); if (this.ward(o.id)) { this.spite(A.id, h.i, v.clone().negate()); continue; }
        const k = Math.min(7, 2.6 + sp * .75) * (mod.power ? 1.8 : 1), dir = to.normalize().multiplyScalar(.6).add(v.clone().normalize().setY(0).multiplyScalar(.6)).normalize().multiplyScalar(k).setY(1.6 + k * .28), s = this.ids.get(o.id); if (this.mode === 'acid') s.hp = Math.max(0, s.hp - Math.round((6 + Math.min(12, sp * 1.6)) * (mod.power ? 2.5 : 1) * (tip ? 1.6 : 1))); this.emit({ t: 'hit', m: this.mode, id: o.id, by: A.id, v: [dir.x, dir.y, dir.z].map(x => Math.round(x * 100) / 100), p: [h.p.x, h.p.y, h.p.z].map(x => Math.round(x * 100) / 100), hp: s.hp, s: Math.min(1, sp / 7) }); if (mod.smash && !tip && h.p.distanceTo(o.p) < .3) { this.smash(o.id, v.clone().normalize(), A.id); this.out(o.id, 'ko'); } else if (!s.hp) this.out(o.id, 'ko'); } }
  }
}
export { FALL, TILES };
