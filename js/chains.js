// The chains that hang from the roof of the caves: how they dangle, how you hold on to them, and what they look like. Where they
// hang is written in the file with the caves (tools/caves/ropes.mjs). Swinging itself, that is what a chain does to your body, is in locomotion.js.
import * as T from '../vendor/three.module.js';
import { many } from './cavelook.js';
import { HELD, pack } from './props.js';
import { pads } from './pads.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** link: how long one is, space: from one to the next, step: how far apart the points are that are worked out, g: how hard a chain pulls down, top: nobody climbs closer to the roof than this. */
export const CHAIN = { link: .30, wide2: .076, thick: .0235, space: .222, step: .95, g: 14, top: .5, reach: .17, wide: .28, eye: 3.1, up: 1.7, down: 3 };

/** One chain. Its shape is a row of points; S says how many metres down each of them is. */
export class Rope {
  constructor([x, top, z, low], n) {
    this.n = n; this.a = V(x, top, z); this.l = top - low; const k = this.k = clamp(Math.round(this.l / CHAIN.step), 4, 40); this.P = new Float64Array(k * 3 + 3); this.O = new Float64Array(k * 3 + 3); this.S = new Float64Array(k + 1); this.holds = []; this.awake = false; this.still = 0; this.calm();
  }
  /** Hanging straight down. */
  calm() { this.even(); for (let i = 0; i <= this.k; i++) { this.P[i * 3] = this.a.x; this.P[i * 3 + 1] = this.a.y - this.S[i]; this.P[i * 3 + 2] = this.a.z; } this.O.set(this.P); this.awake = false; this.still = 0; }
  even() { for (let i = 0; i <= this.k; i++) this.S[i] = this.l * i / this.k; }
  /** The point s metres down, and which way the chain runs there. */
  at(s, out = V(), way = null, L = this.P) {
    let i = 1; while (i < this.k && this.S[i] < s) i++; const a = this.S[i - 1], b = this.S[i], t = clamp((s - a) / Math.max(1e-6, b - a), 0, 1), p = i * 3 - 3, q = i * 3; out.set(L[p] + (L[q] - L[p]) * t, L[p + 1] + (L[q + 1] - L[p + 1]) * t, L[p + 2] + (L[q + 2] - L[p + 2]) * t); if (way) way.set(L[q] - L[p], L[q + 1] - L[p + 1], L[q + 2] - L[p + 2]).normalize(); return out;
  }
  /** Moves the points along the chain, so that one of them is exactly where each hand is. The chain itself stays where it is. */
  spread(M) {
    const k = this.k, T = new Float64Array(k + 1), L = [[0, 0], ...M, [k, this.l]]; for (let j = 1; j < L.length; j++) { const [a, s] = L[j - 1], [b, e] = L[j]; for (let i = a; i <= b; i++) T[i] = b === a ? e : s + (e - s) * (i - a) / (b - a); }
    let far = 0; for (let i = 0; i <= k; i++) far = Math.max(far, Math.abs(T[i] - this.S[i])); if (far < 1e-6) return; const p = V(), P = new Float64Array(this.P.length), O = new Float64Array(this.P.length); for (let i = 0; i <= k; i++) { this.at(T[i], p); P.set([p.x, p.y, p.z], i * 3); this.at(T[i], p, null, this.O); O.set([p.x, p.y, p.z], i * 3); } this.P = P; this.O = O; this.S = T;
  }
  /** The nearest place on it to a point: { s, d } (how far down, how far away). */
  near(p) {
    let best = { s: 0, d: 1e9 }; const L = this.P; for (let i = 1; i <= this.k; i++) { const a = i * 3 - 3, b = i * 3, X = L[b] - L[a], Y = L[b + 1] - L[a + 1], Z = L[b + 2] - L[a + 2], t = clamp(((p.x - L[a]) * X + (p.y - L[a + 1]) * Y + (p.z - L[a + 2]) * Z) / (X * X + Y * Y + Z * Z || 1), 0, 1), d = Math.hypot(p.x - L[a] - X * t, p.y - L[a + 1] - Y * t, p.z - L[a + 2] - Z * t); if (d < best.d) best = { s: this.S[i - 1] + (this.S[i] - this.S[i - 1]) * t, d }; } return best;
  }
  /** The nearest place on it to where somebody looks: { s, d (from the line of sight), far (from the eyes) } within far metres, or null. */
  seen(o, d, far) {
    let best = null; const q = V(), n = Math.ceil(this.l / .12); if (Math.hypot(this.a.x - o.x, this.a.z - o.z) > far + this.l) return null; for (let i = 0; i <= n; i++) { const s = this.l * i / n; this.at(s, q); q.sub(o); const t = q.dot(d); if (t < .15 || t > far) continue; const w = Math.sqrt(Math.max(0, q.lengthSq() - t * t)); if (!best || w < best.d) best = { s, d: w, far: t }; } return best;
  }
  /** holds: [{ s, p }]: who holds it where. One step of its own life. */
  step(dt) {
    const { k, P, O, a } = this, H = this.holds.slice().sort((x, y) => x.s - y.s), M = []; let was = 0; for (const h of H) { const i = clamp(Math.round(h.s / this.l * k), was + 1, k - 1 - (H.length - 1 - M.length)); if (i >= k || i <= was) continue; M.push([i, clamp(h.s, .05, this.l - .01), h.p]); was = i; } /* the last point stays the end of the chain */ this.spread(M); return this.fall(dt, M, this.P, this.O, a);
  }
  fall(dt, M, P, O, a) {
    const { k, S } = this, drag = Math.exp(-dt * .30), g = CHAIN.g * dt * dt; let fast = 0; const N = new Float64Array(P.length); N.set([a.x, a.y, a.z]); for (let i = 1; i <= k; i++) for (let c = 0; c < 3; c++) N[i * 3 + c] = P[i * 3 + c] + (P[i * 3 + c] - O[i * 3 + c]) * drag - (c === 1 ? g : 0); for (const [i, , p] of M) N.set([p.x, p.y, p.z], i * 3);
    const pull = (from, to, len, w) => { const x = N[to * 3] - N[from * 3], y = N[to * 3 + 1] - N[from * 3 + 1], z = N[to * 3 + 2] - N[from * 3 + 2], l = Math.hypot(x, y, z) || 1e-9, e = len / l; N[to * 3] = N[from * 3] + x * e; N[to * 3 + 1] = N[from * 3 + 1] + y * e; N[to * 3 + 2] = N[from * 3 + 2] + z * e; if (w) { w[to * 3] = N[to * 3] - (N[from * 3] + x); w[to * 3 + 1] = N[to * 3 + 1] - (N[from * 3 + 1] + y); w[to * 3 + 2] = N[to * 3 + 2] - (N[from * 3 + 2] + z); } };
    let from = 0; for (const [i] of M) { // between the roof and a hand, or between two hands
      const L = S[i] - S[from], X = N[i * 3] - N[from * 3], Y = N[i * 3 + 1] - N[from * 3 + 1], Z = N[i * 3 + 2] - N[from * 3 + 2], D = Math.hypot(X, Y, Z); if (D >= L * .995) for (let j = from + 1; j < i; j++) { const t = (S[j] - S[from]) / L; N[j * 3] = N[from * 3] + X * t; N[j * 3 + 1] = N[from * 3 + 1] + Y * t; N[j * 3 + 2] = N[from * 3 + 2] + Z * t; }
      else for (let r = 0; r < 6; r++) { for (let j = i - 1; j > from; j--) pull(j + 1, j, S[j + 1] - S[j]); for (let j = from + 1; j < i; j++) pull(j - 1, j, S[j] - S[j - 1]); } from = i;
    }
    // what hangs below the last hand, or all of it: every point follows the one above it, and gives a little of that back
    const w = new Float64Array(N.length); for (let i = from + 1; i <= k; i++) pull(i - 1, i, S[i] - S[i - 1], w); for (let i = 1; i <= k; i++) for (let c = 0; c < 3; c++) { const q = i * 3 + c, v = N[q] - P[q]; if (c !== 1) fast = Math.max(fast, Math.abs(v) / dt); O[q] = N[q] - v + (i > from && i < k ? .88 * w[q + 3] : 0); } P.set(N); this.O = O;
    const lean = Math.hypot(P[k * 3] - a.x, P[k * 3 + 2] - a.z); this.still = !M.length && fast < .03 && lean < .05 ? this.still + dt : 0; if (this.still > .6) this.calm(); return this.awake;
  }
}

/** The shape of one link, as long as y: a ring of iron with the colours and the shine that the caves need. N: corners, M: sides of the bar, 0: a flat ring for far away. */
function ring(N, M) {
  const h = CHAIN.link / 2, w = CHAIN.wide2, r = CHAIN.thick, pos = [], nor = [], uv = [], id = [], far = h - w, at = (i, o, z) => { const a = Math.PI * 2 * (i + .5) / N, x = Math.cos(a), y = Math.sin(a); return [x * (w - r + o * r), y * (w - r + o * r) + Math.sign(y) * far, z * r]; };
  for (let i = 0; i < N; i++) { const a = Math.PI * 2 * (i + .5) / N, k = (i + 1) % N; for (let j = 0; j < (M || 2); j++) { const e = M ? j / M * Math.PI * 2 : j * Math.PI, c = Math.cos(e), q = Math.sin(e); pos.push(...at(i, c, q)); nor.push(...(M ? [Math.cos(a) * c, Math.sin(a) * c, q] : [0, .2, .98])); uv.push(j / (M || 2) * .25 + i * .13, i / N * .9); }
    if (!M) id.push(i * 2, k * 2, i * 2 + 1, k * 2, k * 2 + 1, i * 2 + 1); else for (let j = 0; j < M; j++) { const u = (j + 1) % M; id.push(i * M + j, k * M + j, i * M + u, k * M + j, k * M + u, i * M + u); } }
  const g = new T.BufferGeometry(), n = pos.length / 3, fill = (...v) => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(v, i * 4); return new T.BufferAttribute(a, 4); }; g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('light', fill(1, 1, 1, 0)); g.setAttribute('toward', fill(0, 0, 0, .55)); g.setAttribute('tint', fill(.44, .50, .55, 0)); g.setAttribute('aux', fill(2 / 255, 0, 0, 0)); g.setIndex(id); return g;
}

/** All chains of a map. They sleep until somebody touches them. */
export class Chains {
  constructor() { this.ropes = []; this.by = new Map(); this.sets = []; this.geo = [ring(8, 5), ring(6, 3), ring(6, 0)]; this.mat = many(); }
  /**
   * Hangs more of them up in parent. list: [x, top, z, bottom] of each. rooms: [x from, x to, z from, z to, y from, y to] of the caves they hang in: chains are drawn while you are in the same one.
   * light(p): how bright it is there. first: the number of the first one.
   */
  hang(parent, list, rooms, light, first = 0) {
    const g = new T.Group(), six = []; g.name = 'chains'; parent.add(g); const sets = rooms.map(box => ({ box, L: [] })); this.sets.push(...sets);
    list.forEach((at, i) => {
      const r = new Rope(at, first + i), y = r.a.y - r.l, S = sets.find(({ box: b }) => r.a.x > b[0] && r.a.x < b[1] && r.a.z > b[2] && r.a.z < b[3] && y > b[4] && y < b[5]) || sets[0]; S.L.push(r); this.ropes.push(r); this.by.set(r.n, r); r.links = Math.floor(r.l / CHAIN.space);
      const m = r.mesh = new T.InstancedMesh(this.geo[2], this.mat, r.links), col = new Float32Array(r.links * 3), p = V(), L = []; m.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let s = 0; s < r.links + 8; s += 8) { r.at(Math.min(r.l, s * CHAIN.space), p); const l = light(p, six); L.push(l ? [(l[0] + l[3]) * .85, (l[1] + l[4]) * .85, (l[2] + l[5]) * .85] : L.at(-1) || [.05, .05, .05]); }
      for (let j = 0; j < r.links; j++) { const f = j / 8, a = L[Math.floor(f)], b = L[Math.floor(f) + 1]; for (let c = 0; c < 3; c++) col[j * 3 + c] = a[c] + (b[c] - a[c]) * (f % 1); } m.instanceColor = new T.InstancedBufferAttribute(col, 3); m.boundingSphere = new T.Sphere(); m.visible = false; this.draw(r); g.add(m);
    }); return g;
  }
  /** Puts the links of one chain where they are now. */
  draw(r) {
    const m = r.mesh, A = m.instanceMatrix.array, p = V(), y = V(), x = V(), z = V(); for (let j = 0; j < r.links; j++) { r.at((j + .5) * CHAIN.space, p, y); x.set(1, 0, 0).addScaledVector(y, -y.x).normalize(); z.crossVectors(x, y); const u = j % 2 ? x : z, w = j % 2 ? z : x, s = j % 2 ? 1 : -1, o = j * 16; A[o] = u.x; A[o + 1] = u.y; A[o + 2] = u.z; A[o + 4] = y.x; A[o + 5] = y.y; A[o + 6] = y.z; A[o + 8] = w.x * s; A[o + 9] = w.y * s; A[o + 10] = w.z * s; A[o + 12] = p.x; A[o + 13] = p.y; A[o + 14] = p.z; A[o + 15] = 1; }
    m.instanceMatrix.needsUpdate = true; if (r.awake) m.boundingSphere.set(r.a, r.l + 1); else m.boundingSphere.set(V(r.a.x, r.a.y - r.l / 2, r.a.z), r.l / 2 + .4);
  }
  /** Which chain is close enough to a hand that moved from one point to another: { r, s, p } or null. not: anything but that one. */
  close(from, to, reach, not = null) {
    let best = null; const n = Math.max(1, Math.ceil(from.distanceTo(to) / .1)), q = V(); for (const r of this.ropes) { if (r === not || Math.hypot(r.a.x - to.x, r.a.z - to.z) > r.l + 1 || to.y > r.a.y + .2 || to.y < r.a.y - r.l - .5) continue; for (let i = 1; i <= n; i++) { q.copy(from).lerp(to, i / n); const h = r.near(q); if (h.d < reach && (!best || h.d < best.d)) best = { r, s: h.s, d: h.d }; } } if (best) best.p = best.r.at(best.s); return best;
  }
  /** Which one somebody looks at: the same. not: anything but that one. */
  aim(o, d, far, wide, not = null) { let best = null; for (const r of this.ropes) { const h = r !== not && r.seen(o, d, far); if (h && h.d < wide && (!best || h.d + h.far * .08 < best.d + best.far * .08)) best = { r, ...h }; } if (best) best.p = best.r.at(best.s); return best; }
  /** holds: [{ n, p, s }]: chain, place, and how far down it that is (left out for others: as far as it is from the roof). eye: where you look from. */
  tick(dt, holds, eye) {
    for (const r of this.ropes) r.holds.length = 0; for (const h of holds) { const r = this.by.get(h.n); if (!r) continue; const d = h.p.distanceTo(r.a), s = h.s ?? clamp(d, .3, r.l); if (d > r.l + 1 || r.holds.some(o => Math.abs(o.s - s) < .02)) continue; r.holds.push({ s, p: h.p }); r.awake = true; r.still = 0; }
    for (const { box: [a, b, c, d, e, f], L } of this.sets) {
      const here = eye.x > a && eye.x < b && eye.z > c && eye.z < d && eye.y > e && eye.y < f; for (const r of L) {
        if (r.awake) { let t = Math.min(dt, .1); while (t > 1e-4) { const h = Math.min(t, 1 / 60); r.step(h); t -= h; } this.draw(r); }
        r.mesh.visible = here; if (here) { const l = Math.hypot(eye.x - r.a.x, eye.z - r.a.z, Math.max(0, eye.y - r.a.y, r.a.y - r.l - eye.y)); r.mesh.geometry = this.geo[l < 7 || r.holds.length ? 0 : l < 24 ? 1 : 2]; }
      }
    }
  }
}

/** Your own two hands on the chains. */
export class Grips {
  /** g: { loco, input, sound, say, buzz(hand, how hard, ms), hands: where your hands are drawn } */
  constructor(g) { this.g = g; this.hinted = 0; this.on = [null, null]; this.t = [9, 9]; this.was = [true, true]; this.last = [null, null]; this.pull = [null, null]; this.told = false; this.crawl = 0; }
  /** What others get to know about this hand, or 0. */
  held(i) { return this.on[i] ? pack(HELD.chain, this.on[i].n) : 0; }
  holds() { return [0, 1].filter(i => this.on[i]).map(i => ({ n: this.on[i].n, s: this.g.loco.hang[i]?.s ?? this.on[i].s, p: this.g.loco.hands[i].pos })); }
  take(i, C, { r, s, p }, at) {
    const { loco, sound, buzz, say, input } = this.g, far = at.distanceTo(r.a); s = clamp(s, CHAIN.top, r.l - .02); if (input.vr) s = Math.max(s, far); /* never so short that it jerks you up */ this.on[i] = { n: r.n, s }; loco.grasp(i, r.a.clone(), input.vr ? at : p, s); input.holding[i] = true; sound.play('rattle', p.clone(), .9); buzz(i, .5, 60); r.awake = true;
    if (!this.told) { this.told = true; this.hinted = 9; say(input.vr ? `${pads.kinds[0] === 'wand' ? 'TOUCH' : 'PUSH'} ${pads.name('left')} TO SWING. LET GO TO FLY OFF` : 'WASD: SWING. SPACE AND Z: CLIMB UP AND DOWN. LET GO TO FLY OFF', 5); }
  }
  drop(i) { if (!this.on[i]) return; this.on[i] = null; this.pull[i] = null; this.g.loco.letGo(i); this.g.sound.play('rattle', this.g.loco.hands[i].pos.clone(), .4); }
  clear() { this.drop(0); this.drop(1); this.was = [true, true]; this.last = [null, null]; }
  /** Unless there is an ape in front of it. */
  first(h, near) { const d = h && near?.(); return h && !(d !== null && d < h.far - .1) ? h : null; }
  /**
   * Before you move. C: the chains of this map or null, head, hands: yours in rig space (the hands are changed while they hold on without a headset), down: which hands are closed, free: which of them have nothing else to do,
   * yaw: which way you look, look: { p, d, near() } on a computer (near: how far away the ape is that you look at, or null). Your body follows in loco.update().
   */
  tick(dt, C, head, hands, down, free, yaw, look = null) {
    const { loco, input } = this.g, vr = !look, off = loco.offset, air = !loco.grounded || loco.hang.some(Boolean);
    for (const i of [0, 1]) {
      const p = hands[i].clone().add(off), from = this.last[i] && this.last[i].distanceTo(p) < 1.5 ? this.last[i] : p; this.last[i] = p; const fresh = down[i] && !this.was[i]; this.was[i] = down[i]; this.t[i] = fresh ? 0 : this.t[i] + dt;
      if (this.on[i] && (!loco.hang[i] || !C)) { this.on[i] = null; this.pull[i] = null; loco.hang[i] = null; } if (this.on[i] && !down[i]) this.drop(i);
      if (!this.on[i] && C && down[i] && free[i] && !loco.off[i] && !(loco.vel.y < -14 && loco.fall < Infinity)) { // a hand that closed a moment too early, or that is still closed while you fly past, takes it as well
        const other = this.on[1 - i] && C.by.get(this.on[1 - i].n), eager = this.t[i] < .3 || (air && !loco.fly && !loco.grounded), h = vr ? eager && C.close(from, p, loco.vel.length() > 3 ? CHAIN.wide : CHAIN.reach) : (this.t[i] < .25 && this.first(C.aim(look.p, look.d, CHAIN.eye, .42, other), look.near)) || (eager && air && this.t[i] >= .25 && C.close(look.p, look.p.clone().addScaledVector(loco.vel, dt), 1.0, other)); if (h) this.take(i, C, h, p);
      }
      const G = loco.hang[i]; if (!this.on[i] || !G) continue; input.holding[i] = true;
      if (!vr) { // the arm: from where the chain was up over your head
        const rest = V(i ? .32 : -.32, .26, -.52).applyAxisAngle(V(0, 1, 0), yaw), now = this.pull[i] ||= G.x.clone().sub(off).sub(head); now.lerp(rest, 1 - Math.exp(-dt * 7)); hands[i].copy(head).add(now); this.last[i] = hands[i].clone().add(off);
        const up = input.fly[2]; if (up) { const s = clamp(G.s - up * (up > 0 ? CHAIN.up : CHAIN.down) * dt, CHAIN.top, C.by.get(this.on[i].n).l - .02); this.crawl += Math.abs(s - G.s); G.s = s; if (this.crawl > .55) { this.crawl = 0; this.g.sound.play('rattle', G.x.clone(), .3); } }
      }
      this.on[i].s = G.s;
    }
    if (C && this.hinted < 2 && !loco.hang.some(Boolean) && (this.look = (this.look || 0) - dt) < 0) { this.look = .3; const h = vr ? [0, 1].some(i => free[i] && !loco.off[i] && C.close(this.last[i], this.last[i], .34)) : C.aim(look.p, look.d, CHAIN.eye - .2, .30); if (h) { this.hinted++; this.look = 25; this.g.say(vr ? 'GRIP THE CHAIN AND SWING' : 'HOLD Q OR E TO GRAB THE CHAIN', 4); } }
    if (loco.hang.some(Boolean)) { const [x, y] = input.fly, w = V(x, 0, -y).applyAxisAngle(V(0, 1, 0), yaw); if (!loco.fly) loco.pump(dt, w); }
  }
}
