// What you see and hear when something gets hurt: drops, tears, and every sound (all made on the fly).
import * as T from '../vendor/three.module.js';
import { Marks, Mist, Bits, Guts } from './blood.js';
import { areaAt } from './areas.js';
import { PLACES, FALL, streamX, height } from './land.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = (a = 0, b = 1) => a + Math.random() * (b - a);
const M = new T.Matrix4(), Q = new T.Quaternion(), S = V(), W = V(), UP = V(0, 1, 0);

/** What flies off metal that is hit, and out of torn cables. */
class Sparks {
  constructor(scene, height) {
    this.height = height; this.i = 0; this.list = Array.from({ length: 180 }, () => ({ on: false, p: V(), v: V(), t: 0, life: 1, s: 0 })); this.c = new T.Color();
    this.mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ toneMapped: false, fog: false }), 180); this.mesh.frustumCulled = false; this.mesh.setColorAt(0, this.c); this.mesh.count = 0; scene.add(this.mesh);
  }
  burst(p, d, n, speed) { while (n-- > 0) { const o = this.list[this.i = (this.i + 1) % 180]; o.on = true; o.p.copy(p); o.v.set(R(-1, 1), R(-.5, 1.1), R(-1, 1)).add(d).multiplyScalar(speed * R(.3, 1.2)); o.t = 0; o.life = R(.18, .75); o.s = R(.0012, .0028); } }
  update(dt) {
    let k = 0; for (const o of this.list) {
      if (!o.on) continue; o.t += dt; if (o.t > o.life) { o.on = false; continue; } o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); const y = this.height(o.p.x, o.p.z, o.p.y) + .004; if (o.p.y < y) { o.p.y = y; o.v.set(o.v.x * .6, Math.abs(o.v.y) * .45, o.v.z * .6); }
      const u = o.t / o.life, sp = o.v.length(), w = o.s * (1 - u * .6); Q.setFromUnitVectors(UP, S.copy(o.v).divideScalar(sp || 1)); this.mesh.setColorAt(k, this.c.setRGB(1, .92 - .68 * u, .62 * (1 - u) ** 2)); this.mesh.setMatrixAt(k++, M.compose(o.p, Q, S.set(w, w + sp * .012, w)));
    }
    this.mesh.count = k; if (k) this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Fx {
  /** height(x, z, y, exact): the ground below that point. */
  constructor(scene, height, sound) {
    this.height = height; this.sound = sound; this.look = null; /* a ray test against the world, so that walls and trees get bloody too */ this.later = []; this.at = () => null; this.spots = Array.from({ length: 16 }, () => V(0, 0, 1e9)); this.spot = 0; this.wide = Array.from({ length: 40 }, () => V(0, 0, 1e9)); this.big = 0;
    this.marks = new Marks(scene, height, { max: 240, deep: 1 }); this.specks = new Marks(scene, height, { max: 460, deep: 2, like: this.marks }); /* what single drops leave, so that they never push out the big puddles */ this.much = 1; /* less of it for a graphics card that has trouble */ this.mist = new Mist(scene); this.bits = new Bits(scene, height); this.guts = new Guts(scene, height);
    this.N = 2400; this.p = Array.from({ length: this.N }, () => ({ on: false, p: V(), v: V(), s: 0, t: 0, due: 0 })); this.i = 0; const bead = new T.IcosahedronGeometry(1, 0); bead.setAttribute('normal', bead.attributes.position.clone()); // few corners, but round in the light
    this.drops = new T.InstancedMesh(bead, new T.MeshPhongMaterial({ color: 0x98060b, shininess: 130, specular: 0xa88a88 }), this.N); this.drops.frustumCulled = false; this.drops.count = 0; scene.add(this.drops);
    this.tears = Array.from({ length: 90 }, () => ({ on: false, p: V(), v: V(), t: 0 })); this.tn = 0; this.weep = new Map(); this.frozen = new Map(); /* the face an ape died with */ this.eyes = [];
    this.wet = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshPhongMaterial({ color: 0x9fdcff, emissive: 0x1f5a80, shininess: 140, specular: 0xffffff, transparent: true, opacity: .85 }), 90); this.wet.frustumCulled = false; for (let i = 0; i < 90; i++) this.wet.setMatrixAt(i, M.makeScale(0, 0, 0)); scene.add(this.wet);
    this.spurts = []; this.ropes = []; this.sparks = new Sparks(scene, height); this.arcs = []; /* torn cables */ this.metal = () => false; // metal(ape, body): it has cables inside instead of blood
  }
  /** due: when it asks for the ground for the first time. Not all in the same picture. */
  drop(p, v, s) { const o = this.p[this.i = (this.i + 1) % this.N]; o.on = true; o.p.copy(p); o.v.copy(v); o.s = s; o.t = 0; o.due = R(.01, .15); }
  /** Fine drops with heavy gobs between them. */
  burst(p, d, n, speed, spread = .7) { for (let i = Math.round(n * this.much); i--;) { const big = Math.random() < .24, k = speed * (big ? R(.3, .95) : R(.25, 1.2)); this.drop(p, W.set((R(-1, 1) * spread + d.x) * k, (R(-.4, 1) * spread + d.y) * k, (R(-1, 1) * spread + d.z) * k), big ? R(.0060, .0120) : R(.0021, .0056)); } }
  /** What comes down around a bad wound: spray, big hits and streaks that point away from it. One after the other, so that no picture has to wait for all of it. k: how bad. */
  rain(p, d, k) {
    const on = (x, z, s, opt) => this.marks.add(V(p.x + x, p.y, p.z + z), s, opt); this.wait(R(.2, .3), () => on(d.x * .25, d.z * .25, R(1.3, 1.8) * k, { cell: 5 }));
    for (let i = Math.round(5 * k * this.much); i--;) this.wait(R(.22, .6), () => this.upTo(p, d.x * .3 + R(-.65, .65) * k, d.z * .3 + R(-.65, .65) * k, (x, z) => on(x, z, R(.45, .95) * k)));
    for (let i = Math.round(9 * k * this.much); i--;) this.wait(R(.2, .55), () => { const a = R(0, 6.28), r = R(.35, 1.25) * k; this.upTo(p, Math.cos(a) * r + d.x * .3, Math.sin(a) * r + d.z * .3, (x, z) => on(x, z, R(.45, .95) * k, { along: V(Math.cos(a), 0, Math.sin(a)), cell: Math.random() < .5 ? 3 : 4 })); });
  }
  /** Only as far as the next wall: blood does not get into the room behind it. */
  upTo(p, x, z, go) { const far = Math.hypot(x, z); if (far > .2 && this.look?.(p, S.set(x / far, 0, z / far), far)) return; go(x, z); }
  /** Water that flies up where something falls in. low: how high the water stands. */
  splash(p, n, speed, low) { while (n-- > 0) { const o = this.tears[this.tn = (this.tn + 1) % 90], a = R(0, 6.28), k = R(.15, 1); Object.assign(o, { on: true, t: 0, roll: -1, low, s: R(.003, .010) }); o.p.copy(p).add(V(Math.cos(a) * .12, 0, Math.sin(a) * .12)); o.v.set(Math.cos(a) * k * .55, R(.45, 1.1), Math.sin(a) * k * .55).multiplyScalar(speed); } }
  wait(t, go) { if (this.later.length < 260) this.later.push({ t, go }); }
  /** One drop reaches the ground: a streak when it came in flat, a star when it came down hard, else a round spot. */
  land(o) {
    if (this.left-- <= 0) return; /* enough for one picture */ if (this.wide.some(p => (p.x - o.p.x) ** 2 + (p.z - o.p.z) ** 2 < p.y)) return; // it only makes that pool ripple
    if (this.spots.some(p => (p.x - o.p.x) ** 2 + (p.z - o.p.z) ** 2 < .0016) && Math.random() < .85) return; this.spots[this.spot = (this.spot + 1) % 16].copy(o.p);
    const flat = Math.hypot(o.v.x, o.v.z); if (flat > 1.5) this.specks.add(o.p, .03 + o.s * R(20, 32), { along: S.set(o.v.x, 0, o.v.z).clone(), cell: Math.random() < .5 ? 3 : 4 }); else this.specks.add(o.p, .015 + o.s * R(14, 26), { cell: o.v.y < -3.4 && Math.random() < .6 ? undefined : 6, wide: R(.8, 1.1) });
  }
  /** What flies far enough to hit a wall or a tree, and then runs down it. */
  fling(p, d, n, reach = 3.4) {
    if (!this.look) return; p = p.clone(); d = d.clone(); for (let i = Math.round(n * this.much); i--;) this.wait(i * .011, () => {
      const to = V(R(-1, 1), R(-.5, .7), R(-1, 1)).multiplyScalar(.75).add(d).normalize(), h = this.look(p, to, reach); if (!h || Math.abs(h.n.y) > .7) return;
      const q = p.clone().addScaledVector(to, h.d), w = h.n.clone(); this.wait(h.d / 6, () => this.marks.add(q, R(.26, .66), { n: w, cell: Math.random() < .6 ? 7 : 5 }));
    });
  }
  /** Blood that gathers under a wound, unless that is high up in the air. Three times around the same spot at most, then it stays as big as it is. */
  pool(a, b, r, s, high = .5) {
    const q = this.at(a, b, r); if (!q || q.y - this.height(q.x, q.z, q.y) > high || this.wide.filter(w => (w.x - q.x) ** 2 + (w.z - q.z) ** 2 < .16).length > 2) return; q.x += R(-.2, .2); q.z += R(-.2, .2);
    this.marks.add(q, s, { cell: 6, grow: R(4, 9), lasts: 320 }); this.wide[this.big = (this.big + 1) % this.wide.length].set(q.x, (s * .27) ** 2, q.z);
  }
  /** One stump that bleeds: it pumps with the heart, never quite stops in between, and gets weaker and weaker. */
  pump(s, dt, bodyAt) {
    s.t += dt; const beat = Math.max(0, Math.sin(s.t * 9)) * Math.exp(-s.t * .16), p = bodyAt(s.a, s.b, s.r); s.acc += dt * this.much * (340 * beat + 50 * Math.exp(-s.t * .13)); if (!p) { s.t = 99; return; }
    const d = p.clone().sub(bodyAt(s.a, s.b, s.c)).normalize(); while (s.acc > 1) { s.acc--; const k = R(.9, 3.3) * (.35 + beat); this.drop(p, W.set(d.x * k + R(-.25, .25), d.y * k + R(-.1, .5), d.z * k + R(-.25, .25)), R(.0030, .0100)); }
    if ((s.low -= dt) < 0) { s.low = R(1.2, 2.2); this.pool(s.a, s.b, s.r, R(.8, 1.35) * (.45 + .55 * Math.exp(-s.t * .1)), 1.1); }
    s.was ||= p.clone(); const gone = Math.hypot(p.x - s.was.x, p.z - s.was.z); if (gone < .17) return; if (gone < .8 && p.y - this.height(p.x, p.z, p.y) < .28) this.marks.add(p, R(.28, .5), { along: V(p.x - s.was.x, 0, p.z - s.was.z), cell: Math.random() < .5 ? 3 : 4 }); s.was.copy(p); // whatever is dragged along leaves a trail
  }
  /** Tears well up at the eyes, roll down the cheeks and drip off. */
  cryStep(dt, bodyAt) {
    for (const [a, w] of this.weep) { w.t -= dt; w.acc += dt * 11; if (w.t < 0) { this.weep.delete(a); continue; } if (!bodyAt(a, 1, [0, 0, 0])) { w.acc = 0; continue; } /* no head left, or too far away to see */ while (w.acc > 1) { w.acc--; const o = this.tears[this.tn = (this.tn + 1) % 90], e = this.eyes[Math.random() < .5 ? 0 : 1]; if (!e) break; Object.assign(o, { on: true, t: 0, a, r: [e[0] + R(-.008, .008), e[1], e[2]], s: R(.0045, .0075), roll: R(.22, .4) }); } }
    this.tears.forEach((o, i) => {
      if (!o.on) return; o.t += dt; const was = o.p.clone(), roll = o.t < o.roll && bodyAt(o.a, 1, [o.r[0] * (1 + o.t * .5), o.r[1] - o.t * .24, o.r[2] + o.t * .02]);
      if (roll) { o.p.copy(roll); if (o.t > dt) o.v.copy(roll).sub(was).divideScalar(dt).clampLength(0, 3); } else { o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); }
      if (o.t > 2.5 || o.p.y < (!roll && o.low !== undefined ? o.low : this.height(o.p.x, o.p.z, o.p.y))) { o.on = false; this.wet.setMatrixAt(i, M.makeScale(0, 0, 0)); return; }
      this.wet.setMatrixAt(i, M.compose(o.p, Q.identity(), S.set(o.s, o.s * (roll ? 1.9 : 1.4), o.s)));
    }); this.wet.instanceMatrix.needsUpdate = true;
  }
  clear() { this.weep.clear(); this.frozen.clear(); this.spurts.length = this.ropes.length = this.later.length = this.arcs.length = 0; this.marks.clear(); this.specks.clear(); this.mist.clear(); this.bits.clear(); for (const p of [...this.spots, ...this.wide]) p.set(0, 0, 1e9); }
  /** You are somewhere else now. What was still in the air there must not land here. */
  moved() { this.spurts.length = this.ropes.length = this.later.length = this.arcs.length = 0; for (const o of [...this.p, ...this.tears]) o.on = false; for (let i = 0; i < this.tears.length; i++) this.wet.setMatrixAt(i, M.makeScale(0, 0, 0)); this.mist.clear(); this.bits.clear(); for (const p of [...this.spots, ...this.wide]) p.set(0, 0, 1e9); }
  /** News from another map: nothing to see or hear, but the faces there still have to be right when you come by. */
  far(f) { if (f.k === 'voice') this.weep.set(f.a, { t: 3, mood: f.v === 'scream' || f.v === 'yelp' ? 'scream' : 'cry', acc: 0 }); if (f.k === 'die') { if (this.weep.has(f.a)) this.frozen.set(f.a, this.weep.get(f.a).mood); this.weep.delete(f.a); } }
  /** bodyAt(ape, body, rest) -> world point, or null when it is gone or in another map */
  update(dt, bodyAt) {
    this.at = bodyAt; this.cryStep(dt, bodyAt); const due = this.later.filter(l => (l.t -= dt) <= 0); if (due.length) { this.later = this.later.filter(l => l.t > 0); for (const l of due) l.go(); }
    for (const s of this.spurts) this.pump(s, dt, bodyAt); this.spurts = this.spurts.filter(s => s.t < 34);
    for (const o of this.arcs) { o.t += dt; if ((o.next -= dt) > 0) continue; o.next = R(.05, .7) * (1 + o.t * .25); const p = bodyAt(o.a, o.b, o.r); if (!p) { o.t = 99; continue; } this.sparks.burst(p, V(0, .15, 0), Math.round(R(3, 11)), 1.7); this.sound.play('zap', p, R(.25, .6)); } this.arcs = this.arcs.filter(o => o.t < 11); this.sparks.update(dt);
    // a drop asks for the ground under it only when it could be down there, not in every picture: with this many of them that was most of the work
    let k = 0; const at = this.drops.instanceMatrix, A = at.array; this.left = 7; for (const o of this.p) {
      if (!o.on) continue; const { p, v, s } = o; o.t += dt; v.y -= 9.8 * dt; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; if (o.t > 3) { o.on = false; continue; }
      if (o.t >= o.due) { const up = p.y - this.height(p.x, p.z, p.y); if (!(up > 0)) { o.on = false; if (s > .0055 || Math.random() < .25) this.land(o); continue; } o.due = o.t + Math.max(dt, (v.y + Math.sqrt(v.y * v.y + 19.6 * up)) * .092); }
      const sp = Math.hypot(v.x, v.y, v.z) || 1, x = v.x / sp, y = v.y / sp, z = v.z / sp, h = Math.hypot(x, z), a = h > 1e-4 ? z / h : 1, c = h > 1e-4 ? -x / h : 0, l = s * Math.min(6, 1 + sp * .0052 / Math.max(.002, s)); // drawn out along the way it flies
      A[k] = a * s; A[k + 1] = 0; A[k + 2] = c * s; A[k + 4] = x * l; A[k + 5] = y * l; A[k + 6] = z * l; A[k + 8] = -c * y * s; A[k + 9] = (c * x - a * z) * s; A[k + 10] = a * y * s; A[k + 12] = p.x; A[k + 13] = p.y; A[k + 14] = p.z; A[k + 3] = A[k + 7] = A[k + 11] = 0; A[k + 15] = 1; k += 16;
    } this.drops.count = k / 16; if (k) { at.clearUpdateRanges(); at.addUpdateRange(0, k); at.needsUpdate = true; }
    this.mist.update(dt); this.bits.update(dt, (p, v) => this.specks.add(p, R(.09, .24), { along: S.set(v.x, 0, v.z).clone(), cell: 3 }));
    this.ropes = this.ropes.filter(r => {
      const a = bodyAt(r.a, r.b, r.r); if (!a) return false; let b = r.cut ? null : bodyAt(r.a, r.c, r.s);
      if (!r.cut && (!b || a.distanceTo(b) > (r.len ?? 1.9))) { if (b) { this.burst(b, V(0, .3, 0), 50, 1.7); this.sound.play('squelch', b); } r.cut = true; b = null; } // it tears, and the rest hangs out of the belly
      this.guts.step(r, a, b, dt); return true;
    }); this.guts.draw(this.ropes);
  }
  /** Plays one event coming from the simulation. bodyCentre(b) gives a rest-space centre. */
  event(f, centre) {
    const p = f.p ? V(...f.p) : V(), d = f.d ? V(...f.d) : V(0, 1, 0); if (d.lengthSq() > 1) d.normalize(); const s = this.sound;
    const tin = (f.b || []).filter(b => this.metal(f.a, b)); if (f.k === 'punch' && f.tin) { s.play('clang', p, Math.min(1.2, .4 + f.s * .08)); this.sparks.burst(p, d.clone().multiplyScalar(-.4), Math.min(34, 6 + f.s * 3), 2.4); return; }
    if (tin.length && ['rip', 'slice', 'squelch'].includes(f.k)) { s.play('zap', p, 1); s.play('clang', p, .8); this.sparks.burst(p, d, 46, 3.2); if (f.r && f.k !== 'squelch') for (const b of tin) this.arcs.push({ a: f.a, b, r: f.r, t: 0, next: R(.1, .4) }); if (this.arcs.length > 8) this.arcs.splice(0, this.arcs.length - 8); if (tin.length === f.b.length) return; } // nothing in there bleeds
    if (f.k === 'punch') { s.play('punch', p, Math.min(1.4, .5 + f.s * .09)); if (f.bloody) { this.burst(p, d, Math.min(130, 30 + f.s * 9), 2.8); this.mist.puff(p, d, 3, .12); this.fling(p, d, f.s > 5 ? 5 : 2, 2.2); if (f.s > 5) this.rain(p, d, .38); } }
    if (f.k === 'slam') { const N = V(...f.n), hard = f.s > 5; s.play('slam', p, Math.min(1.5, .5 + f.s * .1)); if (hard) { this.burst(p, N, Math.min(300, f.s * 22), 2.9, 1.2); this.mist.puff(p, N, 5, .2); this.bits.throw(p, N, 8, 2.8); if (Math.abs(N.y) > .7) this.rain(p, N, Math.min(1.1, .4 + f.s * .06)); else this.fling(p.clone().addScaledVector(N, .35), N.clone().multiplyScalar(-1.4), 7, 1.4); this.marks.add(p.clone().addScaledVector(N, .01), Math.min(1.9, .5 + f.s * .1), Math.abs(N.y) > .7 ? { cell: 5 } : { n: N, cell: 7 }); } }
    if (f.k === 'crack') { s.play('crack', p); this.burst(p, V(0, .3, 0), 16, 1.2); }
    if (f.k === 'smash') { this.burst(p, V(0, 1, 0), 250, 3.6, 1); this.burst(p, d, 150, 4.6); this.mist.puff(p, V(0, .6, 0), 9, .28); this.bits.throw(p, V(0, .8, 0), 22, 3.6); this.fling(p, d, 10, 4); }
    if (f.k === 'rip' || f.k === 'slice' || f.k === 'squelch' || f.k === 'smash') {
      const small = f.k === 'squelch'; s.play(f.k, p); this.burst(p, d, small ? 85 : 250, f.k === 'slice' ? 4 : 3, .8); this.mist.puff(p, d, small ? 3 : 8, small ? .13 : .21); this.bits.throw(p, d, small ? 5 : f.k === 'rip' ? 16 : 10, 2.8); this.fling(p, d, small ? 5 : 14); this.rain(p, d, small ? .55 : 1);
      if (f.b && f.r && !small) for (const b of f.b) if (!tin.includes(b)) this.wait(R(.7, 1.3), () => this.pool(f.a, b, f.r, R(1.1, 1.7), 1.1));
      if (f.b && f.r && f.k !== 'squelch') for (const b of f.b) { if (tin.includes(b)) continue; const c = centre(f.a, b); if (c) this.spurts.push({ a: f.a, b, r: f.r, c, t: 0, acc: 0, low: R(1.6, 2.6) }); } if (this.spurts.length > 16) this.spurts.splice(0, this.spurts.length - 16);
    }
    if (f.k === 'voice') { s.voice(f.a, f.v, p); this.weep.set(f.a, { t: 3, mood: f.v === 'scream' || f.v === 'yelp' ? 'scream' : 'cry', acc: this.weep.get(f.a)?.acc || 0 }); }
    if (f.k === 'die') { s.quiet(f.a); if (this.weep.has(f.a)) this.frozen.set(f.a, this.weep.get(f.a).mood); this.weep.delete(f.a); this.wait(1.5, () => this.pool(f.a, 0, [0, .18, 0], R(1.6, 2.2))); if (f.p) s.play('die', p); } if (f.k === 'spawn') s.play('spawn', p); if (f.k === 'melt') { s.play('sizzle', p); this.mist.puff(p, V(0, .6, 0), 4, .2); } if (f.k === 'heal') s.play('heal', p); if (f.k === 'morph') { s.play('morph', p); this.mist.puff(p, V(0, .5, 0), 7, .22); this.burst(p, V(0, .4, 0), 110, 2.4); this.sparks.burst(p, V(0, .3, 0), 24, 2.4); } if (f.k === 'join') { s.play('squelch', p, .7); s.play('unlock', p, .35); this.burst(p, V(0, .3, 0), 18, 1); } if (f.k === 'thump') s.play('thump', p, .8); if (f.k === 'grab') s.play('grab', p, .5);
  }
}

/** Makes the sounds out of noise and tones, on whatever audio context it is given. */
class Synth {
  constructor(c, noise) { this.c = c; this.noise = noise; }
  now() { return this.c.currentTime + this.late; } late = 0;
  hiss(o, at, len, type, f0, f1, q, g) { const c = this.c, t = this.now() + at, s = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(g, t + .006); e.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f); f.connect(e); e.connect(o); s.start(t, Math.random() * 1.2, len + .05); }
  tone(o, at, len, type, f0, f1, g) { const c = this.c, t = this.now() + at, s = c.createOscillator(), e = c.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + len); e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(g, t + .008); e.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(e); e.connect(o); s.start(t); s.stop(t + len + .05); }
  /** me: how high this ape's voice is. */
  say(o, kind, me) {
    const c = this.c;
    const t0 = this.now() + .005, S2 = { // [start, length, pitch curve, vibrato Hz, vibrato depth, roughness, loudness, open mouth]
      yelp: [[0, .42, [430, 820, 700, 380], 0, 0, .5, .9, 1]], scream: [[0, 1.45, [480, 980, 1040, 960, 1000, 900, 640, 420], 7.5, .05, 1, 1, 1]],
      whimper: [[0, .68, [400, 470, 560, 610], 9, .06, .15, .6, .25]], wail: [[0, 1.3, [430, 620, 600, 520, 430, 330], 5.5, .045, .25, .8, .8]],
      sob: [[0, .15, [500, 560, 430], 0, 0, .25, .8, .6], [.21, .13, [470, 520, 400], 0, 0, .25, .7, .55], [.39, .24, [440, 500, 420, 330], 8, .04, .2, .65, .5]],
    }[kind];
    for (const [at, len, curve, vib, depth, rough, loud, open] of S2) {
      const t = t0 + at, n = 64, f = new Float32Array(n), drift = R(.94, 1.06); for (let i = 0; i < n; i++) { const u = i / (n - 1) * (curve.length - 1), k = Math.min(curve.length - 2, Math.floor(u)), x = u - k; f[i] = (curve[k] * (1 - x) + curve[k + 1] * x) * me * drift * (1 + Math.sin(i / n * len * vib * 6.283) * depth + R(-1, 1) * .035 * rough); }
      const env = c.createGain(), mix = c.createGain(); env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(loud, t + Math.min(.05, len * .2)); env.gain.setValueAtTime(loud, t + len * .7); env.gain.linearRampToValueAtTime(0, t + len); mix.gain.value = .32;
      for (const [type, mul, g] of [['sawtooth', 1, 1], ['square', .5, .5 * rough], ['sawtooth', 1.013, .5]]) { const s = c.createOscillator(), a = c.createGain(); s.type = type; a.gain.value = g; s.frequency.setValueCurveAtTime(f.map(x => x * mul), t, len); s.connect(a); a.connect(mix); s.start(t); s.stop(t + len + .02); }
      const b = c.createBufferSource(), bg = c.createGain(); b.buffer = this.noise; bg.gain.value = .25 + .5 * rough; b.connect(bg); bg.connect(mix); b.start(t, Math.random() * .4, len);
      for (const [hz, q, g] of [[380 + 560 * open, 5, 2.2], [1150 + 380 * open, 7, 1.5], [2900, 8, .3 + .8 * rough]]) { const r = c.createBiquadFilter(), rg = c.createGain(); r.type = 'bandpass'; r.frequency.value = hz * (.9 + me * .12); r.Q.value = q; rg.gain.value = g; mix.connect(r); r.connect(rg); rg.connect(env); }
      env.connect(o);
    }
    if (kind === 'sob') this.hiss(o, .78, .26, 'bandpass', 900, 2600, 3, .35); // sniff
  }
  make(o, k) {
    const h = (...a) => this.hiss(o, ...a), t = (...a) => this.tone(o, ...a), wet = (n, a = 0) => { for (let i = 0; i < n; i++) h(a + R(0, .22), R(.03, .09), 'bandpass', R(300, 1500), R(180, 700), 5, R(.3, .9)); };
    if (k === 'punch') { t(0, .14, 'sine', 150, 48, 1); h(0, .07, 'lowpass', 1800, 300, 1, .8); if (Math.random() < .5) t(.03, .2, 'sawtooth', R(190, 260), R(110, 140), .10); }
    if (k === 'zap') { for (let i = 0; i < 4; i++) h(i * R(.02, .05), .035, 'highpass', R(3200, 6400), 2400, 4, .6); t(0, .09, 'sawtooth', R(90, 130), 100, .10); } if (k === 'clang') { t(0, .22, 'triangle', R(520, 640), 470, .5); t(0, .34, 'sine', R(1380, 1560), 1340, .22); t(0, .16, 'square', 2230, 2190, .05); h(0, .05, 'bandpass', 3800, 1500, 2, .8); }
    if (k === 'ban') { t(0, .55, 'sine', 128, 30, 1.7); h(0, .09, 'lowpass', 2800, 260, 1, 1.5); t(0, 1.1, 'triangle', 392, 370, .40); t(.004, .8, 'sine', 988, 962, .20); h(.05, .6, 'bandpass', 520, 120, .8, .6); }
    if (k === 'servo') { t(0, .30, 'sawtooth', 130, 390, .11); t(0, .30, 'triangle', 520, 1150, .07); h(0, .28, 'bandpass', 900, 2200, 3, .22); h(.27, .05, 'lowpass', 2600, 500, 1, .6); }
    if (k === 'grind') { h(0, .24, 'bandpass', R(1500, 2300), 850, 2.4, 1.1); t(0, .22, 'sawtooth', R(88, 120), 68, .20); for (let i = 0; i < 4; i++) h(R(0, .2), .03, 'highpass', R(3000, 5200), 2400, 3, .4); }
    if (k === 'pull') { t(0, .55, 'sawtooth', 62, 230, .17); t(0, .55, 'sine', 180, 620, .16); h(0, .5, 'bandpass', 380, 2600, 2, .5); }
    if (k === 'morph') { t(0, .7, 'sawtooth', 46, 150, .34); t(.05, .6, 'triangle', 300, 70, .3); for (let i = 0; i < 6; i++) h(i * .09, .09, 'lowpass', R(500, 1300), 200, 2, .9); }
    if (k === 'thump') { t(0, .11, 'sine', 125, 62, .8); h(0, .04, 'lowpass', 700, 200, 1, .5); } if (k === 'snap') { h(0, .03, 'highpass', 2600, 1200, 1, .9); t(0, .09, 'triangle', R(420, 760), R(90, 150), .35); wet(2, .01); } if (k === 'stretch') { h(0, .3, 'bandpass', R(260, 420), R(700, 1100), 9, .8); t(0, .28, 'sawtooth', R(60, 80), R(110, 150), .05); wet(3); }
    if (k === 'smash') { t(0, .22, 'sine', 170, 36, 1.2); h(0, .09, 'lowpass', 2400, 240, 1, 1.1); for (let i = 0; i < 7; i++) h(.01 + i * .014 + R(0, .01), .045, 'bandpass', R(1200, 3600), 700, 3, 1.5); wet(12, .04); h(.05, .3, 'bandpass', 800, 260, 1.4, .8); }
    if (k === 'slam') { t(0, .26, 'sine', 120, 30, 1.4); h(0, .10, 'lowpass', 1500, 180, 1, 1.1); wet(5, .02); }
    if (k === 'gun') { h(0, .035, 'highpass', 5200, 1800, .6, 1.7); h(0, .24, 'lowpass', 5200, 190, .7, 1.7); t(0, .22, 'sine', 170, 34, 1.5); h(.05, .75, 'bandpass', 620, 150, .8, .55); h(.09, .025, 'bandpass', 3400, 2400, 5, .5); }
    if (k === 'chip') { h(0, .05, 'bandpass', R(2600, 4600), 900, 3, .8); if (Math.random() < .35) t(.01, .32, 'sine', R(2400, 3200), R(900, 1400), .10); } if (k === 'case') for (let i = 0; i < 3; i++) t(i * R(.07, .11), .09, 'sine', R(4200, 5400), R(4000, 5000), .09 / (i + 1));
    if (k === 'crack') { for (let i = 0; i < 4; i++) h(i * .018 + R(0, .01), .035, 'bandpass', R(1500, 3400), 900, 3, 1.3); t(0, .08, 'square', 220, 60, .25); t(.06, .3, 'sawtooth', R(300, 380), R(170, 210), .12); }
    if (k === 'rip') { h(0, .34, 'bandpass', 900, 2600, 1.4, .9); for (let i = 0; i < 7; i++) h(i * .035, .04, 'highpass', 1800, 900, 1, .5); wet(9, .1); t(.02, .1, 'square', 180, 50, .2); }
    if (k === 'squelch') { wet(8); t(0, .16, 'sine', 210, 70, .5); } if (k === 'slice') { h(0, .16, 'bandpass', 5200, 1600, 2, 1); t(0, .3, 'sine', 2900, 2100, .06); wet(6, .05); }
    if (k === 'die') { t(0, .7, 'sawtooth', 230, 62, .16); h(0, .6, 'bandpass', 700, 260, 3, .22); } if (k === 'spawn') { t(0, .16, 'sine', 180, 620, .5); t(.12, .22, 'triangle', R(240, 300), 180, .3); t(.3, .16, 'triangle', R(260, 340), 200, .25); }
    if (k === 'portal') { t(0, .5, 'sine', 180, 720, .3); h(0, .55, 'bandpass', 400, 3200, 2, .3); } if (k === 'go') [392, 392, 784].forEach((f, i) => t(i * .11, i === 2 ? .5 : .1, 'square', f, f, .1));
    if (k === 'out') { t(0, .22, 'triangle', 420, 300, .3); t(.2, .45, 'triangle', 290, 130, .3); } if (k === 'sizzle') { h(0, 1, 'highpass', 5200, 1800, 1, .6); h(0, .8, 'bandpass', 900, 300, 2, .5); t(0, .6, 'sawtooth', 300, 70, .15); }
    if (k === 'scan') { h(0, .09, 'highpass', 5200, 7200, 2, .16); t(0, .05, 'square', R(1500, 1900), R(1300, 1700), .02); } if (k === 'ping') { t(0, .9, 'sine', 1240, 1180, .35); t(.02, .7, 'sine', 2480, 2360, .12); h(0, .5, 'bandpass', 2600, 700, 4, .3); }
    if (k === 'charge') { for (let i = 0; i < 16; i++) h(i * .052 + R(0, .03), R(.02, .05), 'highpass', R(2600, 7000), 2200, 3, .12 + i * .05); h(0, .88, 'bandpass', 260, 2400, 2.5, .3); t(0, .88, 'sawtooth', 50, 210, .09); }
    if (k === 'thunder') { h(0, .08, 'highpass', 6000, 1400, .6, .9); h(0, .4, 'lowpass', 6000, 260, .7, 1.1); t(0, .6, 'sine', 110, 28, .75); h(.17, .34, 'lowpass', 4200, 220, .7, .7); for (let i = 0; i < 15; i++) h(.12 + i * R(.17, .22), R(.8, 1.1), 'lowpass', R(420, 900), R(70, 120), .8, 1.25 * .87 ** i); }
    if (k === 'splash') { h(0, .10, 'lowpass', 3000, 700, .7, 1); t(0, .22, 'sine', 120, 42, .7); h(.03, .7, 'bandpass', 1500, 480, .8, .8); for (let i = 0; i < 12; i++) t(R(.10, .75), R(.03, .07), 'sine', R(420, 1000), R(900, 1900), R(.03, .10)); h(.18, 1.2, 'lowpass', 1100, 260, .6, .45); }
    if (k === 'stroke') { h(0, .32, 'bandpass', R(380, 620), R(240, 360), 1.2, .55); for (let i = 0; i < 4; i++) t(R(.02, .28), R(.03, .06), 'sine', R(300, 620), R(620, 1100), .06); }
    if (k === 'drip') { const f = R(900, 1700); t(0, .05, 'sine', f, f * 1.7, .16); t(.02, .10, 'sine', f * .6, f * 1.05, .08); for (const [a, g] of [[.16, .05], [.33, .025]]) t(a, .07, 'sine', f, f * 1.6, g); }
    if (k === 'bell') { for (const a of [0, .28]) for (const [f, g, l] of [[1318, .30, 1.1], [2637, .16, .7], [3956, .08, .4], [5290, .05, .25]]) t(a, l, 'sine', f, f * .998, g); h(0, .03, 'highpass', 5200, 3000, 1, .4); h(.28, .03, 'highpass', 5200, 3000, 1, .4); }
    if (k === 'rattle') { for (let i = 0; i < 7; i++) { const a = i * R(.018, .034) + R(0, .01), f = R(1900, 4200); h(a, R(.025, .05), 'bandpass', f, f * .7, 9, R(.5, 1.1)); t(a, R(.07, .16), 'sine', f, f * .985, R(.05, .11)); } h(0, .22, 'bandpass', 900, 520, 2, .35); }
    if (k === 'steam') { h(0, 1.6, 'highpass', 2600, 5200, .7, .7); h(0, 1.3, 'bandpass', 900, 1700, 1, .35); } if (k === 'alarm') for (let i = 0; i < 3; i++) { t(i * .5, .24, 'square', 620, 640, .10); t(i * .5 + .25, .24, 'square', 470, 480, .10); t(i * .5, .48, 'sawtooth', 155, 157, .10); }
    if (k === 'pick') { h(0, .04, 'highpass', 5200, 2600, 1, 1.1); const f = R(2300, 3100); t(0, .5, 'triangle', f, f * .985, .34); t(0, .34, 'sine', f * 1.52, f * 1.5, .16); t(0, .10, 'sine', R(210, 260), 90, .5); for (let i = 0; i < 4; i++) h(R(.03, .16), .03, 'bandpass', R(2400, 5200), 1400, 5, .5); }
    if (k === 'gem') { h(0, .06, 'highpass', 6200, 2400, 1, 1.2); t(0, .10, 'sine', 240, 70, .6); for (let i = 0; i < 12; i++) t(R(0, .30), R(.12, .5), 'sine', R(2400, 6200), R(2200, 5600), R(.05, .13)); [1318, 1760, 2637].forEach((f, i) => t(.10 + i * .07, .7, 'sine', f, f * 1.002, .16)); }
    if (k === 'sell') { h(0, .05, 'bandpass', 3000, 1200, 3, .9); t(0, .9, 'sine', 2093, 2090, .22); t(0, .7, 'sine', 4186, 4180, .08); for (let i = 0; i < 9; i++) { const a = .16 + i * R(.05, .075), f = R(2600, 4400); t(a, .16, 'triangle', f, f * .97, .11); h(a, .02, 'highpass', 6000, 4000, 2, .3); } }
    if (k === 'hatch') { h(0, 2.3, 'highpass', 1700, 3800, .8, .32); h(0, .5, 'highpass', 5200, 900, .7, .7); t(0, 2.5, 'sine', 118, 62, .42); t(0, 2.5, 'sawtooth', 59, 38, .11); for (let i = 0; i < 6; i++) t(i * .4, .3, 'sine', 620 - i * 55, 560 - i * 55, .10); t(2.45, .25, 'sine', 95, 40, .9); h(2.45, .09, 'lowpass', 1400, 200, 1, .8); }
    if (k === 'press') { h(0, .06, 'lowpass', 1100, 240, 1, .6); t(0, .30, 'sine', 294, 300, .14); t(.03, .34, 'sine', 441, 446, .07); } if (k === 'strain') { h(0, 1.5, 'lowpass', 210, 330, 2.5, 1.2); t(0, 1.5, 'sawtooth', 31, 46, .26); for (let i = 0; i < 7; i++) h(R(.1, 1.3), R(.03, .09), 'bandpass', R(420, 1300), 300, 3, .7); }
    if (k === 'boulder') { h(0, .5, 'lowpass', 900, 130, 1, 1.3); t(0, .7, 'sine', 74, 34, 1.1); for (let i = 0; i < 5; i++) { const a = i * .95; h(a, 1.5, 'lowpass', 130 + i * 24, 220 + i * 20, 1.6, 1.5); t(a, 1.35, 'sawtooth', R(27, 33), R(34, 42), .30); } for (let i = 0; i < 26; i++) { const a = R(.1, 5); h(a, R(.03, .10), 'bandpass', R(380, 1900), 240, 3, R(.3, .9)); if (i % 3 === 0) t(a, .16, 'sine', R(80, 110), 40, .6); } }
    if (k === 'thud') { t(0, .75, 'sine', 82, 23, 1.7); h(0, .38, 'lowpass', 1300, 90, 1, 1.5); for (let i = 0; i < 14; i++) h(R(.08, 1.2), R(.02, .06), 'bandpass', R(900, 3200), 500, 4, R(.2, .6)); }
    if (k === 'call') { const f = R(88, 150), u = R(1.25, 1.7); t(0, 1.1, 'sine', f, f * u, .30); t(1.0, 1.5, 'sine', f * u, f * .8, .34); t(.05, 1.0, 'triangle', f * 2.01, f * 2 * u, .06); t(1.0, 1.4, 'triangle', f * 2 * u, f * 1.6, .07); } if (k === 'deep') { t(0, 2.4, 'sine', R(44, 56), 31, .5); h(0, 2.2, 'lowpass', R(150, 240), 60, 1.2, .8); for (let i = 0; i < 4; i++) h(R(.1, 1.4), R(.1, .3), 'bandpass', R(180, 420), 120, 5, .35); }
    if (k === 'gate') { t(0, 1.55, 'sawtooth', 38, 52, .30); h(0, 1.55, 'lowpass', 320, 200, 1.4, 1); for (let i = 0; i < 9; i++) h(i * .17 + R(0, .04), .06, 'bandpass', R(700, 1700), 500, 4, .5); }
    if (k === 'wheels') { for (const a of [0, .055]) { h(a, .045, 'bandpass', R(900, 1500), 420, 2, .8); t(a, .06, 'sine', 105, 60, .5); } } if (k === 'shriek') { h(0, 1.1, 'bandpass', R(2300, 2900), R(3200, 3900), 14, .9); t(0, 1.1, 'sawtooth', R(1150, 1350), R(1500, 1750), .035); }
    if (k === 'step') { t(0, .16, 'sine', 74, 34, 1); h(0, .07, 'lowpass', 520, 120, 1, .7); h(.03, .05, 'highpass', 3000, 2200, 3, .12); } if (k === 'heart') { t(0, .12, 'sine', 62, 40, .8); t(.17, .14, 'sine', 54, 34, .55); } if (k === 'bubble') t(0, .13, 'sine', R(150, 260), R(420, 640), .25);
    if (k === 'roar') { t(0, 1.5, 'sawtooth', 120, 48, .5); t(0, 1.4, 'square', 83, 39, .3); h(0, 1.5, 'bandpass', 900, 260, 1.5, .9); h(.05, .9, 'bandpass', 2400, 1100, 5, .4); } if (k === 'scare') { t(0, 1.3, 'sawtooth', 760, 190, .4); t(0, 1.3, 'sawtooth', 811, 171, .35); t(0, 1.2, 'square', 96, 45, .5); h(0, 1.4, 'bandpass', 1800, 500, 1, 1); }
    if (k === 'deny') { t(0, .13, 'square', 170, 150, .16); t(.17, .2, 'square', 130, 112, .16); }
    if (k === 'coin') { t(0, .08, 'square', 988, 988, .09); t(.08, .32, 'square', 1319, 1319, .09); } if (k === 'growl') { t(0, .8, 'sawtooth', R(70, 90), 44, .4); h(0, .8, 'bandpass', 420, 190, 3, .8); }
    if (k === 'pop') { t(0, .07, 'sine', 980, 190, .7); h(0, .03, 'highpass', 3200, 1500, 1, .6); for (let i = 0; i < 3; i++) t(.05 + i * .07, .09, 'triangle', 330 + i * 90, 560 + i * 90, .10 / (i + 1)); h(.05, .22, 'bandpass', 900, 1700, 2, .22); } if (k === 'duck') { t(0, .09, 'sawtooth', 620, 1180, .16); t(0, .10, 'sine', 980, 2100, .36); t(.11, .13, 'sawtooth', 1150, 560, .13); t(.11, .14, 'sine', 2000, 840, .32); h(0, .24, 'bandpass', 3000, 2200, 5, .18); } if (k === 'radio') { h(0, .09, 'bandpass', 1900, 1500, 1.2, .5); t(.02, .05, 'square', 1320, 1320, .07); } if (k === 'over') { t(0, .05, 'square', 990, 990, .07); h(.04, .13, 'bandpass', 2200, 900, 1, .5); } if (k === 'squeak') { t(0, .15, 'sine', 880, 1750, .34); t(0, .15, 'triangle', 1760, 3400, .07); h(0, .13, 'bandpass', 2600, 4300, 6, .16); }
    if (k === 'grab') h(0, .06, 'lowpass', 900, 300, 1, .6); if (k === 'slap') { h(0, .05, 'lowpass', 1500, 260, 1, .7); t(0, .06, 'sine', 120, 60, .3); } if (k === 'click') { t(0, .05, 'square', 900, 700, .12); } if (k === 'unlock') [523, 659, 784, 1046].forEach((f, i) => t(i * .09, .35, 'triangle', f, f, .3)); if (k === 'heal') { [392, 587, 784, 1175].forEach((f, i) => t(i * .06, .3, 'sine', f, f * 1.02, .3)); wet(4); } if (k === 'blades') { h(0, .25, 'bandpass', 2400, 6000, 4, .6); t(0, .5, 'sine', 3100, 2900, .08); } if (k === 'creak') t(0, .12, 'sawtooth', R(90, 160), R(70, 120), .06);
  }
}
const KINDS = ['punch', 'rip', 'smash', 'snap', 'stretch', 'squelch', 'crack', 'slam', 'die', 'slice', 'grab', 'slap', 'gun', 'chip', 'case', 'zap', 'clang', 'spawn', 'thump', 'heal', 'step', 'heart', 'bubble', 'sizzle', 'morph', 'splash', 'stroke', 'drip', 'bell', 'wheels', 'pop', 'squeak', 'duck', 'radio', 'over', 'rattle', 'pick', 'gem', 'ban', 'pull', 'servo', 'grind'], SAID = ['scream', 'yelp', 'whimper', 'wail', 'sob'], PITCH = [.88, 1.0, 1.12, 1.25], TAKES = 3, SHORT = 1.7, MOST = 28;
const P_ = a => !!a?.positionX; // older browsers move a sound in another way
export class Sound {
  start() {
    if (this.c) return this.c.resume(); const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.c = new C({ latencyHint: /OculusBrowser|Quest/.test(navigator.userAgent) ? 'interactive' : .04 }); // a computer that draws and plays at once needs a little in reserve
    const m = this.out = c.createDynamicsCompressor(); m.threshold.value = -16; m.knee.value = 14; m.ratio.value = 8; m.attack.value = .002; m.release.value = .16; const F = this.dull = c.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = 22000; m.connect(F); F.connect(c.destination); this.busy = 0; this.takes = new Map();
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), a = n.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; this.live = new Synth(c, n); this.live.late = .02; this.ambience(); this.bake();
  }
  /** Draws every sound once in advance. Building one out of a hundred pieces while an ape is being cut open made them start too late, and that crackled. */
  async bake() {
    const O = window.OfflineAudioContext; if (!O) return; const c = this.c, rate = c.sampleRate, kinds = KINDS.map(k => [k, (s, o) => s.make(o, k)]), said = SAID.flatMap(k => PITCH.map(me => [k + me, (s, o) => s.say(o, k, me)])), jobs = [...kinds.slice(0, 8), ...said, ...kinds.slice(8), ...Array(TAKES - 1).fill(kinds).flat()]; // one of each first, the goriest before the rest
    for (const [key, f] of jobs) try {
      const x = new O(1, Math.ceil(rate * SHORT), rate); f(new Synth(x, this.noise), x.destination); const b = await x.startRendering(), a = b.getChannelData(0); let n = a.length; while (n > 1 && Math.abs(a[n - 1]) < 2e-4) n--;
      const s = c.createBuffer(1, n, rate); s.copyToChannel(a.subarray(0, n), 0); this.takes.set(key, [...this.takes.get(key) || [], s]); await new Promise(r => setTimeout(r, 45));
    } catch { /* it is made on the spot instead */ }
  }
  /** Plays one that was drawn in advance. false: there is none yet. */
  run(o, key, rate) { const L = this.takes.get(key); if (!L) return false; const s = this.c.createBufferSource(); s.buffer = L[Math.floor(Math.random() * L.length)]; s.playbackRate.value = rate * (rate === 1 ? R(.95, 1.06) : 1); s.connect(o); this.busy++; s.onended = () => { this.busy--; o.cut(); }; s.start(); return true; }
  done(o, secs) { this.busy++; setTimeout(() => { this.busy--; o.cut(); }, secs * 1000); }
  listen(p, f, u) { this.ear = p; if (!this.c) return; const l = this.c.listener, t = this.c.currentTime; if (l.positionX) { [['positionX', p.x], ['positionY', p.y], ['positionZ', p.z], ['forwardX', f.x], ['forwardY', f.y], ['forwardZ', f.z], ['upX', u.x], ['upY', u.y], ['upZ', u.z]].forEach(([k, v]) => l[k].setTargetAtTime(v, t, .01)); } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  bus(p, g) { const c = this.c, o = c.createGain(); let q = null; o.gain.value = g; if (p) { q = c.createPanner(); q.panningModel = 'equalpower'; q.refDistance = 1.2; q.rolloffFactor = 1.1; q.positionX ? (q.positionX.value = p.x, q.positionY.value = p.y, q.positionZ.value = p.z) : q.setPosition(p.x, p.y, p.z); o.connect(q); q.connect(this.out); } else o.connect(this.out); o.cut = () => { o.disconnect(); q?.disconnect(); }; return o; }
  /** Under water everything sounds dull and far away. */
  muffle(on) { if (!this.c || on === this.deep) return; this.deep = on; this.dull.frequency.setTargetAtTime(on ? 520 : 22000, this.c.currentTime, on ? .03 : .06); }
  /** A noise that goes on for as long as somebody keeps it up: wind in your ears, wheels on rails, water coming down. g: how loud, f: how high, p: where it comes from (nowhere in particular if left out). */
  drone(name, type, q, g, f, p) {
    if (!this.c || this.c.state !== 'running') return; let d = (this.drones ||= new Map()).get(name); const c = this.c, t = c.currentTime; if (!d) { if (g < .004) return;
      const s = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(), P = p ? c.createPanner() : null; s.buffer = this.noise; s.loop = true; F.type = type; F.Q.value = q; F.frequency.value = f; G.gain.value = 0; s.connect(F); F.connect(G); if (P) { P.panningModel = 'equalpower'; P.refDistance = 1.5; P.rolloffFactor = 1.1; G.connect(P); P.connect(this.out); } else G.connect(this.out); s.start(0, Math.random()); this.drones.set(name, d = { s, F, G, P, g: 0 }); }
    if (g < .004 && d.g < .004) { if ((d.idle = (d.idle || 0) + 1) > 400) { d.s.stop(); d.G.disconnect(); d.P?.disconnect(); this.drones.delete(name); } return; } d.idle = 0; d.g = g; d.G.gain.setTargetAtTime(g, t, .07); d.F.frequency.setTargetAtTime(f, t, .07); if (P_(d.P) && p) { d.P.positionX.setTargetAtTime(p.x, t, .02); d.P.positionY.setTargetAtTime(p.y, t, .02); d.P.positionZ.setTargetAtTime(p.z, t, .02); } else if (d.P && p) d.P.setPosition(p.x, p.y, p.z);
  }
  /** Cuts an ape off mid-scream. */
  quiet(id) { const v = this.voices?.get(id); if (!v || !this.c) return; this.voices.delete(id); v.gain.cancelScheduledValues(this.c.currentTime); v.gain.setTargetAtTime(0, this.c.currentTime, .015); }
  /** An ape's voice: a rough buzz through three throat resonances. Each ape has its own pitch and only one voice at a time. */
  voice(id, kind, p) {
    if (!this.c || this.c.state !== 'running') return; this.quiet(id); const o = this.bus(p, { scream: 1.5, yelp: 1.15, whimper: .6, wail: .8, sob: .75 }[kind]); (this.voices ||= new Map()).set(id, o);
    const me = .82 + ((id * 7919) % 97) / 97 * .5, near = PITCH.reduce((a, b) => (Math.abs(b - me) < Math.abs(a - me) ? b : a)); if (!this.run(o, kind + near, me / near)) { this.live.say(o, kind, me); this.done(o, 2); }
  }
  play(k, p, g = 1) {
    if (!this.c || this.c.state !== 'running') return; const t = this.c.currentTime, L = (this.recent ||= new Map()).get(k)?.filter(x => t - x < .05) || []; if (L.length > 2 || this.busy >= MOST) return; L.push(t); this.recent.set(k, L); // a pile of the same sound at once is only noise
    const o = this.bus(p, g); if (!this.run(o, k, 1)) { this.live.make(o, k); this.done(o, 6); }
  }
  ambience() { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), d = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = .5; g.gain.value = .035; l.frequency.value = .09; d.gain.value = 190; l.connect(d); d.connect(f.frequency); s.connect(f); f.connect(g); g.connect(this.out); s.start(); l.start();
    const bird = () => { const e = this.ear; if (c.state === 'running' && e && areaAt(e.y) === 'forest') { const o = this.bus(V(e.x + R(-14, 14), R(4, 9), e.z + R(-14, 14)), .5), f = R(2100, 3900), n = 2 + Math.floor(R(0, 4)); for (let i = 0; i < n; i++) this.live.tone(o, i * R(.11, .15), .09, 'sine', f * R(.9, 1.1), f * R(1, 1.35), .16); this.done(o, 1.5); } setTimeout(bird, R(1400, 5200)); }; bird();
    // the waterfall. Nothing of it is left 36 metres away, so it cannot be heard on the maps above and below
    for (const [type, freq, q, vol] of [['lowpass', 1300, .4, .5], ['bandpass', 3300, .7, .14]]) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), a = c.createPanner(), at = [streamX(FALL), 1.2, FALL]; s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol; a.panningModel = 'equalpower'; a.distanceModel = 'linear'; a.refDistance = 3; a.maxDistance = 36; a.positionX ? ['positionX', 'positionY', 'positionZ'].forEach((k, i) => { a[k].value = at[i]; }) : a.setPosition(...at); s.connect(f); f.connect(g); g.connect(a); a.connect(this.out); s.start(0, Math.random()); }
    // the camp fire
    const [x, z] = PLACES.camp, fire = V(x, height(x, z) + .3, z), crack = () => { if (c.state === 'running' && this.ear && this.ear.distanceTo(fire) < 13) { const o = this.bus(fire, .55); this.live.hiss(o, 0, R(.02, .06), 'highpass', R(2200, 5200), 1800, 2, R(.1, .5)); if (R(0, 1) < .3) this.live.hiss(o, 0, .5, 'bandpass', 420, 260, .8, .16); this.done(o, 1); } setTimeout(crack, R(70, 420)); }; crack(); }
}
