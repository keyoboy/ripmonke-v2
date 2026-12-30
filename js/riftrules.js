// Who has which sea scooter, for whoever runs the room. Like minerules.js, it only has to know where everybody's head and hands are.
import { Vector3, Quaternion } from '../vendor/three.module.js';
import { BASE } from './caveplan.js';
import { RACKS, HANG, COUNT } from './scooterplan.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), UP = V(0, 1, 0), num = L => Array.isArray(L) && L.every(Number.isFinite);
/** back: seconds until a scooter that nobody uses hangs in its rack again, reach: how near you have to be to take one, drop: how far from you it can be when you let go, lost: how long you may be out of the Rift with it, hang: let go of it this near to its place in the rack and it hangs there again, glide: seconds until it stops in the water. */
export const LEND = { back: 75, reach: 3.2, drop: 2.5, lost: 1, hang: .9, glide: 1.6 };
/** Where scooter n hangs: { p, q }. */
export function berth(n) { const [x, y, z, a] = RACKS[n >> 1], q = new Quaternion().setFromAxisAngle(UP, a); return { p: V((n & 1 ? 1 : -1) * HANG.x, HANG.y, HANG.z).applyQuaternion(q).add(V(x, y + BASE, z)), q }; }
/** Where one is t seconds after it was let go. s: { a: where that was, b: where it comes to rest, q: how it was turned, fall: it falls there, through the air }. */
export function adrift({ a, b, q, fall }, t) {
  const T = fall ? Math.sqrt(2 * Math.max(.02, a.y - b.y) / 9.8) : LEND.glide, u = Math.min(1, t / T), k = fall ? u * u : 1 - (1 - u) ** 3, f = V(0, 0, -1).applyQuaternion(q), level = new Quaternion().setFromAxisAngle(UP, Math.atan2(-f.x, -f.z)), w = 1 - Math.exp(-t * 2.2);
  return { p: a.clone().lerp(b, k), q: q.clone().slerp(level, w) };
}

export class RiftRules {
  /** o: { emit(message), pose(id) -> { head, hands } or null, here() -> everybody in the Rift, rest(p, v) -> { p, fall }: where something comes to rest that is let go at p with that speed, or null } */
  constructor(o) { Object.assign(this, o); this.list = Array.from({ length: COUNT }, () => this.home()); this.sync = 0; }
  /** One that hangs in its rack. by: who has it, or -1. a: where it was let go, or null. */
  home() { return { by: -1, a: null, b: null, q: null, fall: false, t: 0, away: 0 }; }
  get used() { return this.list.some(s => s.by >= 0 || s.a); }
  info(more) { const r = x => Math.round(x * 1000) / 1000; return { t: 'rift', s: this.list.map(s => (s.by >= 0 ? [s.by] : s.a ? [-1, r(s.t), ...[...s.a.toArray(), ...s.b.toArray(), ...s.q.toArray()].map(r), s.fall ? 1 : 0] : [-1])), ...more }; }
  tell(more) { this.sync = 0; this.emit(this.info(more)); }
  where(n) { const s = this.list[n]; return s.a ? adrift(s, s.t).p : berth(n).p; }
  asked(id, m) {
    const P = this.pose(id), s = Number.isInteger(m.n) && this.list[m.n]; if (!P || !s) return;
    if (m.on) {
      if (s.by === id) return; const p = this.where(m.n); if (s.by >= 0 || !this.here().includes(id) || ![P.head, ...P.hands].some(o => o.p.distanceTo(p) < LEND.reach)) { this.tell(); return; } // too late, or too far away
      this.list.forEach((o, n) => { if (o.by === id) this.lay(n, P); }); this.list[m.n] = { ...this.home(), by: id }; this.tell({ took: [id, m.n] });
    } else if (s.by === id) { this.lay(m.n, P, m); this.tell(); }
  }
  /** Player P lets go of scooter n. m: { p, q, v }: where they say it is, how it is turned and how fast it goes. */
  lay(n, P, m = {}) {
    let p = num(m.p) && m.p.length === 3 ? V(...m.p) : null; const q = num(m.q) && m.q.length === 4 ? new Quaternion(...m.q) : new Quaternion(), v = num(m.v) && m.v.length === 3 ? V(...m.v).clampLength(0, 12) : V(); if (!p || p.distanceTo(P.head.p) > LEND.drop) p = P.hands[0].p.clone().lerp(P.hands[1].p, .5); if (q.lengthSq() < .5) q.identity(); q.normalize();
    const to = p.distanceTo(berth(n).p) < LEND.hang ? null : this.rest(p.clone(), v); this.list[n] = to ? { ...this.home(), a: p, b: to.p, fall: !!to.fall, q } : this.home();
  }
  /** Somebody left the room. */
  gone(id) { let lost = false; this.list.forEach((s, n) => { if (s.by === id) { this.list[n] = this.home(); lost = true; } }); if (lost) this.tell(); }
  step(dt) {
    if (!this.used) return; const L = this.here(); let news = false; this.sync += dt;
    this.list.forEach((s, n) => { s.t += dt; if (s.by >= 0) { s.away = L.includes(s.by) ? 0 : s.away + dt; if (s.away > LEND.lost) { this.list[n] = this.home(); news = true; } } else if (s.a && s.t > LEND.back) { this.list[n] = this.home(); news = true; } });
    if (news || this.sync > 5) this.tell();
  }
}
