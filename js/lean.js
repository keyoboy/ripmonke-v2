// How a player's torso goes along with their head: it leans the way they look and tilt their head, and swings behind when they move.
import { Vector3 as V3, Quaternion as Q4, Euler } from '../vendor/three.module.js';

/** down, up: how much of the head's nod the torso takes over. side: the same for tilting it. most: no further than that, in radians. swing: radians for every metre per second. far: this much in one go is a portal, not a step. */
export const LEAN = { down: .55, up: .35, side: .6, most: .62, swing: .075, sway: .42, quick: 13, slow: 7, far: .8 };
const cap = (x, m) => Math.max(-m, Math.min(m, x)), TURN = new Q4().setFromAxisAngle(new V3(0, 1, 0), Math.PI);

export class Lean {
  constructor() { this.x = this.z = 0; this.vel = new V3(); this.was = null; }
  /** head: where it is { p, q }. frame: which way the torso faces, without any leaning. Returns how far it leans in there. */
  step(head, frame, dt) {
    const back = frame.clone().invert(), h = back.clone().multiply(head.q).multiply(TURN), f = new V3(0, 0, 1).applyQuaternion(h), u = new V3(0, 1, 0).applyQuaternion(h), nod = -Math.asin(cap(f.y, 1)), side = -Math.asin(cap(u.x, 1));
    const d = this.was ? head.p.clone().sub(this.was) : new V3(); this.was = head.p.clone(); if (d.length() > LEAN.far) { d.set(0, 0, 0); this.vel.set(0, 0, 0); }
    this.vel.lerp(d.divideScalar(Math.max(dt, .001)), 1 - Math.exp(-dt * LEAN.slow)); const v = this.vel.clone().applyQuaternion(back), k = 1 - Math.exp(-dt * LEAN.quick);
    this.x += (cap(nod * (nod > 0 ? LEAN.down : LEAN.up), LEAN.most) + cap(v.z * LEAN.swing, LEAN.sway) - this.x) * k; this.z += (cap(side * LEAN.side, LEAN.most) - cap(v.x * LEAN.swing, LEAN.sway) - this.z) * k;
    return new Q4().setFromEuler(new Euler(this.x, 0, this.z));
  }
}
