// Raw meat as plain triangles: torn ends, hanging strips and clean cut faces. Nothing is drawn here,
// and nothing is left to chance: the host and every friend have to end up with the same shapes.
// Each vertex carries two numbers in its uv for the shader in gore.js: how deep it lies (metres
// under the skin, or how far a strip hangs down) and what it is made of.
import { ShapeUtils, Vector2 } from '../vendor/three.module.js';
import { loops } from './slice.js';

export const MADE = { wall: 0, bone: 1, muscle: 2, organ: 3, lung: 4, gut: 5, brain: 6, eye: 7, heart: 8, tongue: 9, torn: 10, limb: 11, belly: 12, head: 13, marrow: 14, slab: 15, tube: 16, bundle: 17, strand: 18, thread: 19, wire: 20, scrap: 21, skull: 22, crown: 23, rib: 24, vessel: 25, liver: 26, kidney: 27, enamel: 28 };
// what a mesh is made of; what it looks like when it is cut, how thick its outer layer is then, and in what colour
const STUFF = [
  [/rib(?:s|[LR][1-7])|spine|cage|skull|jaw|neck|humerus|ulna|bones/, 'bone', 'marrow', .0024, [226, 204, 168]], [/bicep|flexor|pack|deltoid/, 'muscle'], [/lung/, 'lung', 'slab', .001, [168, 78, 76]],
  [/guts|stomach/, 'gut', 'tube', .0021, [214, 122, 108]], [/heart/, 'heart', 'tube', .0085, [150, 26, 24]], [/brain/, 'brain', 'slab', .003, [222, 168, 152]], [/liver|kidney/, 'organ', 'slab', .001, [104, 34, 24]], [/eye/, 'eye', 'slab', .001, [214, 206, 190]], [/tongue/, 'tongue', 'slab', .001, [190, 70, 70]],
];
const stuff = name => STUFF.find(s => s[0].test(name));
export const madeOf = name => MADE[stuff(name)?.[1] || 'wall'];
/** How to fill the cut through that mesh, or null when the flesh around it shows it already. */
export const cutLook = name => { const s = stuff(name); return s?.[2] ? { made: MADE[s[2]], wall: s[3], color: s[4], fill: /skull/.test(name) } : null; };

const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
/** Two directions that span the plane of n. */
const plane = n => { const u = unit(cross(Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], n)); return [u, cross(n, u)]; };

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth noise from 0 to 1, always the same at the same place. f is how many lumps fit in a metre. */
export function lump(p, f) {
  const x = p[0] * f + 100, y = p[1] * f + 100, z = p[2] * f + 100, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(hash(i, j, k), hash(i + 1, j, k), u), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}

function soup() {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  return {
    idx, take(g) { if (!g) return; const v = pos.length / 3; for (const [to, from] of [[pos, g.pos], [nor, g.nor], [uv, g.uv], [col, g.col]]) for (const x of from) to.push(x); for (const i of g.idx) idx.push(i + v); },
    put(p, n, d, m, c = [150, 20, 18]) { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); uv.push(d, m); col.push(c[0], c[1], c[2], 255); return pos.length / 3 - 1; },
    done: () => (idx.length ? { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), col: new Uint8Array(col), idx: new Uint32Array(idx) } : null),
  };
}
/** Middle and size of a loose bunch of outline pieces. */
function middle(segs) {
  const c = [0, 0, 0]; let l = 0, r = 0; for (const [a, b] of segs) { const w = len(sub(a, b)); l += w; for (let k = 0; k < 3; k++) c[k] += (a[k] + b[k]) * .5 * w; }
  if (l < 1e-5) return null; for (let k = 0; k < 3; k++) c[k] /= l; for (const [a, b] of segs) r += len(sub(mix(a, b, .5), c)) * len(sub(a, b)); return { c, r: r / l, l };
}

/** How far the raw end bulges out at a point: lumps of muscle, with a hollow around the bone. t is 1 at the skin and 0 in the middle. */
const bulge = (p, t, amp, pit) => { const e = Math.min(1, (1 - t) * 3.4), h = Math.max(0, 1 - t * 2.2); return amp * (e * (lump(p, 46) * .95 + lump(p, 128) * .45) - h * h * pit); };
const RINGS = [1, .92, .8, .62, .42, .24, .12, 0];
/** The raw end where something was torn off: uneven, unlike a cut. */
export function tornCap(outlines, n, lift = 0, pit = .5, made = MADE.torn, rings = RINGS) {
  const s = soup(), [u, v] = plane(n), E = .004;
  for (const segs of outlines) {
    const m = segs.length > 2 && middle(segs); if (!m) continue; const amp = Math.min(.024, m.r * .34);
    const at = (p, t) => { const q = mix(m.c, p, t), h = bulge(q, t, amp, pit), du = (bulge(add(q, u, E), t, amp, pit) - h) / E, dv = (bulge(add(q, v, E), t, amp, pit) - h) / E; return s.put(add(q, n, h + lift), unit(add(add(n, u, -du), v, -dv)), (1 - t) * len(sub(p, m.c)), made); };
    for (const [a, b] of segs) {
      const f = dot(cross(sub(a, m.c), sub(b, m.c)), n) >= 0, A = f ? a : b, B = f ? b : a; if (len(sub(a, b)) < 1e-7) continue;
      let i = at(A, 1), j = at(B, 1); for (let k = 1; k < rings.length; k++) { if (!rings[k]) { s.idx.push(i, j, at(m.c, 0)); break; } const x = at(A, rings[k]), y = at(B, rings[k]); s.idx.push(i, j, y, i, y, x); i = x; j = y; }
    }
  }
  return s.done();
}

/** Torn skin that hangs on past the edge, still with its fur. edges: [a, b, uvA, uvB] along the rim.
 *  How far a point hangs down goes into the colour's alpha, which fur does not use: 1 mm per 4 steps. */
export function rags(edges, n) {
  const m = middle(edges); if (!m) return null; const pos = [], nor = [], uv = [], col = [], idx = [], ROWS = 4, out = p => { const o = sub(p, m.c); return unit(add(o, n, -dot(o, n))); };
  const tall = p => { const k = lump(p, 72), h = lump(p, 270), t = Math.min(1, Math.max(0, (k - .57) / .2)); return .0012 + .0075 * h + t * t * (3 - 2 * t) * Math.min(.05, m.r * .7) * (.35 + .8 * h); };
  for (const [a, b, ua, ub] of edges) {
    const l = len(sub(b, a)); if (l < 1e-6) continue; const parts = Math.max(1, Math.min(9, Math.round(l / .0045))), flip = dot(cross(sub(b, a), n), out(mix(a, b, .5))) < 0;
    for (let i = 0; i < parts; i++) {
      const base = pos.length / 3;
      for (const t of [i / parts, (i + 1) / parts]) { const p = mix(a, b, t), q = mix(ua, ub, t), o = out(p), L = tall(p), curl = .25 + .5 * lump(p, 40); for (let k = 0; k <= ROWS; k++) { const f = k / ROWS, w = add(add(p, n, L * f * (1 - .35 * f)), o, L * curl * f * f); pos.push(...w); nor.push(...unit(add(o, n, -.9 * f))); uv.push(q[0], q[1]); col.push(255, 255, 255, 255 - Math.min(200, Math.round(L * .75 * f * f * 4000))); } }
      for (let k = 0; k < ROWS; k++) { const x = base + k, y = base + ROWS + 1 + k; if (flip) idx.push(x, x + 1, y + 1, x, y + 1, y); else idx.push(x, y + 1, x + 1, x, y, y + 1); }
    }
  }
  return idx.length ? { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), col: new Uint8Array(col), idx: new Uint32Array(idx) } : null;
}

const MEAT = [128, 16, 15], SINEW = [206, 158, 122], NERVE = [222, 200, 138], VESSEL = [168, 44, 44], VEIN = [84, 18, 34], PIPE = [214, 160, 142];
/** Muscle, sinew, nerves and blood vessels that stick out of a torn end and hang down. r: the seeded dice. */
export function strands(outlines, n, r, neck = false, pit = .5) {
  const s = soup();
  for (const segs of outlines) {
    const m = segs.length > 2 && middle(segs); if (!m || m.r < .012) continue; const amp = Math.min(.024, m.r * .34), pick = () => segs[Math.floor(r() * segs.length)];
    /** One strip or tube along a bent line, `sides` round. */
    const line = (root, dir, L, w0, w1, sides, col, sag, open) => {
      const [u, v] = plane(dir), bend = add([0, 0, 0], u, (r() - .5) * L * .7), RN = open ? 2 : 4; let last = null, lastC = root;
      for (let k = 0; k <= RN; k++) {
        const f = k / RN, c = add(add(root, dir, L * f), bend, f * f), w = w0 + (w1 - w0) * f, ring = [];
        for (let i = 0; i < sides; i++) { const a = i / sides * 6.2832, o = add(mix([0, 0, 0], u, Math.cos(a)), v, Math.sin(a)); ring.push(s.put(add(c, o, w), o, sag * f * f, MADE.strand, col.map(x => x * (.8 + .25 * f)))); }
        if (last) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; s.idx.push(last[i], ring[j], ring[i], last[i], last[j], ring[j]); }
        last = ring; lastC = c;
      }
      if (open) { const e = add(lastC, dir, -.0012), hub = s.put(e, dir, sag, MADE.strand, [18, 1, 2]), rim = last.map((_, i) => { const a = i / sides * 6.2832; return s.put(add(add(e, u, Math.cos(a) * w1 * .72), v, Math.sin(a) * w1 * .72), dir, sag, MADE.strand, [26, 2, 3]); }); rim.forEach((x, i) => s.idx.push(hub, x, rim[(i + 1) % sides])); last.forEach((x, i) => { const j = (i + 1) % sides; s.idx.push(x, last[j], rim[j], x, rim[j], rim[i]); }); }
    };
    const place = t => { const [a, b] = pick(), p = mix(a, b, r()), q = mix(m.c, p, t), o = sub(p, m.c); return [add(q, n, bulge(q, t, amp, pit) - .005), unit(add(o, n, -dot(o, n)))]; };
    const many = Math.round(9 + m.r * 190);
    for (let i = 0; i < many; i++) { const [q, o] = place(.30 + .60 * r()), kind = r(), L = .012 + r() * r() * .07, w = kind < .62 ? .0022 + r() * .0042 : .0009 + r() * .0013; line(q, unit(add(add(n, o, r() * .9), plane(n)[0], (r() - .5) * .7)), L, w, w * .16, 3, kind < .62 ? MEAT : kind < .86 ? SINEW : NERVE, L * (.35 + .4 * r())); }
    for (const [col, w] of neck ? [[PIPE, .0085], [VEIN, .0055], [VESSEL, .0034], [VEIN, .0032]] : [[VESSEL, .0031], [VEIN, .0036]]) { const [q, o] = place(neck ? .40 + .2 * r() : .4 + .3 * r()); line(q, unit(add(n, o, .15 + r() * .4)), .009 + r() * .014, w, w * 1.05, 7, col, .003, true); }
  }
  return s.done();
}

/** The colours of the cables in a machine. */
export const WIRES = [[22, 20, 22], [150, 18, 14], [24, 22, 24], [214, 150, 22], [28, 60, 168], [120, 122, 120], [196, 92, 30]];
/** Torn cables that hang out of a metal limb, with bare copper at the end. r: the seeded dice. */
export function wires(outlines, n, r) {
  const s = soup(), SIDES = 5, STEPS = 5;
  for (const segs of outlines) {
    const m = segs.length > 2 && middle(segs); if (!m || m.r < .008) continue;
    for (let i = Math.round(8 + m.r * 170); i--;) {
      const [a, b] = segs[Math.floor(r() * segs.length)], q = mix(m.c, mix(a, b, r()), .1 + .68 * r()), o0 = sub(q, m.c), out = unit(add(o0, n, -dot(o0, n))), L = .022 + r() * r() * .10, w = .0013 + r() * .0019, col = WIRES[Math.floor(r() * WIRES.length)], dir = unit(add(add(n, out, r() * .8), plane(n)[0], (r() - .5) * .8)), [u, v] = plane(dir), bend = add(mix([0, 0, 0], u, (r() - .5) * L * .9), v, (r() - .5) * L * .9), sag = L * (.3 + .5 * r()); let last = null;
      for (let k = 0; k <= STEPS; k++) {
        const f = k / STEPS, bare = k === STEPS, c = add(add(add(q, n, -.004), dir, L * f), bend, f * f), ring = [], W = bare ? w * .45 : w, C = f > .85 ? [196, 104, 44] : col;
        for (let j = 0; j < SIDES; j++) { const t = j / SIDES * 6.2832, o = add(mix([0, 0, 0], u, Math.cos(t)), v, Math.sin(t)); ring.push(s.put(add(c, o, W), o, sag * f * f, MADE.wire, C)); }
        if (last) for (let j = 0; j < SIDES; j++) { const h = (j + 1) % SIDES; s.idx.push(last[j], ring[h], ring[j], last[j], last[h], ring[h]); } last = ring;
      }
    }
  }
  return s.done();
}

const key = p => Math.round(p[0] * 2e4) + ',' + Math.round(p[1] * 2e4) + ',' + Math.round(p[2] * 2e4);
/** Strings loose outline pieces together into lines that go all the way round, where they can. */
export function chain(segs) {
  segs = segs.filter(([a, b]) => key(a) !== key(b)); const at = new Map(), used = new Uint8Array(segs.length), out = [];
  segs.forEach((s, i) => { for (const p of s.slice(0, 2)) { const k = key(p); if (!at.has(k)) at.set(k, []); at.get(k).push(i); } });
  const walk = p => { const pts = []; for (let k = key(p); ;) { const i = at.get(k).find(x => !used[x]); if (i === undefined) return pts; used[i] = 1; const q = key(segs[i][0]) === k ? segs[i][1] : segs[i][0]; pts.push(q); k = key(q); } };
  segs.forEach((s, i) => { if (used[i]) return; used[i] = 1; const f = walk(s[1]), closed = f.length > 1 && key(f[f.length - 1]) === key(s[0]); if (closed) f.pop(); out.push({ pts: [...(closed ? [] : walk(s[0]).reverse()), s[0], s[1], ...f], closed }); });
  // ends that almost touch belong together: two pieces of skin met there
  for (let i = 0; i < out.length; i++) for (let j = 0; !out[i].closed && j < out.length; j++) {
    const A = out[i], B = out[j], e = A.pts[A.pts.length - 1], near = p => len(sub(p, e)) < .004; if (i === j) { if (A.pts.length > 3 && near(A.pts[0])) A.closed = true; continue; } if (B.closed) continue;
    const head = near(B.pts[0]), tail = near(B.pts[B.pts.length - 1]); if (!head && !tail) continue; A.pts.push(...(head ? B.pts : [...B.pts].reverse())); out.splice(j, 1); if (j < i) i--; j = -1;
  }
  return out.filter(o => o.pts.length > 2);
}
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };
const inside = (q, p) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > q[1]) !== (p[j][1] > q[1]) && q[0] < (p[j][0] - p[i][0]) * (q[1] - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };

/** The cut through a whole body part: everything inside the outermost skin, with the true distance to
 *  that skin. Skin comes in overlapping pieces, and may have an opening in it. apart: every piece
 *  gets a face of its own, because they move: fingers. */
export function skinFace(segs, n, { wall = .02, made = MADE.limb, apart = false } = {}) {
  if (!segs.length) return null;
  const [u, v] = plane(n), s = soup(), flat = p => [dot(p, u), dot(p, v)], groups = [];
  for (const g of loops(segs)) { const p = g.map(([a, b]) => [flat(a), flat(b)]), box = [1e9, 1e9, -1e9, -1e9]; for (const e of p) for (const q of e) { box[0] = Math.min(box[0], q[0]); box[1] = Math.min(box[1], q[1]); box[2] = Math.max(box[2], q[0]); box[3] = Math.max(box[3], q[1]); } groups.push({ p, box }); }
  if (!apart) for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) { const a = groups[i].box, b = groups[j].box; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) { groups[i] = { p: [...groups[i].p, ...groups[j].p], box: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] }; groups.splice(j, 1); j = i; } }
  const size = g => (g.box[2] - g.box[0]) * (g.box[3] - g.box[1]); if (apart) groups.sort((a, b) => size(b) - size(a)); const h0 = dot(n, segs[0][0]); let h = h0, nth = 0; const to3 = q => add(add(add([0, 0, 0], u, q[0]), v, q[1]), n, h), DEEP = [0, .0010, .0030, .0080, .0135, .024];
  for (const { p } of groups) {
    if (apart) h = h0 + .0012 * nth / (nth++ + 4); // where two of them overlap, the smaller one is on top
    let l = 0; const c = [0, 0]; for (const [a, b] of p) { const w = Math.hypot(a[0] - b[0], a[1] - b[1]); l += w; c[0] += (a[0] + b[0]) / 2 * w; c[1] += (a[1] + b[1]) / 2 * w; } if (l < .004) continue; c[0] /= l; c[1] /= l;
    const angles = [...p.flatMap(e => e.map(q => Math.atan2(q[1] - c[1], q[0] - c[0]))), ...Array.from({ length: 24 }, (_, i) => -Math.PI + (i + .5) / 24 * 2 * Math.PI)].sort((a, b) => a - b).filter((a, i, A) => !i || a - A[i - 1] > .02);
    const far = angles.map(t => { const x = Math.cos(t), y = Math.sin(t); let f = 0; for (const [a, b] of p) { const ax = a[0] - c[0], ay = a[1] - c[1], dx = b[0] - a[0], dy = b[1] - a[1], q = x * dy - y * dx; if (Math.abs(q) < 1e-9) continue; const r = (ax * dy - ay * dx) / q, k = (ax * y - ay * x) / q; if (r > 0 && k >= -1e-3 && k <= 1.001) f = Math.max(f, r); } return f; });
    const N = angles.length, hit = far.map(f => f > 0); if (hit.filter(Boolean).length < N * .45) { const o = cutFace(p.map(e => e.map(to3)), n, { wall, made }); s.take(o); continue; }
    const rim = angles.map((t, i) => [c[0] + Math.cos(t) * far[i], c[1] + Math.sin(t) * far[i]]);
    for (let i = 0; i < N; i++) if (!hit[i]) { let a = i, b = i; while (!hit[(a + N) % N]) a--; while (!hit[b % N]) b++; const A = rim[(a + N) % N], B = rim[b % N], t = angles[i], x = Math.cos(t), y = Math.sin(t), dx = B[0] - A[0], dy = B[1] - A[1], q = x * dy - y * dx, r = Math.abs(q) > 1e-9 ? ((A[0] - c[0]) * dy - (A[1] - c[1]) * dx) / q : 0; far[i] = Math.max(0, Math.min(r, .3)); }
    for (let i = 0; i < N; i++) if (!hit[i]) rim[i] = [c[0] + Math.cos(angles[i]) * far[i], c[1] + Math.sin(angles[i]) * far[i]];
    const skin = rim.map((q, i) => [q, rim[(i + 1) % N], hit[i] && hit[(i + 1) % N]]).filter(e => e[2]);
    const deep = q => { let d = 1; for (const [a, b] of skin) { const x = b[0] - a[0], y = b[1] - a[1], k = Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / (x * x + y * y || 1))); d = Math.min(d, Math.hypot(a[0] + x * k - q[0], a[1] + y * k - q[1])); } return Math.min(d, .2); };
    const rows = rim.map((q, i) => { const f = far[i]; return [...DEEP.map(d => Math.min(d, f * .85)), f * .92].map((d, k) => { const t = f ? 1 - d / f : 0, w = [c[0] + (q[0] - c[0]) * t, c[1] + (q[1] - c[1]) * t]; return s.put(to3(w), n, k || !hit[i] ? deep(w) : 0, made); }); }), hub = s.put(to3(c), n, deep(c), made);
    for (let i = 0; i < N; i++) { const a = rows[i], b = rows[(i + 1) % N]; for (let k = 0; k + 1 < a.length; k++) s.idx.push(a[k], b[k], b[k + 1], a[k], b[k + 1], a[k + 1]); s.idx.push(a[a.length - 1], b[b.length - 1], hub); }
  }
  return s.done();
}

/** A clean cut through something. The outer `wall` metres become a ring of their own, so the shader
 *  can paint skin, fat, bone or gut around what is inside. Outlines within outlines are holes. */
export function cutFace(segs, n, { lift = 0, wall = .002, made = MADE.slab, color = [150, 14, 14], fill = false } = {}) {
  const s = soup(), [u, v] = plane(n), lines = chain(segs); if (!lines.length) return null; const h = dot(n, lines[0].pts[0]) + lift;
  const to3 = q => add(add(add([0, 0, 0], u, q[0]), v, q[1]), n, h), rim = color.map(x => Math.min(255, x * 1.3)), hollow = made === MADE.tube ? 1 : 0;
  const L = lines.map(l => { let p = l.pts.map(q => [dot(q, u), dot(q, v)]); const near = Math.min(.0012, wall * .4); p = p.filter((q, i) => !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > near); let a = area(p); if (a < 0) { p.reverse(); a = -a; } return { p, a, open: !l.closed, holes: [] }; }).filter(l => l.p.length > 2 && l.a > 2e-7).sort((x, y) => y.a - x.a);
  L.forEach((l, i) => { const over = L.slice(0, i).filter(o => inside(l.p[0], o.p)); l.hole = over.length % 2 === 1; if (l.hole) over[over.length - 1].holes.push(l); });
  for (const l of L) {
    if (l.hole) { if (fill) { const q = l.p.map(c => new Vector2(...c)), C = q.map(c => s.put(to3([c.x, c.y]), n, 1, MADE.belly)); for (const t of ShapeUtils.triangulateShape(q, [])) s.idx.push(...t.map(i => C[i])); } continue; } const p = l.p, // the hollow of a skull is dark
       N = p.length; let round = 0; for (let i = 0; i < N; i++) round += Math.hypot(p[(i + 1) % N][0] - p[i][0], p[(i + 1) % N][1] - p[i][1]);
    const w = Math.min(wall, .8 * l.a / round), ends = l.open ? [0, N - 1] : []; // where an opening was, there is no skin
    const q = p.map((c, i) => { // the same outline a little further in
      if (ends.includes(i)) return c; const a = p[(i + N - 1) % N], b = p[(i + 1) % N], e = (x, y) => { const d = [y[0] - x[0], y[1] - x[1]], k = Math.hypot(...d) || 1; return [-d[1] / k, d[0] / k]; }, m = e(a, c), o = e(c, b), t = [m[0] + o[0], m[1] + o[1]], k = Math.max(.65, (t[0] * t[0] + t[1] * t[1]) / 2); return [c[0] + t[0] / k * w, c[1] + t[1] / k * w];
    });
    const marrow = made === MADE.marrow, depth = marrow ? Math.max(.0024, w) : w;
    const A = p.map(c => s.put(to3(c), n, 0, made, rim));
    const B = q.map(c => s.put(to3(c), n, depth, made, color));
    for (let i = 0; i < N; i++) {
      const j = (i+1)%N;
      s.idx.push(A[i], A[j], B[j], A[i], B[j], B[i]);
      // Faceted splinters at the hard outer edge, leaving the softer core visible.
      if (!marrow || w < .0003) continue;
      const a = to3(p[i]), b = to3(p[j]), c = to3(q[i]);
      const chip = hash(...a.map(x => Math.round(x*1e5)));
      if (chip < .32 || len(sub(a,b)) < .0006) continue;
      const tip = add(mix(a,b,.12+.56*chip),n,w*(.22+1.48*chip**3));
      for (const [u,v] of [[a,b],[b,c],[c,a]]) {
        const normal = unit(cross(sub(v,u),sub(tip,u)));
        for (const point of [u,v,tip]) s.idx.push(s.put(point,normal,.00026,made,rim));
      }
    }
    const rings = [q, ...l.holes.map(o => o.p)].map(o => o.map(c => new Vector2(...c))), tri = ShapeUtils.triangulateShape(rings[0], rings.slice(1)), pts = rings.flat(), C = pts.map(c => s.put(to3([c.x, c.y]), n, hollow || depth, made, color));
    for (const [a, b, c] of tri) { const x = pts[a], y = pts[b], z = pts[c], ok = (y.x - x.x) * (z.y - x.y) - (y.y - x.y) * (z.x - x.x) >= 0; s.idx.push(C[a], ok ? C[b] : C[c], ok ? C[c] : C[b]); }
  }
  return s.done();
}
