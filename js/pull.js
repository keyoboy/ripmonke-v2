// STOP AND PULL from the OP menu: which player you point at, the beam, and asking whoever runs the room to hold them. How they fly is in carry.js.
import * as T from '../vendor/three.module.js';
import { PULL } from './carry.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), FRONT = V(0, 0, 1), M = new T.Matrix4(), Q = new T.Quaternion(), WHITE = new T.Color(0xffffff), GLOW = new T.Color(0xb23cff), RED = new T.Color(0xff2a4a);
const LINKS = 14, BEAMS = 8, MID = -.24; // pieces of a beam, how many beams at once, and where the middle of a body is below the eyes
/**
 * Who that line meets first: the closest to it, with more room the further away they are. L: [{ id, p }], p: their eyes. clear(a, b): nothing is in between.
 */
export function aimed(from, dir, L, clear = () => true) {
  let best = null, least = 1; for (const o of L) {
    const a = o.p.clone().add(V(0, .05, 0)), b = o.p.clone().add(V(0, -.5, 0)), u = b.clone().sub(a), w = a.clone().sub(from), k = u.dot(dir), uu = u.dot(u), s = T.MathUtils.clamp((k * w.dot(dir) - u.dot(w)) / Math.max(1e-9, uu - k * k), 0, 1), q = a.clone().addScaledVector(u, s), t = q.clone().sub(from).dot(dir); if (t < .25 || t > PULL.far) continue;
    const off = q.distanceTo(from.clone().addScaledVector(dir, t)) / (.27 + t * .045); if (off < least && (clear(from, q) || clear(from, a))) { least = off; best = o; }
  } return best;
}
export class Pull {
  /** g: { scene, me, id(): yours, carry, list(): who you could pull, clear(a, b), send(m): to whoever runs the room, hand(by, h): where that player's hand is, body(id): that player's eyes, sound, buzz } */
  constructor(g) {
    this.g = g; this.on = [null, null]; /* whom each hand asked for: { id, t: how long ago, ok: it has them } */ this.aim = [null, null]; this.was = [true, true]; this.time = 0;
    const make = (geo, n) => { const m = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), n); m.frustumCulled = false; m.count = 0; m.visible = false; m.setColorAt(0, WHITE); g.scene.add(m); return m; };
    this.links = make(new T.BoxGeometry(1, 1, 1), BEAMS * LINKS * 3 + 2); this.rings = make(new T.TorusGeometry(1, .032, 6, 40).rotateX(Math.PI / 2), BEAMS * 3 + 2);
  }
  /** Does that hand hold somebody, or did it just ask to? */
  busy(i) { return !!this.on[i]; }
  let(i) { if (!this.on[i]) return; this.on[i] = null; this.g.send({ t: 'pull', h: i }); }
  clear() { this.let(0); this.let(1); this.aim = [null, null]; this.was = [true, true]; }
  /** free: hands that may do this now. down: their triggers. ray(i): { p, d }, where hand i points. */
  tick(dt, free, down, ray) {
    const { carry, sound, buzz, me, send } = this.g, mine = this.g.id(); let L = null;
    for (const i of [0, 1]) {
      const O = this.on[i], fresh = down[i] && !this.was[i]; this.was[i] = down[i] || !free[i]; if (!free[i]) { this.let(i); this.aim[i] = null; continue; }
      if (O) { const c = carry.of(O.id); O.t += dt; if (c?.pull && c.by === mine && c.h === i) { if (!O.ok) { O.ok = true; buzz(i, .9, 120); sound.play('pull', me.hands[i].p, 1); } } else if (O.ok || O.t > 1.5) { this.on[i] = null; continue; } if (!down[i]) this.let(i); else if (O.ok) buzz(i, .12, 20); continue; }
      const { p, d } = ray(i), o = aimed(p, d, L ||= this.g.list(), this.g.clear), was = this.aim[i]; this.aim[i] = o ? o.id : null; if (o && was !== o.id) buzz(i, .25, 20); if (!o || !fresh) continue; this.on[i] = { id: o.id, t: 0, ok: false }; send({ t: 'pull', h: i, id: o.id });
    }
  }
  /** Draws every beam in this map, and what you point at. */
  draw(dt, near) {
    this.time += dt; let n = 0, r = 0; const { carry, hand, body, me } = this.g, T0 = this.time, link = (a, b, w, c) => { const d = b.clone().sub(a), l = d.length(); if (l < 1e-4 || n >= BEAMS * LINKS * 3 + 2) return; this.links.setMatrixAt(n, M.compose(a.clone().add(b).multiplyScalar(.5), Q.setFromUnitVectors(FRONT, d.divideScalar(l)), V(w, w, l * 1.03))); this.links.setColorAt(n++, c); }, ring = (p, s, c) => { if (r >= BEAMS * 3 + 2) return; this.rings.setMatrixAt(r, M.compose(p, Q.identity(), V(s, s, s))); this.rings.setColorAt(r++, c); };
    let k = 0; for (const [id, c] of carry.list) {
      const a = c.pull && hand(c.by, c.h), e = a && body(id); if (!e || k >= BEAMS || !near(e.y)) continue; k++; const b = e.clone().add(V(0, MID, 0)), d = b.clone().sub(a), l = d.length(), x = d.clone().cross(UP).normalize(), y = x.clone().cross(d).normalize(), amp = Math.min(.09, l * .06);
      const at = (u, s) => a.clone().lerp(b, u).addScaledVector(x, Math.sin(u * l * 3 + s - T0 * 16) * amp * Math.sin(u * Math.PI)).addScaledVector(y, Math.cos(u * l * 3 + s - T0 * 16) * amp * Math.sin(u * Math.PI));
      for (let i = 0; i < LINKS; i++) { const u = i / LINKS, v = (i + 1) / LINKS; link(a.clone().lerp(b, u), a.clone().lerp(b, v), .016, WHITE); link(at(u, 0), at(v, 0), .012, GLOW); link(at(u, Math.PI), at(v, Math.PI), .012, GLOW); }
      for (const j of [0, 1, 2]) ring(b.clone().add(V(0, ((T0 * .9 + j / 3) % 1 - .5) * .62, 0)), .33 + .02 * Math.sin(T0 * 9 + j), GLOW);
    }
    for (const i of [0, 1]) { const id = this.aim[i], e = id !== null && !this.on[i] && body(id); if (!e) continue; link(me.hands[i].p, e.clone().add(V(0, MID, 0)), .004, RED); ring(e.clone().add(V(0, MID, 0)), .36 + .03 * Math.sin(T0 * 8), RED); }
    for (const [m, c] of [[this.links, n], [this.rings, r]]) { m.count = c; m.visible = c > 0; if (c) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
  }
}
