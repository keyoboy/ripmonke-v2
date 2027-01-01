// Fingers. A hand has a thumb and two fingers, each made of loose pieces in the model, so bending them is
// turning those pieces around their knuckles. Works on rest-space points, for the hands of every body in ape.js.
import { Vector3 as V3, Matrix4 } from '../vendor/three.module.js';
import { S, ROBOT, GIGA } from './ape.js';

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

const spot = (p, i) => `${Math.round(p[i * 3] * 2e4)},${Math.round(p[i * 3 + 1] * 2e4)},${Math.round(p[i * 3 + 2] * 2e4)}`;
/** The edges around the holes of a mesh, as [ax, ay, az, bx, by, bz], and which finger they belong to. */
function rims(g, part, L) {
  const id = new Map(), at = i => { const k = spot(g.pos, i); if (!id.has(k)) id.set(k, i); return id.get(k); }, seen = new Map(); for (let t = 0; t < g.idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = at(g.idx[t + e]), b = at(g.idx[t + (e + 1) % 3]); if (a === b) continue; const k = a < b ? a * 65536 + b : b * 65536 + a; seen.set(k, seen.has(k) ? null : [a, b]); }
  for (const e of seen.values()) if (e) L.push({ a: e[0] * 3, b: e[1] * 3, p: g.pos, k: part[e[0]] }); return L;
}
const off = (x, y, z, { a, b, p }) => { const X = p[b] - p[a], Y = p[b + 1] - p[a + 1], Z = p[b + 2] - p[a + 2], t = Math.max(0, Math.min(1, ((x - p[a]) * X + (y - p[a + 1]) * Y + (z - p[a + 2]) * Z) / (X * X + Y * Y + Z * Z || 1))); return Math.hypot(x - p[a] - X * t, y - p[a + 1] - Y * t, z - p[a + 2] - Z * t); };
/** Remembers which finger every point of an unhurt hand belongs to. A cut makes new points and leaves less of a finger, and from what is left alone nobody could tell. */
export class Whole {
  /** meshes: everything the hand is made of. Robot stores its joint ID in UV.x and material in UV.y.
   * Gigamonk stores the joint in the red channel. */
  constructor(meshes, side, shape = 0) {
    this.side = side; this.size = shape === GIGA ? GIGA_HAND.size : 1; this.at = new Map(); this.known = new Map(); const skin = meshes.filter(m => m.fur);
    for (const { geo: g } of skin) { const n = g.pos.length / 3, k = shape === ROBOT ? Uint8Array.from({ length: n }, (_, i) => g.uv[i * 2]) : shape === GIGA ? Uint8Array.from({ length: n }, (_, i) => g.col[i * 4]) : pieces(g.pos, g.idx, side); this.known.set(g, k); for (let i = 0; i < n; i++) this.at.set(spot(g.pos, i), k[i]); }
  }
  /** Skin: a point that was always there is known. A new one goes with the points it hangs on to. */
  skin(g) {
    const was = this.known.get(g); if (was) return was; const n = g.pos.length / 3, out = new Uint8Array(n).fill(255), key = Array.from({ length: n }, (_, i) => spot(g.pos, i)), cut = new Map(); let left = 0; for (let i = 0; i < n; i++) { const k = this.at.get(key[i]); if (k === undefined) left++; else out[i] = k; }
    for (let more = left > 0; more;) { more = false; for (let t = 0; t < g.idx.length; t += 3) { const [a, b, c] = [g.idx[t], g.idx[t + 1], g.idx[t + 2]], k = out[a] < 255 ? out[a] : out[b] < 255 ? out[b] : out[c]; if (k === 255) continue; for (const i of [a, b, c]) if (out[i] === 255) { out[i] = k; cut.set(key[i], k); more = true; } } if (more) for (let i = 0; i < n; i++) if (out[i] === 255 && cut.has(key[i])) out[i] = cut.get(key[i]); }
    for (let i = 0; i < n; i++) if (out[i] === 255) { let far = 9; for (const h of this.known.keys()) for (let j = 0, p = h.pos; j < p.length; j += 3) { const d = Math.hypot(p[j] - g.pos[i * 3], p[j + 1] - g.pos[i * 3 + 1], p[j + 2] - g.pos[i * 3 + 2]); if (d < far) { far = d; out[i] = this.known.get(h)[j / 3]; } } } return out;
  }
  /** The finger of every point of what is left of this hand: a Map from each mesh to its numbers. */
  numbers(meshes) {
    const out = new Map(), edge = [], near = []; for (const m of meshes) if (m.fur) { out.set(m, this.skin(m.geo)); near.push(m); }
    for (const m of meshes) if (!m.fur && m.kind !== 'gore') { out.set(m, pieces(m.geo.pos, m.geo.idx, this.side, { whole: true, size: this.size })); near.push(m); }
    for (const m of meshes) if (!out.has(m)) { if (!edge.length) for (const o of near) rims(o.geo, out.get(o), edge); out.set(m, this.closes(m.geo, edge, near, out)); } return out;
  }
  /** What closes a cut, or holds it together, goes with whatever it closes. */
  closes({ pos: p, uv, idx }, edge, near, known) {
    const n = p.length / 3, out = new Uint8Array(n), same = new Map(), up = new Int32Array(n), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, L = new Map(); for (let i = 0; i < n; i++) { const k = spot(p, i); up[i] = i; if (same.has(k)) up[i] = root(same.get(k)); else same.set(k, i); }
    for (let t = 0; t < idx.length; t += 3) { const a = root(idx[t]); up[root(idx[t + 1])] = a; up[root(idx[t + 2])] = a; } for (let i = 0; i < n; i++) { const r = root(i); (L.get(r) || L.set(r, []).get(r)).push(i); }
    for (const all of L.values()) {
      const rim = all.filter(i => uv[i * 2] < 1e-5), from = rim.length ? rim : all, step = Math.max(1, Math.floor(from.length / 14)), sum = new Map(); let tries = 0; for (let j = 0; j < from.length; j += step, tries++) { const i = from[j] * 3, best = new Map(); for (const e of edge) { const d = off(p[i], p[i + 1], p[i + 2], e); if (d < (best.get(e.k) ?? .02)) best.set(e.k, d); } for (const e of new Set(edge.map(e => e.k))) sum.set(e, (sum.get(e) || 0) + (best.get(e) ?? .02)); }
      let [k, far] = [...sum].reduce((a, b) => (b[1] < a[1] ? b : a), [0, 9]); if (far / tries > .006) { far = 9; const c = [0, 1, 2].map(j => all.reduce((s, i) => s + p[i * 3 + j], 0) / all.length); for (const m of near) for (let i = 0, q = m.geo.pos; i < q.length; i += 3) { const d = Math.hypot(q[i] - c[0], q[i + 1] - c[1], q[i + 2] - c[2]); if (d < far) { far = d; k = known.get(m)[i / 3]; } } } for (const i of all) out[i] = k;
    } return out;
  }
}

/** Where every finger bends, as [f, x, b]: thumb, index and outer finger, from the palm out. */
const APE_BENDS = [[[.032, -.02, 0], [.078, -.066, .012], [.092, -.083, .02]], [[.054, -.022, 0], [.112, -.022, .006], [.156, -.022, .01]], [[.054, .017, 0], [.112, .017, .006], [.156, .017, .01]]];
/** Gigamonk's hands are this much bigger, and its fingers spread. */
export const GIGA_HAND = { size: 1.3, bends: [[[.0486, -.030, 0], [.0980, -.083, .014], [.115, -.101, .018]], [[.0714, -.024, 0], [.1374, -.0311, .0029], [.188, -.037, 0]], [[.0714, .0186, 0], [.1439, .0251, -.0038], [.200, .0316, -.0137]]] };

const turn = (axis, a, at) => { const m = new Matrix4().makeRotationAxis(axis, a); const p = at.clone().applyMatrix4(m); return m.setPosition(at.x - p.x, at.y - p.y, at.z - p.z); };
/** curl: [thumb -1 up .. 0 relaxed .. 1 folded, index 0..1, outer 0..1]. One matrix per piece. */
export function bend([thumb, index, outer], side, [T, I, O] = APE_BENDS, pivots) {
  const M = [new Matrix4()], up = Math.max(0, -thumb), fold = Math.max(0, thumb);
  if (pivots) {
    // Amethyst's thumb starts on the palm side. Swing the base around the
    // index knuckle, then wrap the pad over the fingers from the moving joint.
    const [root, knuckle] = pivots.map(q => point(...q, side));
    const a = turn(FWD, side * (.66 * fold - .21 * up), root)
      .multiply(turn(BACK, -side * (.55 * fold + .64 * up), root));
    const b = turn(FWD, side * 1.82 * fold, knuckle.clone().applyMatrix4(a))
      .multiply(a).multiply(turn(BACK, -side * (.83 * fold + .72 * up), knuckle));
    M.push(a, b, b);
  } else {
    const [root, tip, claw] = T.map(q => point(...q, side)), along = tip.clone().sub(root).normalize();
    // the thumb swings in the plane of the palm (up) or over the curled fingers (fold)
    const a = turn(FWD, side * fold * 1.15, root).multiply(turn(BACK, side * (fold * .5 - up * .72), root)), hinge = along.clone().cross(BACK).normalize(); M.push(a); const b = a.clone().multiply(turn(hinge, -fold * .7, tip)); M.push(b, b.clone().multiply(turn(hinge, -fold * .3, claw)));
  }
  for (const [c, L] of [[index, I], [outer, O]]) { const [a, b, z] = L.map(q => point(...q, side)), k = turn(BEND, c * 1.42, a), m = k.clone().multiply(turn(BEND, c * 1.62, b)); M.push(k, m, m.clone().multiply(turn(BEND, c * .5, z))); }
  return M;
}

/** Bends the points of one geometry. */
export class Fingers {
  constructor(geo, side, opt = {}) { this.bends = opt.bends; this.thumb = opt.thumb; this.pos = geo.attributes.position; this.nor = geo.attributes.normal; this.side = side; this.p0 = opt.p0 || this.pos.array.slice(); this.n0 = opt.n0 || this.nor.array.slice(); this.part = opt.part || pieces(this.p0, geo.index.array, side, opt); this.was = [9, 9, 9]; this.on = []; this.part.forEach((k, i) => { if (k && k < 255) this.on.push(i); }); }
  set(curl) {
    if (curl.every((c, i) => Math.abs(c - this.was[i]) < .004)) return false; this.was = [...curl]; const M = bend(curl, this.side, this.bends, this.thumb).map(m => m.elements), P = this.pos.array, N = this.nor.array, p = this.p0, n = this.n0;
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
