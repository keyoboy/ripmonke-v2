// Host only: gives every ape body weight, muscles and joints, and turns ops into physics.
import { Vector3 as V3, Quaternion as Q4 } from '../vendor/three.module.js';
import { Ape, COLORS, carried } from './ape.js';
import { growthPlan } from './regrow.js';
import { ribAt } from './ribs.js';
import { Animator, ACTS } from './anim.js';
import { RAPIER, GROUP, groups } from './physics.js';
import { AREA, WOODS, areaAt } from './areas.js';
import { BASE, HOLE, OPEN } from './caveplan.js';

const UP = new V3(0, 1, 0), REST = new Q4();
const v3 = a => new V3(a[0], a[1], a[2]);
const HOVER = .375;                 // torso height when standing on its knuckles
const LIMIT = [1.0, 2.0, 2.2, 1.1, 2.0, 2.2, 1.1]; // how far each limp joint may bend
export const GIVE = .17;           // how far dislocated flesh can stretch, in metres
export const STRETCH = .42;        // seconds of hard pulling until it is stretched out
export const SELF = 2000;           // ids of player bodies start here
export const MAX_APES = 8, MAX_GIBS = 70;
const FALL = { most: 6, push: .7, time: .9, calm: .4 }; // a player goes limp: top speed, the shove it gets, for how long the body keeps tipping over, and for how long nothing may fly off
const RANGE = 10;                   // how far an ape strays from where it appeared, outside the forest

/** What can be done to a body that hurts it. */
const HARM = new Set(['rib', 'jaw', 'wound', 'dis', 'tear', 'slice', 'flap', 'item', 'smash', 'burst', 'pop', 'die']);
export class ApeSim {
  constructor(phys, asset) { this.ward = () => false; /* is this player invincible? The moderators decide that on their website */
    this.safe = id => this.ice(id); /* nothing hurts or carries them, and nobody loses a hand over it */
    this.ice = () => false; /* is this player frozen? Then nothing hurts them either: without a head they would go limp, and move */
    this.phys = phys; this.asset = asset; this.apes = new Map(); this.selves = new Map(); this.nextId = 1; this.time = 0; this.still = false; // still: apes stand there and do nothing by themselves
   
    this.byCollider = new Map(); this.onop = () => {}; this.onfx = () => {}; this.players = () => [];
  }

  /** A random colour that no ape has yet, as long as there are some left. */
  color() { const used = new Set([...this.apes.values()].map(a => a.model.color)), free = COLORS.map((_, i) => i).filter(i => !used.has(i)); return free[Math.floor(Math.random() * free.length)] ?? 0; }
  spawn(p, yaw, id = this.nextId++, color = this.color()) {
    if (this.apes.size >= MAX_APES) {
      const L = [...this.apes.values()]; this.remove((L.find(a => !a.model.alive) || L[0]).model.id);
    }
    const model = new Ape(this.asset, id, color);
    const a = { model, rb: new Map(), joints: [], stun: 0, blood: 100, bleed: 0, yaw, walk: 0, rise: 1, anim: new Animator(yaw), next: 1 + Math.random() * 3, fear: 0, born: this.time, gibs: [], held: new Map(), area: areaAt(p.y), home: p.clone() };
    this.apes.set(id, a);
    const q = new Q4().setFromAxisAngle(UP, yaw);
    for (const B of model.bodies.values()) this.makeBody(a, B, v3(B.center).applyQuaternion(q).add(p), q);
    for (const j of model.joints) this.makeJoint(a, j);
    this.onop(id, { t: 'spawn', c: model.color });
    return a;
  }
  get(id) { return this.apes.get(id) || this.selves.get(id); }
  all() { return [...this.apes.values(), ...this.selves.values()]; }
  heal(owner) {
    const old = this.selves.get(SELF + owner)?.model;
    if (!old?.ops.length) return null;
    return this.addSelf(owner, old.shape, growthPlan(old));
  }

  /** A player's own body: see SHAPES, a new one keeps the shape. It is carried by the player, never by muscles, but comes apart the same way. */
  addSelf(owner, shape = this.selves.get(SELF + owner)?.model.shape, grow = null) {
    const id = SELF + owner; if (this.selves.has(id)) this.remove(id);
    const model = new Ape(this.asset, id, 0, shape);
    const a = { model, owner, rb: new Map(), joints: [], stun: 0, blood: 100, bleed: 0, fear: 0, gibs: [], held: new Map() };
    this.selves.set(id, a);
    for (const B of model.bodies.values()) this.makeBody(a, B, new V3(B.id, -40, owner * 3), new Q4());
    this.onop(id, { t: 'spawn', s: model.shape, ...(grow?.length && { grow }) }); return a;
  }
  /** Moves the attached parts to where the player is. place(bodyId, B) -> {p, q} */
  drive(a, place) {
    for (const [id, rb] of a.rb) if (rb.isKinematic()) { const o = place(a.model.body(id)); if (o) { rb.setNextKinematicTranslation(o.p); rb.setNextKinematicRotation(o.q); if (!id) this.pace(a, o.p); } }
  }
  /** How fast a player is moving: a body that goes limp keeps that. */
  pace(a, p) { const w = a.was, t = w ? this.time - w.t : 0; if (w && t < 1e-6) return; const u = w ? p.clone().sub(w.p).divideScalar(t) : new V3(); a.vel = u.length() > 20 ? new V3() : (a.vel || new V3()).lerp(u, .4); a.was = { p: p.clone(), t: this.time }; }
  /** After a change: whatever no longer hangs on the torso starts to fall. Without a head that is the whole player. */
  shed(a) {
    const on = carried(a.model), down = !on.size && !a.limp; a.limp = !on.size;
    for (const [id, rb] of a.rb) if (!on.has(id) && rb.isKinematic()) { rb.setBodyType(RAPIER.RigidBodyType.Dynamic, true); this.collide(a, a.model.body(id), rb); }
    for (const j of a.model.joints) if (j.state < 2 && !on.has(j.a) && !on.has(j.b) && !a.joints[j.i]) this.makeJoint(a, j);
    if (down) this.topple(a, a.vel);
  }
  /** Nobody holds this body up any more. */
  topple(a, vel) {
    const u = (vel || new V3()).clone().clampLength(0, FALL.most), t = Math.random() * 6.283, d = Math.hypot(u.x, u.z) > .6 ? new V3(u.x, 0, u.z).normalize() : new V3(Math.sin(t), 0, Math.cos(t)); u.addScaledVector(d, FALL.push); a.down = this.time; a.tip = d;
    for (const id of a.model.connected(0)) { const rb = a.rb.get(id); if (rb) { rb.setLinvel(u, true); rb.setAngvel({ x: 0, y: 0, z: 0 }, true); } }
  }
  /** A limp player is suddenly somewhere else: the body comes along and falls over there. place: see drive(). */
  lay(a, place) { for (const id of a.model.connected(0)) { const rb = a.rb.get(id), o = rb && place(a.model.body(id)); if (o) { rb.setTranslation(o.p, true); rb.setRotation(o.q, true); } } this.topple(a); }
  /** The joints of a limp player bend only so far. And at first an arm can still be inside the body, which must not send it flying. */
  slack(a) {
    for (const j of a.model.joints) { if (j.state) continue; const ra = a.rb.get(j.a), rb = a.rb.get(j.b); if (!ra || !rb) continue; const qa = q(ra.rotation()), qb = q(rb.rotation()), ang = angle(qb, qa), lim = LIMIT[j.i]; if (ang > lim) this.steer(rb, qb, qb.clone().slerp(qa, 1 - lim / ang), .3, 10); }
    const T = a.rb.get(0), t = this.time - a.down; // the arms would prop it up
    if (T && t < FALL.time && !(a.held.get(0) > this.time - .1) && UP.angleTo(UP.clone().applyQuaternion(q(T.rotation()))) < 1.3) { const n = UP.clone().cross(a.tip), w = v(T.angvel()), more = Math.min(6.5, 1.2 + 15 * t) - w.dot(n); if (more > 0) T.setAngvel(w.addScaledVector(n, more * .35), true); }
    if (t < FALL.calm) for (const rb of a.rb.values()) { if (!rb.isDynamic()) continue; const u = v(rb.linvel()), w = v(rb.angvel()); if (u.length() > FALL.most) rb.setLinvel(u.setLength(FALL.most), true); if (w.length() > 12) rb.setAngvel(w.setLength(12), true); }
  }
  /** The opposite: what hangs on the torso again is carried by the player again. */
  carry(a) {
    const on = carried(a.model);
    for (const j of a.model.joints) if (a.joints[j.i] && on.has(j.a) && on.has(j.b)) { this.phys.world.removeImpulseJoint(a.joints[j.i].h, true); a.joints[j.i] = null; }
    for (const id of on) { const rb = a.rb.get(id); if (rb && !rb.isKinematic()) { rb.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); this.collide(a, a.model.body(id), rb); } }
  }
  remove(id) {
    const a = this.get(id); if (!a) return;
    for (const b of a.rb.keys()) this.dropBody(a, b);
    this.apes.delete(id); this.selves.delete(id); this.onop(id, { t: 'remove' });
  }
  clear() { for (const id of [...this.apes.keys()]) this.remove(id); }

  makeBody(a, B, p, q, vel, ang) {
    const W = this.phys.world;
    const d = (a.owner !== undefined && !B.gib && !B.flags.loose ? RAPIER.RigidBodyDesc.kinematicPositionBased() : RAPIER.RigidBodyDesc.dynamic()).setTranslation(p.x, p.y, p.z).setRotation(q).setLinearDamping(.15).setAngularDamping(B.gib ? 1.2 : 2).setCcdEnabled(!!B.gib);
    if (vel) d.setLinvel(vel.x, vel.y, vel.z); if (ang) d.setAngvel(ang);
    const rb = W.createRigidBody(d);
    a.rb.set(B.id, rb); this.collide(a, B, rb);
    if (B.gib) a.gibs.push(B.id);
    return rb;
  }
  collide(a, B, rb) {
    const W = this.phys.world;
    while (rb.numColliders()) { const c = rb.collider(0); this.byCollider.delete(c.handle); W.removeCollider(c, false); }
    // Keep the original collision proxies while intact. Sampling the high-detail
    // face and fingertips biases the hull and prevents the ragdoll settling.
    // Cuts, organs and detached pieces use their actual remaining surface.
    const proxy = B.pristine && !a.model.shape && this.asset.classic;
    const outer = proxy ? Object.values(proxy).filter(m => m.part === B.part && m.fur)
      : B.meshes.filter(m => m.kind === 'skin' || m.kind === 'flap');
    const src = outer.length ? outer : B.meshes;
    const pts = []; let n = 0; for (const m of src) n += m.geo.pos.length / 3;
    const step = Math.max(1, Math.floor(n / 110)); let k = 0;
    for (const m of src) for (let i = 0; i < m.geo.pos.length; i += 3) if (k++ % step === 0) pts.push(m.geo.pos[i] - B.center[0], m.geo.pos[i + 1] - B.center[1], m.geo.pos[i + 2] - B.center[2]);
    const cd = RAPIER.ColliderDesc.convexHull(new Float32Array(pts)) || RAPIER.ColliderDesc.ball(.02);
    const g = rb.isKinematic() ? groups(GROUP.SELF, 7) : B.gib ? groups(GROUP.GIB, GROUP.WORLD) : groups(GROUP.APE, GROUP.WORLD | GROUP.APE);
    const c = W.createCollider(cd.setMass(B.mass).setFriction(.8).setRestitution(.05).setCollisionGroups(g), rb);
    this.byCollider.set(c.handle, [a, B.id]);
  }
  dropBody(a, id) {
    const rb = a.rb.get(id); if (!rb) return;
    for (let i = 0; i < rb.numColliders(); i++) this.byCollider.delete(rb.collider(i).handle);
    this.phys.world.removeRigidBody(rb); a.rb.delete(id);
    a.joints = a.joints.map(j => j && (j.ra === rb || j.rb === rb) ? null : j);
    a.gibs = a.gibs.filter(g => g !== id);
  }
  makeJoint(a, j) {
    if (a.joints[j.i]) { this.phys.world.removeImpulseJoint(a.joints[j.i].h, true); a.joints[j.i] = null; }
    if (j.state > 1) return;
    if (a.owner !== undefined && a.rb.get(j.a)?.isKinematic()) return;
    const A = a.model.body(j.a), B = a.model.body(j.b), ra = a.rb.get(j.a), rb = a.rb.get(j.b);
    if (!A || !B || !ra || !rb) return;
    const pa = v3(j.anchor).sub(v3(A.center)), pb = v3(j.anchor).sub(v3(B.center));
    const len = .05 + GIVE * (j.give || 0), d = j.state ? RAPIER.JointData.rope(len, pa, pb) : RAPIER.JointData.spherical(pa, pb);
    const h = this.phys.world.createImpulseJoint(d, ra, rb, true); h.setContactsEnabled(false);
    a.joints[j.i] = { h, ra, rb, len };
  }

  /** Applies an op to the model and the physics, and tells everyone about it. */
  op(a, op) {
    if (a.owner !== undefined && HARM.has(op.t) && (this.ward(a.owner) || this.safe(a.owner))) return null; // nothing gets through to an invincible player, whatever it is
    const m = a.model, b0 = op.b !== undefined ? m.body(op.b) : null;
    const oldC = b0 ? v3(b0.center) : null, rb0 = b0 && a.rb.get(op.b);
    const wasAlive = m.alive, r = m.apply(op); if (!r) return null;
    const pose = rb0 && { p: v(rb0.translation()), q: q(rb0.rotation()), v: v(rb0.linvel()), w: rb0.angvel() };
    if (r.sliced) {
      const { B, New, n } = r.sliced;
      const at = C => v3(C.center).sub(oldC).applyQuaternion(pose.q).add(pose.p);
      const push = v3(n).applyQuaternion(pose.q); // n points from the kept piece to the lost one, or back
      const s = v3(New.center).sub(v3(B.center)).applyQuaternion(pose.q).dot(push) > 0 ? 1 : -1;
      rb0.setTranslation(at(B), true); this.collide(a, B, rb0);
      this.makeBody(a, New, at(New), pose.q, pose.v.clone().addScaledVector(push, s * .7), pose.w);
      for (const j of m.jointsOf(B.id).concat(m.jointsOf(New.id))) this.makeJoint(a, j);
      a.stun = 3; a.bleed += 14; a.fear = 6;
    } else if (r.added) for (const N of r.added) {
      this.makeBody(a, N, v3(N.center).sub(oldC).applyQuaternion(pose.q).add(pose.p), pose.q, pose.v, pose.w);
      if (r.flap) this.collide(a, r.from, rb0);
      a.stun = Math.max(a.stun, 1.6); a.bleed += r.flap ? 6 : 9; a.fear = 6;
    }
    if (op.t === 'burst' && op.b === 0) {
      rb0.setTranslation(v3(m.body(0).center).sub(oldC).applyQuaternion(pose.q).add(pose.p), true);
      rb0.setLinvel(pose.v.clampLength(0, 3), true);
    }
    if (r.smashed) { for (const B of r.changed) if (a.rb.get(B.id)) this.collide(a, B, a.rb.get(B.id)); if (r.removed) a.joints.forEach((h, i) => { if (h && m.joints[i].state === 2) { this.phys.world.removeImpulseJoint(h.h, true); a.joints[i] = null; } }); a.stun = 9; a.bleed += 20; }
    if (r.torn) {
      const h = a.joints[r.torn.i]; if (h) { this.phys.world.removeImpulseJoint(h.h, true); a.joints[r.torn.i] = null; }
      for (const B of r.changed) if (a.rb.get(B.id)) this.collide(a, B, a.rb.get(B.id));
      a.stun = Math.max(a.stun, 2.2); a.bleed += 10; a.fear = 8;
    }
    if (r.dislocated) { this.makeJoint(a, r.dislocated); a.stun = Math.max(a.stun, 1.1); a.fear = 6; }
    if (r.torn) r.torn.at = this.time; if (r.added) for (const N of r.added) N.at = this.time;
    if (r.removed) for (const B of r.removed) this.dropBody(a, B.id);
    if (r.joined) { for (const B of r.changed) this.collide(a, B, a.rb.get(B.id)); this.makeJoint(a, r.joined); a.stun = Math.max(a.stun, .5); a.bleed = Math.max(0, a.bleed - 12); }
    if (r.merged) { const B = r.from; rb0.setTranslation(v3(B.center).sub(oldC).applyQuaternion(pose.q).add(pose.p), true); this.collide(a, B, rb0); for (const j of m.jointsOf(B.id)) this.makeJoint(a, j); a.bleed = Math.max(0, a.bleed - 8); }
    if (a.owner !== undefined && (r.joined || r.merged)) this.carry(a);
    if (a.owner !== undefined) this.shed(a);
    if (m.alive && a.owner === undefined) { // only what is still attached can hurt
      const on = m.connected(0), felt = r.torn ? on.has(r.torn.a) || on.has(r.torn.b) : r.dislocated ? on.has(r.dislocated.b) : (r.sliced || r.added) && on.has(op.b);
      if (felt) this.ouch(a, r.dislocated ? 'yelp' : 'scream', r.dislocated ? 10 : 20);
    }
    if (wasAlive && !m.alive && a.owner === undefined) this.onfx({ k: 'die', a: m.id, p: a.rb.get(0) ? arr(a.rb.get(0).translation()) : null });
    this.onop(m.id, op, r);
    return r;
  }

  /** Scatter a struck body part. On contact with a wall or the ground, keep
   * the debris on this side of the surface, even during a very fast throw. */
  smash(a, id, d, who, h, normal = null) {
    const rb = a?.rb.get(id), B = a?.model.body(id);
    if (!rb || !B) return false;
    const c = v(rb.translation()), head = B.part === 'Head', linked = a.model.connected(0).has(id);
    const r = this.op(a, { t: head ? 'smash' : 'burst', b: id, id: a.model.next });
    if (!r) return false;
    const k = () => Math.random() - .5;
    for (const N of r.added) {
      const o = a.rb.get(N.id); if (!o) continue;
      const vel = v(o.translation()).sub(c).normalize().multiplyScalar(1.6 + Math.random() * 1.4)
        .addScaledVector(d, 2.2 + Math.random() * 2).add(new V3(k(), 1.4 + Math.random(), k()));
      if (normal) vel.addScaledVector(normal, Math.max(0, 1 + Math.random() * 2 - vel.dot(normal)));
      o.setLinvel(vel, true);
      o.setAngvel({ x: k() * 24, y: k() * 24, z: k() * 24 }, true);
    }
    const T = a.rb.get(0);
    if (linked && T && id !== 0) {
      const kick = d.clone().multiplyScalar(head ? 24 : 8);
      if (a.owner === undefined) T.applyImpulse(kick, true);
      else if (a.limp) {
        if (Math.hypot(d.x, d.z) > .3) a.tip.set(d.x, 0, d.z).normalize();
        T.applyImpulseAtPoint(kick, this.toWorld(a, 0, a.model.joints[0].anchor), true);
      }
    }
    const stump = a.model.body(id) || r.changed[0] || r.added[0];
    const wound = head ? [0, .42, .01] : stump?.wounds.at(-1)?.slice(0, 3) || stump?.center;
    this.onfx({ k: 'smash', p: arr(c), d: arr(d), a: a.model.id, ...(stump && { b: [stump.id], r: wound }), ...(who !== undefined && { who, h }) });
    return true;
  }
  /** A player's hand bursts, flying apart in direction d. */
  pop(a, id, d, who, h) {
    const rb = a?.rb.get(id), J = a?.model.joints.find(j => j.b === id && j.state < 2); if (!rb || !J) return false; const c = v(rb.translation()), arm = J.a, r = this.op(a, { t: 'pop', b: id, id: a.model.next }); if (!r) return false; const k = () => Math.random() - .5;
    for (const N of r.added) { const o = a.rb.get(N.id); if (!o) continue; o.setLinvel(v(o.translation()).sub(c).normalize().multiplyScalar(1.8 + Math.random() * 1.4).addScaledVector(d, 1.4 + Math.random() * 1.6).add(new V3(k(), 1.6 + Math.random(), k())), true); o.setAngvel({ x: k() * 26, y: k() * 26, z: k() * 26 }, true); }
    this.onfx({ k: 'smash', p: arr(c), d: arr(d), a: a.model.id, b: [arm], r: J.anchor, ...(who !== undefined && { who, h }) }); return true;
  }
  /** Something hurts: make a noise now and keep crying for a while. */
  ouch(a, voice, pain) {
    a.pain = Math.max(a.pain || 0, pain); if (a.next < 60) a.next = Math.min(a.next, .4);
    const loud = { sob: 0, wail: 0, whimper: 1, yelp: 2, scream: 3 }[voice]; if (this.time < (a.hush || 0) && loud <= a.loud) return;
    a.loud = loud; a.hush = this.time + { sob: 1.1, wail: 1.5, whimper: .7, yelp: .45, scream: 1.5 }[voice]; const h = a.rb.get(1); if (h) this.onfx({ k: 'voice', v: voice, a: a.model.id, p: arr(h.translation()) });
  }
  cry(a, dt) {
    if (!a.model.alive || !(a.pain > 0)) return; a.pain -= dt; if (this.time < (a.hush || 0)) { a.sob = .25 + Math.random() * .3; return; }
    a.sob -= dt; if (a.sob < 0) this.ouch(a, Math.random() < .68 ? 'sob' : 'wail', 0);
  }
  toRest(a, id, p) { const rb = a.rb.get(id), B = a.model.body(id); return v3(B.center).add(p.clone().sub(v(rb.translation())).applyQuaternion(q(rb.rotation()).invert())); }
  toWorld(a, id, rest) { const rb = a.rb.get(id), B = a.model.body(id); return v3(rest).sub(v3(B.center)).applyQuaternion(q(rb.rotation())).add(v(rb.translation())); }

  // A hard, localized blow beneath the threshold for a whole-part burst.
  fracture(a, b, point, speed) {
    if (speed < 5.2 || (b !== 0 && b !== 1)) return;
    const { x, y, z } = this.toRest(a, b, point);
    let op;
    if (b === 1 && y < .475 && z > -.01) op = { t: 'jaw', b };
    if (b === 0 && z > -.025 && Math.abs(x) < .17) {
      const name = ribAt(x, y);
      if (name) op = { t: 'rib', b, name };
    }
    if (op && this.op(a, op)) this.onfx({ k: 'crack', a: a.model.id, p: arr(point) });
  }

  // A tension-only spring, damped along its length. Rapier still supplies
  // the hard travel limit on a dislocated joint. Never move tracked hands.
  tension(a, b, c, x, y, slack, stiffness, dt) {
    const A = a.rb.get(b), B = a.rb.get(c), axis = y.clone().sub(x), length = axis.length();
    if (length <= slack || (!A.isDynamic() && !B.isDynamic())) return;
    axis.divideScalar(length);
    const speed = v(B.velocityAtPoint(y)).sub(v(A.velocityAtPoint(x))).dot(axis);
    const force = Math.min(stiffness*.32, stiffness*(length-slack) + Math.sqrt(stiffness)*.52*speed);
    if (force <= 0) return;
    axis.multiplyScalar(force*Math.min(dt, .025));
    if (A.isDynamic()) A.applyImpulseAtPoint(axis, x, true);
    if (B.isDynamic()) B.applyImpulseAtPoint(axis.negate(), y, true);
  }

  tissue(a, dt) {
    for (const N of a.model.bodies.values()) {
      const t = N.tether;
      if (!t) continue;
      const parent = a.model.body(N.from);
      if (!parent || parent.flags.smashed || N.flags.sliced) {
        this.op(a, { t: 'snap', b: N.id }); continue;
      }
      const x = this.toWorld(a, N.from, t.anchor), y = this.toWorld(a, N.id, N.center);
      if (x.distanceTo(y) > t.limit) {
        if (this.op(a, { t: 'snap', b: N.id })) this.onfx({ k: 'snap', p: arr(x.lerp(y, .58)), a: a.model.id });
      } else this.tension(a, N.from, N.id, x, y, t.slack, 42, dt);
    }
  }

  /** Flesh gives slowly under a pull (0 to 1) and shrinks back when let go. */
  strain(a, j, pull) { j.pull = Math.max(j.pull || 0, Math.min(1, pull)); }
  sag(a, dt) {
    for (const j of a.model.joints) {
      if (j.state !== 1) continue;
      if (a.joints[j.i]) this.tension(a, j.a, j.b,
        this.toWorld(a, j.a, j.anchor), this.toWorld(a, j.b, j.anchor),
        .018 + (j.give || 0)*.048, j.i ? 155 : 230, dt);
      const to = j.pull || 0, was = j.give || 0; j.pull = 0; if (!to && !was) continue;
      j.give = to > was ? Math.min(to, was + dt / STRETCH) : Math.max(to, was - dt * 4);
      if (to > was && j.give > .15 && a.owner === undefined && a.model.alive && a.model.connected(0).has(j.b)) this.ouch(a, 'whimper', 8);
      const J = a.joints[j.i]; if (J && Math.abs(J.len - .05 - GIVE * j.give) > .006) this.makeJoint(a, j);
    }
  }
  step(dt) {
    this.time += dt;
    for (const a of this.all()) { this.sag(a, dt); if (a.gibs.length) this.tissue(a, dt); }
    for (const a of this.apes.values()) this.cry(a, dt);
    for (const a of this.apes.values()) this.muscles(a, dt); for (const a of this.selves.values()) if (a.limp) this.slack(a);
    this.phys.step(dt);
    let gibs = 0; for (const a of this.apes.values()) gibs += a.gibs.length;
    for (const a of this.selves.values()) while (a.gibs.length > 24) this.op(a, { t: 'gone', b: a.gibs[0] });
    for (const a of this.apes.values()) {
      while (gibs > MAX_GIBS && a.gibs.length) { this.op(a, { t: 'gone', b: a.gibs[0] }); gibs--; }
      const c = a.rb.get(0); if (!c || this.fell(a, c)) { this.remove(a.model.id); continue; }
      if ((a.sweep = (a.sweep || 0) - dt) < 0) { a.sweep = .5; const on = a.model.connected(0); for (const [id, rb] of a.rb) if (!on.has(id) && this.fell(a, rb)) this.op(a, { t: 'gone', b: id }); }
    }
  }
  /** Out of the map it belongs to: every map has its own heights, with nothing in between. */
  fell(a, rb) { const y = rb.translation().y; return !(areaAt(y) === a.area && y > BASE - 116); }
  /** The acid stands this high. Apes die in it, and a moment later nothing is left of them. The lava in the caves is the same, but not everywhere: there y is a function that says how high it stands at a point, or null. */
  flood(y, dt, area = 'acid') {
    for (const a of this.apes.values()) {
      if (a.area !== area) continue; const p = a.rb.get(0)?.translation(), h = typeof y === 'function' ? p && y(p) : y; if (!p || h === null || p.y - .3 > h) { a.wet = 0; continue; }
      if (!a.wet) { this.onfx({ k: 'melt', p: arr(p) }); this.op(a, { t: 'die' }); } a.wet += dt; if (a.wet > 2.5) this.remove(a.model.id);
    }
  }

  /** Whatever has fallen down the hole in the giant tree goes on falling in the caves, dy lower down. */
  pass(x, z, dy) {
    for (const a of this.all()) { const c = a.rb.get(0), p = c?.translation(); if (a.area !== 'forest' || !p || p.y > -14 || p.y < -20 || Math.hypot(p.x - x, p.z - z) > 5) continue; a.area = 'caves'; a.home.y += dy; for (const rb of a.rb.values()) { const t = rb.translation(); if (t.y < 0 && !rb.isKinematic()) rb.setTranslation({ x: t.x, y: t.y + dy, z: t.z }, true); } }
  }
  /** Water in the caves: whatever is loose floats in it, and apes can't swim. sea(p): how high it stands around p, or null. lift(p): how much it carries there, 1 is as much as they weigh. */
  bathe(dt, sea, lift = () => 1.2) {
    for (const a of this.all()) {
      if (a.area !== 'caves') continue; const mid = a.rb.get(0), at = mid?.translation(), top = at ? sea(at) : null, in_ = top !== null && at.y < top + .05; if (in_ && a.owner === undefined) { a.stun = Math.max(a.stun, .3); if (a.model.alive) a.fear = Math.max(a.fear, 2); }
      for (const rb of a.rb.values()) {
        if (rb.isKinematic() || rb.isSleeping()) continue; const p = rb.translation(), y = sea(p); if (y === null || p.y - .07 > y) continue; const k = Math.min(1, (y - p.y + .07) / .14), u = rb.linvel(), w = rb.angvel(), s = Math.exp(-2.4 * k * dt), r = Math.exp(-3 * k * dt), kick = in_ && a.owner === undefined && a.model.alive && rb !== mid ? 9 * dt : 0;
        rb.setLinvel({ x: u.x * s, y: u.y * s + 9.8 * lift(p) * k * dt, z: u.z * s }, true); rb.setAngvel({ x: w.x * r + (Math.random() - .5) * kick * 6, y: w.y * r, z: w.z * r + (Math.random() - .5) * kick * 6 }, true); // it thrashes about
      }
    }
  }

  /** Whatever is in a moving cart goes along with it. ride(p): the cart around p, as { v: p => how fast it moves there, turn: how far it turns in this step }, or null. */
  haul(dt, ride) {
    for (const a of this.all()) {
      const mid = a.rb.get(0), at = mid && a.area === 'caves' ? mid.translation() : null, c = at && ride(at), on = c ? a.model.connected(0) : null, L = a.along ||= new Map(), free = ![...a.held.values()].some(t => t > this.time - .6), hold = c && a.model.alive && a.stun <= 0 && free ? c.keep(at) : null; /* a living one holds on: where it would rather be in there */ a.base = c ? c.v(at) : null; if (c && a.anim) { a.anim.along(p => p.addScaledVector(c.v(p), dt), c.turn); a.yaw += c.turn; }
      for (const [id, rb] of a.rb) { const p = rb.translation(), k = !at || rb.isKinematic() ? null : on?.has(id) ? c : ride(p); if (!k) { L.delete(id); continue; } const u = k.v(p), w = L.get(id); if (w) { const l = rb.linvel(), x = l.x - w.x, y = l.y - w.y, z = l.z - w.z, n = Math.hypot(x, y, z), f = (free && n > 2.5 ? 2.5 / n : 1 /* an arm between two carts must not shoot it out */) * (hold ? 1 - 6 * dt : 1), h = hold ? 45 * dt : 0, g = 1 + rb.linearDamping() * dt; /* the air in there moves as well */ rb.setLinvel({ x: x * f + u.x * g + h * (hold?.x || 0), y: y * f + u.y * g + h * (hold?.y || 0), z: z * f + u.z * g + h * (hold?.z || 0) }, true); } L.set(id, u); }
    }
  }

  muscles(a, dt) {
    const m = a.model;
    a.stun = Math.max(0, a.stun - dt); a.fear = Math.max(0, a.fear - dt);
    a.blood -= Math.min(a.bleed, 22) * dt * .16; a.bleed *= Math.exp(-dt * .12);
    if (a.blood <= 0 && m.alive) this.op(a, { t: 'die' });
    const body = a.rb.get(0); if (!body) return;
    a.rise = a.stun > 0 ? 0 : Math.min(1, a.rise + dt / .55); // gets back up instead of snapping upright
    const might = !m.alive ? 0 : a.stun > 0 ? .12 : .15 + .85 * a.rise;
    const linked = m.connected(0), bq = q(body.rotation()), bp = v(body.translation());
    const whole = [1, 4].map(i => !m.joints[i].state && linked.has(m.joints[i].b)), arms = whole[0] + whole[1];
    a.standing = false; let pose = null;
    if (might && arms) {
      const dist = this.phys.ground(bp, 1.4);
      let near = null, nd = 5; if (this.still) { a.walk = 0; a.ran = false; } else for (const p of this.players()) { const d = p.distanceTo(bp); if (d < nd) { nd = d; near = p; } }
      const scared = near && a.fear > 0; if (!this.still) a.next -= dt;
      if (a.next < 0 && !this.still) { if (scared) a.next = .3; else this.decide(a, near && nd < 2.6, whole); }
      if (scared) { a.yaw = Math.atan2(bp.x - near.x, bp.z - near.z); a.walk = 1.6; a.ran = true; } else if (a.ran) { a.ran = false; a.walk = 0; }
      else if (near && nd < 1.7) { a.yaw = Math.atan2(near.x - bp.x, near.z - bp.z); a.walk = 0; }
      if (!this.still && a.area === 'forest' && Math.hypot(bp.x - WOODS.x, bp.z - WOODS.z) > WOODS.r - 4) a.yaw = Math.atan2(WOODS.x - bp.x, WOODS.z - bp.z);
      if (a.base) a.walk = 0; // it sits in a cart that moves
      // look where you are going: turn away from trees and rocks
      a.scan = (a.scan || 0) - dt; if (a.walk && a.scan < 0) { a.scan = .2; const f = new V3(Math.sin(a.anim.yaw), .12, Math.cos(a.anim.yaw)), hit = this.phys.cast(bp, f.multiplyScalar(.55 + a.walk * .4), .14); a.dodge = hit && hit.n.y < .6 ? a.dodge || (hit.n.x * Math.cos(a.anim.yaw) - hit.n.z * Math.sin(a.anim.yaw) > 0 ? 1.5 : -1.5) : 0; if (a.dodge && !scared) { a.yaw += a.dodge * .4; } if (a.area !== 'forest' || (OPEN && Math.hypot(bp.x - HOLE.x, bp.z - HOLE.z) < 3.2)) this.brink(a, bp, scared); else { a.halt = false; a.veer = 0; } }
      const grip = [2, 4, 6, 3, 5, 7].find(i => a.held.get(i) > this.time - .1 && linked.has(i));
      const lost = [1, 4].map(i => m.joints[i]).find(j => j.state === 2);
      pose = a.anim.update(dt, { bp, bq, centre: v3(m.body(0).center), yaw: a.yaw + (scared ? (a.dodge || 0) + (a.veer || 0) : 0), walk: a.walk * (a.stun > 0 || a.halt ? 0 : 1), scared, near, usable: whole, stump: lost ? v3(lost.anchor) : null,
        floor: p => { const o = p.clone(); o.y = Math.max(p.y, bp.y) + .05; const d = this.phys.ground(o, 1.6); return d === null ? null : o.y - d; },
        grabbed: grip ? { arm: grip % 2, p: v(a.rb.get(grip).translation()) } : null, thump: p => this.onfx({ k: 'thump', p: p.toArray() }) });
      const h = HOVER + m.body(0).center[1];
      if (dist !== null && dist < h * 1.2 + .25) {
        a.standing = a.stun <= 0;
        const lv = v(body.linvel()); if (a.base) lv.sub(a.base); const M = 27, k = arms === 2 ? 1 : .72, f = Math.max(0, (h * pose.tall - dist) * 120 - lv.y * 14 + 9.8) * k * might, sp = a.halt ? 0 : pose.sp * might;
        const c = x => Math.max(-9, Math.min(9, x));
        body.applyImpulse({ x: c((pose.fwd.x * sp - lv.x) * 7) * M * dt * .6, y: Math.min(f, 32) * M * dt, z: c((pose.fwd.z * sp - lv.z) * 7) * M * dt * .6 }, true);
      }
      this.steer(body, bq, pose.body, might * .22, 9);
    } else if (might && !this.still && Math.random() < dt * 2.5) { // armless, but not done yet
      body.applyTorqueImpulse({ x: (Math.random() - .5) * 1.6, y: (Math.random() - .5), z: (Math.random() - .5) * 1.6 }, true);
    }
    const grabbed = [...a.held.values()].some(t => t > this.time - .1);
    for (const j of m.joints) {
      if (j.state) continue;
      const ra = a.rb.get(j.a), rb = a.rb.get(j.b); if (!ra || !rb) continue;
      const qa = q(ra.rotation()), qb = q(rb.rotation()), live = linked.has(j.b) && might > 0;
      const side = j.i > 3 ? 1 : 0, step = j.i ? (j.i - 1) % 3 : 0, arm = pose?.arms[side], up = m.joints.slice(j.i - step, j.i).every(x => !x.state);
      const target = live && a.standing && pose ? (j.i === 0 ? pose.head : arm && up ? arm.q[step] : qa.clone()) : qa.clone();
      const ang = angle(qb, target), lim = LIMIT[j.i];
      if (live) this.steer(rb, qb, target, (j.i === 0 ? .22 : a.standing ? .30 : .16) * might * (a.held.get(j.b) > this.time - .05 ? .08 : 1), 14);
      // carry the limb along with its joint, or its own weight would swallow the movement
      if (live && a.standing && !grabbed) {
        const c = rb.translation(), o = this.toWorld(a, j.a, j.anchor), pv = v(ra.linvel()).add(v(ra.angvel()).cross(o.clone().sub(v(ra.translation())))), w = v(rb.angvel()).cross(v(c).sub(o)).add(pv), l = v(rb.linvel()), g = .75 * might;
        rb.setLinvel(l.lerp(w, g), true);
      }
      else if (ang > lim) this.steer(rb, qb, qb.clone().slerp(target, 1 - lim / ang), .3, 10);
    }
  }
  /** Other maps have edges to walk off, and the giant tree has a hole in its floor. An ape stops there and turns to where the ground goes on, or stays where it is when it doesn't. */
  brink(a, p, scared) {
    const firm = (y, r) => this.phys.ground({ x: p.x + Math.sin(y) * r, y: p.y, z: p.z + Math.cos(y) * r }, 1.5) !== null, open = y => firm(y, .3) && firm(y, .5 + a.walk * .45) && firm(y + .7, .42) && firm(y - .7, .42) /* room for its shoulders: or it walks along the edge, closer and closer */, want = a.yaw + (scared ? a.dodge || 0 : 0), u = a.rb.get(0).linvel(), sp = Math.hypot(u.x, u.z); if (scared) a.scan = .1;
    const turn = [0, .6, -.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI].find(d => open(want + d)); a.halt = turn === undefined || !open(a.anim.yaw) || (sp > .3 && !firm(Math.atan2(u.x, u.z), .3 + sp * .4)); /* it can still slide towards an edge that it no longer looks at */ a.veer = turn || 0; if (!scared) { a.yaw = want + a.veer; if (turn === undefined) a.walk = 0; }
  }
  /** What a calm ape does next. */
  decide(a, company, whole) {
    const r = Math.random(), act = n => { a.walk = 0; a.anim.play(n, whole[0] ? (whole[1] ? undefined : 0) : 1); a.next = ACTS[n] + .4 + Math.random() * 2; };
    if (a.pain > 1) { act('cry'); a.next = ACTS.cry + .1; return; }
    if (!(whole[0] && whole[1]) && r < .45) return act('clutch');
    if (company) return act(r < .34 ? 'wave' : r < .6 ? 'beat' : r < .8 ? 'scratch' : 'look');
    if (r < .6) { a.walk = .45 + Math.random() * .35; a.yaw += (Math.random() - .5) * 2.4; const p = a.rb.get(0).translation(), dx = a.home.x - p.x, dz = a.home.z - p.z; if (a.area !== 'forest' && Math.hypot(dx, dz) > RANGE) a.yaw = Math.atan2(dx, dz) + Math.random() - .5; a.next = 2 + Math.random() * 4; return; }
    act(r < .7 ? 'scratch' : r < .8 ? 'sniff' : r < .92 ? 'look' : 'beat');
  }
  /** Turns a body towards `goal` like a muscle would. */
  steer(rb, cur, goal, gain, max) {
    const d = goal.clone().multiply(cur.clone().invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const s = Math.sqrt(Math.max(0, 1 - d.w * d.w)), an = 2 * Math.acos(Math.min(1, d.w));
    const w = rb.angvel(), k = s < 1e-5 ? 0 : Math.min(max, an * 14) / s;
    rb.setAngvel({ x: w.x + (d.x * k - w.x) * gain, y: w.y + (d.y * k - w.y) * gain, z: w.z + (d.z * k - w.z) * gain }, true);
  }
  hurt(a, amount, stun) {
    if (a.owner !== undefined) return; a.blood -= amount; a.stun = Math.max(a.stun, stun); a.fear = 6; if (a.blood <= 0 && a.model.alive) this.op(a, { t: 'die' }); }
}
export const v = t => new V3(t.x, t.y, t.z);
export const q = t => new Q4(t.x, t.y, t.z, t.w);
export const arr = t => [t.x, t.y, t.z];
export const angle = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w)));
