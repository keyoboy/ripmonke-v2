// How apes move when nobody is pulling them apart: knuckle walking, galloping, looking around and
// small gestures. It only decides where things should be; the muscles in apesim.js do the rest.
import { Vector3 as V3, Quaternion as Q4, Euler, Matrix4 } from '../vendor/three.module.js';
import { JOINTS, S } from './ape.js';

const V = (x = 0, y = 0, z = 0) => new V3(x, y, z), UP = V(0, 1, 0), TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = t => t * t * (3 - 2 * t);
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Orientation whose x axis is x and whose y axis leans towards pole. */
export const basis = (x, pole) => { const y = pole.clone().addScaledVector(x, -pole.dot(x)); if (y.lengthSq() < 1e-6) y.set(0, 0, 1).addScaledVector(x, -x.z); y.normalize(); return new Q4().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y))); };
const J = n => V(...JOINTS.find(j => j.name === n).anchor);
export const HAND_REST = basis(V(0, -.76, .65).normalize(), V(0, .65, .76)).invert();
const ARM = ['L', 'R'].map(s => {
  const sh = J('shoulder' + s), el = J('elbow' + s), wr = J('wrist' + s), d = el.clone().sub(sh), f = wr.clone().sub(el), pole = el.clone().sub(sh.clone().add(wr).multiplyScalar(.5));
  return { side: s === 'L' ? 1 : -1, sh, l1: d.length(), l2: f.length(), r1: basis(d.normalize(), pole).invert(), r2: basis(f.normalize(), pole).invert() };
});
const PALM = .05; // wrist height of a hand resting on the ground
export const ACTS = { wave: 2.3, beat: 2.2, scratch: 2.6, look: 3, sniff: 2.4, clutch: 3, cry: 4.5 };

/** Turns a wrist target into orientations for upper arm, forearm and hand. */
export function reach(i, sh, wrist, bq, flat, low = 0) {
  const A = ARM[i], to = wrist.clone().sub(sh), far = (A.l1 + A.l2) * .985, dist = clamp(to.length(), .1, far); to.normalize();
  const x = clamp((dist * dist + A.l1 ** 2 - A.l2 ** 2) / (2 * dist), -A.l1, A.l1), y = Math.sqrt(Math.max(0, A.l1 ** 2 - x * x));
  const pole = V(A.side * .8, .1 - .9 * low, -.6 + .3 * low).applyQuaternion(bq); pole.addScaledVector(to, -pole.dot(to)).normalize();
  const up = to.clone().multiplyScalar(x).addScaledVector(pole, y), fore = to.clone().multiplyScalar(dist).sub(up).normalize(); up.normalize();
  return [basis(up, pole).multiply(A.r1), basis(fore, pole).multiply(A.r2), (flat ? basis(flat, UP) : basis(fore, pole)).multiply(HAND_REST)];
}

export class Animator {
  constructor(yaw) { this.yaw = yaw; this.sp = 0; this.phase = Math.random() * TAU; this.t = Math.random() * 50; this.hands = [0, 1].map(() => ({ p: null, from: V(), t: 1, up: false })); this.act = null; this.at = 0; this.blend = [0, 0]; this.gest = [V(), V()]; this.look = new Q4(); this.gaze = 0; this.arm = 0; }
  /** The ground under it moves: f moves a point along with it, turn is how far it turns. */
  along(f, turn) { for (const h of this.hands) { if (h.p) f(h.p); f(h.from); } this.yaw = wrap(this.yaw + turn); }
  play(name, arm = Math.random() < .5 ? 0 : 1) { this.act = name; this.at = 0; this.arm = arm; }
  /** e: {bp, bq, centre, yaw, walk, scared, near, floor(p), usable:[l, r], grabbed: {arm, p}|null, stump: V3|null, thump()} */
  update(dt, e) {
    this.t += dt; const t = this.t; this.yaw = wrap(this.yaw + clamp(wrap(e.yaw - this.yaw), -1, 1) * Math.min(1, dt * (e.scared ? 9 : 5)));
    this.sp += (e.walk - this.sp) * Math.min(1, dt * 4); const sp = this.sp, run = smooth(clamp((sp - .8) / .6, 0, 1)), moving = sp > .1, stride = .36 + .42 * sp;
    const yq = new Q4().setFromAxisAngle(UP, this.yaw), fwd = V(0, 0, 1).applyQuaternion(yq), was = this.phase; if (moving) this.phase += dt * TAU * sp / stride;
    if (this.act) { this.at += dt; if (this.at > ACTS[this.act] || moving || e.scared || e.grabbed) this.act = null; }
    const act = this.act, k = act ? smooth(clamp(Math.min(this.at / .45, (ACTS[act] - this.at) / .35), 0, 1)) : 0, both = e.usable[0] && e.usable[1];

    // torso: breathing, weight shifting onto the planted hand, and a bounding gallop
    const beat = act === 'beat' ? k : 0, sniff = act === 'sniff' ? k : 0, cry = act === 'cry' ? k : 0, shake = cry * (Math.sin(this.at * 21) * .5 + .5) * Math.max(0, Math.sin(this.at * 3.6)), sway = Math.sin(this.phase) * (1 - run);
    const pitch = moving ? .08 + sp * .05 + run * Math.sin(this.phase + .9) * .20 : Math.sin(t * 1.7) * .012 - beat * .20 + sniff * .30 + cry * .16 + shake * .05, roll = (moving ? sway * .085 : Math.sin(t * .6) * .02) + (both ? 0 : e.usable[0] ? -.35 : .35);
    const twist = moving ? sway * .10 : 0, tall = (both ? 1 : .8) + Math.sin(t * 1.7) * .012 + (moving ? (1 - run) * Math.cos(this.phase * 2) * .035 + run * Math.sin(this.phase) * .16 : 0) - beat * .61 - sniff * .10 - cry * (both ? .61 : .41) + shake * .02;
    const body = new Q4().setFromEuler(new Euler(pitch, this.yaw + twist, roll, 'YXZ'));

    // hands: planted until it is their turn to step
    const inBody = p => p.clone().sub(e.centre).applyQuaternion(e.bq).add(e.bp), plant = (q, lift = 0) => { const y = e.floor(q); q.y = (y ?? e.bp.y - .62) + PALM + lift; return q; };
    const arms = ARM.map((A, i) => {
      if (!e.usable[i]) { this.hands[i].p = null; return null; }
      const H = this.hands[i], sh = inBody(A.sh), home = () => sh.clone().add(V(A.side * .06, 0, .09).applyQuaternion(yq));
      if (!H.p || H.p.distanceTo(sh) > 1.1) { H.p = plant(home()); H.t = 1; }
      if (moving) {
        const f = (((this.phase / TAU + i * (.5 - .40 * run)) % 1) + 1) % 1, stance = .58 - .12 * run;
        if (f < stance) { H.up = false; H.t = 1; } else {
          if (!H.up) { H.up = true; H.from.copy(H.p); } const u = (f - stance) / (1 - stance), left = (1 - f + stance * .5) * stride;
          H.p.copy(H.from).lerp(plant(home().addScaledVector(fwd, left)), smooth(u)); H.p.y += Math.sin(u * Math.PI) * (.13 + .06 * run);
        }
      } else {
        H.up = false; const want = plant(home()), off = Math.hypot(want.x - H.p.x, want.z - H.p.z); if (H.t >= 1 && (off > .11 || Math.abs(want.y - H.p.y) > .05) && this.hands[1 - i].t >= 1) { H.t = 0; H.from.copy(H.p); }
        if (H.t < 1) { H.t = Math.min(1, H.t + dt / .3); H.p.copy(H.from).lerp(want, smooth(H.t)); H.p.y += Math.sin(H.t * Math.PI) * .07; }
      }
      // gestures take a hand off the ground
      let goal = null; const g = this.at, mine = this.arm === i || !both;
      if (e.grabbed && e.grabbed.arm !== i) goal = e.grabbed.p.clone().add(V(Math.sin(t * 13), Math.cos(t * 11), Math.sin(t * 9)).multiplyScalar(.035));
      else if (act === 'beat') { const hit = Math.sin(g * 15 + i * Math.PI); goal = inBody(V(A.side * .085, .30, .19 + .15 * Math.max(0, hit))); if (hit < 0 && this.gest[i].w > 0 && k > .9) e.thump?.(goal); this.gest[i].w = hit; }
      else if (act === 'wave' && mine) goal = sh.clone().add(V(A.side * (.16 + .13 * Math.sin(g * 9)), .44, .16).applyQuaternion(yq));
      else if (act === 'scratch' && mine) goal = inBody(V(A.side * .15, .80 * S + .10 + .022 * Math.sin(g * 24), .03));
      else if (act === 'clutch' && e.stump) goal = inBody(e.stump).add(V(0, 0, .05).applyQuaternion(e.bq));
      else if (act === 'cry') goal = inBody(V(A.side * .075, .80 * S - .045 + shake * .012, .20));
      if (goal) this.gest[i].copy(goal); const to = goal ? 1 : 0; this.blend[i] += (to - this.blend[i]) * Math.min(1, dt * 8); const b = smooth(clamp(this.blend[i], 0, 1));
      const wrist = b > .01 ? H.p.clone().lerp(this.gest[i], b) : H.p, tilt = H.up ? -.5 * Math.sin((((this.phase / TAU) % 1) + 1) * Math.PI) : 0;
      return { q: reach(i, sh, wrist, e.bq, b < .5 ? fwd.clone().addScaledVector(UP, tilt * .4).normalize() : null, act === 'beat' || act === 'clutch' || act === 'cry' ? b : 0), up: H.up || b > .5, wrist };
    });

    // head: keeps level, watches whoever is close, glances back while running away
    let hy = Math.sin(t * .37) * .5 + Math.sin(t * .91) * .22, hp = Math.sin(t * .53) * .10, hr = 0;
    if (moving) { hy *= .3; hp = 0; } if (e.near) { const d = e.near.clone().sub(e.bp).add(V(0, -.28, 0)), a = wrap(Math.atan2(d.x, d.z) - this.yaw); if (Math.abs(a) < 1.9 || e.scared) { hy = clamp(a, -1.15, 1.15) * (e.scared ? (Math.sin(t * 2.3) > .5 ? 1 : 0) : 1); hp = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -.6, .6) * (e.scared ? 0 : 1); } }
    if (act === 'cry') { hy = Math.sin(this.at * 1.3) * .12; hp = .30 * k + shake * .10; }
    if (act === 'look') { hy = Math.sin(this.at * 2.4) * 1.0 * k; hp = -.12 * k; } if (act === 'sniff') { hp = .5 * k + Math.sin(this.at * 16) * .05 * k; hy *= .2; } if (act === 'scratch') { hr = (this.arm ? .3 : -.3) * k; hy *= .3; } if (act === 'beat') { hp = -.3 * k; hy *= .4; }
    this.look.slerp(new Q4().setFromEuler(new Euler(hp, hy, hr, 'YXZ')), Math.min(1, dt * 7));
    return { body, tall, arms, head: yq.clone().multiply(this.look), sp, fwd, hop: run, landed: moving && Math.floor(was / TAU) !== Math.floor(this.phase / TAU) };
  }
}
