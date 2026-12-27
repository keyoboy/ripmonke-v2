// Hand-driven movement: your hands stick to what they touch and your body moves instead.
// `cast(from, delta, radius)` returns {t: 0..1, n: Vector3} for the first solid thing hit, or null.
import { Vector3, Quaternion } from '../vendor/three.module.js';

const HAND_R = .045, HEAD_R = .13, BODY_R = .13, G = 9.8;
export const SPIN = 5.6, FLY = .2; // how fast you roll in the air (radians a second), and how long you must be off the ground first
const T = () => new Vector3(), UPRIGHT = new Quaternion();

export class Locomotion {
  /** floor(x, z) is the terrain height; hands are never left below it. */
  constructor(cast, floor = () => -Infinity) {
    this.cast = cast; this.floor = floor; this.off = [false, false]; // off: that arm is gone
    this.soft = () => false; // soft(p): a hand here is pressing buttons, so it touches nothing and pushes nobody
    this.offset = T();            // rig position
    this.vel = T();
    this.hands = [this.hand(), this.hand()];
    this.lastHead = null; this.history = []; this.jumps = 0;
    this.maxJump = 6.5; this.jumpMul = 1.12; this.armLength = 1.15;
    this.tilt = new Quaternion(); this.spin = [0, 0]; this.air = 0; this.levelling = false; // rolling over in the air
    this.events = []; this.handsSolid = true; // off for mouse and keyboard
  }
  hand() { return { last: null, touching: false, pos: T(), n: new Vector3(0, 1, 0) }; }
  /**
   * Rolls the whole player over around their head while they are in the air, and puts them upright again as soon as they touch something.
   * x: to the right, y: forwards (-1 to 1). headL: the head in rig space before this roll, yaw: where it looks. Call before update().
   */
  flip(dt, x, y, headL, yaw) {
    const held = this.grounded || this.hands.some(h => h.touching); this.air = held ? 0 : this.air + dt; const fly = this.air > FLY, was = this.tilt.clone(), a = 2 * Math.acos(Math.min(1, Math.abs(was.w)));
    if (held && a > .01) this.levelling = true; if (this.levelling) { this.spin = [0, 0]; this.tilt.slerp(UPRIGHT, 1 - Math.exp(-dt * 11)); if (a < .02) { this.tilt.identity(); this.levelling = false; } }
    else {
      const k = 1 - Math.exp(-dt * 10); this.spin = [this.spin[0] + ((fly ? x : 0) * SPIN - this.spin[0]) * k, this.spin[1] + ((fly ? y : 0) * SPIN - this.spin[1]) * k]; if (Math.abs(this.spin[0]) + Math.abs(this.spin[1]) < .01) return;
      const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).applyQuaternion(this.tilt), ahead = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(this.tilt);
      this.tilt.premultiply(new Quaternion().setFromAxisAngle(right, -this.spin[1] * dt)).premultiply(new Quaternion().setFromAxisAngle(ahead, this.spin[0] * dt)).normalize();
    }
    this.offset.add(headL.clone().applyQuaternion(was)).sub(headL.clone().applyQuaternion(this.tilt)); // the head stays where it is
  }
  /** Upright at once, with the head where it is. */
  upright(headL) { this.offset.add(headL.clone().applyQuaternion(this.tilt)).sub(headL); this.tilt.identity(); this.spin = [0, 0]; this.levelling = false; }
  /** Knocked flying: for a moment your hands hold on to nothing. */
  shove(v) { this.vel.copy(v); this.shoved = .32; this.history.length = 0; for (const h of this.hands) h.touching = false; }
  teleport(p, headLocal) {
    this.jumps = (this.jumps || 0) + 1; this.tilt.identity(); this.spin = [0, 0]; this.air = 0; this.levelling = false;
    this.offset.set(p.x - headLocal.x, p.y - headLocal.y, p.z - headLocal.z);
    this.vel.set(0, 0, 0); this.history.length = 0; this.lastHead = null;
    for (const h of this.hands) { h.last = null; h.touching = false; }
  }
  /** Where a hand stops when stretched from the head straight to p. */
  reach(head, p) { return this.sweep(head, p.clone().sub(head), HAND_R, false).p; }
  /** Slides a sphere along `d` starting at `from`; returns where it ends and what it hit. */
  sweep(from, d, r, slide) {
    const p = from.clone(); let rest = d.clone(), hit = null;
    for (let i = 0; i < (slide ? 3 : 1) && rest.lengthSq() > 1e-10; i++) {
      const c = this.cast(p, rest, r);
      if (!c) { p.add(rest); break; }
      hit = c.n;
      const len = rest.length();
      p.addScaledVector(rest, Math.max(0, c.t - .002 / len));
      rest.multiplyScalar(1 - c.t); rest.addScaledVector(c.n, -Math.min(0, rest.dot(c.n)));
    }
    return { p, hit };
  }
  /** headL, handsL: tracked positions in rig space (already turned to world axes). */
  update(dt, headL, handsL) {
    this.events.length = 0;
    dt = Math.min(dt, .05);
    const head = headL.clone().add(this.offset);
    const raw = handsL.map(h => {
      const p = h.clone().add(this.offset), d = p.clone().sub(head);
      if (d.length() > this.armLength) p.copy(head).add(d.setLength(this.armLength));
      return p;
    });
    if (!this.lastHead) { this.lastHead = head.clone(); for (const h of this.hands) h.last = null; }
    // A hand (re)starts from the head outwards, so it can never begin under the ground or inside a tree.
    raw.forEach((p, i) => { const h = this.hands[i]; if (!h.last || h.last.y < this.floor(h.last.x, h.last.z) - .12) { h.last = this.reach(head, p); h.pos.copy(h.last); h.touching = false; } });
    const start = this.offset.clone(), soft = raw.map((p, i) => { const s = this.soft(p) || this.shoved > 0 || (this.levelling && Math.abs(this.tilt.w) < .97), h = this.hands[i]; if (h.soft && !s) { h.last.copy(this.reach(head, p)); h.touching = false; } return h.soft = s; });
    // a tracking glitch must not fling the player
    raw.forEach((p, i) => { if (p.distanceTo(this.hands[i].last) > 1.2) { this.hands[i].last.copy(this.reach(head, p)); this.hands[i].touching = false; } });

    this.shoved = Math.max(-1, (this.shoved ?? -1) - dt);
    const push = []; const now = [false, false];
    if (this.handsSolid) raw.forEach((p, i) => {
      if (this.off[i] || soft[i]) return;
      const h = this.hands[i], d = p.clone().sub(h.last); d.y -= 2 * G * dt * dt;
      const s = this.sweep(h.last, d, HAND_R, true);
      if (s.hit) {
        push.push((h.touching ? h.last : s.p).clone().sub(p));
        now[i] = true; h.n.copy(s.hit);
        if (!h.touching) this.events.push({ hand: i, speed: d.length() / dt, n: s.hit.clone(), p: s.p.clone() });
      }
    });
    const move = T();
    for (const m of push) move.add(m);
    if (push.length === 2) move.multiplyScalar(.5);
    if (push.length) this.vel.set(0, 0, 0);
    else { this.vel.y -= G * dt; move.addScaledVector(this.vel, dt); }

    // keep head and body out of walls; headset motion counts too
    const headMove = head.clone().sub(this.lastHead).add(move);
    const hs = this.sweep(this.lastHead, headMove, HEAD_R, true);
    let end = hs.p; this.grounded = false;
    const down = new Vector3(0, -.34, 0);
    const bs = this.sweep(this.lastHead.clone().addScaledVector(down, .3), end.clone().sub(this.lastHead).addScaledVector(down, .7), BODY_R, false);
    if (bs.hit) {
      const want = end.clone().add(down), fix = bs.p.clone().sub(want);
      const up = fix.dot(bs.hit);
      if (up > 0) { const lift = this.sweep(end, bs.hit.y > .8 ? new Vector3(0, Math.min(up / bs.hit.y, .12), 0) : bs.hit.clone().multiplyScalar(Math.min(up, .12)), HEAD_R, false); end = lift.p; }
      if (bs.hit.y > .6 && !(this.shoved > 0)) this.grounded = true;
      if (!push.length) { const v = this.vel.dot(bs.hit); if (v < 0) this.vel.addScaledVector(bs.hit, -v); if (this.grounded) this.vel.multiplyScalar(Math.exp(-6 * dt)); if (bs.hit.y > .8 && !(this.shoved > 0)) { const v = this.vel.length(); this.vel.multiplyScalar(v < .2 ? 0 : 1 - .6 * G * dt / v); } /* your body grips gentle slopes */ }
    }
    if (hs.hit && !push.length) { const v = this.vel.dot(hs.hit); if (v < 0) this.vel.addScaledVector(hs.hit, -v); }
    this.offset.add(end).sub(head);
    this.lastHead = end.clone();
    const delta = this.offset.clone().sub(start);

    raw.forEach((p, i) => {
      const h = this.hands[i]; p.add(delta);
      if (!this.handsSolid || this.off[i] || soft[i]) { h.last.copy(p); h.pos.copy(p); h.touching = false; return; }
      const s = this.sweep(h.last, p.clone().sub(h.last), HAND_R, true);
      if (s.hit) { now[i] = true; h.n.copy(s.hit); }
      h.last.copy(s.hit ? s.p : p);
      // Unstick: the hand is held up by something but the straight way to the real hand is open.
      const gap = h.last.distanceTo(p);
      if (now[i] && gap > .1) {
        const r = this.reach(this.lastHead, p);
        if (r.distanceTo(p) < .01 || gap > .75) { h.last.copy(r); now[i] = false; if (gap > .3) this.jumps++; }
      }
      h.touching = now[i]; h.pos.copy(h.last);
    });

    this.history.push([delta.clone().divideScalar(dt), dt]);
    let t = 0; const avg = T();
    for (let i = this.history.length - 1; i >= 0; i--) { avg.addScaledVector(this.history[i][0], this.history[i][1]); t += this.history[i][1]; if (t > .09) { this.history.splice(0, i); break; } }
    avg.divideScalar(t || 1);
    if (push.length && avg.length() > .4) {
      avg.multiplyScalar(this.jumpMul); if (avg.length() > this.maxJump) avg.setLength(this.maxJump);
      this.vel.copy(avg);
    }
    if (![this.offset.x, this.offset.y, this.offset.z, this.vel.x, this.vel.y, this.vel.z].every(Number.isFinite)) { this.offset.copy(start); this.vel.set(0, 0, 0); this.lastHead = null; }
    return delta;
  }
}
