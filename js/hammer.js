// The ban hammer from the OP menu: what it looks like in a fist, what its head touches, and what everybody sees when it hits. The ban itself is up to the server.
import * as T from '../vendor/three.module.js';
import { HELD, KINDS, FIST } from './props.js';
import { bake, fat, poly } from './bake.js';
import { ink, words, wet } from './theme.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), HOLD = new T.Quaternion().setFromEuler(new T.Euler(-.12, 0, 0));
/** Its head as seen from the fist: how high, how long to each side, how fat. rest: how long a new one does nothing yet. */
export const HAMMER = { y: .375, long: .155, r: .092, rest: .7 };
const fist = i => V(FIST.x * (i ? -1 : 1), FIST.y, FIST.z), at = (h, i, z) => V(0, HAMMER.y, z).applyQuaternion(HOLD).add(fist(i)).applyQuaternion(h.q).add(h.p);
/** The middle of its head as seen from hand i. */
export const headAt = i => V(0, HAMMER.y, 0).applyQuaternion(HOLD).add(fist(i));
/** Where its head is right now, as a line through the middle. */
export const headOf = (h, i) => [at(h, i, -HAMMER.long), at(h, i, HAMMER.long)];

// ---- how it looks
let made = null;
function parts() {
  if (made) return made; const STEEL = 0x6d7178, EDGE = 0x9aa0a8, FACE = 0x8b9098, DARK = 0x2a2c31, GOLD = 0xc9962e, L = [], y = HAMMER.y, oct = (r, k) => poly(Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * 2 * Math.PI, m = r / Math.cos(Math.PI / 8); return [Math.cos(a) * m, y + Math.sin(a) * m * k]; }));
  const ring = (z0, z1, r, c, k = 1) => L.push([fat(oct(r, k), z1 - z0 - .006, .003).translate(0, 0, z0 + .003), c]);
  ring(-.105, .105, .078, STEEL); for (const s of [-1, 1]) { const [a, b] = s < 0 ? [-.155, -.100] : [.100, .155]; ring(a, b, .094, EDGE); const [c, d] = s < 0 ? [-.166, -.154] : [.154, .166]; ring(c, d, .078, FACE); ring(c * .6 + d * .4, c * .4 + d * .6, .084, DARK); const [e, f] = s < 0 ? [-.098, -.086] : [.086, .098]; ring(e, f, .084, GOLD); }
  L.push([new T.CylinderGeometry(.0165, .0185, .40, 12).translate(0, .125, 0), 0x3a2114]); for (let i = 0; i < 9; i++) L.push([new T.TorusGeometry(.0185, .0042, 6, 14).rotateX(Math.PI / 2 + (i % 2 ? .16 : -.16)).translate(0, -.050 + i * .0135, 0), i % 2 ? 0x5a1512 : 0x3d0d0b]);
  L.push([new T.CylinderGeometry(.027, .020, .030, 12).translate(0, -.088, 0), GOLD], [new T.CylinderGeometry(.030, .030, .034, 12).translate(0, y - .090, 0), GOLD], [new T.ConeGeometry(.022, .045, 8).translate(0, y + .098, 0), GOLD]); const geo = bake(L);
  const c = document.createElement('canvas'), x = c.getContext('2d'), t = new T.CanvasTexture(c); c.width = 512; c.height = 320; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; ink(() => { x.clearRect(0, 0, 512, 320); wet(x, 'BAN', 256, 150, 250, '#ff2414', { max: 480, glow: 26, back: 12 }); t.needsUpdate = true; });
  const text = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false }), side = new T.PlaneGeometry(.165, .103);
  return made = { geo, steel: new T.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: 0x8a8f99, flatShading: true }), text, side };
}
/** The hammer in hand i. */
export function makeHammer(i) {
  const P = parts(), g = new T.Group(), b = new T.Group(); b.position.copy(fist(i)); b.quaternion.copy(HOLD); g.add(b); const m = new T.Mesh(P.geo, P.steel); m.castShadow = true; m.frustumCulled = false; b.add(m);
  for (const s of [-1, 1]) { const t = new T.Mesh(P.side, P.text); t.position.set(.0815 * s, HAMMER.y, 0); t.rotation.y = s * Math.PI / 2; b.add(t); } return g;
}
KINDS.set(HELD.hammer, { make: (_, i) => makeHammer(i) });

// ---- what it touches
const SIZE = { Body: [.13, .175], Head: [.04, .15], UpperArm: [.05, .075], Forearm: [.05, .075], Hand: [.02, .06] };
const near = (p, a, b) => { const d = b.clone().sub(a), l = d.lengthSq(); return p.distanceTo(l ? d.multiplyScalar(T.MathUtils.clamp(p.clone().sub(a).dot(d) / l, 0, 1)).add(a) : a); };
/** Does the head of the hammer, or something else that is r thick, touch that body on its way? was, now: see headOf. body: [{ part, p, q }], every piece that is still on it. */
export function touches(was, now, body, r = HAMMER.r) {
  for (let k = 0; k <= 4; k++) { const a = was[0].clone().lerp(now[0], k / 4), b = was[1].clone().lerp(now[1], k / 4); for (const { part, p, q } of body) { const S = SIZE[part.replace(/[LR]$/, '')]; if (!S) continue; const up = V(0, S[0], 0).applyQuaternion(q), c = p.clone().add(up), d = p.clone().sub(up); for (let i = 0; i <= 4; i++) if (near(c.clone().lerp(d, i / 4), a, b) < S[1] + r) return true; } } return false;
}

// ---- what everybody sees
const LAST = 3.4;
export class Stamp {
  constructor(scene) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), t = new T.CanvasTexture(c); c.width = 1024; c.height = 400; t.colorSpace = T.SRGBColorSpace; this.t = 99; this.at = V();
    this.write = who => ink(() => { x.clearRect(0, 0, 1024, 400); x.strokeStyle = '#ff2414'; x.lineWidth = 22; x.strokeRect(30, 30, 964, 340); x.lineWidth = 6; x.strokeRect(58, 58, 908, 284); wet(x, 'BANNED', 512, 172, 210, '#ff2414', { max: 860, glow: 20, back: 16 }); words(x, who, 512, 312, 56, '#fff3d6', { max: 820, edge: '#050201', thick: 12 }); t.needsUpdate = true; });
    this.sign = new T.Mesh(new T.PlaneGeometry(1.1, .43), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide })); this.sign.renderOrder = 40;
    this.ring = new T.Mesh(new T.RingGeometry(.82, 1, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff3a1e, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide })); for (const o of [this.sign, this.ring]) { o.visible = false; o.frustumCulled = false; scene.add(o); }
  }
  /** p: where their head was. who: their name. */
  hit(p, who) { this.t = 0; this.at.copy(p); this.write(who); }
  tick(dt, head) {
    const t = this.t += dt, on = t < LAST; this.sign.visible = this.ring.visible = on; if (!on) return; const k = Math.min(1, t / .16), out = Math.max(0, (t - LAST + .5) / .5);
    this.sign.position.copy(this.at).add(V(0, .34 + out * .3, 0)); this.sign.lookAt(head.p); this.sign.rotateZ(.14); this.sign.scale.setScalar(2.6 - 1.6 * k * k); this.sign.material.opacity = k * (1 - out); const r = 1 - (1 - Math.min(1, t / .55)) ** 2; this.ring.position.copy(this.at).add(V(0, -.45, 0)); this.ring.scale.setScalar(.2 + r * 2.4); this.ring.material.opacity = .9 * (1 - r);
  }
}
