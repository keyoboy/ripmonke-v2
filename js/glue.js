// What a hand holds is drawn exactly where the hand is. The physics comes a moment later, and for a guest the
// host's answer a good moment later still, so without this an ape trails behind a hand that moves.
import * as T from '../vendor/three.module.js';
// up to `full` metres it is brought all the way to the hand, from `none` on not at all: then something holds it back. out: how quickly that ends after letting go
export const GLUE = { near: { full: .3, none: .7, in: 14, out: 11 }, far: { full: .8, none: 1.6, in: 12, out: 4, late: true } }; // far: a guest, who sees everything late, and nothing of a part before the host said where it is
const V = (...a) => new T.Vector3(...a), Q = a => new T.Quaternion(...a), ONE = new T.Quaternion();
export class Glue {
  constructor() { this.holds = new Map(); this.moved = []; }
  /** Player `who` holds something in hand i. H: { a, b, r: where on it, in rest space, q: how it lies in the hand }, or null when they let go. */
  set(who, i, H) { const k = who * 2 + i, was = this.holds.get(k); if (H) this.holds.set(k, { ...H, who, i, on: true, w: was && was.a === H.a ? was.w : 0, d: V(), t: Q([0, 0, 0, 1]), at: V() }); else if (was) was.on = false; }
  drop(who) { this.holds.delete(who * 2); this.holds.delete(who * 2 + 1); }
  clear() { this.holds.clear(); this.moved = []; }
  /** Back to where the physics has them. Before anything else moves them. */
  undo() { for (const [P, p, q] of this.moved) { P.g.position.copy(p); P.g.quaternion.copy(q); } this.moved = []; }
  /** hand(who, i): { p, q } as it is drawn, or null. */
  draw(dt, views, hand, G = GLUE.near) {
    const groups = new Map();
    for (const [k, H] of this.holds) {
      const v = views.get(H.a), P = v?.parts.get(H.b), B = v?.model.body(H.b), h = H.on && hand(H.who, H.i); if (!P || !B || (G.late && P.fresh) || (!h && H.w < .01)) { if (!H.on || !v) this.holds.delete(k); continue; }
      H.w = h ? Math.min(1, H.w + dt * G.in * (1.05 - H.w)) : H.w * Math.exp(-dt * G.out); H.at.set(...H.r).sub(V(...B.center)).applyQuaternion(P.g.quaternion).add(P.g.position);
      if (h) { H.d.copy(h.p).sub(H.at); H.t.copy(h.q).multiply(Q(H.q).invert()).multiply(P.g.quaternion.clone().invert()); }
      const on = v.model.connected(H.b), key = `${H.a}:${Math.min(...on)}`; if (!groups.has(key)) groups.set(key, { v, on, list: [] }); groups.get(key).list.push(H);
    }
    for (const { v, on, list } of groups.values()) {
      const one = list.length === 1 && !on.has(0) ? list[0] : null, far = H => { const n = H.d.length(); return H.w * T.MathUtils.clamp((G.none - n) / (G.none - G.full), 0, 1); };
      for (const b of on) {
        const P = v.parts.get(b); if (!P || (G.late && P.fresh)) continue; this.moved.push([P, P.g.position.clone(), P.g.quaternion.clone()]);
        if (one) { const w = far(one), t = ONE.clone().slerp(one.t, w); P.g.position.sub(one.at).applyQuaternion(t).add(one.at).addScaledVector(one.d, w); P.g.quaternion.premultiply(t); continue; } // a loose piece also turns with the hand
        let sum = 0; const d = V(); for (const H of list) { const c = H.b === b ? 1e4 : 1 / (.02 + P.g.position.distanceToSquared(H.at)); sum += c; d.addScaledVector(H.d, c * far(H)); } P.g.position.add(d.divideScalar(sum)); // between two hands every part goes with the nearer one, so it still stretches
      }
    }
  }
}
