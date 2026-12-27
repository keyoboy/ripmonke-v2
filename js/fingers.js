// Fingers. A hand has a thumb and two fingers, each made of loose pieces in the model, so bending them is
// turning those pieces around their knuckles. Works on rest-space points, for the hands of every body in ape.js.
import { Vector3 as V3, Matrix4 } from '../vendor/three.module.js';
import { S } from './ape.js';

const WX = .5 * S, WY = -.37 * S, WZ = .25 * S, FY = -.76 / Math.hypot(.76, .65), FZ = .65 / Math.hypot(.76, .65), BY = FZ, BZ = -FY;
// A hand's own directions: f towards the fingertips, x away from the body (the thumb is at negative x), b out of the back of the hand.
export const local = (x, y, z, side) => [(y - WY) * FY + (z - WZ) * FZ, x * side - WX, (y - WY) * BY + (z - WZ) * BZ];
const point = (f, x, b, side) => new V3((x + WX) * side, WY + f * FY + b * BY, WZ + f * FZ + b * BZ);
const FWD = new V3(0, FY, FZ), BACK = new V3(0, BY, BZ), BEND = FWD.clone().cross(BACK.clone().negate()).normalize();
export const PALM = 0, THUMB = 1, INDEX = 4, OUTER = 7; // pieces are numbered from the knuckle out: 1-3 thumb, 4-6 index, 7-9 outer finger

/** Which piece a loose part of the hand is, from its middle. */
function piece(f, x) { if (x < -.043) return THUMB + (f < .07 ? 0 : f < .105 ? 1 : 2); if (f < .06) return PALM; return (x < -.003 ? INDEX : OUTER) + (f < .11 ? 0 : f < .165 ? 1 : 2); }
/** The bones are one piece, so they are split by place. */
function bone(f, x) { if (x < -.02 && x < -.006 - .85 * (f - .02)) return THUMB + (f < .07 ? 0 : 1); if (f < .055) return PALM; return (x < -.003 ? INDEX : OUTER) + (f < .108 ? 0 : 1); }

/** Piece number of every point. list: which points belong to this hand (all when left out). */
export function pieces(pos, idx, side, { list = null, whole = false, size = 1 } = {}) {
  const n = pos.length / 3, out = new Uint8Array(n).fill(255), mine = new Uint8Array(n); if (list) for (const i of list) mine[i] = 1; else mine.fill(1);
  if (whole) { for (let i = 0; i < n; i++) if (mine[i]) { const [f, x] = local(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], side); out[i] = bone(f / size, x / size); } return out; }
  const same = new Map(), up = new Int32Array(n), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { up[i] = i; if (!mine[i]) continue; const k = [0, 1, 2].map(j => Math.round(pos[i * 3 + j] * 2e4)).join(); if (same.has(k)) up[i] = root(same.get(k)); else same.set(k, i); }
  for (let t = 0; t < idx.length; t += 3) if (mine[idx[t]] && mine[idx[t + 1]] && mine[idx[t + 2]]) { const a = root(idx[t]); up[root(idx[t + 1])] = a; up[root(idx[t + 2])] = a; }
  const box = new Map(); for (let i = 0; i < n; i++) if (mine[i]) { const r = root(i), [f, x] = local(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], side), b = box.get(r) || box.set(r, [9, -9, 9, -9]).get(r); b[0] = Math.min(b[0], f); b[1] = Math.max(b[1], f); b[2] = Math.min(b[2], x); b[3] = Math.max(b[3], x); }
  for (let i = 0; i < n; i++) if (mine[i]) { const b = box.get(root(i)); out[i] = piece((b[0] + b[1]) / 2, (b[2] + b[3]) / 2); } return out;
}

/** Where every finger bends, as [f, x, b]: thumb, index and outer finger, from the palm out. */
const APE_BENDS = [[[.032, -.02, 0], [.078, -.066, .012], [.092, -.083, .02]], [[.054, -.022, 0], [.112, -.022, .006], [.156, -.022, .01]], [[.054, .017, 0], [.112, .017, .006], [.156, .017, .01]]];
/** Gigamonk's hands are this much bigger, and its fingers spread. */
export const GIGA_HAND = { size: 1.3, bends: [[[.0486, -.030, 0], [.0980, -.083, .014], [.115, -.101, .018]], [[.0714, -.024, 0], [.1374, -.0311, .0029], [.188, -.037, 0]], [[.0714, .0186, 0], [.1439, .0251, -.0038], [.200, .0316, -.0137]]] };

const turn = (axis, a, at) => { const m = new Matrix4().makeRotationAxis(axis, a); const p = at.clone().applyMatrix4(m); return m.setPosition(at.x - p.x, at.y - p.y, at.z - p.z); };
/** curl: [thumb -1 up .. 0 relaxed .. 1 folded, index 0..1, outer 0..1]. One matrix per piece. */
export function bend([thumb, index, outer], side, [T, I, O] = APE_BENDS) {
  const M = [new Matrix4()], up = Math.max(0, -thumb), fold = Math.max(0, thumb), [root, tip, claw] = T.map(q => point(...q, side)), along = tip.clone().sub(root).normalize();
  // the thumb swings in the plane of the palm (up) or over the curled fingers (fold)
  const a = turn(FWD, side * fold * 1.15, root).multiply(turn(BACK, side * (fold * .5 - up * .72), root)), hinge = along.clone().cross(BACK).normalize(); M.push(a); const b = a.clone().multiply(turn(hinge, -fold * .7, tip)); M.push(b, b.clone().multiply(turn(hinge, -fold * .3, claw)));
  for (const [c, L] of [[index, I], [outer, O]]) { const [a, b, z] = L.map(q => point(...q, side)), k = turn(BEND, c * 1.42, a), m = k.clone().multiply(turn(BEND, c * 1.62, b)); M.push(k, m, m.clone().multiply(turn(BEND, c * .5, z))); }
  return M;
}

/** Bends the points of one geometry. */
export class Fingers {
  constructor(geo, side, opt = {}) { this.bends = opt.bends; this.pos = geo.attributes.position; this.nor = geo.attributes.normal; this.side = side; this.p0 = opt.p0 || this.pos.array.slice(); this.n0 = opt.n0 || this.nor.array.slice(); this.part = opt.part || pieces(this.p0, geo.index.array, side, opt); this.was = [9, 9, 9]; this.on = []; this.part.forEach((k, i) => { if (k && k < 255) this.on.push(i); }); }
  set(curl) {
    if (curl.every((c, i) => Math.abs(c - this.was[i]) < .004)) return false; this.was = [...curl]; const M = bend(curl, this.side, this.bends).map(m => m.elements), P = this.pos.array, N = this.nor.array, p = this.p0, n = this.n0;
    for (const i of this.on) { const e = M[this.part[i]], o = i * 3, x = p[o], y = p[o + 1], z = p[o + 2], a = n[o], b = n[o + 1], c = n[o + 2]; for (let j = 0; j < 3; j++) { P[o + j] = e[j] * x + e[4 + j] * y + e[8 + j] * z + e[12 + j]; N[o + j] = e[j] * a + e[4 + j] * b + e[8 + j] * c; } }
    this.pos.needsUpdate = this.nor.needsUpdate = true; return true;
  }
}

/** What the fingers do. squeeze and trigger 0..1; point: the index finger is off the trigger; thumb: the thumb rests on something. */
export function gesture({ squeeze = 0, trigger = 0, point: off = false, thumb = false, flat = false }) {
  if (flat && squeeze < .3 && trigger < .3) return [-.15, 0, 0]; const outer = Math.max(.16, squeeze), index = off ? (squeeze > .5 ? 0 : .1) : Math.max(.2, trigger, squeeze * .88);
  return [squeeze < .4 && trigger < .6 ? 0 : thumb ? 1 : -1, index, outer];
}
export const nameOf = ([t, i, o]) => (o > .7 ? (i > .7 ? (t < -.5 ? 'thumbs up' : 'fist') : t < -.5 ? 'finger gun' : 'point') : i > .7 ? 'pinch' : 'open');
export const ease = (now, goal, dt) => { const k = 1 - Math.exp(-dt * 22); return now.map((c, i) => (Math.abs(goal[i] - c) < .005 ? goal[i] : c + (goal[i] - c) * k)); };

/** The monster's claws were modelled bending backwards, out of the back of the hand. This mirrors them so that they curve in like claws. */
export function turnClaws(pos, nor, idx, part, side) {
  for (const k of [THUMB + 2, INDEX + 2, OUTER + 2]) {
    const L = []; part.forEach((p, i) => { if (p === k) L.push(i); }); if (!L.length) continue; const at = i => local(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], side), f0 = Math.min(...L.map(i => at(i)[0])), base = L.map(at).filter(q => q[0] < f0 + .03), mid = (Math.min(...base.map(q => q[2])) + Math.max(...base.map(q => q[2]))) / 2;
    for (const i of L) { const h = 2 * (at(i)[2] - mid), o = i * 3, d = 2 * (nor[o + 1] * BY + nor[o + 2] * BZ); pos[o + 1] -= h * BY; pos[o + 2] -= h * BZ; nor[o + 1] -= d * BY; nor[o + 2] -= d * BZ; }
  }
  for (let t = 0; t < idx.length; t += 3) if (part[idx[t]] < 255 && part[idx[t]] % 3 === 0 && part[idx[t]] > 0) { const a = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = a; }
}
