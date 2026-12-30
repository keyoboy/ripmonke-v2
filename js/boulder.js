// The boulder on the big pit while somebody plays: the hand prints that light up, how it trembles, rolls away and lies there, and what happens to
// whoever is in its way. Where everything is is in abyssplan.js, and who may move it in minerules.js. Under it the tunnel to the Rift begins.
import * as T from '../vendor/three.module.js';
import { BASE } from './caveplan.js';
import { PIT, LID, BOULDER, PRINTS } from './abyssplan.js';
import { GRID } from './cavefile.js';
import { plume } from './cavefx.js';
import { SHOVE, prints, presses, rolled, ROCK } from './minerules.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), X = V(1, 0, 0), Q = (x, a) => new T.Quaternion().setFromAxisAngle(x, a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TO = V(BOULDER.to[0], 0, BOULDER.to[1]), AXLE = V(BOULDER.to[1], 0, -BOULDER.to[0]), MOUTH = V(PIT.x, PIT.y + BASE, PIT.z), COLORS = [V(.04, .60, 1), V(1, .34, .03)], NAMES = ['BLUE', 'ORANGE'];
/** The middle of each pair of prints, which way it looks along the ground, and where somebody stands who pushes there. */
const PAIRS = prints.map((L, k) => { const p = L[0].clone().add(L[1]).multiplyScalar(.5), n = V(...PRINTS[k][0].n).add(V(...PRINTS[k][1].n)).setY(0).normalize(); return { p, n, at: p.clone().addScaledVector(n, .66) }; });

export class Boulder {
  /** M: the third level it belongs to. */
  constructor(M) { this.M = M; this.G = M.G; this.reset(); }
  reset() { this.gone = false; this.t = 99; this.both = 0; this.lean = -1; this.shown = null; }
  furnish(v) {
    const { phys } = this.G, o = this.o = v.thing('boulder'), { geo, at } = v.movers.boulder, a = geo.getAttribute('position'), hull = []; this.v = v; for (let i = 0; i < a.count; i += 2) hull.push(a.getX(i) / GRID + at.x, a.getY(i) / GRID + at.y, a.getZ(i) / GRID + at.z);
    this.body = phys.addMover(rolled(0).p, new T.Quaternion(), [new Float32Array(hull)]); this.lid = phys.addCylinder(V(PIT.x, LID.y + BASE, PIT.z), .1, LID.r);
    this.hands = PRINTS.flatMap((L, k) => L.map((m, h) => { const x = v.thing(h ? 'handR' : 'handL', o), n = V(...m.n), right = UP.clone().cross(n).normalize(); x.position.set(...m.p); x.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, n.clone().cross(right), n)); return Object.assign(x, { k, at: prints[k][h], on: 0 }); }));
    this.dust = [0, 1, 2].map(() => plume({ at: [0, 0, 0], box: [2.3, .14, 2.3], n: 46, life: 2.8, size: [.20, .85], v: [0, .34, 0], spread: .36, color: [.36, .33, .31], a: .42, once: true })); this.crumbs = plume({ at: [0, 0, 0], box: [2.2, .1, 2.2], n: 60, life: 1.3, size: [.035, .030], v: [0, 1.5, 0], spread: 1.2, g: 9, color: [.17, .16, .16], a: 1, hard: true, once: true }); for (const m of [...this.dust, this.crumbs]) v.g.add(m);
  }
  /** News from whoever runs the room: b: [is it gone, for how long]. pushed: they have just done it. */
  hear([gone, t], pushed) {
    gone = !!gone; t = Number.isFinite(+t) ? +t : 99; const fresh = gone && !this.gone && t < 1; if (gone !== this.gone || Math.abs(t - this.t) > .4) this.t = t; this.gone = gone; if (gone) this.lean = -1;
    if (fresh && this.near(40)) { const { sound, say } = this.G; sound.play('boulder', MOUTH, 1.5); this.crumbs.go(MOUTH.clone().add(V(0, .15, 0)), 1); this.puff(MOUTH.clone().add(V(0, .12, 0)), 1); if (pushed) say('IT MOVES!', 2.5); }
  }
  near(d) { const { me } = this.G; return !!this.o && this.M.C.A.area === 'caves' && me.head.p.distanceTo(MOUTH) < d; }
  puff(p, big) { this.dust.push(this.dust.shift()); this.dust[0].go(p, big); }
  clock(dt) { this.t += dt; }
  /** Who has both hands on pair k, or null. */
  who(k) { const { me, net, players, limp } = this.G; if (!limp() && presses(me.hands, k, SHOVE.stay)) return net.me; for (const P of players.values()) if (P.ready && presses(P.cur.hands, k, SHOVE.stay)) return P.id; return null; }

  tick(dt) {
    const { me, players, sound, buzz, net } = this.G, was = this.shown, R = this.gone ? rolled(this.t) : rolled(0), key = this.gone ? Math.min(this.t, BOULDER.secs + ROCK) : -1, near = this.near(45); this.by = this.gone || !near ? [null, null] : [this.who(0), this.who(1)];
    const both = !this.by.includes(null) && this.by[0] !== this.by[1]; if (both && !this.both) { sound.play('strain', MOUTH, 1); this.next = .35; } this.both = both ? Math.min(SHOVE.hold, this.both + dt) : Math.max(0, this.both - dt * 3); const k = this.both / SHOVE.hold;
    if (key !== was) { // it lies somewhere else than before
      this.shown = key; const rest = key < 0 || key >= BOULDER.secs + ROCK, body = this.body, c = body.collider(0); c.setEnabled(false); if (this.gone) this.G.phys.drop(this.lid); this.dodge(R.p); this.o.position.copy(R.p); this.o.quaternion.copy(Q(AXLE, R.turn)); body.setTranslation(R.p, true); body.setRotation(this.o.quaternion, true); if (rest) { c.setEnabled(true); this.lid.setEnabled(!this.gone); }
      if (near && this.gone && was !== null) { const hit = was < BOULDER.secs - .25 && key >= BOULDER.secs - .25, under = R.p.clone().addScaledVector(UP, -BOULDER.r + .1); if (hit) { sound.play('thud', R.p, 1.5); for (const s of [-1, 1]) this.puff(under.clone().add(V(-TO.z * s * 1.3, .35, TO.x * s * 1.3)), 1.2); this.crumbs.go(under.clone().add(V(0, .6, 0)), 1.4); } else if (key < BOULDER.secs && (this.next -= dt) < 0) { this.next = .7; this.puff(under, .8); } const f = clamp(1 - me.head.p.distanceTo(R.p) / 16, 0, 1); if (key < BOULDER.secs) for (const i of [0, 1]) buzz(i, f * (hit ? 1 : .35), hit ? 260 : 30); }
    }
    if (!near) return; if (k > 0 && !this.gone) { const j = (a, b) => (Math.sin(this.M.C.time * a) + Math.sin(this.M.C.time * b)) * .5; this.o.position.copy(R.p).add(V(j(71, 53) * .012 * k, j(83, 47) * .006 * k, j(67, 59) * .012 * k)).addScaledVector(TO, .03 * k * k); if ((this.next -= dt) < 0) { this.next = .4; this.crumbs.go(MOUTH.clone().add(V(0, .1, 0)), .55); } if (this.by.includes(net.me)) for (const i of [0, 1]) buzz(i, .15 + .5 * k, 30); }
    this.v.lit(this.o, R.p.clone().addScaledVector(TO, -BOULDER.r - .6), .012); const all = [me, ...[...players.values()].filter(P => P.ready).map(P => P.cur)], beat = .5 + .5 * Math.sin(this.M.C.time * 2.6);
    for (const x of this.hands) { const on = !this.gone && all.some(P => P.hands.some(h => h.p.distanceTo(x.at) < SHOVE.near)); if (on && !x.was) sound.play('press', x.at, .7); x.was = on; x.on += ((on ? 1 : 0) - x.on) * (1 - Math.exp(-dt * 12)); x.mat.up.copy(COLORS[x.k]).multiplyScalar((this.gone ? .10 : .58 + .34 * beat) + x.on * (2.2 + 3 * k)); x.mat.down.copy(x.mat.up); } for (const m of [...this.dust, this.crumbs]) m.rest();
  }
  /** Nobody ends up inside it: whoever is in its way is pushed along, and whoever would be squashed against a wall comes out where it was pushed from. c: its middle. */
  dodge(c) {
    const { me, loco, phys, limp } = this.G; if (!this.near(20) || limp() || loco.held) return; const p = me.head.p, d = p.clone().sub(c), need = BOULDER.r + .3; if (d.length() >= need) return;
    const out = Math.sqrt(need ** 2 - d.y ** 2), way = d.setY(0); if (way.length() < .05) way.copy(TO).negate(); way.normalize(); const to = V(c.x, p.y, c.z).addScaledVector(way, out); if (phys.look(V(c.x, p.y, c.z), way, out + .16)) { to.copy(MOUTH).addScaledVector(TO, -3.2).add(V(0, 1, 0)); const g = phys.ground(to, 4); if (g !== null) to.y += .55 - g; } loco.shift(to.sub(p));
  }

  // ---------------------------------------------------------------- mouse and keyboard
  /** Click on a pair of prints to put your hands there, and again to let go. */
  aimed(seen) { if (!this.o || this.gone) return null; const k = PAIRS.findIndex(o => seen(o.p, .36)); return k < 0 ? null : () => { this.lean = this.lean === k ? -1 : k; this.held = 0; }; }
  /** Leans against it, before you move. keys: are you doing something else, like walking? head, hs: your head and hands in rig space (the hands are moved to the prints), q: how the rig is turned, hands: yours, to turn them. */
  press(dt, keys, head, hs, q, hands) {
    if (this.lean < 0) return; const { loco, limp } = this.G, o = PAIRS[this.lean], p = head.clone().add(loco.offset), d = o.at.clone().sub(p).setY(0), far = d.length(); this.held += dt; if (!this.near(9) || limp() || (keys && this.held > .3) || far > 3) { this.lean = -1; return; }
    const v = d.setLength(Math.min(2.6, far * 7)); if (far > .04) { loco.vel.x = v.x; loco.vel.z = v.z; } if (far > .45) return; const e = Math.min(1, this.held * 4), turn = Q(UP, Math.atan2(o.n.x, o.n.z)).multiply(Q(X, 1.3)); // fingers up, palms on the stone
    for (const i of [0, 1]) { const n = V(...PRINTS[this.lean][i].n); hs[i].lerp(prints[this.lean][i].clone().addScaledVector(n, .04).sub(loco.offset), e); hands[i].q.copy(q.clone().invert().multiply(turn)); }
  }

  /** What there is to do, for the line at the top. */
  text() {
    const { me, net, input } = this.G; if (!this.o || this.gone || me.head.p.distanceTo(MOUTH) > 5.2) return ''; const [a, b] = this.by || [null, null], mine = a === net.me ? 0 : b === net.me ? 1 : -1, other = [a, b].findIndex((id, k) => id !== null && k !== mine);
    if (mine >= 0 && other >= 0) return 'PUSH!'; if (mine >= 0) return `NOW ANOTHER PLAYER HAS TO PUSH THE ${NAMES[1 - mine]} PRINTS`; if (other >= 0) return input.vr ? `PUT BOTH HANDS ON THE ${NAMES[1 - other]} PRINTS` : `CLICK THE ${NAMES[1 - other]} HAND PRINTS TO PUSH`;
    return this.M.C.crowd().length < 2 ? 'IT TAKES TWO PLAYERS TO PUSH THIS BOULDER AWAY' : input.vr ? 'TWO PLAYERS HAVE TO PUSH. PUT BOTH HANDS ON A PAIR OF PRINTS' : 'TWO PLAYERS HAVE TO PUSH. CLICK A PAIR OF HAND PRINTS';
  }
}
