// The light of the flashlights. A real lamp would make every material in the game slower and stop the picture while new shaders are made, so the spot is a patch
// that lies over whatever it falls on and makes that brighter: it is measured with a few rays.
import * as T from '../vendor/three.module.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), RINGS = [0, .3, .55, .78, 1], BRIGHT = [.62, .58, .46, .2, 0], N = 18, COUNT = 1 + (RINGS.length - 1) * N;
export const TORCH = { wide: .40, far: 20, most: 4 }; // half the angle, metres, and how many at once
const index = (() => { const I = []; for (let i = 0; i < N; i++) { const j = (i + 1) % N; I.push(0, 1 + i, 1 + j); for (let r = 0; r < RINGS.length - 2; r++) { const a = 1 + r * N + i, b = 1 + r * N + j, c = a + N, d = b + N; I.push(a, c, b, b, c, d); } } return I; })();
const boost = () => new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); // what is there, plus the same again
const glow = () => new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
let shaft = null; const cone = () => shaft ||= (() => { const g = new T.CylinderGeometry(.55, .022, 1.5, 28, 6, true).translate(0, .75, 0).rotateX(-Math.PI / 2), P = g.attributes.position, c = []; for (let i = 0; i < P.count; i++) { const k = .10 * (1 - -P.getZ(i) / 1.5) ** 2; c.push(k, k * .95, k * .75); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; })();
class Beam {
  constructor(scene) {
    const g = this.geo = new T.BufferGeometry(); for (const k of ['position', 'color']) g.setAttribute(k, new T.BufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(T.DynamicDrawUsage)); this.faint = g.clone(); g.setIndex(index); this.faint.setIndex(index); this.faint.setAttribute('position', g.attributes.position);
    this.g = new T.Group(); for (const [geo, m] of [[g, boost()], [g, boost()], [this.faint, glow()]]) { const o = new T.Mesh(geo, m); o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 3; this.g.add(o); } this.ray = new T.Mesh(cone(), glow()); this.ray.raycast = () => {}; this.ray.renderOrder = 4; this.g.add(this.ray); scene.add(this.g); this.odd = false;
  }
  /** look(from, direction, how far) -> { d } or null. */
  aim(p, d, look) {
    this.g.visible = true; this.ray.position.copy(p); this.ray.quaternion.setFromUnitVectors(V(0, 0, -1), d); if (this.odd = !this.odd) { /* half of the frames are enough for the rays */ } else return;
    const side = V(0, 1, 0).cross(d); if (side.lengthSq() < .01) side.set(1, 0, 0); side.normalize(); const up = d.clone().cross(side), P = this.geo.attributes.position, C = this.geo.attributes.color, F = this.faint.attributes.color, e = V(); let n = 0;
    for (let r = 0; r < RINGS.length; r++) for (let i = 0; i < (r ? N : 1); i++, n++) { const a = (i + r % 2 * .5) / N * 2 * Math.PI, k = Math.tan(TORCH.wide) * RINGS[r]; e.copy(d).addScaledVector(side, Math.cos(a) * k).addScaledVector(up, Math.sin(a) * k).normalize(); const h = look(p, e, TORCH.far), s = h ? h.d : TORCH.far, b = h ? BRIGHT[r] * Math.max(0, 1 - s / TORCH.far) / (1 + (s / 9) ** 2) : 0; e.multiplyScalar(Math.max(.02, s - .035 - s * .006)).add(p); P.setXYZ(n, e.x, e.y, e.z); C.setXYZ(n, b, b * .96, b * .82); F.setXYZ(n, b * .085, b * .080, b * .062); }
    P.needsUpdate = C.needsUpdate = F.needsUpdate = true;
  }
}
export class Torches {
  constructor(scene, look) { this.scene = scene; this.look = look; this.all = []; }
  /** list: [{ p, d }], the nearest first. */
  tick(list) { const n = Math.min(list.length, TORCH.most); while (this.all.length < n) this.all.push(new Beam(this.scene)); this.all.forEach((b, i) => { if (i < n) b.aim(list[i].p, list[i].d, this.look); else b.g.visible = false; }); }
}
/** Once in advance for meanwhile(): see there. */
export const samples = () => { const g = cone(); return [new T.Mesh(g, boost()), new T.Mesh(g, glow())]; };
