// Hand-driven movement: your hands stick to what they touch and your body moves instead.
// `cast(from, delta, radius)` returns {t: 0..1, n: Vector3} for the first solid thing hit, or null.
import { Vector3, Quaternion } from '../vendor/three.module.js';

const HAND_R = .045, HEAD_R = .13, BODY_R = .13, G = 9.8;
const LEAN = .3, EYE = .22, TALL = .48; // limp or carried: how far your real head moves the view, and how high that stays above the floor. TALL: from the floor to your head when you stand
const TORN = 5; // metres: whoever is suddenly that far from the hand that carries them was put somewhere else
export const SOAR = { speed: 6, fast: 11, grip: 7, hit: 1.6, wide: 400 }; // flying: metres a second, the same with a boost, how quickly you get there or stop, how quickly after a blow, and how far out you can go
/**
 * Water. line: how high your head floats above it, deep: from there down your whole body is wet, up: how fast it lifts you (metres a second, every second) near the surface, far below it, and far below it when you just let yourself drift, calm: instead of the last two in the Rift, where you stay as deep as you are, hop: out of it onto the edge,
 * drag: [slow, fast] for whoever fell in or only drifts, glide: the same while you swim with your hands, stroke: how hard a hand pushes, side: how much of that is left when it cuts through with its edge, back: and when it goes forward again,
 * max: as fast as strokes get you, speed and fast: with the stick or the keys, grip: how quickly you get to that speed, rise: no faster than this up through the surface, slide: with your head deeper than this your hands may slide along the rock, see slides(), shove: a hand as quick as this pushes you off it.
 */
export const SWIM = { line: .07, deep: .37, up: [1.7, .2, 1.25], calm: .03, hop: 4.1, drag: [.9, .66], glide: [.5, .16], stroke: .8, side: .6, back: .2, max: 7, speed: 4, fast: 6.5, grip: 3.2, rise: 1.4, slide: .35, shove: 2.4 };
/** A sea scooter pulls you. grip: how quickly you get to its speed, rise: no faster than this up through the surface, slow: how quickly it slows down to that. */
export const TOW = { grip: 2.4, rise: 3.6, slow: 12 };
/** Hanging on a chain. g: how hard it pulls you down there, heavy: how much the chain weighs against you (so much of what your hand does moves you instead of the chain), push: how hard you can swing yourself on, fast: no further than this speed that way, max: nor any faster at all, drag: what you lose on your own, throw: how you fly off. */
export const SWING = { g: 14, heavy: .55, push: 3.2, fast: 8.5, max: 12.5, drag: .05, throw: 1.06 };
export const SPIN = 5.6, FLY = .2; // how fast you roll in the air (radians a second), and how long you must be off the ground first
const T = () => new Vector3(), UPRIGHT = new Quaternion(), STILL = new Vector3();

export class Locomotion {
  /** floor(x, z) is the terrain height; hands are never left below it. fence(p) moves a head that is out of bounds back in and says which way that is, or null. */
  constructor(cast, floor = () => -Infinity, fence = () => null) {
    this.cast = cast; this.floor = floor; this.fence = fence; this.off = [false, false]; // off: that arm is gone
    this.soft = () => false; // soft(p): a hand here is pressing buttons, so it touches nothing and pushes nobody
    this.offset = T();            // rig position
    this.vel = T();
    this.hands = [this.hand(), this.hand()];
    this.lastHead = null; this.history = []; this.jumps = 0;
    this.maxJump = 6.5; this.jumpMul = 1.12; this.armLength = 1.15;
    this.tilt = new Quaternion(); this.spin = [0, 0]; this.air = 0; this.levelling = false; // rolling over in the air
    this.events = []; this.water = null; /* the water you are in: swim() */ this.wet = 0; /* how much of you is in it (0 to 1) */ this.under = false; /* your head too */ this.calm = false; /* the water holds you where you are */ this.fall = Infinity; /* no faster than this downwards */ this.fly = null; /* flying: how fast you want to go, and nothing pulls you down */ this.handsSolid = true; // off for mouse and keyboard
    this.hang = [null, null]; // the chains you hold: grasp()
    this.tow = null; this.full = [false, false]; // a sea scooter: { v: how fast it wants to pull you, k: how much of it is in the water (0 to 1) }, and which hands hold it: those neither touch anything nor row
  }
  /**
   * Limp: neither your hands nor your feet move you. You look out of your own neck, wherever the rest of you lies, and only your real head still moves the view a little.
   * body: { p, q, eye }: the middle of the torso, and from there to where the head belongs. Says true when a portal or a moderator has just put you somewhere else and the body has to come along.
   */
  lie(dt, headL, handsL, body) {
    let L = this.limp, moved = false; const view = headL.clone().add(this.offset);
    if (!L) L = this.limp = { at: view.clone(), base: headL.clone(), view: view.clone(), offset: this.offset.clone(), lost: false };
    else if (this.offset.distanceTo(L.offset) > 1e-5) { if (view.distanceTo(L.view) < .5) L.base.sub(this.offset).add(L.offset); /* only turned around */ else { L.at.copy(view); L.base.copy(headL); L.lost = moved = true; } }
    const neck = this.neck(body), gap = neck.distanceTo(L.at); if (gap < 2) L.lost = false; if (!L.lost && !moved) { if (gap > 3) L.at.copy(neck); else L.at.lerp(neck, 1 - Math.exp(-dt * 14)); }
    this.peek(L, headL, handsL); return moved;
  }
  /** Puts the view at L.at. Only your real head still moves it a little, and nothing else moves you. */
  peek(L, headL, handsL) {
    const lean = headL.clone().sub(L.base), n = lean.length(); if (n > LEAN) { lean.setLength(LEAN); L.base.copy(headL).sub(lean); }
    const c = n > 1e-5 && this.cast(L.at, lean, .09); if (c) lean.multiplyScalar(c.t * .95);
    L.view.copy(L.at).add(lean); this.offset.copy(L.view).sub(headL); L.offset.copy(this.offset);
    this.vel.set(0, 0, 0); this.hang = [null, null]; this.grounded = false; this.air = 0; this.lastHead = null; this.history.length = 0; this.events.length = 0;
    handsL.forEach((p, i) => { const h = this.hands[i]; h.last = null; h.touching = false; h.pos.copy(p).add(this.offset); });
  }
  /**
   * In somebody's hand: your head goes where they hold it, and neither your hands nor your feet move you.
   * at: where your head belongs. Says false once something else has put you far away from there, so you are out of that hand. Be upright before you start.
   */
  ride(dt, headL, handsL, at) {
    const view = headL.clone().add(this.offset); let L = this.held;
    if (!L) L = this.held = { at: view.clone(), base: headL.clone(), view: view.clone(), offset: this.offset.clone(), stuck: 0 };
    else if (this.offset.distanceTo(L.offset) > 1e-5) { if (view.distanceTo(L.view) < .5) L.base.sub(this.offset).add(L.offset); /* only turned around */ else if (view.distanceTo(at) > TORN) { this.held = null; return false; } else { L.at.copy(view); L.base.copy(headL); } }
    const gap = at.distanceTo(L.at); L.stuck = gap > 1 ? L.stuck + dt : 0; // behind a corner for a moment: then straight there
    if (L.stuck > .35) { L.at.copy(at); L.stuck = 0; } else L.at.copy(this.sweep(L.at, at.clone().sub(L.at).multiplyScalar(1 - Math.exp(-dt * 16)), .1, true).p);
    this.fence(L.at); this.peek(L, headL, handsL); return true;
  }
  /** Out of that hand. v: how fast you fly off. */
  unhand(v) { if (!this.held) return; this.held = null; if (v) this.shove(v); }
  /** Where that is: in front of the neck, but not inside the floor or a wall. */
  neck({ p, q, eye }) {
    const e = eye.clone().applyQuaternion(q); let c = this.cast(p, e, .08); if (c && c.t < .02) c = this.cast(p, e, .03); const at = p.clone().addScaledVector(e, c ? c.t * .95 : 1), low = this.cast(at, new Vector3(0, .05 - EYE, 0), .05);
    if (low) { const up = new Vector3(0, (EYE - .05) * (1 - low.t), 0), top = this.cast(at, up, .05); at.addScaledVector(up, top ? top.t * .9 : 1); } return at;
  }
  /** On your feet again, as close as possible to where you lay. */
  rise(headL) {
    if (!this.limp) return; this.limp = null; const from = headL.clone().add(this.offset); this.fence(from); const free = (p, r) => !this.cast(p, new Vector3(0, -.001, 0), r), down = new Vector3(0, .1 - TALL, 0); let best = null;
    for (const [d, n] of [[0, 1], [.08, 8], [.16, 8], [.26, 12], [.4, 12], [.6, 16], [.9, 16]]) for (let i = 0; i < n; i++) {
      const a = i / n * 2 * Math.PI, to = new Vector3(Math.cos(a) * d, 0, Math.sin(a) * d); if (d && this.cast(from, to, .04)) continue; const p = from.clone().add(to), low = this.cast(p, down, .1), up = new Vector3(0, low ? (TALL - .1) * (1 - low.t) : 0, 0), top = low && this.cast(p, up, .1);
      p.addScaledVector(up, top ? top.t * .95 : 1); best ||= p; if (!top && free(p, HEAD_R + .003) && free(p.clone().setY(p.y - .34), BODY_R)) { this.teleport(p, headL); return; }
    }
    this.teleport(best, headL);
  }
  hand() { return { last: null, touching: false, pos: T(), n: new Vector3(0, 1, 0) }; }
  /**
   * Rolls the whole player over around their head while they are in the air, and puts them upright again as soon as they touch something.
   * x: to the right, y: forwards (-1 to 1). headL: the head in rig space before this roll, yaw: where it looks. Call before update().
   */
  flip(dt, x, y, headL, yaw) {
    const held = this.grounded || this.hang.some(Boolean) || (!this.fly && (this.wet > .5 || this.hands.some(h => h.touching))); /* while you fly you stay the way you rolled, only the ground puts you upright */ this.air = held ? 0 : this.air + dt; const fly = this.air > FLY, was = this.tilt.clone(), a = 2 * Math.acos(Math.min(1, Math.abs(was.w)));
    if (held && a > .01) this.levelling = true; if (this.levelling) { this.spin = [0, 0]; this.tilt.slerp(UPRIGHT, 1 - Math.exp(-dt * 11)); if (a < .02) { this.tilt.identity(); this.levelling = false; } }
    else {
      const k = 1 - Math.exp(-dt * 10); this.spin = [this.spin[0] + ((fly ? x : 0) * SPIN - this.spin[0]) * k, this.spin[1] + ((fly ? y : 0) * SPIN - this.spin[1]) * k]; if (Math.abs(this.spin[0]) + Math.abs(this.spin[1]) < .01) return;
      const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).applyQuaternion(this.tilt), ahead = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(this.tilt);
      this.tilt.premultiply(new Quaternion().setFromAxisAngle(right, -this.spin[1] * dt)).premultiply(new Quaternion().setFromAxisAngle(ahead, this.spin[0] * dt)).normalize();
    }
    this.offset.add(headL.clone().applyQuaternion(was)).sub(headL.clone().applyQuaternion(this.tilt)); // the head stays where it is
  }
  /**
   * Starts, steers or ends flying. on: do you fly? x, y: to the side and forwards, where head q looks (-1 to 1). up: straight up or down. at: your head, top: how high this map goes.
   * With nothing to steer you hang in the air right where you are.
   */
  soar(on, x, y, up, q, fast, at, top) {
    if (!on) { this.fly = null; return; } if (!this.fly) { this.vel.set(0, 0, 0); this.history.length = 0; }
    const w = this.fly = new Vector3(x, 0, -y).applyQuaternion(q); w.y += up; if (w.length() > 1) w.normalize(); w.multiplyScalar(fast ? SOAR.fast : SOAR.speed);
    if (at.y > top) w.y = Math.min(w.y, top - at.y); for (const k of ['x', 'z']) if (Math.abs(at[k]) > SOAR.wide) w[k] = Math.sign(at[k]) * Math.min(Math.sign(at[k]) * w[k], -1);
  }
  /**
   * The water around you. surface: how high it stands where your head is, or null. x, y, up, q, fast: as in soar. palms: which way each palm faces, or null.
   * Your hands push you along like oars; the stick and the keys swim for you.
   */
  swim(surface, x = 0, y = 0, up = 0, q = UPRIGHT, fast = false, palms = null) {
    if (surface === null || surface === undefined) { this.water = null; return; }
    const w = new Vector3(x, 0, -y).applyQuaternion(q), at = this.lastHead ? this.lastHead.y - surface : 0; if (at > -.2 && w.y < 0 && w.y > -.55 * w.length()) { const l = w.length(); w.y = 0; if (w.lengthSq() > 1e-6) w.setLength(l); } // along the surface, unless you look well down
    w.y += up; if (w.length() > 1) w.normalize(); this.water = { y: surface, up, want: w.multiplyScalar(fast ? SWIM.fast : SWIM.speed), palms, ahead: new Vector3(0, 0, -1).applyQuaternion(q) };
  }
  /** What the water does to your speed in dt. u: how your hands move against your head (metres a second). */
  float(dt, head, hands, u) {
    const W = this.water, h = head.y - W.y, s = this.wet, v = this.vel, clamp = t => Math.max(0, Math.min(1, t)), pull = this.tow, want = (pull ? pull.v : W.want).clone(), n = want.length();
    if (v.length() > SWIM.max + 1 && !pull) this.dive = true; else if (pull || v.length() < 3) this.dive = false; // you fell in, and the water stops you first
    this.rowed = u && u.some(m => m.length() > .8) ? 0 : (this.rowed ?? 9) + dt; // since the last stroke
    this.idle = n > .1 || (u && u.some(m => m.length() > 1.1)) ? 0 : (this.idle || 0) + dt; const low = this.calm ? SWIM.calm : SWIM.up[1] + (SWIM.up[2] - SWIM.up[1]) * clamp(this.idle - .8);
    v.y -= G * (1 - s) * dt; if (h < SWIM.line) v.y += clamp((SWIM.line - h) / .25) * (SWIM.up[0] + (low - SWIM.up[0]) * clamp((-h - .9) / 1.6)) * dt;
    if (u) u.forEach((m, i) => {
      const p = hands[i], l = m.length(), f = Math.min(l, 4); if (this.off[i] || this.full[i] || this.hands[i].touching || p.y > W.y || l < .3) return; const d = m.clone().divideScalar(-l), flat = W.palms ? SWIM.side + (1 - SWIM.side) * Math.abs(W.palms[i].dot(d)) : .8, back = d.dot(W.ahead || d) < 0 ? SWIM.back : 1; // bringing your hand forward again costs less than the stroke gave you
      const go = v.dot(d); if (go < SWIM.max) v.addScaledVector(d, Math.min(SWIM.max - go, (f + f * f) * SWIM.stroke * flat * back * dt));
    });
    const most = (pull ? TOW : SWIM).rise + Math.max(0, -h) * 2.6; if (want.y > 0) want.y = Math.min(want.y, most); if (pull && v.y > most) v.y += (most - v.y) * (1 - Math.exp(-dt * TOW.slow)); // or it would throw you out of the water
    if (n > .1) { const l = want.length(), on = v.dot(want) / l, to = want.clone().multiplyScalar(Math.max(1, on / l)); /* with your hands you may be faster than that */ v.addScaledVector(to.sub(v), (1 - Math.exp(-dt * (pull ? TOW : SWIM).grip)) * (pull ? pull.k : s) * (this.dive ? .2 : 1)); }
    if (W.up > 0 && this.bump && h > -.2 && v.y < SWIM.hop) v.y = SWIM.hop; // up onto the edge
    const D = this.dive || this.rowed > .8 ? SWIM.drag : SWIM.glide; v.sub(want); v.multiplyScalar(Math.exp(-(D[0] + D[1] * v.length()) * s * dt)).add(want); /* the water only slows what the stick doesn't give you anyway */ if (Math.abs(h - SWIM.line) < .22 && Math.abs(v.y) < 1.2) v.y *= Math.exp(-dt * 2.6 * s);
  }
  /**
   * Does hand i slide along the rock instead of holding on to it? Only deep in the water: while the stick swims for you, when it goes forward for the next stroke, and when you glide faster than it pulls you.
   * It holds on again once it has left the rock, because whatever holds a hand that is inside pushes you out at once.
   */
  slides(i, p, head) {
    const W = this.water, h = this.hands[i], o = this.oar?.[i] || STILL; if (!W || !this.handsSolid || this.off[i] || this.hang[i] || this.full[i]) return h.slid = false; const v = this.vel.length();
    if (head.y < W.y - SWIM.slide && (W.want.lengthSq() > .1 || (o.length() < SWIM.shove && o.dot(W.ahead) > .15) || (v > 1 && -o.dot(this.vel) < v * v))) return h.slid = true; return h.slid = !!h.slid && this.reach(head, p).distanceTo(p) > .01;
  }
  /** Hand i closes around a chain that hangs from a, s metres down it. at: where that is right now. */
  grasp(i, a, at, s) { this.hang[i] = { a, s, x: at.clone(), v: this.vel.clone(), lost: 0 }; this.hands[i].touching = false; this.shoved = -1; }
  /** Lets go of it. You fly on the way you were swinging. */
  letGo(i) {
    if (!this.hang[i]) return; this.hang[i] = null; const h = this.hands[i]; h.last = null; h.touching = false; if (this.hang.some(Boolean) || !this.history.length) return;
    let t = 0; const v = T(); for (const [u, d] of this.history) { v.addScaledVector(u, d); t += d; } v.multiplyScalar(SWING.throw / t); if (v.length() > SWING.max) v.setLength(SWING.max); this.vel.copy(v);
  }
  /** Swings you on. w: which way you want to go, level (up to 1 long). It only pushes when you are already going there, so that every swing takes you a little higher. */
  pump(dt, w) { if (w.lengthSq() < .02) return; const v = this.vel.dot(w) / w.length(); if (v > -.3 && v < SWING.fast) this.vel.addScaledVector(w, SWING.push * dt); }
  /**
   * What the chains in your hands make of your next step (move, which it changes): your hand and that link of the chain stay together, and the chain is only so long.
   * raw: your real hands. free: nothing else pushes or pulls you, so your speed comes out of it as well.
   */
  dangle(dt, raw, move, free) {
    const L = []; this.hang.forEach((h, i) => { if (h) { h.v.y -= SWING.g * dt; L.push({ h, p: raw[i], x: h.x.clone().addScaledVector(h.v, dt) }); } }); const mine = free ? SWING.heavy / (1 + SWING.heavy) : 0, gap = T();
    const tight = ({ h, x }) => { gap.copy(x).sub(h.a); const d = gap.length(); if (d > h.s) x.copy(h.a).addScaledVector(gap, h.s / d); };
    for (let n = 0; n < 12; n++) for (const c of L) { tight(c); gap.copy(c.x).sub(c.p).sub(move); move.addScaledVector(gap, mine); c.x.addScaledVector(gap, mine - 1); }
    for (const c of L) { c.x.copy(c.p).add(move); tight(c); move.copy(c.x).sub(c.p); }
    const v = move.length() / dt; if (v > SWING.max) move.multiplyScalar(SWING.max / v); if (free) this.vel.copy(move).multiplyScalar(Math.exp(-dt * SWING.drag) / dt);
  }
  /** Somewhere else in one go, without anybody noticing: you keep your speed, your grip and whatever you were doing. */
  shift(d) { this.offset.add(d); this.lastHead?.add(d); for (const h of this.hands) { h.last?.add(d); h.pos.add(d); } for (const h of this.hang) if (h) { h.a.add(d); h.x.add(d); } for (const L of [this.limp, this.held]) if (L) { L.at.add(d); L.view.add(d); L.offset.add(d); } this.jumps++; }
  /** Upright at once, with the head where it is. */
  upright(headL) { this.offset.add(headL.clone().applyQuaternion(this.tilt)).sub(headL); this.tilt.identity(); this.spin = [0, 0]; this.levelling = false; }
  /** Knocked flying: for a moment your hands hold on to nothing. */
  shove(v) { this.hang = [null, null]; this.vel.copy(v); this.shoved = .32; this.history.length = 0; for (const h of this.hands) h.touching = false; }
  teleport(p, headLocal) {
    this.jumps = (this.jumps || 0) + 1; this.hang = [null, null]; this.tilt.identity(); this.spin = [0, 0]; this.air = 0; this.levelling = false;
    this.offset.set(p.x - headLocal.x, p.y - headLocal.y, p.z - headLocal.z);
    this.vel.set(0, 0, 0); this.history.length = 0; this.lastHead = null; this.water = null; this.wet = 0; this.under = false; this.arms = null;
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
    this.off.forEach((gone, i) => { if (gone) this.hang[i] = null; }); const tied = i => !!this.hang[i];
    const raw = handsL.map((h, i) => {
      const p = h.clone().add(this.offset), d = p.clone().sub(head);
      if (d.length() > this.armLength && !tied(i)) p.copy(head).add(d.setLength(this.armLength));
      return p;
    });
    if (!this.lastHead) { this.lastHead = head.clone(); for (const h of this.hands) h.last = null; }
    // A hand (re)starts from the head outwards, so it can never begin under the ground or inside a tree.
    raw.forEach((p, i) => { const h = this.hands[i]; if (tied(i)) { h.last = p.clone(); return; } if (!h.last || h.last.y < this.floor(h.last.x, h.last.z, h.last.y) - .12) { h.last = this.reach(head, p); h.pos.copy(h.last); h.touching = false; } });
    const start = this.offset.clone(), slid = raw.map((p, i) => this.slides(i, p, head)), soft = raw.map((p, i) => { const s = tied(i) || slid[i] || this.full[i] || this.soft(p) || this.shoved > 0 || (this.levelling && Math.abs(this.tilt.w) < .97), h = this.hands[i]; if (h.soft && !s) { h.last.copy(this.reach(head, p)); h.touching = false; } return h.soft = s; });
    // a tracking glitch must not fling the player
    raw.forEach((p, i) => { if (p.distanceTo(this.hands[i].last) > 1.2) { this.hands[i].last.copy(this.reach(head, p)); this.hands[i].touching = false; } });

    this.shoved = Math.max(-1, (this.shoved ?? -1) - dt);
    { const W = this.water; this.wet = W ? Math.max(0, Math.min(1, (SWIM.line + SWIM.deep - (head.y - W.y)) / SWIM.deep)) : 0; this.under = !!W && head.y < W.y; }
    const arms = handsL.map(h => h.clone().sub(headL)), oars = this.wet && this.handsSolid && this.arms ? arms.map((a, i) => { const m = a.clone().sub(this.arms[i]).divideScalar(dt); if (m.length() > 9) m.set(0, 0, 0); return this.oar[i].lerp(m, 1 - Math.exp(-dt * 40)); }) : (this.oar = [T(), T()], null); this.arms = arms; // how your hands move through the water
    const slip = this.vel.y < -14 && this.fall < Infinity; // too fast to hold on to anything
    const push = []; const now = [false, false];
    if (this.handsSolid) raw.forEach((p, i) => {
      if (this.off[i] || soft[i] || slip) return;
      const h = this.hands[i], d = p.clone().sub(h.last); if (!this.fly) d.y -= 2 * G * dt * dt * (1 - this.wet);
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
    else { if (this.fly) this.vel.lerp(this.fly, 1 - Math.exp(-dt * (this.shoved > -.6 ? SOAR.hit : SOAR.grip))); else if (this.wet > 0) this.float(dt, head, raw, oars); else this.vel.y -= (this.hang.some(Boolean) ? SWING.g : G) * dt; if (this.vel.y < -this.fall) this.vel.y = -this.fall; move.addScaledVector(this.vel, dt); }
    if (this.hang.some(Boolean)) this.dangle(dt, raw, move, !push.length);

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
      if (!push.length) { const v = this.vel.dot(bs.hit); if (v < 0) this.vel.addScaledVector(bs.hit, -v); if (this.grounded && !this.fly && !this.tow && this.wet < .9) this.vel.multiplyScalar(Math.exp(-6 * dt)); if (bs.hit.y > .8 && !this.fly && !this.tow && !(this.shoved > 0)) { const v = this.vel.length(); this.vel.multiplyScalar(v < .2 ? 0 : 1 - .6 * G * dt / v); } /* your body grips gentle slopes */ }
    }
    this.bump = [hs, bs].some(s => s.hit && Math.abs(s.hit.y) < .6);
    if (hs.hit && !push.length) { const v = this.vel.dot(hs.hit); if (v < 0) this.vel.addScaledVector(hs.hit, -v); }
    { const n = this.fence(end), v = n ? this.vel.dot(n) : 0; if (v < 0) this.vel.addScaledVector(n, -v); }
    this.offset.add(end).sub(head);
    this.lastHead = end.clone();
    const delta = this.offset.clone().sub(start);

    raw.forEach((p, i) => {
      const h = this.hands[i], c = this.hang[i]; p.add(delta);
      if (c) { // the chain goes where the hand is, as far as it reaches. Something in between for too long, and it slips out of your hand
        const was = c.x.clone(), d = T().copy(p).sub(c.a), l = d.length(); c.x.copy(p); if (l > c.s) c.x.copy(c.a).addScaledVector(d, c.s / l); c.v.copy(c.x).sub(was).divideScalar(dt); if (c.v.length() > SWING.max) c.v.setLength(SWING.max); c.lost = c.x.distanceTo(p) > .35 ? c.lost + dt : 0; h.last.copy(p); h.pos.copy(c.x); h.touching = false; if (c.lost > .3) this.letGo(i); return;
      }
      if (slid[i]) p.copy(this.reach(this.lastHead, p)); // but never into it
      if (!this.handsSolid || this.off[i] || soft[i] || slip) { h.last.copy(p); h.pos.copy(p); h.touching = false; return; }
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
