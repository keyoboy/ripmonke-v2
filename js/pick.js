// The pickaxe from the old mine cart: in your hand, on your back, and what it hits. What breaks and grows back is decided in minerules.js.
import * as T from '../vendor/three.module.js';
import { HELD, KINDS, FIST, kindOf } from './props.js';
import { Skin } from './bake.js';
import { BASE } from './caveplan.js';
import { VEIN } from './minerules.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), HOLD = new T.Quaternion().setFromEuler(new T.Euler(-.12, Math.PI, 0));
/** How fast its tip has to come (metres a second), how long it rests after a hit, and how far you reach with a mouse. */
export const SWIPE = { fast: 2, rest: .24, far: 3.3, time: .46, at: .42 };
/** The middle of the fist that holds it, and its steel tip, both as seen from hand i. */
const fist = i => V(FIST.x * (i ? -1 : 1), FIST.y, FIST.z);
export const tipOf = i => V(0, .376, .272).applyQuaternion(HOLD).add(fist(i));
/** How somebody with a mouse swings it: how far the hand is tipped back and turned in (radians), and where it is. t: 0 to 1, side: -1 left, 1 right. */
export function swipe(t, side) {
  const E = k => k * k * (3 - 2 * k), up = E(Math.min(1, t / .26)), hit = E(Math.max(0, Math.min(1, (t - .26) / (SWIPE.at - .26)))) ** 1.4, home = E(Math.max(0, Math.min(1, (t - .60) / .40))), a = -.06 + (1.06 * up - 2.05 * hit) * (1 - home);
  return { a, y: .75 * side * (1 - up * (1 - home)), p: V(.19 * side, -.24 + (.20 * up - .13 * hit) * (1 - home), -.40 + (.10 * up - .24 * hit) * (1 - home)) };
}
const backs = new Map();
/** Where it hangs on the back of a body of that shape: { p, q } in rest space. */
function slung(asset, shape) {
  if (backs.has(shape)) return backs.get(shape); const skin = new Skin(Object.values(asset.shapes?.[shape] || asset.meshes).filter(m => m.part === 'Body' && m.fur && !/shell/.test(m.name))), out = (x, y) => skin.out(V(x, y, 0), V(0, 0, -1)), far = Math.max(...[[0, .20], [.05, .26], [-.05, .14], [.09, .31], [-.08, .10], [0, .26]].map(([x, y]) => out(x, y)));
  const o = { p: V(-.035, .115, -far - .030), q: new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 2, -.42, 'ZYX')) }; backs.set(shape, o); return o;
}

export class Pick {
  /** M: the third level (see Mines). */
  constructor(M) {
    this.M = M; this.have = false; this.tip = [null, null]; this.eye = V(); this.rest = [0, 0]; this.told = false;
    KINDS.set(HELD.pick, { make: (_, i) => { const g = new T.Group(); g.userData.hand = i; return g; }, tick: (o, _, dt, hand) => { const U = o.userData; if (!U.pick && M.view.whole) { U.pick = M.view.thing('pick', o); U.pick.position.copy(fist(U.hand)); U.pick.quaternion.copy(HOLD); } if (U.pick) M.C.lit(U.pick, hand.p, .05); } });
  }
  get held() { return this.M.G.pockets().held.map(n => kindOf(n) === HELD.pick); }
  /** It hangs on your back. */
  get stowed() { return this.have && !this.held.some(Boolean); }
  /** What hand i takes when it closes: a pickaxe from the cart, or the one on your back. */
  reach(i) {
    const { me, yaw } = this.M.G, h = me.hands[i].p; if (this.M.whole && h.distanceTo(this.M.cart) < .62) { this.take(); return HELD.pick; }
    return this.stowed && h.distanceTo(V(0, -.16, .20).applyAxisAngle(UP, yaw()).add(me.head.p)) < .30 ? HELD.pick : 0;
  }
  take() { this.have = true; if (this.told) return; this.told = true; const { say, input } = this.M.G; say(input.vr ? 'SWING IT AT THE CRYSTALS IN THE ROCK. LET GO: IT HANGS ON YOUR BACK' : 'CLICK TO HIT THE CRYSTALS IN THE ROCK. G PUTS IT AWAY', 6); }
  lose() { const P = this.M.G.pockets(); P.held.forEach((n, i) => { if (kindOf(n) === HELD.pick) P.drop(i); }); this.have = false; this.tip = [null, null]; }
  /** With a headset: does its tip hit something on its way? */
  tick(dt) {
    const { me, input, loco } = this.M.G, H = me.head.p, own = H.clone().sub(this.eye); this.eye.copy(H); this.held.forEach((on, i) => {
      this.rest[i] -= dt; if (!on || !input.vr || loco.off[i]) { this.tip[i] = null; return; } const h = me.hands[i], now = tipOf(i).applyQuaternion(h.q).add(h.p), was = this.tip[i]; this.tip[i] = now; if (!was || this.rest[i] > 0 || own.length() > 1) return;
      const d = now.clone().sub(was), v = d.clone().sub(own).length() / dt; if (v < SWIPE.fast || v > 60) return; const n = this.M.veins.findIndex(o => { const s = o.s * o.size, c = o.p.clone().addScaledVector(o.n, .2 * s), t = T.MathUtils.clamp(c.clone().sub(was).dot(d) / Math.max(1e-9, d.lengthSq()), 0, 1); return c.distanceTo(was.clone().addScaledVector(d, t)) < .30 * s + .06; });
      if (n >= 0) { this.hit(n, now, i); return; } const l = d.length(), w = l > .01 && this.M.G.phys.look(was, d.divideScalar(l), l); if (w) this.clink(was.clone().addScaledVector(d, w.d), w.n, i);
    });
  }
  /** With a mouse: what you look at gets it. */
  strike(from, dir, i) {
    const { phys } = this.M.G; let best = -1, far = SWIPE.far; this.M.veins.forEach((o, n) => { const s = o.s * o.size, c = o.p.clone().addScaledVector(o.n, .2 * s), to = c.clone().sub(from), t = to.dot(dir); if (t < .2 || t > far || Math.sqrt(Math.max(0, to.lengthSq() - t * t)) > .36 * s + .05) return; const l = to.length(), w = phys.look(from, to.divideScalar(l), l); if (w && w.d < l - .45) return; best = n; far = t; });
    if (best >= 0) { this.hit(best, from.clone().addScaledVector(dir, far - .1), i); return; } const w = phys.look(from, dir, 2.5); if (w) this.clink(from.clone().addScaledVector(dir, w.d), w.n, i);
  }
  hit(n, p, i) {
    const M = this.M, { net, buzz, sound } = M.G, o = M.veins[n], w = M.worn.get(n); this.rest[i] = SWIPE.rest; if (w?.n >= VEIN.hits) { this.clink(p, o.n, i); return; } M.spark(p, o.n, 14); sound.play('pick', p.clone()); buzz(i, .9, 60); o.jolt = 1;
    if (net.role === 'client') net.send({ t: 'cave', do: 'mine', n }); else M.rules.asked(net.me, { do: 'mine', n });
  }
  clink(p, n, i) { const { sound, buzz } = this.M.G; this.rest[i] = SWIPE.rest; this.M.spark(p, n, 7); sound.play('pick', p.clone(), .55); buzz(i, .5, 40); }
  /** On somebody's back. */
  wear(av, on) {
    const M = this.M, B = av.parts.Body; let o = av.slung; if (!on || !M.view.whole || !B) { if (o) o.visible = false; return; } if (!o || o.shape !== av.shape) { o?.removeFromParent(); const s = slung(M.G.asset, av.shape || 0); o = av.slung = M.view.thing('pick', B); o.shape = av.shape; o.position.copy(s.p).sub(B.userData.pivot); o.quaternion.copy(s.q); o.scale.setScalar(.82); } o.visible = true; M.C.lit(o, B.getWorldPosition(V()), .05);
  }
}
