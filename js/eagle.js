// The Desert Eagle you see: the gun in the hand, its flash, the empty cases and the marks it leaves on walls.
import * as T from '../vendor/three.module.js';
import { MUZZLE } from './gun.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a), M = new T.Matrix4(), Q = new T.Quaternion(), UP = V(0, 1, 0), FRONT = V(0, 0, 1), SIZE = 1.15;
const STEEL = 0x70757e, DARK = 0x3a3d44, BLACK = 0x131315, BORE = 0x020202;

/** A shape seen from the front ([x, y]) from z0 to z1, or from the side ([z, y]) with that half width. */
const poly = pts => new T.Shape(pts.map(p => new T.Vector2(...p))), fat = (s, depth, bevel) => new T.ExtrudeGeometry(s, { depth, bevelEnabled: !!bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 10 });
const bar = (pts, z0, z1, b = .0012) => fat(poly(pts), z1 - z0 - 2 * b, b).translate(0, 0, z0 + b);
const plate = (pts, w, b = .0015, cut) => { const s = poly(pts.map(([z, y]) => [-z, y])); if (cut) s.holes.push(new T.Path(cut.map(([z, y]) => new T.Vector2(-z, y)))); return fat(s, 2 * w - 2 * b, b).translate(0, 0, -w + b).rotateY(Math.PI / 2); };
function bake(list) {
  const pos = [], nor = [], col = [], c = new T.Color(); for (let [g, tint] of list) { if (g.index) g = g.toNonIndexed(); c.set(tint); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = g.attributes.position.count; i--;) col.push(c.r, c.g, c.b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g;
}
let made = null;
function parts() {
  if (made) return made; const box = (x, y, z, w, h, d) => new T.BoxGeometry(w, h, d).translate(x, y, z), barrel = [[-.0145, .045], [.0145, .045], [.0145, .062], [.008, .080], [-.008, .080], [-.0145, .062]], back = [[-.0165, .044], [.0165, .044], [.0165, .070], [.011, .083], [-.011, .083], [-.0165, .070]];
  const frame = [[plate([[-.150, .046], [-.150, .028], [-.058, .022], [-.050, .006], [.006, .010], [.034, .032], [.036, .046]], .0135), STEEL], // under the barrel
    [plate([[-.050, .014], [-.036, -.088], [.012, -.088], [.010, -.040], [-.002, .000], [.008, .014]], .0165, .003), BLACK], [plate([[-.039, -.086], [-.039, -.096], [.014, -.096], [.014, -.086]], .0155), DARK], // handle and magazine
    [plate([[-.098, .026], [-.102, -.012], [-.090, -.022], [-.044, -.020], [-.046, .020]], .0045, .001, [[-.090, .022], [-.094, -.010], [-.087, -.015], [-.050, -.013], [-.052, .020]]), STEEL], [plate([[-.068, .022], [-.074, -.006], [-.069, -.008], [-.060, .022]], .003, .0008), DARK], // guard and trigger
    [bar(barrel, -.205, -.058), STEEL], [box(0, .0815, -.135, .009, .004, .130), DARK], [box(0, .087, -.196, .0035, .008, .010), BLACK], [new T.CylinderGeometry(.0066, .0066, .001, 18).rotateX(Math.PI / 2).translate(0, .0645, -.2055), BORE], ...[-1, 1].map(s => [new T.CylinderGeometry(.006, .006, .001, 12).rotateZ(Math.PI / 2).translate(.0168 * s, -.040, -.018), DARK])];
  const slide = [[bar(back, -.058, .037), STEEL], ...[-1, 1].flatMap(s => Array.from({ length: 7 }, (_, i) => [box(.0166 * s, .058, .008 + i * .0036, .0012, .020, .0016), DARK])), [box(.0125, .072, -.040, .010, .010, .030), BLACK], [box(-.007, .087, .029, .005, .008, .007), BLACK], [box(.007, .087, .029, .005, .008, .007), BLACK], [plate([[.034, .050], [.048, .072], [.042, .075], [.032, .064]], .004, .001), DARK]];
  const f = new T.Shape(); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, r = i % 2 ? .035 : .10; f[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const flame = bake([[new T.ShapeGeometry(f), 0xffb347], [new T.CircleGeometry(.034, 12).translate(0, 0, .002), 0xfff6d8], [new T.ConeGeometry(.032, .20, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -.10), 0xff9a2e]]);
  return made = { frame: bake(frame), slide: bake(slide), flame, steel: new T.MeshPhongMaterial({ vertexColors: true, shininess: 95, specular: 0x7c8593 }), fire: new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }) };
}
/** The gun of one hand. Its front looks along -z, like the hand. */
export function makeEagle() {
  const P = parts(), g = new T.Group(), body = new T.Group(); body.scale.setScalar(SIZE); body.position.set(0, .038, -.010); g.add(body); const slide = new T.Mesh(P.slide, P.steel), flame = new T.Mesh(P.flame, P.fire); for (const o of [new T.Mesh(P.frame, P.steel), slide]) { o.castShadow = true; o.frustumCulled = false; body.add(o); }
  flame.position.copy(MUZZLE).add(V(0, 0, -.004)); flame.visible = false; g.add(flame); Object.assign(g.userData, { slide, flame, kick: 0, lit: 0 }); return g;
}
export const fire = g => { const u = g.userData; u.kick = 1; u.lit = .05; u.flame.rotation.z = R(0, 6); u.flame.scale.setScalar(R(.8, 1.25)); };
/** The hand jumps up with every shot. Returns where it is now. */
export function recoil(g, H, dt) {
  const u = g.userData; u.kick *= Math.exp(-dt * 13); if (u.kick < .01) u.kick = 0; u.slide.position.z = .030 * Math.max(0, u.kick - .35) / .65; u.flame.visible = u.lit > 0; u.lit -= dt; if (!u.kick) return H;
  const q = H.q.clone().multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), u.kick * .42)); return { p: H.p.clone().add(V(0, .018, .055).multiplyScalar(u.kick).applyQuaternion(H.q)), q };
}

export class Shots {
  /** height(x, z, y): the ground below that point. land(p): an empty case fell down there. */
  constructor(scene, height, land = () => {}) {
    this.height = height; this.land = land; this.n = 0; const add = (g, m, n) => { const o = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; scene.add(o); return o; };
    this.marks = add(new T.CircleGeometry(1, 9), new T.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 60); { const c = [], P = this.marks.geometry.attributes.position; for (let i = 0; i < P.count; i++) c.push(...(i ? [.09, .08, .07] : [0, 0, 0])); this.marks.geometry.setAttribute('color', new T.Float32BufferAttribute(c, 3)); }
    this.trails = add(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), 8); this.lines = [];
    this.cases = add(new T.CylinderGeometry(.0062, .0066, .036, 8), new T.MeshPhongMaterial({ color: 0xc79a3c, shininess: 90, specular: 0xffe2a0, emissive: 0x2a1c04 }), 30); this.brass = [];
  }
  /** p: the barrel, d: which way, e: where it ended, n: the wall it hit there. */
  shot(p, d, e, n) {
    const l = p.distanceTo(e); if (l > .6) { this.lines.push({ a: p.clone().addScaledVector(d, .25), d: d.clone(), l: l - .25, t: 0 }); if (this.lines.length > 8) this.lines.shift(); }
    if (n) { const i = this.n++ % 60, s = R(.013, .019); this.marks.count = Math.min(60, this.n); this.marks.setMatrixAt(i, M.compose(e.clone().addScaledVector(n, .003), Q.setFromUnitVectors(FRONT, n), V(s, s, s))); this.marks.instanceMatrix.needsUpdate = true; }
    const side = d.clone().cross(UP); if (side.lengthSq() < .01) side.set(1, 0, 0); side.normalize(); this.brass.push({ p: p.clone().addScaledVector(d, -.2), v: side.multiplyScalar(R(1.1, 1.8)).add(V(0, R(1.6, 2.3), 0)).addScaledVector(d, -R(.2, .7)), q: new T.Quaternion().setFromAxisAngle(V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(), R(0, 3)), w: V(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(), s: R(14, 30), t: 0, hit: 0 }); if (this.brass.length > 30) this.brass.shift();
  }
  update(dt) {
    this.lines = this.lines.filter(o => (o.t += dt) < .09); this.trails.count = this.lines.length; this.lines.forEach((o, i) => { const u = o.t / .09, a = o.l * u * .8, len = o.l - a, w = .006 * (1 - u); this.trails.setMatrixAt(i, M.compose(o.a.clone().addScaledVector(o.d, a + len / 2), Q.setFromUnitVectors(FRONT, o.d), V(w, w, len))); }); if (this.lines.length) this.trails.instanceMatrix.needsUpdate = true;
    this.brass = this.brass.filter(o => (o.t += dt) < 14); this.cases.count = this.brass.length; if (!this.brass.length) return;
    this.brass.forEach((o, i) => {
      if (o.hit < 3) { o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); o.q.premultiply(Q.setFromAxisAngle(o.w, o.s * dt)); const y = this.height(o.p.x, o.p.z, o.p.y) + .007; if (o.p.y < y) { o.p.y = y; if (!o.hit++) this.land(o.p); o.v.set(o.v.x * .5, Math.abs(o.v.y) * .35, o.v.z * .5); o.s *= .4; if (o.hit === 3) o.q.setFromUnitVectors(UP, V(Math.sin(o.s), 0, Math.cos(o.s))); } }
      this.cases.setMatrixAt(i, M.compose(o.p, o.q, V(1, 1, 1)));
    }); this.cases.instanceMatrix.needsUpdate = true;
  }
  clear() { this.n = this.marks.count = this.trails.count = this.cases.count = 0; this.lines.length = this.brass.length = 0; }
}
