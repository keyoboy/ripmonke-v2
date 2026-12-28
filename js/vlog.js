// The camera you hold like a vlogger: a stick in your fist with a little camera on top that keeps itself level.
// It films what you point at or, turned around, you. Every player has the same one, so friends see what you are doing.
import * as T from '../vendor/three.module.js';
import { Solid } from './areas.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HOLD = V(.030, -.004, -.026), TOP = .128, LENS = .062; // where a left fist closes around the stick, how far above that the camera is, and how far its lens sticks out
const WHIP = .3; // seconds to turn it around
/** Turning around takes a moment: from `now` (0..1) towards `goal`. */
export const whip = (now, goal, dt) => now + Math.sign(goal - now) * Math.min(Math.abs(goal - now), dt / WHIP);

/** Where the camera on the stick is and where it looks. hand, head: { p, q }. side: -1 for the left hand, 1 for the right. turned: 0 films what the hand points at, 1 films its owner. up: which way is up for them. */
export function aimCam(hand, side, turned, head, up = UP) {
  const p = HOLD.clone().add(V(0, TOP, 0)); p.x *= -side; p.applyQuaternion(hand.q).add(hand.p);
  const q = hand.q.clone().multiply(new T.Quaternion().setFromAxisAngle(UP, -side * Math.PI * turned)), f = V(0, 0, -1).applyQuaternion(q), top = V(0, 1, 0).applyQuaternion(q);
  const face = V(0, -.05, 0).applyQuaternion(head.q).add(head.p).sub(p).normalize(), w = .82 * smooth(.45, .88, f.dot(face)); f.multiplyScalar(1 - w).addScaledVector(face, w).normalize(); // it finds your face by itself once it looks roughly that way
  const k = .92 * (1 - Math.abs(f.dot(up)) ** 6); top.multiplyScalar(1 - k).addScaledVector(up, k); // level, except when it looks straight up or down
  return { p, q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(V(), f, top)) };
}
/** What it films: the lens is just in front of the camera, or closer to the hand when something is in the way. */
export function lensOf(at, hand, cast) {
  const to = V(0, 0, -LENS).applyQuaternion(at.q).add(at.p).sub(hand.p), hit = cast?.(hand.p, to, .03); return { p: hand.p.clone().addScaledVector(to, hit ? Math.max(0, hit.t * .95) : 1), q: at.q.clone() };
}

const rounded = (w, h, d, r) => { const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2); const b = .004; return new T.ExtrudeGeometry(s, { depth: d - b * 2, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 5, steps: 1 }).translate(0, 0, b - d / 2); };
let parts = null; const steel = () => new T.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x777777 });
/** The shapes are made once and shared by every camera. */
function shapes() {
  if (parts) return parts; const c = x => new T.Color(x), lie = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), stick = new Solid(), body = new Solid(), lid = new Solid();
  stick.geo(new T.CylinderGeometry(.0145, .0165, .15, 18), V(0, -.012, 0), null, c(0x16161a)); for (let i = 0; i < 7; i++) stick.geo(new T.TorusGeometry(.0158, .0016, 5, 18), V(0, -.066 + i * .02, 0), lie, c(0x2a2a31)); stick.geo(new T.CylinderGeometry(.0185, .0185, .012, 18), V(0, -.09, 0), null, c(0xa31410)); stick.geo(new T.CylinderGeometry(.018, .0145, .012, 18), V(0, .068, 0), null, c(0xa31410)); stick.geo(new T.SphereGeometry(.0125, 14, 10), V(0, .08, 0), null, c(0x9aa0a8));
  body.geo(rounded(.118, .070, .046, .012), V(), null, c(0x222329)); body.box(V(0, .0375, 0), [.040, .004, .014], c(0x3c3d46)); body.geo(new T.CylinderGeometry(.0075, .0075, .010, 14), V(.040, .039, 0), null, c(0xb81810)); body.geo(rounded(.026, .060, .030, .008), V(.046, -.002, -.012), null, c(0x34353e)); // plate, button, grip
  for (const [r, l, z, k] of [[.0300, .012, -.028, 0x101013], [.0305, .004, -.036, 0xb81810], [.0275, .018, -.045, 0x18181c], [.0250, .006, -.056, 0x2c2d34]]) body.geo(new T.CylinderGeometry(r * .985, r, l, 28), V(-.012, 0, z), lie.clone().invert(), c(k));
  lid.geo(rounded(.196, .118, .010, .009), V(0, 0, -.0062), null, c(0x17171b)); lid.box(V(0, -.0625, -.007), [.030, .008, .005], c(0x3c3d46));
  return parts = { stick: stick.mesh(steel()), body: body.mesh(steel()), lid: lid.mesh(steel()), glass: new T.CircleGeometry(.0205, 28).rotateY(Math.PI), shine: new T.CircleGeometry(.0052, 14).rotateY(Math.PI), lamp: new T.SphereGeometry(.0048, 12, 8), film: new T.PlaneGeometry(.184, .1035) };
}
const twin = m => new T.Mesh(m.geometry, m.material);

export class Cam {
  /** film: the material with the live picture. Other players' screens stay dark to you. */
  constructor(parent, film = null) {
    const S = shapes(), basic = o => new T.MeshBasicMaterial(o); this.g = new T.Group(); this.g.visible = false; parent.add(this.g); this.turned = 0; this.t = 0;
    this.stick = twin(S.stick); this.body = twin(S.body); this.lid = twin(S.lid); this.g.add(this.stick, this.body, this.lid);
    const glass = new T.Mesh(S.glass, new T.MeshPhongMaterial({ color: 0x0c1430, specular: 0xbfd4ff, shininess: 160 })), shine = new T.Mesh(S.shine, basic({ color: 0xcfe0ff })); glass.position.set(-.012, 0, -.0595); shine.position.set(-.004, .008, -.0600); this.lamp = new T.Mesh(S.lamp, basic({ color: 0x3a0605, toneMapped: false })); this.lamp.position.set(-.047, .024, -.0235); this.body.add(glass, shine, this.lamp);
    this.film = new T.Mesh(S.film, film || basic({ color: 0x0b0d14 })); this.film.position.z = .0004; this.lid.add(this.film);
  }
  /** Follows a hand, or stays where a hand left it. flip: it films its owner. eyes: who the screen faces, if they have walked away since. */
  pose(hand, side, flip, head, up, rec, dt, eyes = head) {
    this.turned = this.g.visible ? whip(this.turned, +!!flip, dt) : +!!flip; this.g.visible = true; const at = aimCam(hand, side, smooth(0, 1, this.turned), head, up); this.stick.position.copy(HOLD); this.stick.position.x *= -side; this.stick.position.applyQuaternion(hand.q).add(hand.p); this.stick.quaternion.copy(hand.q); this.body.position.copy(at.p); this.body.quaternion.copy(at.q);
    // the screen always faces its owner: behind the camera, or flipped up over it when the lens looks at them
    const you = eyes.p.clone().sub(at.p).normalize(), side3 = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)].map(a => a.applyQuaternion(at.q)), [x, y, z] = side3.map(a => a.dot(you)), k = smooth(-.35, .35, -z), clear = Math.abs(x) * .060 + Math.abs(y) * .038 + Math.abs(z) * .030 + .011; // so far from its middle the screen clears the camera
    this.lid.up.copy(up); this.lid.position.copy(at.p).addScaledVector(you, clear * (1 - k)).addScaledVector(side3[1], .008 + .094 * k); this.lid.lookAt(eyes.p); this.t += dt; this.lamp.material.color.set(rec && this.t % 1 < .6 ? 0xff2410 : 0x3a0605); return at;
  }
}
