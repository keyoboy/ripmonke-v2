// Every cosmetic as a shape: hats around the ape's resting head, ties on its chest, and what you can hold around a fist
// (its middle in the origin, up along the thumb, the barrel of a gun along -z).
import * as T from '../vendor/three.module.js';
import { GIGA, THRAGG, jointsFor } from './ape.js';
import { bake, sheet, cord, hoop, Skin, plate, bar, poly, fat } from './bake.js';
import { front } from './badge.js';
import { mergeGeometry } from './slice.js';
import { toBuffer, furOf, coat } from './apeview.js';
import { ink, words } from './theme.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const phong = (color, o = {}) => new T.MeshPhongMaterial({ color, shininess: 60, specular: 0x666666, ...o });
const cloth = (color = 0xffffff, o) => phong(color, { shininess: 8, specular: 0x141414, side: T.DoubleSide, ...o }), steel = color => phong(color, { shininess: 110, specular: 0xaab4c0 });
const gold = () => phong(0xe2a010, { specular: 0xffe9a0, shininess: 110, emissive: 0x3d2600 });
const put = (g, geo, m, p = [0, 0, 0], r) => { const o = new T.Mesh(geo, m); o.position.set(...p); if (r) o.rotation.set(...r); g.add(o); return o; }, putFur = (g, geo, shape) => { const o = put(g); o.userData.fur = geo; o.userData.shape = shape; }, box = (...a) => new T.BoxGeometry(...a), ball = (r, n = 12) => new T.SphereGeometry(r, n, Math.round(n * .7)), rod = (a, b, h, n = 24, open = false) => new T.CylinderGeometry(a, b, h, n, 1, open);

/** Pieces of the skin as cloth, that far off it. f(x, y, z) > 0: there is cloth here; its edge is cut clean where that turns 0. */
function pick(list, f, off) {
  const sum = new Map(), at = (pos, i) => [0, 1, 2].map(j => Math.round(pos[i * 3 + j] * 1e5)).join(), P = [], N = []; // hard edges in the skin would tear the cloth apart
  for (const { pos, nor } of list) for (let i = 0; i < pos.length / 3; i++) { const k = at(pos, i); (sum.get(k) || sum.set(k, V()).get(k)).add(V(...nor.subarray(i * 3, i * 3 + 3))); } for (const s of sum.values()) s.normalize();
  const mix = (a, b, t, k) => { const p = a.p.clone().lerp(b.p, t); return { p, n: a.n.clone().lerp(b.n, t).normalize(), k: k ?? f(p.x, p.y, p.z) }; }, cut = (a, b) => a.p.distanceTo(b.p) > .011 && (a.k > 0 !== b.k > 0 || Math.min(Math.abs(a.k), Math.abs(b.k)) < 1.1); // neighbours split the edge they share in the same way, so there are no cracks
  const add = (t, deep) => {
    const m = [0, 1, 2].map(i => (deep && cut(t[i], t[(i + 1) % 3]) ? mix(t[i], t[(i + 1) % 3], .5) : null)), c = m.filter(Boolean).length;
    if (c === 3) return [[t[0], m[0], m[2]], [m[0], t[1], m[1]], [m[2], m[1], t[2]], m].forEach(q => add(q, deep - 1));
    if (c) { const i = c === 1 ? m.findIndex(Boolean) : (m.findIndex(x => !x) + 1) % 3, [A, B, C] = [t[i], t[(i + 1) % 3], t[(i + 2) % 3]], x = m[i], y = m[(i + 1) % 3]; return (c === 1 ? [[A, x, C], [x, B, C]] : [[x, B, y], [A, x, y], [A, y, C]]).forEach(q => add(q, deep - 1)); }
    const L = []; t.forEach((a, i) => { const b = t[(i + 1) % 3]; if (a.k > 0) L.push(a); if (a.k > 0 !== b.k > 0) { const [u, v] = a.k > 0 ? [a, b] : [b, a]; L.push(mix(u, v, u.k / (u.k - v.k), 0)); } }); for (let i = 2; i < L.length; i++) for (const v of [L[0], L[i - 1], L[i]]) { P.push(v.p.x + v.n.x * off, v.p.y + v.n.y * off, v.p.z + v.n.z * off); N.push(v.n.x, v.n.y, v.n.z); }
  };
  for (const { pos, idx } of list) for (let i = 0; i < idx.length; i += 3) add([0, 1, 2].map(j => { const v = idx[i + j], p = V().fromArray(pos, v * 3); return { p, n: sum.get(at(pos, v)), k: f(p.x, p.y, p.z) }; }), 5);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g;
}
/** One petal, leaf or ear: L long, W wide at its widest, open: how far it leans out at the tip, cup: how hollow it is. It grows along +y and its hollow side is +z. */
const leaf = (L, W, open, cup, tint, n = 6, fatAt = .55) => sheet(4, n, (u, v) => { const t = clamp(v), s = u * 2 - 1, w = W * Math.sin(PI * Math.pow(t * .96 + .04, fatAt * 1.25)) + .0004, a = open * t * t; return V(s * w, L * t * Math.cos(a * .6), L * t * Math.sin(a * .6) + cup * w * s * s); }, tint);

/** What each thing is made of. K: { asset, M (the meshes of the body it has to fit), big (Gigamonk's), head, body (their skin) } */
// Stretch the knit over the outside of the head. Copying the eyelids, teeth
// and mouth would cut extra openings in the mask when the jaw moves.
function knit(head) {
  const g = new T.SphereGeometry(1, 36, 24), pos = g.attributes.position, origin = V(0, .485, .015);
  const d = V();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i);
    const r = head.out(origin, d);
    const p = d.multiplyScalar(r || .11).add(origin);
    if (p.z > .08 && p.y < .48) {
      const lip = 1 - (p.x / .101) ** 2 - ((p.y - .422) / .079) ** 2;
      p.z = Math.max(p.z, .104 + lip * .05);
    }
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return { pos: pos.array, nor: g.attributes.normal.array, idx: g.index.array };
}

export const MAKE = {
  shades(g) { const black = phong(0x07070a, { shininess: 150, specular: 0xffffff }); for (const x of [-1, 1]) { put(g, box(.066, .040, .010), black, [x * .041, .500, .138]); put(g, box(.007, .010, .150), black, [x * .113, .507, .062]); put(g, box(.046, .010, .012), black, [x * .092, .512, .134]); } put(g, box(.03, .008, .010), black, [0, .512, .138]); },
  tophat(g) { const felt = phong(0x15151b, { shininess: 25 }), o = [0, .592, 0]; put(g, rod(.158, .158, .012, 32), felt, o); put(g, rod(.108, .098, .17, 32), felt, [0, .682, 0]); put(g, rod(.1015, .1, .032, 32), phong(0xb01220), [0, .615, 0]); g.rotation.z = -.05; },
  durag(g, { M, big }) { const hair = M.Head_shell, back = hair ? -.012 : 0, silk = phong(0x1b3fd0, { specular: 0xaabfff, shininess: 100, side: T.DoubleSide }), f = (x, y, z) => Math.min(Math.max(y - .538, Math.min(.015 - z, y - .47)), big ? .1125 - Math.abs(x) : 1) * 40; put(g, pick((hair ? [hair, M.Head_face] : [M.head_skin, M.face_skin]).map(m => m.geo), f, .007), silk); /* over the hair, if there is any */ put(g, box(big || hair ? .165 : .20, .016, .008), silk, [0, .546, big ? .136 : .128]); for (const s of [-1, 1]) { put(g, box(.034, .19, .005), silk, [s * .026, .405, -.112 + back], [.12, 0, s * .16]); } put(g, ball(.02), silk, [0, .488, -.105 + back]); },
  crown(g) { const m = gold(); m.side = T.DoubleSide; put(g, rod(.118, .106, .046, 32, true), m, [0, .606, 0]); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832, x = Math.sin(a) * .117, z = Math.cos(a) * .117; put(g, new T.ConeGeometry(.026, .062, 4), m, [x, .655, z], [0, a, 0]); put(g, ball(.0085, 10), m, [x, .69, z]); put(g, new T.OctahedronGeometry(.0105), phong([0xd0142c, 0x1450e6, 0x18b050][i % 3], { shininess: 140, specular: 0xffffff }), [x * .97, .606, z * .97]); } },
  skull(g, { asset }) { const m = gold(); for (const n of ['skull', 'skullcap', 'jaw']) { const s = asset.meshes[n].geo, b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(s.pos, 3)); b.setAttribute('normal', new T.BufferAttribute(s.nor, 3)); b.setIndex(new T.BufferAttribute(s.idx, 1)); put(g, b, m); } for (const n of ['eyeL', 'eyeR']) { const c = asset.meshes[n].center; put(g, ball(.0165), phong(0x050200, { specular: 0 }), [c[0], c[1], c[2] + .004]); } g.scale.setScalar(1.12); g.position.set(0, .575 - .43 * 1.12, .012); },

  party(g, { head }) {
    const C = [0xff2f86, 0xffd21c, 0x18bfe8, 0xffffff], H = .20, r = .074; put(g, sheet(48, 10, (u, v) => { const a = u * 2 * PI + v * 2.6, k = r * (1 - v) + .002; return V(Math.sin(a) * k, v * H, Math.cos(a) * k); }, i => C[Math.floor(i / 6) % 4]), cloth(0xffffff, { shininess: 40, specular: 0x555555 }));
    for (let i = 0; i < 90; i++) { const a = i / 90 * 2 * PI, d = V(Math.sin(a), Math.sin(i * 2.4) * .75, Math.cos(a)).normalize(), o = put(g, new T.ConeGeometry(.0032, .023, 3), cloth([0xffd21c, 0xffe98a, 0xff2f86][i % 3], { shininess: 60, specular: 0x777777 })); o.position.set(Math.sin(a) * r, .004, Math.cos(a) * r).addScaledVector(d, .007); o.quaternion.setFromUnitVectors(UP, d); } // tinsel
    put(g, ball(.013), cloth(0xffd21c), [0, H, 0]); for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + .5) / 46, q = Math.sqrt(1 - y * y), a = i * 2.4, d = V(Math.cos(a) * q, y, Math.sin(a) * q), o = put(g, new T.ConeGeometry(.0042, .026, 4), cloth([0xffd21c, 0xff2f86, 0xffffff][i % 3])); o.position.copy(d).multiplyScalar(.018).add(V(0, H, 0)); o.quaternion.setFromUnitVectors(UP, d); } // pompom
    for (const o of g.children) o.applyMatrix4(new T.Matrix4().compose(V(.018, .598, .012), new T.Quaternion().setFromEuler(new T.Euler(.05, 0, -.14)), V(1, 1, 1)));
    const o = V(0, .49, .050), L = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI, d = V(Math.sin(a), Math.cos(a), 0); L.push(o.clone().addScaledVector(d, head.out(o, d) + .0025)); } put(g, cord(L, .0021, true, 90), cloth(0xf4f4f4)); // the elastic under the chin
  },
  band(g, { head }) { const w = 0xf5f1e8, r = 0xd3131b, b = 0x1a4fd0, ax = V(0, 1, -.13).normalize(); put(g, hoop(head, V(0, .574, .018), ax, .0175, [w, r, r, w, b, b, w], { fat: .0075, lift: .001, n: 72 }), cloth()); },
  tie(g, { M, body, big }) {
    const L = Object.values(M).filter(m => m.part === 'Body' && m.fur), top = .338, tip = big ? .015 : .040, Z = []; for (let i = 0; i <= 32; i++) { const y = top + .02 - i * .011, z = Math.max(...[-.028, -.014, 0, .014, .028].map(x => front(L, x * smooth(top, .2, y), y))); Z.push(Math.max(z, i ? Z[i - 1] - .0035 : z)); } // it hangs from where the chest sticks out the most
    const zAt = y => { const k = clamp((top + .02 - y) / .011, 0, 31.99), i = Math.floor(k); return Z[i] + (Z[i + 1] - Z[i]) * (k - i); }, wide = y => Math.max(0, Math.min(.0145 + .021 * smooth(top, tip + .05, y), (y - tip) * .95)), rows = [], edge = [top];
    for (let k = 0; edge.at(-1) > tip - .02; k++) { const [h, c] = [[.021, 0xb5121e], [.004, 0xf0c040], [.010, 0x14235c], [.004, 0xf0c040]][k % 4]; edge.push(edge.at(-1) - h); rows.push(c); } const n = rows.length, tilt = .55;
    put(g, sheet(6, n, (u, v) => { const k = clamp((1 - v) * n, 0, n - .0001), i = Math.floor(k), y0 = edge[i] + (edge[i + 1] - edge[i]) * k + (edge[i] - edge[i + 1]) * i, s = u * 2 - 1; let y = y0, x = 0; for (let m = 0; m < 5; m++) { x = s * wide(y); y = y0 + tilt * x; } return V(x, y, zAt(y) + .0045 + .0045 * (1 - s * s)); }, (i, j) => rows[n - 1 - j]), cloth(0xffffff, { shininess: 45, specular: 0x5a4a4a }));
    put(g, rod(.0215, .0125, .030, 8), cloth(0xc4141f, { shininess: 45, specular: 0x5a4a4a }), [0, top + .006, zAt(top) + .008]).scale.z = .62; if (big) put(g, hoop(body, V(0, .376, -.006), V(0, 1, -.42).normalize(), .0085, [0xb5121e], { fat: .004, lift: .003, n: 64, blur: 6 }), cloth()); else put(g, cord([[0, .345, .121], [.050, .350, .114], [.088, .360, .070], [.101, .376, .012], [.081, .392, -.040], [.042, .398, -.068], [0, .399, -.075], [-.042, .398, -.068], [-.081, .392, -.040], [-.101, .376, .012], [-.088, .360, .070], [-.050, .350, .114]].map(p => V(...p)), .0062, true, 60), cloth(0xb5121e));
  },
  bandana(g, { head }) {
    const A = 2.62, top = a => .4835 - .012 * smooth(.2, 0, Math.abs(a)) + .004 * Math.abs(a), low = a => .330 + .098 * Math.pow(Math.min(1, Math.abs(a) / 1.45), 1.15) + .034 * smooth(1.45, A, Math.abs(a)), n = 60, m = 13, R = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n * 2 - 1) * A; return Array.from({ length: m + 1 }, (_, j) => { const y = clamp(low(a) + (top(a) - low(a)) * j / m, .366, .6); return head.out(V(0, y, .02), V(Math.sin(a), 0, Math.cos(a))); }); });
    for (const r of R) for (let j = m - 1; j >= 0; j--) r[j] = Math.max(r[j], r[j + 1] - .0016); /* it hangs down from the nose and the cheeks */ const S = R.map((r, i) => r.map((x, j) => (x * 2 + (R[i - 1] || r)[j] + (R[i + 1] || r)[j]) / 4));
    const far = (u, v) => { const x = clamp(u) * n, y = clamp(v) * m, i = Math.min(n - 1, Math.floor(x)), j = Math.min(m - 1, Math.floor(y)), f = x - i, h = y - j; return (S[i][j] * (1 - f) + S[i + 1][j] * f) * (1 - h) + (S[i][j + 1] * (1 - f) + S[i + 1][j + 1] * f) * h; };
    const at = (u, v, up = 0) => { const a = (u * 2 - 1) * A, y = low(a) + (top(a) - low(a)) * v, r = far(u, v) + .0065 + up + .0035 * Math.sin(a * 9 + v * 2) * (1 - v) * (1 - v) + .004 * Math.sin(v * PI * 2.5 + a * 2) * (1 - v) * .5; return V(Math.sin(a) * r, y, .02 + Math.cos(a) * r); };
    put(g, sheet(n, m, at, (i, j) => (j === 1 ? 0xf6efe6 : 0xb80f1c)), cloth());
    for (let j = 0; j < 6; j++) for (let i = 0; i < 15; i++) { const u = .5 + ((i + (j % 2) * .5) - 7) * .046, v = .22 + j * .135, a = (u * 2 - 1) * A; if (Math.abs(a) > 1.75) continue; const p = at(u, v, .0008), q = at(u + .004, v, .0008), w = at(u, v + .02, .0008), z = q.sub(p).cross(w.sub(p)).normalize(), o = put(g, new T.CircleGeometry(j % 2 ? .0032 : .0052, j % 2 ? 6 : 4), cloth(0xf6efe6)); o.position.copy(p); o.quaternion.setFromUnitVectors(V(0, 0, 1), z); }
    const back = at(0, .5).add(at(1, .5)).multiplyScalar(.5), z = back.z; for (const s of [-1, 1]) { put(g, sheet(10, 2, (u, v) => { const e = at(s < 0 ? 0 : 1, v), k = clamp(u); return s < 0 ? V(e.x * (1 - k), e.y + (back.y - e.y) * k, e.z + (z - .012 - e.z) * k) : V(e.x * k, e.y + (back.y - e.y) * (1 - k), e.z + (z - .012 - e.z) * (1 - k)); }, () => 0xb80f1c), cloth()); const t = leaf(.105, .019, -.5, .3, (i, j) => (j === 6 ? 0xf6efe6 : 0xb80f1c), 8, .75), o = put(g, t, cloth()); o.position.set(s * .008, back.y - .004, z - .018); o.rotation.set(0, 0, PI + s * .34); }
    put(g, ball(.0155), cloth(0xa50d18), [0, back.y, z - .017]).scale.set(1.15, .8, .8);
  },
  bunny(g, { head, big }) {
    const white = 0xf7f4f2, pink = 0xff9fb6, o = V(0, .47, .004), L = []; for (let i = 0; i <= 24; i++) { const a = (i / 24 * 2 - 1) * 1.22, d = V(Math.sin(a), Math.cos(a), 0); L.push(o.clone().addScaledVector(d, head.out(o, d) + .004)); } put(g, cord(L, .0062), cloth(0xffc4d2, { shininess: 50, specular: 0x555555 }));
    for (const s of [-1, 1]) {
      const bend = s > 0 ? 1 : 0, foot = L[12 + s * 4], H = .245, W = .036, mid = t => { const k = clamp((t - .5) / .5), a = bend * k * 1.9; return { p: bend && t > .5 ? V(.028 * k * k, H * (.5 + .5 * Math.sin(a) / 1.9), H * .5 * (1 - Math.cos(a)) / 1.9) : V(0, H * t, 0), f: V(0, Math.sin(a), Math.cos(a)).multiplyScalar(-1).negate(), a }; };
      const wide = t => W * Math.pow(Math.sin(PI * Math.pow(clamp(t) * .93 + .07, .8)), .8) + .001, at = (u, t, k, up) => { const m = mid(clamp(t)), a = u * 2 * PI, w = wide(t) * k, side = V(1, 0, 0), front = V(0, -Math.sin(m.a), Math.cos(m.a)); return m.p.clone().addScaledVector(side, Math.sin(a) * w).addScaledVector(front, Math.cos(a) * w * (Math.cos(a) > 0 ? .12 : .42) + up); };
      const ear = new T.Group(); put(ear, sheet(18, 18, (u, v) => at(u, v, 1, 0), () => white), cloth()); put(ear, sheet(6, 16, (u, v) => { const m = mid(.06 + clamp(v) * .86), x = u * 2 - 1, t = .06 + clamp(v) * .86, w = wide(t) * .62 * Math.pow(Math.sin(PI * clamp(v * .96 + .02)), .5); return m.p.clone().add(V(x * w, 0, 0)).addScaledVector(V(0, -Math.sin(m.a), Math.cos(m.a)), wide(t) * .125 * Math.sqrt(1 - x * x * .38) + .0012); }, () => pink), cloth());
      ear.position.copy(foot).add(V(0, -.006, 0)); ear.rotation.set(-.04, 0, -s * .20); g.add(ear);
    } if (big) g.position.z = .004;
  },
  skimask(g, { M, big, head }) { // one opening for both eyes
    const y0 = big ? .511 : M.face_skin.geo.morphs ? .49 : .519, w = big ? .088 : .090, h = big ? .027 : .038, r = h * .92, hole = (x, y) => (Math.hypot(Math.max(0, Math.abs(x) - (w - r)), Math.max(0, Math.abs(y - y0) - (h - r))) - r) * 45, f = (x, y, z) => (z < .02 ? 9 : hole(x, y)), L = Object.values(M).filter(m => m.part === 'Head' && m.fur), P = [], wool = 0x24242b, rib = 0x33333d;
    put(g, pick(M.face_skin.geo.morphs ? [knit(head)] : [M.head_skin.geo, M.face_skin.geo], f, .0046), cloth(wool, { specular: 0x2a2a30, shininess: 14 }));
    for (let i = 0; i < 44; i++) { const a = i / 44 * 2 * PI, c = Math.cos(a), s = Math.sin(a), k = .5, x = Math.sign(c) * (w - r) * Math.min(1, Math.abs(c) / k) + c * (r + .001), y = y0 + Math.sign(s) * (h - r) + s * (r + .001); P.push(V(x, y, front(L, x, y) + .0052)); } put(g, cord(P, .0052, true, 110), cloth(rib, { specular: 0x2a2a30, shininess: 14 }));
    const s = new Skin(L, x => Math.abs(x) > .121); for (let i = 0; i < 4; i++) put(g, hoop(s, V(0, (big ? .384 : .378) + i * .0085, .02), UP, .0042, [i % 2 ? wool : rib], { fat: .0034, lift: .0042, n: 56 }), cloth(0xffffff, { specular: 0x2a2a30, shininess: 14 })); // the hem
  },
  miner(g, { head, big }) {
    const Y = .566, X = .116, Z = .118, H = .112, cz = big ? .012 : .010, yellow = 0xf5b400, hard = phong(0xffffff, { shininess: 80, specular: 0x6a6a5a, side: T.DoubleSide }), dome = (a, t, up = 0) => { const k = Math.sin(t), h = Math.cos(t); return V(Math.sin(a) * (X + up) * Math.pow(k, .82), Y + (H + up) * Math.pow(Math.max(0, h), .92), cz + Math.cos(a) * (Z + up) * Math.pow(k, .82)); };
    put(g, sheet(48, 14, (u, v) => dome(u * 2 * PI, (1 - clamp(v)) * PI / 2), (i, j) => (j < 1 ? 0xd99a00 : yellow)), hard);
    put(g, sheet(48, 3, (u, v) => { const a = u * 2 * PI, c = Math.cos(a), out = .012 + .030 * Math.pow(Math.max(0, c), 3) + .006 * Math.max(0, -c), k = 1 - clamp(v); return V(Math.sin(a) * (X + out * k), Y + .003 - .012 * k * k - .008 * k * Math.max(0, c), cz + c * (Z + out * k)); }, () => yellow), hard); // the brim
    for (const x of [-.034, 0, .034]) { const L = []; for (let i = 0; i <= 16; i++) { const t = (i / 16 * 2 - 1) * 1.28, p = dome(t < 0 ? PI : 0, Math.abs(t)); p.x = x; p.y -= Math.abs(x) * .16; L.push(p); } put(g, cord(L, .0068, false, 32), phong(0xffc21c, { shininess: 80, specular: 0x6a6a5a, side: T.DoubleSide })); } // ridges
    const at = [0, Y + .047, cz + Z + .004], iron = steel(0x5a606a); put(g, box(.062, .046, .014), cloth(0x26262b), [0, at[1], at[2] - .006]); put(g, rod(.027, .024, .026), iron, [0, at[1], at[2] + .010], [PI / 2, 0, 0]); put(g, new T.TorusGeometry(.0255, .0036, 8, 28), iron, [0, at[1], at[2] + .023]);
    const lens = put(g, new T.SphereGeometry(.0245, 20, 8, 0, 2 * PI, 0, 1.0), new T.MeshBasicMaterial({ color: 0xfff3b8, toneMapped: false }), [0, at[1], at[2] + .0095], [PI / 2, 0, 0]); lens.scale.set(1.12, .72, 1.12); lens.userData.glow = true;
    const L = []; for (let i = 0; i <= 14; i++) { const a = .30 + i / 14 * 2.6; L.push(dome(-a, PI / 2 - .20 - .10 * Math.sin(i / 14 * PI), .004)); } put(g, cord(L, .0034, false, 40), cloth(0x17171b)); put(g, box(.036, .048, .020), cloth(0x17171b), [-.030, Y + .040, cz - Z - .001], [.18, .25, 0]); // wire and battery
    const o = V(0, .47, .046), S = []; for (let i = 0; i <= 30; i++) { const a = 1.12 + i / 30 * (2 * PI - 2.24), d = V(Math.sin(a), Math.cos(a), 0); S.push(o.clone().addScaledVector(d, head.out(o, d) + .003)); } put(g, cord(S, .0032, false, 70), cloth(0x2a2118));
  },
  gigahelm(g, { asset, big }) { // his whole head as a shiny helmet, with a steel collar and bolts
    const G = asset.shapes?.[GIGA]; if (!G) return; const H = HELMET(big), k = H.k, o = new T.Group(), shell = ({ pos, nor, ...m }) => { const sum = new Map(), key = i => [0, 1, 2].map(j => Math.round(pos[i * 3 + j] * 1e4)).join(), old = pos; nor = nor.slice(); for (let i = 0; i < old.length / 3; i++) { const k = key(i); (sum.get(k) || sum.set(k, V()).get(k)).add(V().fromArray(nor, i * 3)); } for (let i = 0; i < old.length / 3; i++) sum.get(key(i)).clone().normalize().toArray(nor, i * 3); pos = pos.slice(); if (!big) for (let i = 0; i < pos.length; i += 3) { const x = Math.abs(pos[i]); if (x > .1095 && pos[i + 1] > .44) { const e = smooth(.1095, .118, x); pos[i + 1] = .5 + (pos[i + 1] - .5) * (1 + .10 * e); pos[i + 2] = pos[i + 2] * (1 + .5 * e) + .016 * e; } } return { ...m, pos, nor }; };
    for (const n of ['head_skin', 'face_skin']) putFur(o, shell(G[n].geo), 'giga'); o.scale.setScalar(k); o.position.set(0, H.y, H.z); g.add(o);
    const s = new Skin(Object.values(G).filter(m => m.part === 'Head' && m.fur), x => Math.abs(x) > .121), at = V(0, .377, .03); put(o, hoop(s, at, UP, .0105, [0x7d858f], { fat: .007, lift: .004, n: 48 }), steel(0xffffff)); for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI, d = V(Math.sin(a), 0, Math.cos(a)); put(o, ball(.0058, 8), steel(0xd0d6de)).position.copy(at).addScaledVector(d, s.out(at, d) + .0118); }
  },

  // ---- to hold
  fork(g) {
    const s = new T.Shape([[-.0055, -.118], [.0055, -.118], [.0085, -.108], [.0062, -.060], [.0046, -.010], [.0056, .024], [.0120, .036], [.0205, .050], [.0225, .066], [.0205, .136], [.0180, .139], [.0158, .136], [.0150, .078], [.0128, .074], [.0106, .078], [.0098, .136], [.0074, .139], [.0050, .136], [.0042, .078], [0, .074], [-.0042, .078], [-.0050, .136], [-.0074, .139], [-.0098, .136], [-.0106, .078], [-.0128, .074], [-.0150, .078], [-.0158, .136], [-.0180, .139], [-.0205, .136], [-.0225, .066], [-.0205, .050], [-.0120, .036], [-.0056, .024], [-.0046, -.010], [-.0062, -.060], [-.0085, -.108]].map(p => new T.Vector2(p[0] * 1.15, p[1] * 1.1)));
    const f = fat(s, .0030, .0011).translate(0, 0, -.0015), P = f.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setZ(i, P.getZ(i) - .016 * smooth(.01, .06, y) + .20 * Math.max(0, y - .055) ** 1.45 + .012 * smooth(-.02, -.13, y)); } f.computeVertexNormals(); put(g, f, steel(0xb4bcc6));
  },
  rose(g) {
    const green = 0x2f7a2a, dark = 0x1f5a20, mid = y => V(.010 * Math.sin((y + .13) * 11), y, .006 * Math.sin((y + .10) * 9)), L = []; for (let i = 0; i <= 10; i++) L.push(mid(-.135 + i * .0225)); put(g, cord(L, .0040, false, 24), cloth(green));
    for (const [y, a] of [[-.095, 1], [-.055, 3.4], [.030, 5.2], [.052, 2.2], [-.115, 4.6]]) { const o = put(g, new T.ConeGeometry(.0024, .011, 5), cloth(dark)); o.position.copy(mid(y)).add(V(Math.sin(a) * .007, .001, Math.cos(a) * .007)); o.quaternion.setFromUnitVectors(UP, V(Math.sin(a), .35, Math.cos(a)).normalize()); }
    for (const [y, a, l] of [[-.070, .8, .062], [.038, 3.9, .056], [.012, 1.9, .046]]) { const o = put(g, leaf(l, .017, .8, .5, (i, j) => (i === 1 || i === 2 ? 0x3f9a36 : green), 6, .7), cloth()); o.position.copy(mid(y)); o.quaternion.setFromUnitVectors(UP, V(Math.sin(a), .75, Math.cos(a)).normalize()); }
    const top = mid(.090); for (let i = 0; i < 17; i++) { const k = i / 16, a = i * 2.39996, r = .0035 + .0175 * k, len = .030 + .019 * Math.sqrt(k), o = put(g, leaf(len, .010 + .0145 * k, .25 + 1.15 * k * k, .55 - .25 * k, (x, j) => new T.Color(0x6e0010).lerp(new T.Color(0xe3122c), .25 + .75 * (j / 6) * (.55 + .45 * k)), 6, .62), cloth()); o.position.copy(top).add(V(Math.sin(a) * r * .55, .004 - k * .004, Math.cos(a) * r * .55)); o.rotation.set(0, a + PI, 0); o.rotateX(-(.06 + .52 * k)); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI, o = put(g, leaf(.030, .0065, -.9, .3, () => green, 5, .8), cloth()); o.position.copy(top).add(V(0, .001, 0)); o.rotation.set(0, a, 0); o.rotateX(.95); } put(g, ball(.0085), cloth(green), top.clone().add(V(0, -.001, 0)).toArray());
  },
  wrench(g) {
    const m = steel(0x9aa3ae), s = poly([[-.0095, -.075], [-.0075, 0], [-.0095, .075], [.0095, .075], [.0075, 0], [.0095, -.075]]); put(g, fat(s, .0085, .0020).translate(0, 0, -.00425), m); put(g, fat(poly([[-.0045, -.060], [.0045, -.060], [.0032, 0], [.0045, .060], [-.0045, .060], [-.0032, 0]]), .0095, 0).translate(0, 0, -.00475), steel(0x7d8590));
    const jaw = new T.Shape(), R = .031, t0 = PI / 2 - .26 - .44, t1 = t0 + .88; jaw.absarc(0, 0, R, t1, t0 + 2 * PI, false); const d = V(Math.cos(PI / 2 - .26), Math.sin(PI / 2 - .26)), e = V(-d.y, d.x); for (const [a, b] of [[-.0128, R * .86], [-.0128, .000], [-.0070, -.0080], [.0070, -.0080], [.0128, .000], [.0128, R * .86]]) jaw.lineTo(d.x * b + e.x * a, d.y * b + e.y * a); put(g, fat(jaw, .0140, .0022).translate(0, 0, -.0070), m, [0, .098, 0]);
    const ring = new T.Shape(); ring.absarc(0, 0, .0235, 0, 2 * PI); const hole = new T.Path(); for (let i = 0; i <= 12; i++) { const a = i / 12 * 2 * PI, r = i % 2 ? .0122 : .0146; hole[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ring.holes.push(hole); put(g, fat(ring, .0130, .0020).translate(0, 0, -.0065), m, [0, -.092, 0]);
  },
  toygun(g) {
    const green = phong(0x1fae4a, { shininess: 90 }), yellow = phong(0xffc81c, { shininess: 90 }), orange = phong(0xff6a00, { shininess: 90 }), blue = phong(0x2468e8, { shininess: 90 }), z = [PI / 2, 0, 0];
    put(g, plate([[-.128, .080], [-.128, .040], [-.066, .034], [-.054, .008], [.010, .008], [.030, .036], [.038, .058], [.030, .082]], .0165, .004), green); put(g, plate([[-.047, .016], [-.036, -.074], [-.028, -.084], [.012, -.084], [.018, -.074], [.008, -.030], [.004, .016]], .0175, .005), yellow); put(g, plate([[-.100, .030], [-.104, -.006], [-.092, -.018], [-.044, -.016], [-.046, .018]], .0055, .0015, [[-.092, .026], [-.095, -.004], [-.088, -.010], [-.052, -.008], [-.054, .018]]), green);
    put(g, plate([[-.070, .018], [-.077, -.002], [-.069, -.004], [-.060, .018]], .0045, .0012), orange); put(g, rod(.0205, .0205, .030), orange, [0, .061, -.142], z); put(g, rod(.0235, .0235, .008), orange, [0, .061, -.156], z); put(g, rod(.0130, .0130, .001), phong(0x120600), [0, .061, -.1603], z); put(g, plate([[-.112, .079], [-.108, .090], [-.096, .090], [-.092, .079]], .003, .001), orange); put(g, plate([[.012, .079], [.016, .092], [.028, .092], [.030, .079]], .006, .001), orange);
    for (const s of [-1, 1]) { const st = new T.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i / 10 * 2 * PI, r = i % 2 ? .0058 : .0135; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } put(g, new T.ShapeGeometry(st), yellow, [s * .0169, .059, -.006], [0, s * PI / 2, 0]); for (let i = 0; i < 3; i++) put(g, plate([[-.114 + i * .017, .074], [-.110 + i * .017, .048], [-.103 + i * .017, .048], [-.107 + i * .017, .074]], .0008, 0), blue, [s * .0168, 0, 0]); for (let i = 0; i < 4; i++) put(g, rod(.0022, .0022, .001, 8), orange, [s * .0177, -.014 - i * .016, -.018 + i * .0025], [0, 0, PI / 2]); }
  },
  monk(g, { asset }) { plush(g, asset.meshes, 0); },
  duck(g) { // a rubber duck. It looks where a gun would point
    const yellow = phong(0xffd21c, { shininess: 90, emissive: 0x2a1c00 }), orange = phong(0xff7a10, { shininess: 90 }), black = phong(0x0b0b0e, { shininess: 130, specular: 0xffffff });
    const body = new T.SphereGeometry(1, 26, 18), P = body.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), t = smooth(.25, 1, z); P.setXYZ(i, x * .040 * (1 - .45 * t), Math.max(-.74, y) * .034 + .030 * t * t, z * .054); } body.computeVertexNormals(); put(g, body, yellow, [0, -.006, .004]);
    put(g, ball(.0285, 22), yellow, [0, .046, -.022]); const beak = put(g, ball(1, 14), orange, [0, .042, -.052]); beak.scale.set(.0150, .0052, .0140); const low = put(g, ball(1, 12), orange, [0, .0365, -.049]); low.scale.set(.0115, .0036, .0110);
    for (const s of [-1, 1]) { put(g, ball(.0052, 10), black, [s * .0165, .053, -.0425]); put(g, ball(.0016, 6), phong(0xffffff), [s * .0172, .0552, -.0470]); const w = put(g, ball(1, 14), yellow, [s * .036, .000, .010], [.25, 0, s * .18]); w.scale.set(.0075, .0175, .0290); }
  },
  flashlight(g) { // an army one with a bent neck: you hold it like a handle, and it shines ahead
    const green = phong(0x56643a, { shininess: 30 }), dark = phong(0x2a3220, { shininess: 30 }), iron = steel(0xb8c0c8), z = [PI / 2, 0, 0];
    put(g, rod(.0165, .0165, .118, 28), green, [0, -.014, 0]); put(g, rod(.0185, .0185, .020, 28), dark, [0, -.078, 0]); for (let i = 0; i < 4; i++) put(g, rod(.0176, .0176, .0035, 28), dark, [0, -.050 + i * .011, 0]); put(g, ball(.0185, 18), green, [0, .050, 0]); put(g, rod(.0185, .0200, .030, 28), green, [0, .050, -.014], z); put(g, rod(.0265, .0200, .018, 32), green, [0, .050, -.036], [-PI / 2, 0, 0]);
    put(g, new T.TorusGeometry(.0250, .0032, 10, 36), dark, [0, .050, -.0455]); put(g, rod(.0235, .0235, .002, 32), iron, [0, .050, -.0445], z); put(g, box(.010, .018, .006), phong(0xd3261b), [0, .018, .0175]); put(g, box(.004, .070, .0045), iron, [.0185, -.010, 0]);
    const lens = put(g, new T.SphereGeometry(.0225, 24, 8, 0, 2 * PI, 0, .9), new T.MeshBasicMaterial({ color: 0xfff6cf, toneMapped: false }), [0, .050, -.0330], [-PI / 2, 0, 0]); lens.userData.glow = true;
  },
  walkie(g) { // the front looks at whoever holds it
    const shell = phong(0x25272c), grey = phong(0x54585f), orange = phong(0xff6a10), lcd = phong(0xb4e69c);
    put(g, plate([[-.0130, -.062], [-.0130, .046], [-.0090, .052], [.0110, .052], [.0140, .046], [.0140, -.058], [.0100, -.062]], .0270, .004), shell); put(g, rod(.0052, .0062, .016, 16), grey, [.0165, .058, -.002]); put(g, rod(.0030, .0042, .085, 14), shell, [.0165, .106, -.002]); put(g, ball(.0042, 10), orange, [.0165, .149, -.002]); put(g, rod(.0068, .0068, .010, 18), grey, [-.0120, .057, -.002]); put(g, box(.0016, .004, .0016), orange, [-.0120, .0625, -.0070]);
    put(g, box(.036, .019, .0016), grey, [0, .034, .0143]); put(g, box(.031, .0145, .0020), lcd, [0, .034, .0146]); for (let i = 0; i < 7; i++) put(g, box(.034, .0022, .0018), phong(0x0c0d10), [0, .012 - i * .0052, .0142]); for (let i = 0; i < 6; i++) put(g, ball(.0034, 8), grey, [-.011 + i % 3 * .011, -.036 - Math.floor(i / 3) * .010, .0140]);
    put(g, box(.0055, .034, .013), orange, [-.0285, .018, .001]); const led = put(g, ball(.0026, 10), new T.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false }), [.020, .0475, .0142]); led.userData.glow = true;
  },
  arm(g, { asset }) { // somebody's arm, held by what is left of its shoulder
    const k = .60, M = asset.meshes, L = jointsFor(0), at = n => V(...L.find(j => j.name === n).anchor), sh = at('shoulderL'), el = at('elbowL'), o = new T.Group(), up = el.clone().sub(sh).normalize(), q = new T.Quaternion().setFromUnitVectors(up, V(0, 1, 0)), raw = phong(0x8c0d12, { shininess: 90, specular: 0xffb0a0 }), bone = phong(0xe9dcc0, { shininess: 60 });
    for (const m of Object.values(M)) if (m.fur && /^(UpperArm|Forearm|Hand)L$/.test(m.part)) { const pos = m.geo.pos.slice(), p = V(); if (m.part === 'UpperArmL') for (let i = 0; i < pos.length; i += 3) { const d = p.fromArray(pos, i).sub(sh).dot(up); if (d < .012) p.addScaledVector(up, .012 - d); p.add(sh).toArray(pos, i); } putFur(o, { ...m.geo, pos }, 0); } // torn off flat
    const stump = put(o, ball(.050, 16), raw); stump.position.copy(sh).addScaledVector(up, .010); stump.scale.set(1, .30, 1); stump.quaternion.setFromUnitVectors(V(0, 1, 0), up); const b = put(o, rod(.0125, .0145, .070, 12), bone); b.position.copy(sh).addScaledVector(up, -.030); b.quaternion.copy(stump.quaternion); const e = put(o, ball(.0185, 10), bone); e.position.copy(sh).addScaledVector(up, -.064);
    for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .018 + .004 * (i % 4), d = put(o, new T.ConeGeometry(.0075, .030 + .010 * (i % 3), 6), raw), side = V(Math.cos(a) * r, -.012, Math.sin(a) * r).applyQuaternion(stump.quaternion); d.position.copy(sh).add(side); d.quaternion.setFromUnitVectors(V(0, 1, 0), up.clone().negate()); }
    o.scale.setScalar(k); o.quaternion.copy(q); o.position.copy(sh.clone().lerp(el, .42).applyQuaternion(q).multiplyScalar(-k)); const t = new T.Group(); t.add(o); t.rotation.y = -PI / 2; g.add(t);
  },
  propeller(g, { big }) { // a beanie in four colours. What turns on top of it: see spin in showOutfit()
    const Y = .556, X = .117, Z = .119, H = .106, cz = big ? .012 : .010, C = [0xe8222a, 0x1f6fe0, 0xffcf1c, 0x22b04c], dome = (a, t) => { const k = Math.sin(t); return V(Math.sin(a) * X * Math.pow(k, .82), Y + H * Math.pow(Math.max(0, Math.cos(t)), .92), cz + Math.cos(a) * Z * Math.pow(k, .82)); };
    C.forEach((c, n) => put(g, sheet(12, 14, (u, v) => dome((n + u) * PI / 2, (1 - clamp(v)) * PI / 2), () => c), cloth())); const rim = []; for (let i = 0; i < 48; i++) { const p = dome(i / 48 * 2 * PI, PI / 2); rim.push(p.add(V(0, .004, 0))); } put(g, cord(rim, .0068, true, 90), cloth(0xe8222a)); for (let n = 0; n < 4; n++) { const L = []; for (let i = 0; i <= 12; i++) L.push(dome(n * PI / 2, .12 + i / 12 * 1.42).add(V(0, .0012, 0))); put(g, cord(L, .0019, false, 26), cloth(0xfff4dc)); }
    const top = Y + H; put(g, ball(.0125, 14), cloth(0xffcf1c), [0, top, cz]); put(g, rod(.0030, .0036, .036, 12), steel(0xc2c9d1), [0, top + .020, cz]); const spin = (geo, m, p, r) => { const o = put(g, geo, m, p, r); o.userData.spin = [0, cz]; };
    spin(ball(.0078, 12), phong(0xe8222a), [0, top + .038, cz]); for (const s of [-1, 1]) { const b = sheet(8, 5, (u, v) => { const x = clamp(u), w = .0165 * Math.pow(Math.sin(PI * (.12 + .80 * x)), .6), y = (v - .5) * 2 * w; return V(s * (.004 + x * .078), .0016 * Math.sin(x * 3) + y * .42 * s, y); }); spin(b, phong(s > 0 ? 0xffcf1c : 0x1f6fe0, { shininess: 90, side: T.DoubleSide }), [0, top + .038, cz]); }
  },
  gigaplush(g, { asset }) { const G = asset.shapes?.[GIGA]; if (G) plush(g, G, GIGA); },
};

/** A little one of cloth: the body itself, made small and round, with button eyes, seams and a label. */
function plush(g, M, shape) {
  const k = .235, big = shape === GIGA, o = new T.Group(), L = Object.values(M).filter(m => m.fur && !/_inner$/.test(m.name)), S = new T.Group(); g.add(o);
  for (const m of L) putFur(S, squeeze(m, big), shape); o.add(S);
  o.scale.setScalar(k); o.position.set(0, -.16 * k, 0); const E = big ? [.050, .513] : [.046, .520], h = headUp(V(E[0], E[1], front(Object.values(M).filter(m => m.part === 'Head' && m.fur), E[0], E[1]) + .004), 'Head');
  for (const s of [-1, 1]) { const b = put(o, rod(.036, .036, .014, 18), phong(0x0b0b0e, { shininess: 120, specular: 0xffffff }), [s * h.x, h.y, h.z], [PI / 2, 0, 0]); b.scale.y = 1; for (const a of [-1, 1]) put(o, box(.022, .003, .003), cloth(0xe8e0d0), [s * h.x, h.y, h.z + .0085], [0, 0, a * PI / 4]); }
  const T0 = Object.values(M).filter(m => m.part === 'Body' && m.fur); for (let i = 0; i < 9; i++) { const y = .05 + i * .033, z = front(T0, 0, y); if (z > -1) put(o, box(.022, .0045, .004), cloth(0x26202e), [0, y, z + .003], [0, 0, .35]); }
  const w = box(.052, .036, .003); put(o, w, cloth(0xf6f2ea), [(big ? .222 : .165), .075, 0], [0, PI / 2 + .2, 0]); put(o, box(.03, .012, .0036), cloth(0xd3131b), [(big ? .222 : .165), .075, 0], [0, PI / 2 + .2, 0]);
}
/** A toy has a big head and short arms. */
const headUp = (p, part) => (part === 'Head' ? p.sub(V(0, .37, 0)).multiplyScalar(1.34).add(V(0, .355, 0)) : part === 'Body' ? p : (() => { const s = V(Math.sign(p.x) * .155, .29, 0); return p.sub(s).multiplyScalar(.74).add(s); })());
export { headUp, squeeze, coarse };
function squeeze(m, big) { const g = m.geo, out = { ...g, pos: new Float32Array(g.pos.length) }; for (let i = 0; i < g.pos.length; i += 3) out.pos.set(headUp(V().fromArray(g.pos, i), m.part).toArray(), i); return out; }

// ---- from shapes to something that is quick to draw
/** Fewer triangles for something small: points close together become one. */
function coarse(g, size) {
  const n = g.pos.length / 3, spot = new Map(), at = new Map(), key = [], pos = [], nor = [], uv = [], col = [], to = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = key[i] = [0, 1, 2].map(j => Math.round(g.pos[i * 3 + j] / size)).join(), s = spot.get(k) || spot.set(k, { p: V(), n: 0 }).get(k); s.p.add(V().fromArray(g.pos, i * 3)); s.n++; }
  for (let i = 0; i < n; i++) { const k = key[i] + '|' + Math.round(g.uv[i * 2] * 9) + ',' + Math.round(g.uv[i * 2 + 1] * 9) + '|' + [0, 1, 2].map(j => Math.round(g.nor[i * 3 + j] * .8)); if (!at.has(k)) { at.set(k, at.size); const s = spot.get(key[i]); pos.push(...s.p.clone().divideScalar(s.n).toArray()); nor.push(...g.nor.subarray(i * 3, i * 3 + 3)); uv.push(...g.uv.subarray(i * 2, i * 2 + 2)); col.push(...g.col.subarray(i * 4, i * 4 + 4)); } to[i] = at.get(k); }
  const idx = []; for (let i = 0; i < g.idx.length; i += 3) { const [a, b, c] = [g.idx[i], g.idx[i + 1], g.idx[i + 2]]; if (key[a] !== key[b] && key[b] !== key[c] && key[a] !== key[c]) idx.push(to[a], to[b], to[c]); }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), col: Uint8Array.from(col), idx: Uint32Array.from(idx) };
}
let plastic = null; const looks = new Map(), look = m => { const k = [m.shininess, m.specular?.getHex(), m.emissive?.getHex(), m.side].join(); if (!looks.has(k)) { const c = m.clone(); c.color.set(0xffffff); c.vertexColors = true; looks.set(k, c); } return looks.get(k); };
/** What shines alike becomes one mesh: twenty players may wear the same hat, and every mesh has to be drawn one by one. Gives [geometry, material, glows]. */
function melt(g) {
  g.updateMatrixWorld(true); const same = new Map(), out = [], fur = [], turns = []; g.traverse(o => {
    if (!o.isMesh) return; if (o.userData.fur) { const s = o.userData.fur, n = new T.Matrix3().getNormalMatrix(o.matrixWorld), pos = s.pos.slice(), nor = s.nor.slice(), p = V(); for (let i = 0; i < pos.length; i += 3) { p.fromArray(pos, i).applyMatrix4(o.matrixWorld).toArray(pos, i); p.fromArray(nor, i).applyMatrix3(n).normalize().toArray(nor, i); } fur.push({ ...s, pos, nor }); fur.shape = o.userData.shape; return; }
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); if (o.userData.spin) { const [x, z] = turns.at = o.userData.spin; turns.push([geo.translate(-x, 0, -z), o.material.color]); return; } if (o.userData.glow) { out.push([geo, o.material, true]); return; } const m = look(o.material); if (!same.has(m)) same.set(m, []); same.get(m).push([geo, o.material.color]);
  }); if (turns.length) out.push([bake(turns), look(phong(0xffffff, { side: T.DoubleSide })), false, turns.at]); for (const [m, L] of same) out.push([bake(L), m, false]); if (fur.length) { const all = mergeGeometry(fur); out.push([toBuffer(all.idx.length > 15000 ? coarse(all, .0042) : all), fur.shape === 'giga' ? plastic ||= new T.MeshPhongMaterial({ map: coat(GIGA), shininess: 70, specular: 0x8a8a94 }) : furOf(0, fur.shape), false]); } return out;
}
/** The Gigamonk helmet is a bigger head around your own: how much bigger, and where it goes. What you have on your eyes sits on the outside of it. */
export const HELMET = big => { const k = big ? 1.13 : 1.20; return { k, y: .486 * (1 - k) + .004, z: big ? -.004 : -.012 }; };
const made = new Map();
/** One of these, ready to hang somewhere. It is built once and shared by everybody who has one. shape: whose body it has to fit, see SHAPES in ape.js. */
export function thing(id, asset, shape = 0) {
  const own = shape && (shape === GIGA || shape === THRAGG ? asset.shapes?.[shape] : asset.classic), big = !!own && shape === GIGA, key = id + (own ? shape : ''); if (!made.has(key)) { const g = new T.Group(), M = own || asset.meshes, skin = (part, skip) => new Skin(Object.values(M).filter(m => m.part === part && m.fur), skip); MAKE[id](g, { asset, M, big, get head() { return skin('Head', x => Math.abs(x) > .121); }, get body() { return skin('Body'); } }); made.set(key, melt(g)); }
  const g = new T.Group(); for (const [geo, mat, glow, spin] of made.get(key)) { const o = new T.Mesh(geo, mat); o.userData.glow = glow; if (spin) { o.userData.spin = true; o.position.set(spin[0], 0, spin[1]); } g.add(o); } return g;
}
