// The mine train: where its carts are at any moment. Whoever runs the room only says when it leaves, and every game works out the rest,
// so everybody sees the carts at the same place without hearing about them all the time.
import { Vector3, Quaternion, Matrix4 } from '../vendor/three.module.js';
import { BASE, LINE, GAP } from './caveplan.js';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), UP = V(0, 1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** How many carts, from the middle of one to the middle of the next, and half the way between its axles. */
export const CARTS = 3, LINK = 1.62, AXLE = .34;
/** Seconds between getting in and leaving, seconds an empty train waits at the bottom before it goes back up by itself, and how long it waits for whoever stays in it down there. */
export const READY = 4, LINGER = 14, STAY = 45;
/** The tub of a cart, inside: half its width and length at the floor and at the rim, and how high those two are. */
export const TUB = { low: [.29, .50], top: [.39, .64], y0: .222, y1: .62 };

const run = [0]; for (let i = 1; i < LINE.length; i++) run.push(run[i - 1] + Math.hypot(LINE[i][0] - LINE[i - 1][0], LINE[i][1] - LINE[i - 1][1], LINE[i][2] - LINE[i - 1][2]));
const seek = (L, v) => { let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= v) a = m; else b = m; } return a; };
/** The place that many metres along the rails, in the world. */
export function rail(s, out = V()) { s = clamp(s, 0, run.at(-1)); const i = seek(run, s), t = (s - run[i]) / (run[i + 1] - run[i]), a = LINE[i], b = LINE[i + 1]; return out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + BASE, a[2] + (b[2] - a[2]) * t); }
/** How far along the rails a point of RAIL is (with decimals). */
export const metres = at => { const i = clamp(LINE.findIndex(p => p[3] > at) - 1, 0, LINE.length - 2), a = LINE[i][3], b = LINE[i + 1][3]; return run[i] + (run[i + 1] - run[i]) * clamp((at - a) / (b - a || 1), 0, 1); };
/** Where the first cart stops: at the platform of the mine, and at the end of the line. */
export const TOP = metres(3.375) + LINK, LOW = metres(26.36) + LINK;
/** How fast it wants to be around these points of RAIL (metres a second) */
const PACE = [[0, 4.5], [5, 5], [7, 8], [10, 9.5], [12, 8], [14, 9.5], [16.4, 11], [GAP[0] - .6, 13], [GAP[1] + .3, 13], [22, 10], [24, 9], [25.3, 6], [30, 5]].map(([a, v]) => [metres(a), v]);

/** Times for a ride at that pace, sped up and slowed down gently. slow: how much of that speed, away from the gap. Lists of metres and the seconds they take. */
function timetable(slow) {
  const N = 900, S = [], v = [], T = [0], gap = [metres(GAP[0]) - 9, metres(GAP[1]) + 9], up = 3.2, down = 3.6;
  for (let i = 0; i <= N; i++) { const s = TOP + (LOW - TOP) * i / N, k = seek(PACE.map(p => p[0]), s), [a, x] = PACE[k], [b, y] = PACE[Math.min(k + 1, PACE.length - 1)]; S.push(s); v.push((x + (y - x) * clamp((s - a) / (b - a || 1), 0, 1)) * (s > gap[0] && s < gap[1] ? 1 : slow)); }
  const d = S[1] - S[0]; v[0] = v[N] = .35; for (let i = 1; i <= N; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * up * d)); for (let i = N - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * down * d));
  for (let i = 1; i <= N; i++) T.push(T[i - 1] + d * 2 / (v[i] + v[i - 1])); return { S, T, v };
}
const DOWN = timetable(1), BACK = timetable(.82);
/** How long the ride takes, down and back up. */
export const RIDE = { down: DOWN.T.at(-1), up: BACK.T.at(-1) };
/** Where the first cart is (metres), and how fast it goes, t seconds into this phase. top and low: it waits there. */
export function whereabouts(ph, t) {
  if (ph === 'top') return [TOP, 0]; if (ph === 'low') return [LOW, 0]; const D = ph === 'down', K = D ? DOWN : BACK, x = D ? t : K.T.at(-1) - t; if (x <= 0) return [K.S[0], 0]; if (x >= K.T.at(-1)) return [K.S.at(-1), 0];
  const i = seek(K.T, x), f = (x - K.T[i]) / (K.T[i + 1] - K.T[i]), v = K.v[i] + (K.v[i + 1] - K.v[i]) * f; return [K.S[i] + (K.S[i + 1] - K.S[i]) * f, D ? v : -v];
}
/** Is the train between the broken ends of the rails? */
export const aloft = s => s > metres(GAP[0]) && s < metres(GAP[1]);

/** How a cart stands on the rails when its middle is that many metres along: { p, q, yaw }. */
export function stand(m) {
  const a = rail(m - AXLE), b = rail(m + AXLE), d = b.clone().sub(a).add(rail(m + AXLE * 2.2)).sub(rail(m - AXLE * 2.2)).normalize(), yaw = Math.atan2(d.x, d.z);
  return { p: a.add(b).multiplyScalar(.5), yaw, q: new Quaternion().setFromAxisAngle(UP, yaw).multiply(new Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.asin(clamp(d.y, -1, 1)))) };
}
/** The carts as they stand on the rails: { p, q } for each, p on top of the rails and in the middle of the cart, facing the way down. */
export class Train {
  constructor() { this.at = { ph: 'top', t: 0, go: null }; this.s = TOP; this.v = 0; this.carts = Array.from({ length: CARTS }, () => ({ p: V(), q: new Quaternion(), m: new Matrix4(), step: new Matrix4(), spin: new Quaternion() })); this.lay(); for (const c of this.carts) { c.step.identity(); c.spin.identity(); c.turn = 0; } }
  /** News from whoever runs the room: which phase, for how many seconds already, and when it will leave (or null). hard: a newcomer has nothing to smooth over. */
  hear({ ph, t, go = null }, hard) { const same = ph === this.at.ph; if (same && !hard && Math.abs(t - this.at.t) < 1.5) { this.late = t - this.at.t; this.at.go = go; return; } this.late = 0; this.at = { ph, t, go }; }
  /** Once a frame. step of every cart is how it moved since the last one, spin only how it turned, and turn how far that was to the side. */
  tick(dt) { const A = this.at; let d = dt; if (this.late) { const k = clamp(this.late, -dt * .15, dt * .15); d += k; this.late -= k; } A.t += d; if (A.go !== null) A.go = Math.max(0, A.go - dt); this.lay(); }
  lay() {
    const [s, v] = whereabouts(this.at.ph, this.at.t); this.s = s; this.v = v;
    this.carts.forEach((c, i) => { const o = stand(s - i * LINK), was = c.m.clone().invert(), turn = o.yaw - (c.yaw ?? o.yaw); c.turn = Math.atan2(Math.sin(turn), Math.cos(turn)); const old = c.q.clone(); c.p.copy(o.p); c.q.copy(o.q); c.spin.copy(c.q).multiply(old.invert()); c.yaw = o.yaw; c.m.compose(c.p, c.q, V(1, 1, 1)); c.step.copy(c.m).multiply(was); });
  }
  /** Which cart this head is in (0, 1, …), or -1. now: the one it was in, which takes a little more to get out of. */
  seat(p, now = -1) {
    let best = -1; for (const [i, c] of this.carts.entries()) { const l = p.clone().sub(c.p).applyQuaternion(c.q.clone().invert()), k = i === now ? 1.32 : 1; if (Math.abs(l.x) < .42 * k && Math.abs(l.z) < .68 * k && l.y > .30 && l.y < (i === now ? 2.1 : 1.25)) { if (i === now) return i; best = i; } } return best;
  }
  /** How fast a cart moves, as a vector. */
  pull(i) { return V(0, 0, 1).applyQuaternion(this.carts[i].q).multiplyScalar(this.v); }
}
/** The five plates of a tub as lists of corners (for addHull), around the middle of the cart. */
export function plates() {
  const { low: b, top: t, y0, y1 } = TUB, T = .05, out = [], q = (r, y, x, z, o = 0) => [x * (r[0] + o), y, z * (r[1] + o)];
  for (const [A, B] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) out.push(new Float32Array([A, B].flatMap(([x, z]) => [...q(b, y0 - .03, x, z), ...q(t, y1, x, z), ...q(b, y0 - .03, x, z, T), ...q(t, y1, x, z, T)])));
  out.push(new Float32Array([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, z]) => [...q(b, y0, x, z, .02), ...q(b, y0 - .10, x, z, .02)]))); return out;
}
