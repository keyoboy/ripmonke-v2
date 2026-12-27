// The things from the shop, modelled around the ape's resting head and back, so they fit every player.
import * as T from '../vendor/three.module.js';
import { ITEMS } from './wallet.js';
import { GIGA } from './ape.js';
import { ink, words } from './theme.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), phong = (color, o = {}) => new T.MeshPhongMaterial({ color, shininess: 60, specular: 0x666666, ...o });
const gold = () => phong(0xe2a010, { specular: 0xffe9a0, shininess: 110, emissive: 0x3d2600 });
const put = (g, geo, m, p, r) => { const o = new T.Mesh(geo, m); o.position.set(...p); if (r) o.rotation.set(...r); g.add(o); return o; }, box = (...a) => new T.BoxGeometry(...a);
const pick = (geo, f, off) => { // part of a mesh, pushed out along its normals
  const { pos, idx } = geo, at = i => [0, 1, 2].map(j => Math.round(pos[i * 3 + j] * 1e5)).join(), sum = new Map(), nor = new Float32Array(pos.length); // hard edges in the skin would tear the cloth apart
  for (let i = 0; i < pos.length / 3; i++) { const k = at(i), s = sum.get(k) || sum.set(k, new T.Vector3()).get(k); s.add(V(...geo.nor.subarray(i * 3, i * 3 + 3))); } for (let i = 0; i < pos.length / 3; i++) nor.set(sum.get(at(i)).clone().normalize().toArray(), i * 3);
  const P = [], N = [], ok = i => f(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); for (let i = 0; i < idx.length; i += 3) { const t = [idx[i], idx[i + 1], idx[i + 2]]; if (!t.every(ok)) continue; for (const k of t) for (let j = 0; j < 3; j++) { P.push(pos[k * 3 + j] + nor[k * 3 + j] * off); N.push(nor[k * 3 + j]); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g;
};
export class Cape {
  constructor() { const g = this.geo = new T.PlaneGeometry(1, 1, 8, 9); this.mesh = new T.Mesh(g, phong(0xe2a010, { specular: 0xfff0b0, shininess: 90, emissive: 0x3d2600, side: T.DoubleSide })); this.mesh.frustumCulled = false; this.lift = 0; this.t = Math.random() * 9; this.at = null; this.shape(); }
  shape() { const P = this.geo.attributes.position; for (let i = 0; i < P.count; i++) { const u = i % 9 / 8 * 2 - 1, v = Math.floor(i / 9) / 9, w = .135 + .10 * v, a = .10 + this.lift * v * .9, wave = Math.sin(u * 7.5 + 1) * .012 * v + Math.sin(this.t * 3 + v * 5 + u * 1.5) * .010 * v * (1 + this.lift * 2); P.setXYZ(i, u * w, .335 - .47 * v * Math.cos(a) - .018 * u * u, -.118 + .045 * u * u * (1 - v) - .47 * v * Math.sin(a) - wave - .012); } P.needsUpdate = true; this.geo.computeVertexNormals(); }
  tick(dt) { this.t += dt; const p = this.mesh.getWorldPosition(V()), v = this.at ? p.distanceTo(this.at) / dt : 0; this.at = p; const want = v > 30 ? 0 : Math.min(1.35, v * .24); this.lift += (want - this.lift) * Math.min(1, dt * 5); this.shape(); }
}
const MAKE = {
  shades(g) { const black = phong(0x07070a, { shininess: 150, specular: 0xffffff }); for (const x of [-1, 1]) { put(g, box(.066, .040, .010), black, [x * .041, .500, .138]); put(g, box(.007, .010, .150), black, [x * .113, .507, .062]); put(g, box(.046, .010, .012), black, [x * .092, .512, .134]); } put(g, box(.03, .008, .010), black, [0, .512, .138]); },
  tophat(g) { const felt = phong(0x15151b, { shininess: 25 }), o = [0, .592, 0]; put(g, new T.CylinderGeometry(.158, .158, .012, 32), felt, o); put(g, new T.CylinderGeometry(.108, .098, .17, 32), felt, [0, .682, 0]); put(g, new T.CylinderGeometry(.1015, .1, .032, 32), phong(0xb01220), [0, .615, 0]); g.rotation.z = -.05; },
  durag(g, A, M, big) { const silk = phong(0x1b3fd0, { specular: 0xaabfff, shininess: 100, side: T.DoubleSide }), f = (x, y, z) => (y > .538 || (z < .015 && y > .47)) && (!big || Math.abs(x) < .1125); for (const n of ['head_skin', 'face_skin']) { const c = pick(M[n].geo, f, .007); if (c.attributes.position.count) g.add(new T.Mesh(c, silk)); } put(g, box(big ? .165 : .20, .016, .008), silk, [0, .546, big ? .136 : .128]); for (const s of [-1, 1]) { put(g, box(.034, .19, .005), silk, [s * .026, .405, -.112], [.12, 0, s * .16]); } put(g, new T.SphereGeometry(.02, 12, 8), silk, [0, .488, -.105]); },
  crown(g) { const m = gold(); m.side = T.DoubleSide; put(g, new T.CylinderGeometry(.118, .106, .046, 32, 1, true), m, [0, .606, 0]); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, x = Math.sin(a) * .117, z = Math.cos(a) * .117; put(g, new T.ConeGeometry(.026, .062, 4), m, [x, .655, z], [0, a, 0]); put(g, new T.SphereGeometry(.0085, 10, 8), m, [x, .69, z]); put(g, new T.OctahedronGeometry(.0105), phong([0xd0142c, 0x1450e6, 0x18b050][i % 3], { shininess: 140, specular: 0xffffff }), [x * .97, .606, z * .97]); } },
  skull(g, A) { const m = gold(); for (const n of ['skull', 'skullcap', 'jaw']) { const s = A.meshes[n].geo, b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(s.pos, 3)); b.setAttribute('normal', new T.BufferAttribute(s.nor, 3)); b.setIndex(new T.BufferAttribute(s.idx, 1)); g.add(new T.Mesh(b, m)); } for (const n of ['eyeL', 'eyeR']) { const c = A.meshes[n].center; put(g, new T.SphereGeometry(.0165, 12, 10), new T.MeshBasicMaterial({ color: 0x120800 }), [c[0], c[1], c[2] + .004]); } g.scale.setScalar(1.12); g.position.set(0, .575 - .43 * 1.12, .012); },
};
/** One item standing on its own. shape: whose head it has to fit, see SHAPES in ape.js. */
export function model(i, asset, shape = 0) { const g = new T.Group(), id = ITEMS[i].id; if (id === 'cape') { const c = new Cape(); g.add(c.mesh); g.userData.cape = c; } else { const o = new T.Group(); const own = shape === GIGA && asset.shapes?.[GIGA]; MAKE[id](o, asset, own || asset.meshes, !!own); g.add(o); } return g; }
/** Puts the items in `mask` on an avatar. */
export function dress(av, mask, asset) {
  const shape = av.shape === GIGA ? GIGA : 0, key = mask + shape * 256; if (av.worn === key) return; av.worn = key; for (const o of av.outfit || []) o.parent?.remove(o); av.outfit = []; av.cape = null;
  ITEMS.forEach((it, i) => { if (!(mask >> i & 1)) return; const back = it.slot === 'back', o = model(i, asset, shape); if (back && shape) { o.children[0].position.z = -.044; o.scale.x = 1.4; } /* a wider back, and further out */ o.userData.mine = !back && av.local; /* only for the camera: you would see it from the inside */ const part = av.parts[back ? 'Body' : 'Head']; o.position.copy(part.userData.pivot).negate(); part.add(o); av.outfit.push(o); if (back) av.cape = o.userData.cape; });
}
let mod = null; const label = () => mod ||= (() => { const c = document.createElement('canvas'), x = c.getContext('2d'), t = new T.CanvasTexture(c); c.width = 512; c.height = 132; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; ink(() => { x.fillStyle = '#000'; x.fillRect(0, 0, 512, 132); x.letterSpacing = '18px'; words(x, 'MOD', 265, 67, 112, '#fff'); t.needsUpdate = true; }); return t; })();
/** The black bar moderators can wear over their eyes: MOD on the front, plain black around the sides. M: the meshes of the body it has to fit. */
export function censorBar(M) {
  const P = (M.Head_face || M.eyeL).geo.pos; let lo = 9, hi = -9, z = 0; for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } const eye = (lo + hi) / 2; // the monster has one big eye
  for (const m of Object.values(M)) if (m.part === 'Head') for (let P = m.geo.pos, i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < .11 && Math.abs(P[i + 1] - eye) < .036) z = Math.max(z, P[i + 2]);
  const g = box(.27, .07, .075), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) if (i < 16 || i > 19) uv.setXY(i, .004, .02); /* only the front has the word on it */ const o = new T.Mesh(g, new T.MeshBasicMaterial({ map: label(), toneMapped: false })); o.position.set(0, eye, z + .020 - .0375); return o;
}
/** Puts the bar on a player or takes it off. Your own is only there for cameras. */
export function blindfold(av, on, asset) {
  if (on && av.bar?.userData.shape !== av.shape) { av.bar?.parent.remove(av.bar); const o = av.bar = censorBar(asset.shapes?.[av.shape] || asset.meshes); o.userData.shape = av.shape; o.position.sub(av.parts.Head.userData.pivot); av.parts.Head.add(o); }
  if (av.bar) { av.bar.userData.on = on; av.bar.visible = on && !av.local; }
}
/** head: false when there is none left to wear a hat on. */
export function showOutfit(av, on, dt, head = true) { for (const o of av.outfit || []) o.visible = on && !o.userData.mine && (head || o.parent !== av.parts.Head); if (on && av.cape && av.root.visible) av.cape.tick(dt); }
