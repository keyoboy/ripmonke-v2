// The Nerite Rift while somebody plays: flooded caves far below the mine, at the end of the tunnel under the boulder. Its rooms, water, falls, lava and smoke are in riftplan.js,
// its fish in fish.js. Everything about swimming and about lava that is the same everywhere is in caves.js.
import * as T from '../vendor/three.module.js';
import { BASE, lands } from './caveplan.js';
import { STILL, SEAM, FALLS, SHAFTS, VENTS, SMOKE, POOLS, SHORE, HOME, roomAt, under, melt, inWay } from './riftplan.js';
import { PIT } from './abyssplan.js';
import { RIFT } from './caveview.js';
import { curtain, landing, shafts, chimney, plume, foam } from './cavefx.js';
import { falling } from './cavelook.js';
import { Level } from './level.js';
import { Fish } from './fish.js';
import { sign, portal } from './areas.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), R = (a, b) => a + Math.random() * (b - a), at = ([x, y, z], up = 0) => V(x, y + BASE + up, z);
const BEND = V(SEAM.x, SEAM.y + BASE + 1.4, SEAM.z), MOUTH = V(PIT.x, PIT.y + BASE, PIT.z), HOT = ['BLACK SMOKERS', 'PILLOW FIELDS', 'THREE FIRES', 'LAST CALDERA', 'KILN'];
const BUBBLES = { box: [.9, .1, .9], n: 26, life: 5, size: [.022, .055], v: [0, 1.5, 0], spread: .16, color: [.45, .75, .85], a: .75, add: true, ring: true }, EMBERS = { box: [1.5, .1, 1.5], n: 46, life: 2.4, size: [.034, .009], v: [0, 3.6, 0], spread: 1.0, g: 2.4, color: [4.5, 1.3, .15], a: 1, hard: true, add: true };
const MIST = { box: [.85, .1, .3], n: 46, life: 2.1, size: [.22, 1.05], v: [0, .8, .35], spread: .55, g: .35, color: [.045, .21, .40], a: .34 };
/** Seconds you may be inside the rock before you are put back where you were, and how far away everything still moves. */
const LOST = 1.3, SIGHT = 78;

/** d: how far under the top of the water. */
export const buoy = d => 1.015 + .185 * Math.max(0, Math.min(1, (4 - d) / 2.5));

export class Rift extends Level {
  constructor(C) { super(C, RIFT, 'assets/rift.bin', 1.098e7); this.lost = 0; this.airs = new Map(); this.dusts = new Map(); this.seen = new Set(); this.next = 0; this.loud = FALLS.map(f => { const [x, z] = lands(f); return { p: V(x, STILL + BASE + .5, z) }; }); }
  /** Until it is there, the tunnel ends in the bend. */
  bar() { if (this.whole || this.shut) return; const { phys } = this.G, a = Math.atan2(SEAM.to[0], SEAM.to[1]); this.shut = phys.addBox(BEND, [2.7, 2.4, .12], new T.Quaternion().setFromAxisAngle(UP, a)); const b = this.board = sign('THE RIFT', '', '#4fd8ff', 1.5); b.position.copy(BEND).add(V(-SEAM.to[0] * .2, .25, -SEAM.to[1] * .2)); b.rotation.y = a + Math.PI; b.material.color.setScalar(.8); this.C.g.add(b); }
  ready() { if (this.shut) { this.G.phys.remove(this.shut); this.board.removeFromParent(); this.shut = null; } this.C.A.footing('caves', BASE + STILL, at(SMOKE[0].at)); }
  *furnish() {
    const v = this.view, mats = [falling(false, true)]; this.fx = []; const add = (p, ...L) => { for (const o of L) { v.g.add(o); this.fx.push({ o, p }); } }; for (const F of FALLS) { const [x, z] = lands(F), p = V(x, STILL + BASE, z); add(p, curtain(F, mats), foam(x, p.y, z, F.w / 2), ...landing(false, [x, p.y, z], true), plume({ ...MIST, at: [x, p.y + .1, z] }), plume({ ...BUBBLES, at: [x, p.y - 1.9, z] })); } yield;
    add(at(SHAFTS[2].a), shafts(SHAFTS)); yield; for (const s of SMOKE) add(at(s.at), chimney(s)); yield; for (const o of VENTS) { const p = at(o.at, .3); add(p, plume({ ...EMBERS, at: p.toArray() }), plume({ ...BUBBLES, at: p.toArray() })); } yield;
    const [hx, hy, hz, a] = HOME; this.C.outs.push(portal(v.g, 'back', V(hx, hy + BASE, hz), V(hx + Math.sin(a), 0, hz + Math.cos(a)), 0x3d5a68)); for (const p of v.head.spots?.bubbles || []) add(at(p), plume({ ...BUBBLES, at: at(p).toArray() })); yield; this.fish = new Fish(v.g, v.head.fish, (p, out) => v.light(p, out)); yield; this.C.ores.bed(4, v); yield; yield* this.C.scoot.furnish(v);
  }

  /** The air, or the water, around p: [red, green, blue of what is too far away to see, how thick it is]. */
  air(p, wet) { const m = roomAt(p.x, p.y - BASE, p.z), k = m.name + wet; if (!this.airs.has(k)) this.airs.set(k, wet ? [...m.haze, m.thick] : [...m.haze.map(c => c * .35), m.thick * .5]); return !wet && p.z > -92 ? this.way ||= [.005, .010, .015, .013] : this.airs.get(k); }
  /** What floats around in it. */
  dust(p, wet) {
    const m = roomAt(p.x, p.y - BASE, p.z), k = m.name + wet, hot = HOT.includes(m.name); if (!this.dusts.has(k)) this.dusts.set(k, hot && wet ? { color: [2.6, .75, .12], many: .75, up: .22, wild: .35, size: .009 } : wet ? { color: m.haze.map(c => c * 6 + .16), many: .85, up: -.03, wild: .22, size: .010 } : { color: [.35, .6, .7], many: .4, up: .03, wild: .3, size: .007 }); return this.dusts.get(k);
  }

  // ---------------------------------------------------------------- every frame
  /** What goes on wherever you are: whoever runs the room needs it as soon as somebody is down there. */
  clock(dt) { const C = this.C; if (this.whole || !C.mines.whole || (this.look = (this.look || 0) - dt) > 0) return; this.look = 1; if (C.crowd().some(id => { const P = id === this.G.net.me ? this.G.me : this.G.players.get(id)?.cur; return P && C.rifted(P.head.p); })) this.load(); }
  tick(dt) {
    const { me, players, loco, yaw, turnTo } = this.G, C = this.C, M = C.mines, p = me.head.p, y = p.y - BASE; if (!this.whole) { if (!M.whole) return; this.bar(); if (M.boulder.gone || p.distanceTo(MOUTH) < 40 || inWay(p.x, y, p.z)) this.load(); this.board.visible = p.distanceTo(BEND) < 25; this.board.write(this.phase === 'failed' ? 'IT DID NOT LOAD. TRYING AGAIN' : `LOADING ${Math.round(this.got * 100)}%`); return; }
    C.scoot.draw(dt); const deep = C.rifted(p); if (!deep && p.distanceTo(BEND) > 26) { this.lost = 0; return; } const near = [me, ...[...players.values()].filter(P => P.ready && P.cur.head.p.distanceTo(p) < 14).map(P => P.cur)].flatMap(P => [P.head.p, ...P.hands.map(h => h.p)]); this.fish.tick(C.time, p, near);
    if ((this.next -= dt) < 0) { this.next = .3; for (const f of this.fx) f.o.visible = f.p.distanceTo(p) < SIGHT; } if (!deep) return;
    const m = roomAt(p.x, y, p.z); if (!this.seen.has(m.name) && p.distanceTo(at(m.to)) < m.r) { this.seen.add(m.name); this.G.say(m.name, 2.6); }
    this.lost = !this.view.spot(p.x, p.y, p.z) && !loco.held && !this.G.limp() ? this.lost + dt : 0; if (this.lost > LOST) { this.lost = 0; const to = C.trail[0] || this.spawn().p; C.trail.length = 0; turnTo(yaw(), to.clone()); this.G.moved(); } // out of the map: back to where you came from
  }
  /** every(k, from, to, f): does f again and again, that many seconds apart. near(r, y): a place around you. */
  noises(p, every, near) {
    const { sound, loco } = this.G; if (loco.under) { every('call', 17, 46, () => sound.play('call', near(R(16, 30), R(-6, 6)), 1.5)); every('creak', 9, 24, () => sound.play('deep', near(R(12, 24), -6), .9)); }
    const v = VENTS.reduce((a, b) => (at(a.at).distanceToSquared(p) < at(b.at).distanceToSquared(p) ? a : b)), q = at(v.at), d = q.distanceTo(p); if (d < 26) { every('vent', .5, 1.5, () => sound.play('bubble', q.clone().add(V(R(-2, 2), R(0, 3), R(-2, 2))), 1.6)); every('spit', 1.6, 4.5, () => sound.play('sizzle', q.clone(), .7)); }
  }
  /** How much the water carries whatever is loose at p: near the top it floats, far down it hardly rises, or everything would shoot up to the lake. */
  lift(p) { return buoy(under(p.x, p.y - BASE, p.z)); }
  /** Is it hot here? */
  warm(p) { return HOT.includes(roomAt(p.x, p.y - BASE, p.z).name); }
  text() { return this.C.scoot.text() || this.C.ores.text(this.G.me.head.p); }
  /** On the shore of the lake. */
  spawn() { const p = V(SHORE.x, SHORE.y + BASE + .3, SHORE.z), g = this.G.phys.ground(p, 6); if (g !== null) p.y += .62 - g; return { p, yaw: SHORE.yaw }; }
  /** Is this a good place to come back to? Away from lava, and not inside the rock. */
  safe(p) { const y = p.y - BASE; return melt(p.x, y, p.z) === null && !POOLS.some(([h, a, b, c, d]) => p.x > a && p.x < b && p.z > c && p.z < d && y > h && y < h + 5) && !!this.view.cell(p.x, p.y, p.z) && (under(p.x, y, p.z) > 0 || this.G.loco.grounded); }
}
