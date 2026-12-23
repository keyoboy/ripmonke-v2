// Host only: gives every ape body weight, muscles and joints, and turns ops into physics.
import { Vector3 as V3, Quaternion as Q4, Euler } from '../vendor/three.module.js';
import { Ape, JOINTS } from './ape.js';
import { RAPIER, GROUP, groups } from './physics.js';

const UP = new V3(0, 1, 0), REST = new Q4();
const v3 = a => new V3(a[0], a[1], a[2]);
const HOVER = .375;                 // torso height when standing on its knuckles
const LIMIT = [1.0, 2.0, 2.2, 1.1, 2.0, 2.2, 1.1]; // how far each limp joint may bend
export const SELF = 2000;           // ids of player bodies start here
export const MAX_APES = 8, MAX_GIBS = 70;

export class ApeSim {
  constructor(phys, asset) {
    this.phys = phys; this.asset = asset; this.apes = new Map(); this.selves = new Map(); this.nextId = 1; this.time = 0;
    this.byCollider = new Map(); this.onop = () => {}; this.onfx = () => {}; this.players = () => [];
  }

  spawn(p, yaw, id = this.nextId++) {
    if (this.apes.size >= MAX_APES) {
      const L = [...this.apes.values()]; this.remove((L.find(a => !a.model.alive) || L[0]).model.id);
    }
    const model = new Ape(this.asset, id);
    const a = { model, rb: new Map(), joints: [], stun: 0, blood: 100, bleed: 0, yaw, walk: 0, phase: Math.random() * 9, next: 1 + Math.random() * 3, fear: 0, born: this.time, gibs: [], held: new Map() };
    this.apes.set(id, a);
    const q = new Q4().setFromAxisAngle(UP, yaw);
    for (const B of model.bodies.values()) this.makeBody(a, B, v3(B.center).applyQuaternion(q).add(p), q);
    for (const j of model.joints) this.makeJoint(a, j);
    this.onop(id, { t: 'spawn' });
    return a;
  }
  get(id) { return this.apes.get(id) || this.selves.get(id); }
  all() { return [...this.apes.values(), ...this.selves.values()]; }
  /** A player's own body. It is carried by the player, never by muscles, but comes apart the same way. */
  addSelf(owner) {
    const id = SELF + owner; if (this.selves.has(id)) this.remove(id);
    const model = new Ape(this.asset, id);
    const a = { model, owner, rb: new Map(), joints: [], stun: 0, blood: 100, bleed: 0, fear: 0, gibs: [], held: new Map() };
    this.selves.set(id, a);
    for (const B of model.bodies.values()) this.makeBody(a, B, new V3(B.id, -40, owner * 3), new Q4());
    this.onop(id, { t: 'spawn' }); return a;
  }
  /** Moves the attached parts to where the player is. place(bodyId, B) -> {p, q} */
  drive(a, place) {
    for (const [id, rb] of a.rb) if (rb.isKinematic()) { const o = place(a.model.body(id)); if (o) { rb.setNextKinematicTranslation(o.p); rb.setNextKinematicRotation(o.q); } }
  }
  /** After a change: whatever no longer hangs on the torso starts to fall. */
  shed(a) {
    const on = a.model.connected(0);
    for (const [id, rb] of a.rb) if (!on.has(id) && rb.isKinematic()) { rb.setBodyType(RAPIER.RigidBodyType.Dynamic, true); this.collide(a, a.model.body(id), rb); }
    for (const j of a.model.joints) if (j.state < 2 && !on.has(j.a) && !on.has(j.b) && !a.joints[j.i]) this.makeJoint(a, j);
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
    const outer = B.meshes.filter(m => m.kind === 'skin' || m.kind === 'flap'), src = outer.length ? outer : B.meshes;
    const pts = []; let n = 0; for (const m of src) n += m.geo.pos.length / 3;
    const step = Math.max(1, Math.floor(n / 110)); let k = 0;
    for (const m of src) for (let i = 0; i < m.geo.pos.length; i += 3) if (k++ % step === 0) pts.push(m.geo.pos[i] - B.center[0], m.geo.pos[i + 1] - B.center[1], m.geo.pos[i + 2] - B.center[2]);
    const cd = RAPIER.ColliderDesc.convexHull(new Float32Array(pts)) || RAPIER.ColliderDesc.ball(.02);
    const g = rb.isKinematic() ? groups(GROUP.SELF, 7) : B.gib ? groups(GROUP.GIB, GROUP.WORLD) : groups(GROUP.APE, GROUP.WORLD | GROUP.APE);
    const c = W.createCollider(cd.setMass(B.mass).setFriction(.8).setRestitution(.05).setCollisionGroups(g), rb);
    this.byCollider.set(c.handle, [a, B.id]);
    if (B.flags.spine) for (const m of B.meshes) if (m.name === 'spine') { // a torn-off head drags its backbone
      let lo = 1e9, hi = -1e9, z = 0, n = 0; for (let i = 0; i < m.geo.pos.length; i += 3) { lo = Math.min(lo, m.geo.pos[i + 1]); hi = Math.max(hi, m.geo.pos[i + 1]); z += m.geo.pos[i + 2]; n++; }
      const s = W.createCollider(RAPIER.ColliderDesc.capsule(Math.max(.01, (hi - lo) / 2 - .02), .02).setTranslation(-B.center[0], (lo + hi) / 2 - B.center[1], z / n - B.center[2]).setMass(.5).setFriction(.8).setCollisionGroups(g), rb);
      this.byCollider.set(s.handle, [a, B.id]);
    }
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
    const d = j.state ? RAPIER.JointData.rope(.05, pa, pb) : RAPIER.JointData.spherical(pa, pb);
    const h = this.phys.world.createImpulseJoint(d, ra, rb, true); h.setContactsEnabled(false);
    a.joints[j.i] = { h, ra, rb };
  }

  /** Applies an op to the model and the physics, and tells everyone about it. */
  op(a, op) {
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
    if (r.torn) {
      const h = a.joints[r.torn.i]; if (h) { this.phys.world.removeImpulseJoint(h.h, true); a.joints[r.torn.i] = null; }
      for (const B of r.changed) if (a.rb.get(B.id)) this.collide(a, B, a.rb.get(B.id));
      a.stun = Math.max(a.stun, 2.2); a.bleed += 10; a.fear = 8;
    }
    if (r.dislocated) { this.makeJoint(a, r.dislocated); a.stun = Math.max(a.stun, 1.1); a.fear = 6; }
    if (r.removed) for (const B of r.removed) this.dropBody(a, B.id);
    if (a.owner !== undefined) this.shed(a);
    if (wasAlive && !m.alive && a.owner === undefined) this.onfx({ k: 'die', p: a.rb.get(0) ? arr(a.rb.get(0).translation()) : null });
    this.onop(m.id, op, r);
    return r;
  }

  toRest(a, id, p) { const rb = a.rb.get(id), B = a.model.body(id); return v3(B.center).add(p.clone().sub(v(rb.translation())).applyQuaternion(q(rb.rotation()).invert())); }
  toWorld(a, id, rest) { const rb = a.rb.get(id), B = a.model.body(id); return v3(rest).sub(v3(B.center)).applyQuaternion(q(rb.rotation())).add(v(rb.translation())); }

  step(dt) {
    this.time += dt;
    for (const a of this.apes.values()) this.muscles(a, dt);
    this.phys.step(dt);
    let gibs = 0; for (const a of this.apes.values()) gibs += a.gibs.length;
    for (const a of this.selves.values()) while (a.gibs.length > 24) this.op(a, { t: 'gone', b: a.gibs[0] });
    for (const a of this.apes.values()) {
      while (gibs > MAX_GIBS && a.gibs.length) { this.op(a, { t: 'gone', b: a.gibs[0] }); gibs--; }
      const c = a.rb.get(0); if (!c || c.translation().y < -25 || !Number.isFinite(c.translation().y)) this.remove(a.model.id);
    }
  }

  muscles(a, dt) {
    const m = a.model;
    a.stun = Math.max(0, a.stun - dt); a.fear = Math.max(0, a.fear - dt);
    a.blood -= Math.min(a.bleed, 22) * dt * .16; a.bleed *= Math.exp(-dt * .12);
    if (a.blood <= 0 && m.alive) this.op(a, { t: 'die' });
    const body = a.rb.get(0); if (!body) return;
    const might = !m.alive ? 0 : a.stun > 0 ? .12 : 1;
    const linked = m.connected(0), bq = q(body.rotation()), bp = v(body.translation());
    const arms = [2, 3].filter(i => linked.has(i) && !m.joints.some(j => j.b === i && j.state)).length;
    a.standing = false;
    if (might && arms) {
      const dist = this.phys.ground(bp, 1.4);
      a.next -= dt;
      if (a.next < 0) {
        a.next = 1.5 + Math.random() * 4; a.walk = Math.random() < .6 ? .55 : 0; a.yaw += (Math.random() - .5) * 2.4;
      }
      let near = null, nd = 5;
      for (const p of this.players()) { const d = p.distanceTo(bp); if (d < nd) { nd = d; near = p; } }
      if (near && a.fear > 0) { a.yaw = Math.atan2(bp.x - near.x, bp.z - near.z); a.walk = 1.5; }
      else if (near && nd < 1.6) { a.yaw = Math.atan2(near.x - bp.x, near.z - bp.z); a.walk = 0; }
      if (Math.hypot(bp.x, bp.z) > 24) a.yaw = Math.atan2(-bp.x, -bp.z);
      const h = HOVER + m.body(0).center[1];
      if (dist !== null && dist < h + .25) {
        a.standing = might === 1;
        const lv = body.linvel(), M = 27, k = arms === 2 ? 1 : .72;
        const target = h * (arms === 2 ? 1 : .8) + Math.sin(a.phase * 2) * .012 * (a.walk ? 1 : .3);
        const f = Math.max(0, (target - dist) * 120 - lv.y * 14 + 9.8) * k * might;
        const sp = a.walk * might, fx = Math.sin(a.yaw) * sp, fz = Math.cos(a.yaw) * sp;
        const c = x => Math.max(-9, Math.min(9, x));
        body.applyImpulse({ x: c((fx - lv.x) * 7) * M * dt * .6, y: Math.min(f, 32) * M * dt, z: c((fz - lv.z) * 7) * M * dt * .6 }, true);
        a.phase += dt * (1.2 + a.walk * 5);
      }
      const lean = new Q4().setFromEuler(new Euler(a.walk * .12, a.yaw, arms === 1 ? (linked.has(2) ? -.35 : .35) : Math.sin(a.phase) * .03 * (1 + a.walk), 'YXZ'));
      this.steer(body, bq, lean, might * .22, 9);
    } else if (might && Math.random() < dt * 2.5) { // armless, but not done yet
      body.applyTorqueImpulse({ x: (Math.random() - .5) * 1.6, y: (Math.random() - .5), z: (Math.random() - .5) * 1.6 }, true);
    }
    for (const j of m.joints) {
      if (j.state) continue;
      const ra = a.rb.get(j.a), rb = a.rb.get(j.b); if (!ra || !rb) continue;
      const qa = q(ra.rotation()), qb = q(rb.rotation());
      const live = linked.has(j.b) && might > 0;
      const goal = REST.clone();
      if (live && a.standing) {
        const s = JOINTS[j.i].name.endsWith('L') ? 1 : -1, w = Math.sin(a.phase + (s > 0 ? 0 : Math.PI)), g = Math.min(1, a.walk);
        if (j.i === 0) goal.setFromEuler(new Euler(Math.sin(a.phase * .7) * .06, Math.sin(a.phase * .31) * .35 * (1 - g), 0));
        else if (j.i === 1 || j.i === 4) goal.setFromEuler(new Euler(-w * .5 * g, 0, s * .05));
        else if (j.i === 2 || j.i === 5) goal.setFromEuler(new Euler(-Math.max(0, w) * .6 * g, 0, 0));
      }
      const target = qa.clone().multiply(goal);
      const ang = angle(qb, target), lim = LIMIT[j.i];
      if (live) this.steer(rb, qb, target, (j.i === 0 ? .22 : .16) * might * (a.held.get(j.b) > this.time - .05 ? .08 : 1), 12);
      else if (ang > lim) this.steer(rb, qb, qb.clone().slerp(target, 1 - lim / ang), .3, 10);
    }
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
