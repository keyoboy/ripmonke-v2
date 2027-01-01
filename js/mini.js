// A tiny Fleshy that sits on a shoulder. It looks around, sometimes dances, and waves at people who come by.
import * as T from '../vendor/three.module.js';
import { FLESHY, GIGA, jointsFor } from './ape.js';
import { toBuffer, furOf } from './apeview.js';
import { mergeGeometry } from './slice.js';
import { headUp, squeeze, coarse } from './closet.js';
import { Skin } from './bake.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), PI = Math.PI, TURN = 7; // seconds for everything it does
export const MINI = { size: .30, far: 5 }; // how big it is, next to a real one; and how far it can see
/** What it does, one after the other. The same for everybody who looks at it, because it comes from the clock. */
const ACTS = ['sit', 'bounce', 'sit', 'look', 'spin', 'sit', 'wave', 'look', 'rock', 'sit'];
export const actAt = (secs, n) => { const k = Math.floor(secs / TURN) + n * 7; return ACTS[Math.abs(Math.imul(k, 2654435761) >> 8) % ACTS.length]; };

const bits = new Map(); // the pieces are made once for everybody
function pieces(asset) {
  if (!bits.has(asset)) {
    const M = Object.values(asset.shapes?.[FLESHY] || asset.meshes).filter(m => m.fur && !/_inner$/.test(m.name)), L = jointsFor(0), at = n => V(...L.find(j => j.name === n).anchor), make = (parts, pivot) => { const g = toBuffer(coarse(mergeGeometry(M.filter(m => parts.includes(m.part)).map(m => squeeze(m, false))), .007)); g.translate(-pivot.x, -pivot.y, -pivot.z); return { g, pivot }; };
    const out = { body: make(['Body'], V(0, 0, 0)), head: make(['Head'], headUp(at('neck'), 'Head')) }; for (const s of ['L', 'R']) { out['up' + s] = make(['UpperArm' + s], headUp(at('shoulder' + s), 'UpperArm')); out['low' + s] = make(['Forearm' + s, 'Hand' + s], headUp(at('elbow' + s), 'Forearm')); } out.low = (out.body.g.computeBoundingBox(), out.body.g.boundingBox.min.y); bits.set(asset, out);
  } return bits.get(asset);
}
let count = 0; const seats = new Map();
export class Mini {
  constructor(asset) {
    const P = pieces(asset), mat = furOf(0, asset.shapes?.[FLESHY] ? FLESHY : 0), part = (k, parent, from = V()) => { const g = new T.Group(); g.position.copy(P[k].pivot).sub(from); const m = new T.Mesh(P[k].g, mat); m.raycast = () => {}; g.add(m); parent.add(g); return g; };
    this.root = new T.Group(); this.hips = new T.Group(); this.root.add(this.hips); this.root.scale.setScalar(MINI.size); this.hips.position.y = -P.low; this.body = part('body', this.hips); this.head = part('head', this.hips); this.up = ['L', 'R'].map(s => part('up' + s, this.hips)); this.low = ['L', 'R'].map((s, i) => part('low' + s, this.up[i], P['up' + s].pivot));
    this.base = -P.low; this.n = count++ % 50; this.t = Math.random() * 9; this.hi = 0; this.met = false; this.face = 0; this.act = 'sit';
  }
  /** Finds its place: on top of the left shoulder of a body of that shape. */
  sit(asset, shape) {
    if (!seats.has(shape)) { const x = shape === GIGA ? .215 : .152, L = Object.values(asset.shapes?.[shape] || asset.meshes).filter(m => /^(Body|UpperArmL)$/.test(m.part) && m.fur), s = new Skin(L), o = V(x, .20, .0); let top = 0; for (const dx of [-.02, 0, .02]) top = Math.max(top, s.out(o.clone().add(V(dx, 0, 0)), V(0, 1, 0))); seats.set(shape, V(x, .20 + (top || .15) - .006, 0)); }
    this.root.position.copy(seats.get(shape));
  }
  /** greet(p): where somebody is who is near p, or null. */
  tick(dt, greet = null) {
    this.t += dt; const now = Date.now() / 1000, root = this.root, who = greet?.(root.getWorldPosition(V())) || null; if (who && !this.met) this.hi = 3.2; this.met = !!who; this.hi = Math.max(0, this.hi - dt); let act = actAt(now, this.n); if (this.hi > 0 || (who && act === 'look')) act = 'wave'; else if (act === 'wave' && !who) act = 'bounce'; this.act = act;
    let want = 0; if (who && (act === 'wave' || act === 'sit')) { const l = root.parent ? root.parent.worldToLocal(who.clone()).sub(root.position) : who; want = Math.max(-1.9, Math.min(1.9, Math.atan2(l.x, l.z))); } if (act === 'look') want = Math.sin(now * .9) * .8; this.face += (want - this.face) * Math.min(1, dt * 6);
    const s = Math.sin, t = now * 2 * PI * 1.9 / 2, H = { y: 0, yaw: this.face, roll: 0, lean: s(this.t * 1.7) * .02 }, h = { x: s(this.t * 1.1) * .05, z: 0 }, A = [[0, 0, 0], [0, 0, 0]], F = [0, 0]; // A: how far each arm is lifted aside, and swung ahead
    if (act === 'bounce') { H.y = Math.abs(s(t)) * .07; H.roll = s(t) * .16; A[0][0] = 1.1 + s(t) * .7; A[1][0] = 1.1 - s(t) * .7; h.z = -s(t) * .2; }
    else if (act === 'spin') { const k = now / TURN % 1; H.y = Math.abs(s(t * 2)) * .035; H.yaw += (1 - Math.cos(PI * k)) * 2 * PI; A[0][0] = A[1][0] = 1.5 + s(t * 2) * .2; }
    else if (act === 'rock') { H.roll = s(t) * .28; H.y = Math.abs(Math.cos(t)) * .03; h.x = .25 * s(t * 2); for (const i of [0, 1]) { A[i][1] = (i ? -1 : 1) * s(t) * .9; A[i][0] = .35; } }
    else if (act === 'wave') { A[1][0] = 2.0; F[1] = s(now * 11) * .5 + .15; h.z = .12; H.y = Math.abs(s(now * 5.5)) * .012; }
    const e = Math.min(1, dt * 12), to = (o, k, v) => { o[k] += (v - o[k]) * e; }; to(this.hips.position, 'y', this.base + H.y); if (act === 'spin') this.hips.rotation.y = H.yaw % (2 * PI); else { const d = ((H.yaw - this.hips.rotation.y + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; this.hips.rotation.y += d * e; } to(this.hips.rotation, 'z', H.roll); to(this.hips.rotation, 'x', H.lean); to(this.head.rotation, 'x', h.x); to(this.head.rotation, 'z', h.z);
    for (const i of [0, 1]) { const k = i ? -1 : 1; to(this.up[i].rotation, 'z', k * A[i][0]); to(this.up[i].rotation, 'x', A[i][1]); to(this.low[i].rotation, 'z', k * F[i]); }
  }
}
