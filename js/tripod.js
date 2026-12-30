// A camera that was left somewhere, as the other players see it. Whoever left it tells the others where it is, every now and then, so that late arrivals know too.
import * as T from '../vendor/three.module.js';
import { Cam } from './vlog.js';

export const AGAIN = 2, GONE = 6; // seconds between two messages, and until a camera nobody talks about any more is taken away
const V = a => new T.Vector3(...a), Q = a => new T.Quaternion(...a), r = x => Math.round(x * 1e4) / 1e4;
/** put: { hand, head: { p, q }, up, side }, frozen when the camera was let go. */
export const packStand = (o, flip, rec) => ({ t: 'cam', d: [o.hand, o.head].flatMap(x => [...x.p.toArray(), ...x.q.toArray()]).concat(o.up.toArray()).map(r), s: o.side, f: +!!flip, r: +!!rec });
/** Null unless it makes sense. */
export function readStand(m) {
  const d = m?.d; if (!Array.isArray(d) || d.length !== 17 || !d.every(x => typeof x === 'number' && Math.abs(x) < 620)) return null; const at = i => ({ p: V(d.slice(i, i + 3)), q: Q(d.slice(i + 3, i + 7)) }), hand = at(0), head = at(7), up = V(d.slice(14));
  for (const x of [hand.q, head.q, up]) { const l = x.length(); if (l < .5 || l > 1.5) return null; x.normalize(); } return hand.p.distanceTo(head.p) > 5 ? null : { hand, head, up, side: m.s === 1 ? 1 : -1, flip: !!m.f, rec: !!m.r };
}
export class Tripods {
  constructor(scene) { this.scene = scene; this.all = new Map(); }
  hear(id, m) { const o = readStand(m); if (!o) { this.drop(id); return; } const was = this.all.get(id); this.all.set(id, { ...o, cam: was?.cam || new Cam(this.scene), t: 0 }); }
  drop(id) { const o = this.all.get(id); if (o) { this.scene.remove(o.cam.g); this.all.delete(id); } }
  /** eyes(id): the head of its owner, or null. here(p): is that where we are? */
  tick(dt, eyes, here) { for (const [id, o] of this.all) { if ((o.t += dt) > GONE) { this.drop(id); continue; } o.cam.pose(o.hand, o.side, o.flip, o.head, o.up, o.rec, dt, eyes(id) || o.head); o.cam.g.visible = here(o.hand.p); } }
}
