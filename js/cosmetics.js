// The things from the shop, modelled around the ape's resting head and back, so they fit every player.
import * as T from '../vendor/three.module.js';
import { ITEMS } from './wallet.js';
import { GIGA, FLESHY, THRAGG } from './ape.js';
import { thing, HELMET } from './closet.js';
import { onArm } from './props.js';
import { ink, words } from './theme.js';
import { Mini } from './mini.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), phong = (color, o = {}) => new T.MeshPhongMaterial({ color, shininess: 60, specular: 0x666666, ...o });
export class Cape {
  constructor() { const g = this.geo = new T.PlaneGeometry(1, 1, 8, 9); this.mesh = new T.Mesh(g, phong(0xe2a010, { specular: 0xfff0b0, shininess: 90, emissive: 0x3d2600, side: T.DoubleSide })); this.mesh.frustumCulled = false; this.lift = 0; this.t = Math.random() * 9; this.at = null; this.shape(); }
  shape() { const P = this.geo.attributes.position; for (let i = 0; i < P.count; i++) { const u = i % 9 / 8 * 2 - 1, v = Math.floor(i / 9) / 9, w = .135 + .10 * v, a = .10 + this.lift * v * .9, wave = Math.sin(u * 7.5 + 1) * .012 * v + Math.sin(this.t * 3 + v * 5 + u * 1.5) * .010 * v * (1 + this.lift * 2); P.setXYZ(i, u * w, .335 - .47 * v * Math.cos(a) - .018 * u * u, -.118 + .045 * u * u * (1 - v) - .47 * v * Math.sin(a) - wave - .012); } P.needsUpdate = true; this.geo.computeVertexNormals(); }
  tick(dt) { this.t += dt; const p = this.mesh.getWorldPosition(V()), v = this.at ? p.distanceTo(this.at) / dt : 0; this.at = p; const want = v > 30 ? 0 : Math.min(1.35, v * .24); this.lift += (want - this.lift) * Math.min(1, dt * 5); this.shape(); }
}
/** Thragg's own cape, from his file (see cloak() in models.js). It swings from the shoulders like the gold one, which takes its place when it is worn. */
export class Cloak extends Cape {
  constructor(c) { super(); this.rest = c.pos; this.row = c.row; const g = this.geo = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(c.pos.slice(), 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(c.idx), 1)); this.mesh.geometry.dispose(); this.mesh.geometry = g; this.mesh.material = new T.MeshLambertMaterial({ color: new T.Color(.22, .004, .002), side: T.DoubleSide }); this.shape(); }
  shape() {
    const { rest: R, row } = this, P = this.geo.attributes.position; if (!R) return; const n = P.count / row;
    for (let i = 0; i < P.count; i++) { const c = i % row, v = Math.floor(i / row) / (n - 1), x = R[i * 3], y = R[c * 3 + 1], z = R[c * 3 + 2], down = y - R[i * 3 + 1], out = z - R[i * 3 + 2], a = this.lift * v * .8, w = (Math.sin(this.t * 2.6 + v * 4.4 + x * 5) * .016 + Math.sin(this.t * 4.3 + x * 19) * .005) * v * (1 + this.lift * 1.6); P.setXYZ(i, x * (1 + this.lift * .05 * v), y - down * Math.cos(a) + out * Math.sin(a) * .5, z - out * Math.cos(a) - down * Math.sin(a) - w); }
    P.needsUpdate = true; this.geo.computeVertexNormals();
  }
}
/** One item standing on its own. shape: whose head it has to fit, see SHAPES in ape.js. */
export function model(i, asset, shape = 0, companion = null) { const g = new T.Group(), id = ITEMS[i].id; if (id === 'cape') { const c = new Cape(); g.add(c.mesh); g.userData.cape = c; } else if (id === 'mini') { const m = companion || new Mini(asset); g.add(m.root); g.userData.mini = m; } else g.add(thing(id, asset, shape)); return g; }
const HELM = ITEMS.findIndex(o => o.id === 'gigahelm'), PART = { back: 'Body', neck: 'Body', shoulder: 'Body', left: 'ForearmL', right: 'ForearmR' };
/** Does this player have the Gigamonk helmet over their head? Then these are the numbers for what goes over that. */
const over = av => (av.mask >> HELM & 1 && av.shape !== FLESHY ? HELMET(av.shape === GIGA) : null);
/** Puts the items in `mask` on an avatar. av.arms: what hangs on its left and its right arm: { id, o }. */
export function dress(av, mask, asset) {
  const companion = av.mini, wide = av.shape === GIGA, key = `${mask} ${av.shape}`; if (av.worn === key) return; av.worn = key; av.mask = mask; for (const o of av.outfit || []) o.removeFromParent(); av.outfit = []; av.cape = av.mini = null; av.arms = [null, null]; const H = over(av);
  ITEMS.forEach((it, i) => {
    if (!(mask >> i & 1)) return; const { slot } = it, part = av.parts[PART[slot] || 'Head'], arm = ['left', 'right'].indexOf(slot), o = new T.Group(), u = o.userData; Object.assign(u, { slot, arm });
    if (arm >= 0) { const A = onArm(it.id, asset, av.shape, arm); o.add(A.strap, A.o); av.arms[arm] = { id: it.id, o: A.o }; }
    else {
      const m = model(i, asset, av.shape, companion); o.add(m); if (slot === 'back') { av.cape = m.userData.cape; if (wide) { m.children[0].position.z = -.044; m.scale.x = 1.4; } /* a wider back, and further out */ }
      if (H && slot === 'eyes') { m.scale.setScalar(H.k); m.position.set(0, H.y, H.z); } u.under = !!H && slot === 'face'; u.mine = part === av.parts.Head && av.local; /* only for the camera: you would see it from the inside */ u.glow = []; u.spin = []; m.traverse(c => { if (c.userData.glow) u.glow.push(c); if (c.userData.spin) u.spin.push(c); }); if (slot === 'shoulder') { av.mini = m.userData.mini; av.mini.sit(asset, av.shape); }
    }
    o.position.copy(part.userData.pivot).negate(); part.add(o); av.outfit.push(o);
  });
  if (av.shape === THRAGG && !av.cape && asset.cloak) { const o = new T.Group(), part = av.parts.Body; av.cape = new Cloak(asset.cloak); o.add(av.cape.mesh); Object.assign(o.userData, { slot: 'back', arm: -1 }); o.position.copy(part.userData.pivot).negate(); part.add(o); av.outfit.push(o); }
}
let mod = null; const label = () => mod ||= (() => { const c = document.createElement('canvas'), x = c.getContext('2d'), t = new T.CanvasTexture(c); c.width = 512; c.height = 132; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; ink(() => { x.fillStyle = '#000'; x.fillRect(0, 0, 512, 132); x.letterSpacing = '18px'; words(x, 'MOD', 265, 67, 112, '#fff'); t.needsUpdate = true; }); return t; })();
/** The black bar moderators can wear over their eyes: MOD on the front, plain black around the sides. M: the meshes of the body it has to fit. */
export function censorBar(M) {
  const P = (M.Head_face || M.eyeL).geo.pos; let lo = 9, hi = -9, z = 0; for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } const eye = (lo + hi) / 2; // the monster has one big eye
  for (const m of Object.values(M)) if (m.part === 'Head') for (let P = m.geo.pos, i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < .11 && Math.abs(P[i + 1] - eye) < .036) z = Math.max(z, P[i + 2]);
  const g = new T.BoxGeometry(.27, .07, .075), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) if (i < 16 || i > 19) uv.setXY(i, .004, .02); /* only the front has the word on it */ const o = new T.Mesh(g, new T.MeshBasicMaterial({ map: label(), toneMapped: false })); o.position.set(0, eye, z + .020 - .0375); return o;
}
/** Puts the bar on a player or takes it off. Your own is only there for cameras. */
export function blindfold(av, on, asset) {
  const H = over(av), key = `${av.shape} ${H?.k}`; if (on && av.bar?.userData.key !== key) { av.bar?.parent.remove(av.bar); const o = av.bar = censorBar(asset.shapes?.[av.shape] || asset.meshes); o.userData.key = key; o.userData.shape = av.shape; if (H) { o.scale.setScalar(H.k); o.position.multiplyScalar(H.k).add(V(0, H.y, H.z)); } o.position.sub(av.parts.Head.userData.pivot); av.parts.Head.add(o); }
  if (av.bar) { av.bar.userData.on = on; av.bar.visible = on && !av.local; }
}
/** A propeller: it always turns a little, and the faster you go the faster it gets. */
function twirl(o, dt) { const u = o.userData, p = o.getWorldPosition(V()), v = u.at ? Math.min(12, p.distanceTo(u.at) / Math.max(dt, .001)) : 0; u.at = p; u.rate = (u.rate || 2) + (2 + v * 5 - (u.rate || 2)) * Math.min(1, dt * (v * 5 > (u.rate || 2) ? 6 : .9)); for (const m of u.spin) m.rotation.y += u.rate * dt; }
/**
 * What of it can be seen right now. on: false for somebody who is not themselves (the monster). greet(p): where somebody is that a small one on the shoulder at p could wave at, or null. plain: false for a body that no clothes go with, except on its arms.
 * head, chest, arms: what is still there to wear something on. dark: nothing may glow.
 */
export function showOutfit(av, dt, { on = true, plain = true, head = true, chest = true, arms = [true, true], dark = false, greet = null, pet = null } = {}) {
  for (const o of av.outfit || []) { const { slot, arm, mine, under, glow, spin } = o.userData; o.visible = on && (arm >= 0 ? arms[arm] : plain && !mine && !under && (slot === 'back' || (slot === 'neck' || slot === 'shoulder' ? chest : head))); if (glow) for (const m of glow) m.visible = !dark; if (spin?.length && av.root.visible) twirl(o, dt); }
  if (on && plain && av.cape && av.root.visible) av.cape.tick(dt); if (on && plain && chest && av.mini && av.root.visible) av.mini.tick(dt, greet, pet);
}
