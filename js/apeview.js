// Draws apes (whole, open and in pieces) and player avatars.
import * as THREE from '../vendor/three.module.js';
import { mergeGeometry } from './slice.js';
import { PARTS, JOINTS, S, COLORS } from './ape.js';
import { basis } from './anim.js';
import { Spine } from './spine.js';
import { Fingers } from './fingers.js';

const MAXW = 11;
let tex, baseFurs, wornFurs, goreMat; const cache = new Map();

export async function initApeView(base = 'assets/') {
  tex = await new THREE.TextureLoader().loadAsync(base + 'ape.png');
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.magFilter = THREE.LinearFilter;
  baseFurs = COLORS.map((_, i) => furMaterial([], i));
  wornFurs = COLORS.map((_, i) => { const m = furMaterial([], i); m.side = THREE.FrontSide; return m; });
  goreMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x6a4a4a, side: THREE.DoubleSide });
}

/** Fur that shows bruises and blood around wound points, and raw flesh when seen from inside. */
function furMaterial(wounds, color = 0) {
  const m = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
  const w = Array.from({ length: MAXW }, () => new THREE.Vector4(0, -99, 0, 0));
  const dye = new THREE.Vector4(0, 0, 0, 0); if (COLORS[color]) { const c = new THREE.Color(COLORS[color]); dye.set(c.r, c.g, c.b, 1); }
  m.userData.w = w; setWounds(m, wounds);
  m.onBeforeCompile = s => {
    s.uniforms.wounds = { value: w }; s.uniforms.dye = { value: dye };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; uniform vec4 wounds[${MAXW}]; uniform vec4 dye;
float h3(vec3 p){ p = fract(p*.3183+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
 { float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); // only the purple fur takes the dye, not the grey face
  diffuseColor.rgb = mix(diffuseColor.rgb, (dye.rgb + .015) * clamp(hi * hi * 2.6 + .12, .2, 1.2), dye.w * smoothstep(.3, .6, (hi - lo) / max(hi, .001))); }
 if (!gl_FrontFacing) diffuseColor.rgb = vec3(.30,.02,.02);
 else {
  float nz = n3(vRest*70.)*.6 + n3(vRest*170.)*.4, bl = 0., br = 0.;
  for (int i=0;i<${MAXW};i++){ vec4 w = wounds[i]; float r = abs(w.w); if (r < .001) continue;
   vec3 dd = vRest - w.xyz; if (w.w > 0. && dd.y < 0.) dd.y *= .45; // blood runs down
   float d = length(dd)/r + (nz-.5)*.9;
   if (w.w > 0.) bl = max(bl, 1.-smoothstep(.55,1.,d)); else br = max(br, 1.-smoothstep(.2,1.,d)); }
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.42,.22,.36)+vec3(.05,0.,.04), br*.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.36,.008,.01), vec3(.16,.0,.004), nz), bl*.94);
 }`);
  };
  m.customProgramCacheKey = () => 'fur';
  return m;
}
function setWounds(m, list) { m.userData.w.forEach((v, i) => { const x = list[list.length - 1 - i]; x ? v.set(...x) : v.set(0, -99, 0, 0); }); }

export function toBuffer(g) {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(g.nor, 3));
  b.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2)); b.setAttribute('color', new THREE.BufferAttribute(g.col, 4, true));
  b.setIndex(new THREE.BufferAttribute(g.idx, 1)); return b;
}

export class ApeView {
  constructor(scene, model, worn = false) { this.worn = worn; this.scene = scene; this.model = model; this.parts = new Map(); this.root = new THREE.Group(); scene.add(this.root); for (const B of model.bodies.values()) this.sync(B); }
  sync(B) {
    let P = this.parts.get(B.id);
    if (!P) {
      P = { g: new THREE.Group(), fur: null, gore: null, own: [], p: new THREE.Vector3(), q: new THREE.Quaternion(), tp: new THREE.Vector3(), tq: new THREE.Quaternion(), fresh: true };
      this.parts.set(B.id, P); this.root.add(P.g);
    }
    for (const o of P.own) o.dispose(); P.own = [];
    for (const k of ['fur', 'gore']) if (P[k]) { P.g.remove(P[k]); P[k] = null; }
    const mk = (list, mat) => {
      let geo;
      if (B.pristine) { const k = B.part; if (!cache.has(k)) cache.set(k, toBuffer(mergeGeometry(list.map(m => m.geo)))); geo = cache.get(k); }
      else { const g = mergeGeometry(list.map(m => m.geo)); if (!g) return null; geo = toBuffer(g); P.own.push(geo); }
      const o = new THREE.Mesh(geo, mat); o.position.set(-B.center[0], -B.center[1], -B.center[2]); o.receiveShadow = true; P.g.add(o); return o;
    };
    const fur = B.meshes.filter(m => m.fur), loose = B.flags.spine ? B.meshes.find(m => m.name === 'spine') : null, gore = B.open ? B.meshes.filter(m => !m.fur && m !== loose) : [];
    if (fur.length) P.fur = mk(fur, P.mat || (B.wounds.length ? (P.mat = furMaterial(B.wounds, this.model.color)) : this.worn ? wornFurs[this.model.color] : baseFurs[this.model.color]));
    if (gore.length) P.gore = mk(gore, goreMat);
    if (P.mat) { setWounds(P.mat, B.wounds); this.sides(P, B); }
    const old = P.spine; if (old) { this.root.remove(old.mesh); old.dispose(); P.spine = null; }
    if (loose) { P.spine = new Spine(loose.geo, toBuffer(loose.geo), goreMat, B.center, old); this.root.add(P.spine.mesh); }
    P.center = B.center;
  }
  wound(B) { const P = this.parts.get(B.id); if (!P) return; if (!P.mat) { P.mat = furMaterial(B.wounds, this.model.color); if (P.fur) P.fur.material = P.mat; } this.sides(P, B); setWounds(P.mat, B.wounds); }
  /** A body you wear only shows its inside once it is open, so you never look out through your own skin. */
  sides(P, B) { const s = this.worn && !B.open ? THREE.FrontSide : THREE.DoubleSide; if (P.mat.side !== s) { P.mat.side = s; P.mat.needsUpdate = true; } }
  /** Refreshes what an op touched. r is the record returned by Ape.apply. */
  changed(op, r) {
    if (op.t === 'wound') return this.wound(this.model.body(op.b));
    for (const B of r.changed || []) if (this.model.body(B.id)) this.sync(B);
    for (const B of r.added || []) { this.sync(B); const P = this.parts.get(B.id), Q = r.from && this.parts.get(r.from.id); if (Q) { P.g.position.copy(Q.g.position); P.g.quaternion.copy(Q.g.quaternion); } }
    for (const B of r.removed || []) this.drop(B.id);
  }
  /** Bends the fingers of a hand that is part of a player. curl: see fingers.js. */
  fingers(P, part, curl) {
    for (const k of ['fur', 'gore']) { const o = P[k]; if (!o) continue; if (!o.userData.fingers) { if (!P.own.includes(o.geometry)) P.own.push(o.geometry = o.geometry.clone()); o.userData.fingers = new Fingers(o.geometry, part === 'HandL' ? 1 : -1, { whole: k === 'gore' }); } o.userData.fingers.set(curl); }
  }
  /** Another fur colour. */
  dye(c) { if (this.model.color === c) return; this.model.color = c; for (const [id, P] of this.parts) { P.mat?.dispose(); P.mat = null; const B = this.model.body(id); if (B) this.sync(B); } }
  drop(id) { const P = this.parts.get(id); if (!P) return; this.root.remove(P.g); if (P.spine) { this.root.remove(P.spine.mesh); P.spine.dispose(); } P.own.forEach(o => o.dispose()); P.mat?.dispose(); this.parts.delete(id); }
  dispose() { for (const id of [...this.parts.keys()]) this.drop(id); this.scene.remove(this.root); }
}

// ---------------------------------------------------------------- player avatars
const V = (...a) => new THREE.Vector3(...a);
const J = n => JOINTS.find(j => j.name === n);

export class Avatar {
  constructor(scene, asset, { local = false, name = '', bare = false } = {}) {
    this.root = new THREE.Group(); scene.add(this.root); this.parts = {}; this.local = local; this.yaw = null;
    const hand = Object.values(asset.meshes);
    for (const p of PARTS) {
      const pivot = p === 'Body' ? [0, .61 * S, 0] : p === 'Head' ? [0, .80 * S, .02] : J({ U: 'shoulder', F: 'elbow', H: 'wrist' }[p[0]] + p.slice(-1)).anchor;
      if (bare) { const g = new THREE.Group(); g.userData.pivot = V(...pivot); this.root.add(g); this.parts[p] = g; continue; }
      const geo = cache.get(p) || (cache.set(p, toBuffer(mergeGeometry(hand.filter(m => m.part === p && m.fur).map(m => m.geo)))), cache.get(p));
      const g = new THREE.Group(), o = new THREE.Mesh(geo, wornFurs[0]); g.userData.pivot = V(...pivot); o.position.set(-pivot[0], -pivot[1], -pivot[2]); o.receiveShadow = true; o.frustumCulled = false; g.add(o); this.root.add(g); this.parts[p] = g;
    }
    this.arm = ['L', 'R'].map(s => {
      const sh = V(...J('shoulder' + s).anchor), el = V(...J('elbow' + s).anchor), wr = V(...J('wrist' + s).anchor);
      const d = el.clone().sub(sh), f = wr.clone().sub(el), pole = el.clone().sub(sh.clone().add(wr).multiplyScalar(.5));
      return { s, sh: sh.clone().sub(V(0, .61 * S, 0)), l1: d.length(), l2: f.length(), r1: basis(d.normalize(), pole).invert(), r2: basis(f.normalize(), pole).invert() };
    });
    // rest hand: fingers point down and forward. Holding a controller, the fingers point along its -Z, the palms face each other and the thumbs are up
    this.handRest = basis(V(0, -.76, .65).normalize(), V(0, .65, .76)).invert();
    this.grasp = [0, 1].map(i => basis(V(0, 0, -1), V(i ? 1 : -1, 0, 0)).multiply(this.handRest)); this.curl = [[0, .16, .16], [0, .16, .16]]; this.roll = [0, 0]; this.fore = ['L', 'R'].map(s => V(...J('wrist' + s).anchor).sub(V(...J('elbow' + s).anchor)).normalize());
    this.blades = [0, 1].map(() => { const b = makeBlade(); b.visible = false; this.root.add(b); return b; });
    this.plat = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(.34, .03, .34), new THREE.MeshBasicMaterial({ color: 0x18b4ff, transparent: true, opacity: .75 })); m.visible = false; scene.add(m); return m; });
    if (name) this.root.add(this.tag = nameTag(name));
  }
  dye(c) { for (const g of Object.values(this.parts)) for (const o of g.children) if (wornFurs.includes(o.material)) o.material = wornFurs[c] || wornFurs[0]; }
  /** Where a piece of this player's body is: c is its rest-space centre. */
  place(part, c) { const g = this.parts[part]; return { p: V(...c).sub(g.userData.pivot).multiply(g.scale).applyQuaternion(g.quaternion).add(g.position), q: g.quaternion, s: g.scale.x }; }
  /** head/hands are world poses {p,q}; hands are the wrists' target positions. */
  pose(head, hands, opt = {}, dt = .016) {
    const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);
    const fwd = V(0, 0, -1).applyQuaternion(head.q); let yaw = Math.atan2(fwd.x, fwd.z);
    if (Math.abs(fwd.y) > .93) yaw = this.yaw ?? yaw;
    if (this.yaw === null) this.yaw = yaw;
    let dy = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)); this.yaw += dy * Math.min(1, dt * 9);
    const bq = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.yaw);
    const neck = head.p.clone().add(V(0, -.105, this.local ? -.10 : -.04).applyQuaternion(bq));
    if (this.parts.Head) { this.parts.Head.position.copy(head.p); this.parts.Head.quaternion.copy(head.q).multiply(turn); }
    this.parts.Body.position.copy(neck); this.parts.Body.quaternion.copy(bq);
    this.arm.forEach((A, i) => {
      const H = hands[i], hq = H.q.clone(), sh = A.sh.clone().applyQuaternion(bq).add(neck);
      const wrist = H.p.clone().add(V(0, 0, .05).applyQuaternion(hq));
      const to = wrist.clone().sub(sh), dist = Math.max(.02, to.length()), k = Math.max(1, dist / ((A.l1 + A.l2) * .995)), l1 = A.l1 * k, l2 = A.l2 * k;
      to.divideScalar(dist);
      const x = Math.min(l1, Math.max(-l1, (dist * dist + l1 * l1 - l2 * l2) / (2 * dist))), y = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      const pole = V((A.s === 'L' ? 1 : -1) * .75, -.35, -.55).applyQuaternion(bq); pole.addScaledVector(to, -pole.dot(to)).normalize();
      const el = sh.clone().addScaledVector(to, x).addScaledVector(pole, y);
      const U = this.parts['UpperArm' + A.s], F = this.parts['Forearm' + A.s], G = this.parts['Hand' + A.s];
      U.position.copy(sh); U.quaternion.copy(basis(el.clone().sub(sh).normalize(), pole)).multiply(A.r1); U.scale.setScalar(k);
      F.position.copy(el); F.quaternion.copy(basis(wrist.clone().sub(el).normalize(), pole)).multiply(A.r2); F.scale.setScalar(k);
      G.position.copy(wrist); G.quaternion.copy(hq).multiply(this.grasp[i]);
      // the forearm turns along with the wrist, like real arm bones do
      { const r = F.quaternion.clone().invert().multiply(G.quaternion), f = this.fore[i]; let a = 2 * Math.atan2(r.x * f.x + r.y * f.y + r.z * f.z, r.w); while (a - this.roll[i] > Math.PI) a -= 2 * Math.PI; while (a - this.roll[i] < -Math.PI) a += 2 * Math.PI; if (Math.abs(a) > 4.4) a -= Math.sign(a) * 2 * Math.PI; this.roll[i] = a; F.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(f, a * .55)); }
      const b = this.blades[i]; b.visible = !!opt.blades && !opt.gone?.[i];
      const dis = opt.dis; if (dis) { const n = 1 + i * 3, a = dis[n] === 1 ? .045 : 0, e = dis[n + 1] === 1 ? .05 : 0, w = dis[n + 2] === 1 ? .035 : 0; U.position.y -= a; F.position.y -= a * .6 + e; G.position.y -= e * .4 + w; } b.position.copy(H.p); b.quaternion.copy(hq);
    });
    if (this.tag) this.tag.position.copy(head.p).add(V(0, .3, 0));
  }
  dispose() { this.root.parent?.remove(this.root); this.plat.forEach(p => p.parent?.remove(p)); }
}

export function makeBlade() {
  const pos = [], idx = []; const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N, z = -(.05 + .63 * t), w = .058 * (1 - t ** 2.4) + .001, y = .05 * Math.sin(t * 2.1) - .05 * t * t, th = .016 * (1 - t * .85);
    pos.push(0, y + w, z, th, y + w * .2, z, 0, y - w * 1.1, z, -th, y + w * .2, z);
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
  const out = new THREE.Group();
  out.add(new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: 0x77818f, shininess: 140, specular: 0xffffff, emissive: 0x141c28, side: THREE.DoubleSide })));
  return out;
}

export function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
  x.font = '700 58px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.strokeStyle = '#000c'; x.strokeText(text, 256, 50, 490); x.fillStyle = '#fff'; x.fillText(text, 256, 50, 490);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); s.scale.set(.5, .094, 1); return s;
}
