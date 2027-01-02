// What hangs on your arms and what you hold in your fists: a rose, a toy gun, a plush… The other hand takes it off its strap, and
// when you let go it is back on your arm. Everybody sees it: what each hand holds travels with the pose, see net.js.
import * as T from '../vendor/three.module.js';
import { jointsFor, GIGA } from './ape.js';
import { Skin, hoop, bake, cord, sheet } from './bake.js';
import { thing } from './closet.js';
import { ink, words } from './theme.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), PI = Math.PI, clamp = x => Math.max(0, Math.min(1, x));
/**
 * What a hand can hold. Others get it as one number: the kind, and 16 times a detail (up to 1023). `left` and `right` are what hangs on that arm; which thing that is they know from your clothes. `pick`: the pickaxe from the mine, see pick.js. `chain`: the detail is which one, see chains.js. `hammer`: the ban hammer, see hammer.js; only players with the OP menu have it, see net.js. `scoot`: a grip of a sea scooter, see scooters.js: the detail is which one, and what it does.
 */
export const HELD = { none: 0, left: 1, right: 2, pick: 3, chain: 5, hammer: 6, scoot: 7, mini: 8 };
export const pack = (kind, more = 0) => kind | more << 4, kindOf = n => n & 15, moreOf = n => n >> 4;
const NEAR = .07; // how far from a thing your fist may be to take it
const FIST = V(.030, -.004, -.026), GUN = 1.12; // the middle of a closed left hand

/** Switches what shines on it on or off. */
const lit = (o, on) => { o.traverse(m => { if (m.userData.glow) m.visible = on; }); return o; };
// ---- on the arm
const straps = new Map();
/** Where a thing lies on a forearm, in rest space: { o, n, a }: the middle of the arm, which way is out, and which way the elbow is. */
function lie(shape, i) { const L = jointsFor(shape), s = i ? 'R' : 'L', E = V(...L.find(j => j.name === 'elbow' + s).anchor), W = V(...L.find(j => j.name === 'wrist' + s).anchor), a = E.clone().sub(W).normalize(), n = V(i ? -.80 : .80, .38, .46); n.addScaledVector(a, -n.dot(a)).normalize(); return { o: E.clone().lerp(W, .50), n, a }; }
const leather = new T.MeshPhongMaterial({ vertexColors: true, shininess: 25, specular: 0x2c2018, side: T.DoubleSide });
function strap(asset, shape, i) {
  const key = shape * 2 + i; if (straps.has(key)) return straps.get(key); const M = asset.shapes?.[shape] || asset.meshes, skin = new Skin(Object.values(M).filter(m => m.part === (i ? 'ForearmR' : 'ForearmL') && m.fur && !/shell/.test(m.name))), { o, n, a } = lie(shape, i), L = [], out = d => skin.out(o.clone().addScaledVector(a, d), n);
  for (const d of [-.052, .052]) { const at = o.clone().addScaledVector(a, d); L.push([hoop(skin, at, a, .0105, [0x3a2212, 0x5a3820, 0x5a3820, 0x3a2212], { fat: .0028, lift: .0022, n: 40, blur: 2 })]); const b = new T.BoxGeometry(.004, .016, .013); const side = a.clone().cross(n), d2 = n.clone().multiplyScalar(.25).addScaledVector(side, .97).normalize(); b.applyMatrix4(new T.Matrix4().makeBasis(d2, a, d2.clone().cross(a)).setPosition(at.clone().addScaledVector(d2, skin.out(at, d2) + .006))); L.push([b, 0xc9a14a]); }
  const far = Math.max(out(-.052), out(0), out(.052)); const S = { geo: bake(L), far, o, n, a }; straps.set(key, S); return S;
}
/** A thing on its strap, for the forearm of a body of that shape: { strap, o }. i: 0 left, 1 right. All of it in rest space. */
export function onArm(id, asset, shape, i) {
  const S = strap(asset, shape, i), o = lit(thing(id, asset), false), b = new T.Box3().setFromObject(o), gun = id === 'toygun', X = S.a.clone().cross(S.n), g = new T.Group(), m = gun ? new T.Matrix4().makeBasis(S.n, X, S.a) : new T.Matrix4().makeBasis(X, S.a, S.n), mid = b.getCenter(V()); // flat on the arm: a gun on its side, everything else on its back
  o.position.set(gun ? -b.min.x : -mid.x, gun ? -mid.y : -mid.y, gun ? -mid.z : -b.min.z); g.add(o); g.quaternion.setFromRotationMatrix(m); g.position.copy(S.o).addScaledVector(S.n, S.far + .0035);
  return { strap: new T.Mesh(S.geo, leather), o: g };
}

// ---- in the hand
let word = null; const bangText = () => word ||= (() => {
  const c = document.createElement('canvas'), x = c.getContext('2d'), t = new T.CanvasTexture(c); c.width = 512; c.height = 320; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  ink(() => { x.fillStyle = '#fdf6e4'; x.fillRect(0, 0, 512, 320); x.strokeStyle = '#d3131b'; x.lineWidth = 14; x.strokeRect(12, 12, 488, 296); x.fillStyle = '#ffd21c'; x.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * PI, r = i % 2 ? .66 : 1; x[i ? 'lineTo' : 'moveTo'](256 + Math.cos(a) * 232 * r, 160 + Math.sin(a) * 142 * r); } x.closePath(); x.fill(); x.strokeStyle = '#ff6a00'; x.lineWidth = 6; x.stroke(); words(x, 'BANG!', 256, 164, 130, '#d3131b', { max: 420, edge: '#ffffff', thick: 14 }); t.needsUpdate = true; }); return t;
})();
const LONG = .30, OUT = 2.6; // how far the stick comes out, and for how long
/** The flag that jumps out of the toy gun. */
class Bang {
  constructor() {
    this.g = new T.Group(); const M = this.g; M.visible = false; M.userData.loose = true; this.stick = new T.Mesh(new T.CylinderGeometry(.0034, .0034, 1, 8).rotateX(PI / 2).translate(0, 0, -.5), new T.MeshPhongMaterial({ color: 0xe8dcc0 })); this.tip = new T.Mesh(new T.SphereGeometry(.0075, 10, 8), new T.MeshPhongMaterial({ color: 0xd3131b }));
    const cloth = s => { const g = sheet(8, 5, (u, v) => { const x = u * 2 - 1; return V(.0012 * s + .010 * Math.sin(u * 5 + v * 1.5) * (1 - v), v - 1, -s * x * .5); }); const uv = []; const P = g.attributes.position; for (let i = 0; i < P.count; i++) uv.push(-s * P.getZ(i) + .5, P.getY(i) + 1); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); return new T.Mesh(g, new T.MeshLambertMaterial({ map: bangText(), emissive: 0x3a3630 })); }; // one for each side, or it would be mirrored
    this.flag = new T.Group(); this.flag.userData.loose = true; this.flag.add(cloth(1), cloth(-1)); M.add(this.stick, this.tip, this.flag); M.position.set(0, .061, -.150); this.t = 0;
  }
  /** on: it was shot. */
  tick(on, dt) {
    if (on) this.t = Math.min(OUT, this.t + dt); else this.t = Math.max(0, Math.min(this.t, .22) - dt); const k = this.t ? 1 - (1 - clamp(this.t / .09)) ** 2 : 0, w = clamp((this.t - .05) / .16), wave = this.t > 0 ? Math.exp(-this.t * 4) * Math.sin(this.t * 26) : 0; this.g.visible = k > .01; if (!this.g.visible) return;
    this.stick.scale.z = LONG * k; this.tip.position.z = -LONG * k; this.flag.position.set(0, 0, -LONG * k + .105); this.flag.scale.set(1, .118 * w * (1 + .12 * wave) + .001, .188); this.flag.rotation.z = wave * .5; this.g.rotation.x = wave * .05;
  }
}
/** A thing the way it is held in hand i (0 left, 1 right): its place is that of the hand. */
export function inHand(id, asset, i) {
  const g = new T.Group(), o = lit(thing(id, asset), false); g.add(o); if (id === 'toygun') { o.scale.setScalar(GUN); o.position.set(0, -.004, .002); const b = g.userData.bang = new Bang(); o.add(b.g); } else { o.position.set(FIST.x * (i ? -1 : 1), FIST.y, FIST.z); o.rotation.x = -.12; } return g;
}
const boxOf = g => g.userData.box ||= (() => { const b = new T.Box3(), m = new T.Matrix4(); g.traverse(o => { if (!o.isMesh || o.parent.userData.loose) return; o.geometry.computeBoundingBox(); m.identity(); for (let p = o; p !== g; p = p.parent) { p.updateMatrix(); m.premultiply(p.matrix); } b.union(o.geometry.boundingBox.clone().applyMatrix4(m)); }); return b; })();
/** How far point p is from a thing. */
const gap = (o, p) => { o.updateWorldMatrix(true, false); const l = o.worldToLocal(p.clone()); return l.distanceTo(boxOf(o).clampPoint(l, V())); };
/** Things that are not from an arm: kind -> { make(detail, hand) -> what to draw, tick(what, detail, dt) }. */
export const KINDS = new Map();
/** Draws what a player has in their hands. held: the numbers, hands: where they are. seen(i, id, on): the thing in hand i goes off, or stops. */
export function drawHeld(av, held, hands, dt, { asset, gone = [false, false], dark = false, seen = null } = {}) {
  const F = av.fist ||= [null, null], arms = av.arms || []; let off = [false, false];
  for (const i of [0, 1]) {
    const n = held?.[i] || 0, kind = kindOf(n), more = moreOf(n), arm = kind === HELD.left ? 0 : kind === HELD.right ? 1 : -1, id = gone[i] ? null : arm >= 0 ? arms[arm]?.id : KINDS.has(kind) ? `${kind} ${KINDS.get(kind).every ? more : ''}` : null; if (arm >= 0 && id) off[arm] = true;
    if (F[i] && F[i].id !== id) { F[i].o.removeFromParent(); F[i] = null; } if (!id) continue;
    if (!F[i]) { const o = arm >= 0 ? inHand(id, asset, i) : KINDS.get(kind).make(more, i); av.root.add(o); F[i] = { id, o, on: false }; } const { o } = F[i]; if (o.userData.loose !== true) { o.position.copy(hands[i].p); o.quaternion.copy(hands[i].q); }
    if (arm < 0) { KINDS.get(kind).tick?.(o, more, dt, hands[i], av); continue; } const on = more === 1; if (LAMP.has(id) && F[i].lit !== (on && !dark)) lit(o, F[i].lit = on && !dark); if (on !== F[i].on) { F[i].on = on; seen?.(i, id, on); }
    if (o.userData.bang) { o.userData.bang.tick(on, dt); o.userData.bang.flag.children.forEach(m => m.material.emissive.setHex(dark ? 0 : 0x3a3630)); } if (SOFT.has(id)) { const q = o.userData.q = (o.userData.q || 0) + ((on ? 1 : 0) - (o.userData.q || 0)) * (1 - Math.exp(-dt * 22)); o.children[0].scale.set(1 + .16 * q, 1 - .20 * q, 1 + .16 * q); }
  }
  arms.forEach((A, k) => { if (A) A.o.visible = !off[k]; });
}
/** What gives when you squeeze it, and what shines when it is on. */
const SOFT = new Set(['monk', 'gigaplush', 'duck']), LAMP = new Set(['flashlight', 'walkie']);
/** Where the light of a flashlight in a hand starts, and which way it goes: { p, d }. */
export const beamOf = o => { const m = o.children[0]; m.updateWorldMatrix(true, false); return { p: m.localToWorld(V(0, .050, -.05)), d: V(0, 0, -1).transformDirection(m.matrixWorld) }; };

/** Your own two hands: taking a thing off your arm, or out of the other hand, using it and letting go. */
export class Pockets {
  /** g: { av() -> your avatar, hands: where your hands are, sound, buzz(hand, how hard, ms), more(i) -> what else hand i could take right now, as a kind, or 0, tool() -> do you have the pickaxe? } */
  constructor(g) { this.g = g; this.held = [0, 0]; this.was = [true, true]; this.pulled = [false, false]; this.t = [0, 0]; this.down = false; /* the mouse button */ }
  /** Which thing is in this hand, or null. */
  id(i) { const k = kindOf(this.held[i]); return k === HELD.left || k === HELD.right ? this.g.av().arms?.[k - 1]?.id || null : null; }
  /** Does this hand hold something that goes off? */
  works(i) { const id = this.id(i); return id === 'toygun' || SOFT.has(id) || LAMP.has(id); }
  /** You hold the button of a walkie talkie. */
  get calling() { return [0, 1].some(i => this.t[i] > 0 && this.id(i) === 'walkie'); }
  /** What each hand holds, as the others get it. */
  get told() { return this.held.map((n, i) => (kindOf(n) ? pack(kindOf(n), this.t[i] > 0 ? 1 : moreOf(n)) : 0)); }
  take(i, kind, more = 0) { this.held[i] = pack(kind, more); this.t[i] = 0; this.pulled[i] = true; this.g.sound.play('grab', this.g.hands[i].p, .7); this.g.buzz(i, .4, 40); }
  drop(i) { if (!this.held[i]) return; this.held[i] = 0; this.t[i] = 0; this.g.sound.play('grab', this.g.hands[i].p, .4); }
  /** The hand goes off with what it holds: the flag jumps out of the toy gun, a plush squeaks, a flashlight goes on or off. */
  use(i) { const id = this.id(i); if (id === 'toygun') { if (this.t[i] > 0) return; this.t[i] = OUT; this.g.buzz(i, .8, 70); } else if (SOFT.has(id)) { this.t[i] = .28; this.g.buzz(i, .3, 40); } else if (id === 'flashlight') { this.held[i] = pack(kindOf(this.held[i]), moreOf(this.held[i]) ? 0 : 1); this.g.buzz(i, .5, 30); } else if (id === 'walkie') { this.t[i] = .2; this.g.buzz(i, .4, 40); } }
  /** The next thing in turn, for a keyboard: the pickaxe, what is on your left arm in your right hand, then the other way round, then nothing. */
  next(free = [true, true]) {
    const arms = this.g.av().arms || [], own = n => kindOf(n) > 0 && kindOf(n) <= HELD.pick, L = [[HELD.pick, 1, this.g.tool?.()], [HELD.left, 1, arms[0]], [HELD.right, 0, arms[1]]].filter(([, i, on]) => on && free[i]), now = kindOf(this.held.find(own) || 0); for (const i of [0, 1]) if (own(this.held[i])) this.drop(i);
    const to = now ? L[L.findIndex(o => o[0] === now) + 1] : L[0]; if (!to) return !!now; this.take(to[1], to[0]); return true;
  }
  /** What hand i would take right now, as a kind, or 0. */
  reach(i) {
    const av = this.g.av(), k = 1 - i, p = V(FIST.x * (i ? -1 : 1), FIST.y, FIST.z).applyQuaternion(this.g.hands[i].q).add(this.g.hands[i].p), o = kindOf(this.held[k]); if (o === HELD.pick && av.fist?.[k] && gap(av.fist[k].o, p) < NEAR) return o; if ((o === HELD.left || o === HELD.right) && av.fist?.[k]) return gap(av.fist[k].o, p) < NEAR ? o : 0;
    const A = av.arms?.[k]; return A && A.o.visible && av.root.visible && gap(A.o, p) < NEAR ? k + 1 : 0;
  }
  /** squeeze, trig: what the buttons do. free: hands that have nothing else to do. auto: hands take and let go by themselves (not with a keyboard). */
  tick(dt, squeeze, trig, free, auto) {
    for (const i of [0, 1]) {
      const k = kindOf(this.held[i]); if (k && (!free[i] || (k < 3 && !this.id(i)))) this.drop(i); if (this.t[i] > 0) this.t[i] = Math.max(0, this.t[i] - dt);
      if (auto) { const s = squeeze[i], fresh = s && !this.was[i]; this.was[i] = s || !free[i]; if (this.held[i] && !s) this.drop(i); else if (fresh && free[i] && !this.held[i]) { const w = this.reach(i) || this.g.more?.(i); if (w) { if (kindOf(this.held[1 - i]) === w) this.held[1 - i] = 0; this.take(i, w); } } }
      if (this.held[i]) { if (trig[i] && !this.pulled[i]) this.use(i); this.pulled[i] = trig[i]; if ((SOFT.has(this.id(i)) || this.id(i) === 'walkie') && (trig[i] || this.down) && this.t[i] > 0) this.t[i] = Math.max(this.t[i], .1); }
    }
  }
  clear() { this.drop(0); this.drop(1); this.was = [true, true]; }
}
export { FIST, OUT };
