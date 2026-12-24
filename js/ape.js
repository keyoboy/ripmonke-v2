// The ape as pure data: bodies, joints and what is inside them. Every gore change is a small
// "op" so the host and all friends replay the same list and end up with the same ape.
import { clipGeometry, capGeometry, mergeGeometry, volume, loops } from './slice.js';

export const S = 0.62;
const v = (x, y, z) => [x * S, z * S, -y * S]; // blender -> three
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const sub = (a, b) => a.map((x, i) => x - b[i]);
const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Fur colours apes can spawn in. 0 is the original purple, which players keep. */
export const COLORS = [null, '#d81e1e', '#ff7a12', '#ffd21c', '#2fbf3a', '#1450e6', '#17c8d8', '#ff4fa8', '#22222a', '#f2f2f2', '#7a4a22'];
export const cleanColor = c => (Number.isInteger(c) && c > 0 && c < COLORS.length ? c : 0);

export const PARTS = ['Body', 'Head', 'UpperArmL', 'UpperArmR', 'ForearmL', 'ForearmR', 'HandL', 'HandR'];
export const MASS = { Body: 13, Head: 4, UpperArmL: 3, UpperArmR: 3, ForearmL: 2.2, ForearmR: 2.2, HandL: .9, HandR: .9 };
const sideJoints = (s, L) => {
  const sh = v(.25 * s, 0, .49), el = v(.55 * s, .15, .11), wr = v(.5 * s, -.25, -.37);
  const d = norm(sub(el, sh)), f = norm(sub(wr, el));
  return [
    { name: 'shoulder' + L, a: 'Body', b: 'UpperArm' + L, anchor: sh, axis: d, na: norm([s, .55, 0]), oa: -.03, nb: d, ob: .045 },
    { name: 'elbow' + L, a: 'UpperArm' + L, b: 'Forearm' + L, anchor: el, axis: f, na: d, oa: -.05, nb: f, ob: .04 },
    { name: 'wrist' + L, a: 'Forearm' + L, b: 'Hand' + L, anchor: wr, axis: f, na: f, oa: -.035, nb: f, ob: .022 },
  ];
};
export const JOINTS = [
  { name: 'neck', a: 'Body', b: 'Head', anchor: v(0, .03, .61), axis: [0, 1, 0], na: [0, 1, 0], oa: -.012, nb: [0, 1, 0], ob: .010 },
  ...sideJoints(1, 'L'), ...sideJoints(-1, 'R'),
];

const has = (b, n) => b.meshes.some(m => m.name === n);
// What has to be true before a hand can reach an item.
const REACH = {
  ribs: b => b.flags.chest, lungL: b => !has(b, 'ribs'), lungR: b => !has(b, 'ribs'), heart: b => !has(b, 'ribs'),
  liver: b => b.flags.chest, stomach: b => b.flags.chest, guts: b => b.flags.chest,
  kidneyL: b => !has(b, 'guts'), kidneyR: b => !has(b, 'guts'),
  jaw: b => b.flags.face, eyeL: b => b.flags.face, eyeR: b => b.flags.face, tongue: b => b.flags.face, skullcap: b => b.flags.face,
  brain: b => !has(b, 'skullcap'),
};
export const VITAL = new Set(['heart', 'brain']);
export const canReach = (b, name) => b.open && (b.flags.sliced || (REACH[name] ? REACH[name](b) : true));

function rng(seed) { let a = seed >>> 0 || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 4294967296; }; }

const flesh = r => (p, t) => {
  const k = .75 + .5 * r();
  if (t === 1) return [176 * k, 44 * k, 36 * k].map(c => Math.min(255, c));      // skin and fat at the rim
  return t ? [142 * k, 14 * k, 14 * k] : [92 * k, 5 * k, 8 * k];
};
const tone = m => { const c = m.geo.col, i = 0; const q = [c[i], c[i + 1], c[i + 2]].map(x => x * .8); return (p, t) => t === 1 ? q.map(x => Math.min(255, x * 1.35)) : q; };

/** Torn ribbons of meat around a cut outline. */
function tatters(outlines, n, r) {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  for (const segs of outlines) for (const [a, b] of segs) {
    if (r() < .35) continue;
    const len = .006 + r() * r() * .034, m = a.map((x, i) => (x + b[i]) / 2);
    const tip = m.map((x, i) => x + n[i] * len + (r() - .5) * .016);
    const base = pos.length / 3, k = .5 + r() * .5;
    for (const p of [a, b, tip]) { pos.push(...p); nor.push(...n); uv.push(0, 0); col.push(170 * k, 22 * k, 20 * k, 255); }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 1);
  }
  if (!idx.length) return null;
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), col: new Uint8Array(col), idx: new Uint32Array(idx) };
}

const gore = (name, geo) => ({ name, kind: 'gore', fur: false, geo });
const isSkin = m => m.kind === 'skin' || m.kind === 'flap';
const bounds = meshes => {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const m of meshes) for (let i = 0, p = m.geo.pos; i < p.length; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; }
  return { lo, hi, center: lo.map((x, i) => (x + hi[i]) / 2) };
};

export class Ape {
  constructor(asset, id, color = 0) {
    this.id = id; this.color = cleanColor(color); this.asset = asset; this.ops = []; this.alive = true;
    this.bodies = new Map();
    PARTS.forEach((part, i) => {
      const meshes = Object.values(asset.meshes).filter(m => m.part === part).map(m => ({ name: m.name, kind: m.kind, fur: m.fur, geo: m.geo }));
      this.bodies.set(i, { id: i, part, meshes, center: bounds(meshes.filter(isSkin)).center, open: false, pristine: true, flags: {}, wounds: [], mass: MASS[part] });
    });
    this.joints = JOINTS.map((j, i) => ({ ...j, i, partA: j.a, partB: j.b, a: PARTS.indexOf(j.a), b: PARTS.indexOf(j.b), state: 0 }));
    this.next = PARTS.length;
  }
  body(id) { return this.bodies.get(id); }
  jointsOf(id) { return this.joints.filter(j => j.state < 2 && (j.a === id || j.b === id)); }
  /** Ids of every body still attached to this one. */
  connected(id) {
    const s = new Set([id]), q = [id];
    while (q.length) { const c = q.pop(); for (const j of this.jointsOf(c)) { const o = j.a === c ? j.b : j.a; if (!s.has(o)) { s.add(o); q.push(o); } } }
    return s;
  }

  /** Applies an op. Returns a change record, or null when the op does nothing. */
  apply(op) {
    const f = this['op_' + op.t];
    const r = f ? f.call(this, op) : null;
    if (r) {
      // wounds are capped, so old ones can drop out of the replay list
      this.ops.push(op);
      if (this.ops.length > 220) { const i = this.ops.findIndex(o => o.t === 'wound'); if (i >= 0) this.ops.splice(i, 1); }
    }
    return r;
  }

  op_die() { if (!this.alive) return null; this.alive = false; return { changed: [] }; }

  op_wound({ b, p, r, k }) {
    const B = this.body(b); if (!B) return null;
    B.wounds.push([p[0], p[1], p[2], k ? r : -r]);
    if (B.wounds.length > 10) B.wounds.splice(B.wounds.findIndex(w => w[3] < 0) >= 0 ? B.wounds.findIndex(w => w[3] < 0) : 0, 1);
    return { changed: [] };
  }

  op_dis({ j }) { const J = this.joints[j]; if (!J || J.state) return null; J.state = 1; return { changed: [], dislocated: J }; }

  op_tear({ j }) {
    const J = this.joints[j]; if (!J || J.state === 2) return null;
    J.state = 2;
    const r = rng(977 + j * 31 + this.id * 7);
    const A = this.body(J.a), B = this.body(J.b);
    if (A) this.stump(A, J.na, J.anchor, J.oa, r);
    if (B) this.stump(B, J.nb.map(x => -x), J.anchor, -J.ob, r);
    if (j === 0) {
      this.alive = false;
      const bone = m => m.name === 'spine'; // the backbone slides out with the head
      if (A && B && A.meshes.some(bone)) { B.meshes.push(...A.meshes.filter(bone)); A.meshes = A.meshes.filter(m => !bone(m)); B.flags.spine = true; }
    }
    return { changed: [A, B].filter(Boolean), torn: J };
  }

  /** Trims the rounded end of a part and leaves raw, ragged meat with the bone sticking out. */
  stump(B, n, anchor, off, r) {
    const d = dot(n, add(anchor, n, off));
    const segs = [], keep = [], extra = [];
    for (const m of B.meshes) {
      if (!isSkin(m) && m.kind !== 'inner') { keep.push(m); continue; }
      const c = clipGeometry(m.geo, n, d);
      if (!c || !c.neg) { keep.push(m); continue; }
      if (isSkin(m)) segs.push(...c.cap.flat());
      keep.push({ ...m, geo: c.neg });
    }
    if (segs.length) {
      const out = loops(segs);
      extra.push(gore('stump', mergeGeometry([capGeometry(out, n, -.002, flesh(r)), tatters(out, n, r)])));
    }
    B.meshes = keep.concat(extra.filter(m => m.geo));
    B.open = true; B.pristine = false; B.flags.torn = true;
    B.wounds.push([...add(anchor, n, off), .085]);
  }

  detach(B, pick, id, mass) {
    const got = B.meshes.filter(pick); if (!got.length) return null;
    B.meshes = B.meshes.filter(m => !pick(m)); B.pristine = false; B.open = true;
    const N = { id, part: B.part, meshes: got, center: bounds(got).center, open: true, pristine: false, flags: { loose: true }, wounds: B.wounds.slice(), mass, gib: true };
    this.bodies.set(id, N); this.next = Math.max(this.next, id + 1);
    return N;
  }

  op_flap({ b, id }) {
    const B = this.body(b); if (!B || this.bodies.has(id)) return null;
    const N = this.detach(B, m => m.kind === 'flap' || m.kind === 'flap_inner', id, .8);
    if (!N) return null;
    const chest = B.part === 'Body'; B.flags[chest ? 'chest' : 'face'] = true; N.flags.flap = true;
    return { changed: [B], added: [N], from: B, flap: chest ? 'chest' : 'face' };
  }

  op_item({ b, name, id }) {
    const B = this.body(b); if (!B || this.bodies.has(id) || !B.meshes.some(m => m.kind === 'item' && m.name === name)) return null;
    const N = this.detach(B, m => m.name === name && m.kind === 'item', id, .4);
    N.item = name;
    if (VITAL.has(name) && !B.gib) this.alive = false;
    return { changed: [B], added: [N], from: B, item: name };
  }

  op_slice({ b, n, d, id }) {
    const B = this.body(b); if (!B || this.bodies.has(id)) return null;
    const r = rng(id * 131 + this.id), P = [], N = [], skin = [], caps = [];
    let hit = false;
    for (const m of B.meshes) {
      const c = clipGeometry(m.geo, n, d);
      if (!c) { const p = m.geo.pos; (dot(n, p) > d ? P : N).push(m); continue; }
      hit = true;
      P.push({ ...m, geo: c.pos }); N.push({ ...m, geo: c.neg });
      if (isSkin(m)) skin.push(...c.cap.flat());
      else if (m.kind === 'item' || m.kind === 'frame') caps.push([m, c.cap]);
    }
    if (!hit || !P.length || !N.length) return null;
    // refuse shavings too thin to be worth a body
    const size = L => { const q = bounds(L); return Math.min(...q.hi.map((x, i) => x - q.lo[i])); };
    if (size(P) < .008 || size(N) < .008) return null;
    const m = n.map(x => -x);
    if (skin.length) {
      const o = loops(skin);
      P.push(gore('cut', capGeometry(o, m, 0, flesh(r)))); N.push(gore('cut', capGeometry(o, n, 0, flesh(r))));
    }
    const lift = skin.length ? .0014 : 0;
    for (const [q, o] of caps) { P.push(gore('cut', capGeometry(o, m, lift, tone(q)))); N.push(gore('cut', capGeometry(o, n, lift, tone(q)))); }
    for (const L of [P, N]) for (let i = L.length; i--;) if (!L[i].geo) L.splice(i, 1);
    const mine = this.jointsOf(b), side = j => dot(n, j.anchor) > d;
    // the piece still hanging from the ape keeps its id
    const root = mine.find(j => j.b === b) || mine.find(j => j.i === 0) || mine[0];
    const vol = L => { const q = bounds(L); return q.hi.reduce((s, x, i) => s * (x - q.lo[i]), 1); };
    const keepPos = root ? side(root) : vol(P) >= vol(N);
    const keep = keepPos ? P : N, lose = keepPos ? N : P;
    const share = vol(lose) / (vol(lose) + vol(keep) || 1);
    const New = { id, part: B.part, meshes: lose, center: bounds(lose).center, open: true, pristine: false, flags: { ...B.flags, sliced: true, loose: true }, wounds: B.wounds.slice(), mass: Math.max(.2, B.mass * share), item: B.item, gib: B.gib || share < .25 };
    B.meshes = keep; B.oldCenter = B.center; B.center = bounds(keep).center; B.mass = Math.max(.2, B.mass * (1 - share)); B.open = true; B.pristine = false; B.flags.sliced = true;
    this.bodies.set(id, New); this.next = Math.max(this.next, id + 1);
    const moved = mine.filter(j => side(j) !== keepPos);
    for (const j of moved) { if (j.a === b) j.a = id; else j.b = id; }
    if (moved.length) New.gib = false;
    if (B.part === 'Body' || B.part === 'Head') if (!B.item && !B.flags.flap) this.alive = false;
    return { changed: [B], added: [New], from: B, moved, sliced: { n: keepPos ? m : n, B, New } };
  }

  op_gone({ b }) {
    const B = this.body(b); if (!B) return null;
    for (const j of this.jointsOf(b)) j.state = 2;
    this.bodies.delete(b);
    return { changed: [], removed: [B] };
  }
}

/** Closest thing a hand at rest-space point p would take hold of in this body. */
export function pickInside(B, p) {
  let best = null, bd = .055;
  if (B.open && !B.gib) for (const m of B.meshes) {
    if (m.kind !== 'item' || !canReach(B, m.name)) continue;
    const pos = m.geo.pos, step = Math.max(1, Math.floor(pos.length / 3 / 160)) * 3; let d = 1e9;
    for (let i = 0; i < pos.length; i += step) d = Math.min(d, Math.hypot(pos[i] - p[0], pos[i + 1] - p[1], pos[i + 2] - p[2]));
    if (d < bd) { bd = d; best = { kind: 'item', name: m.name }; }
  }
  if (best) return best;
  if (!B.gib && B.meshes.some(m => m.kind === 'flap')) {
    const chest = B.part === 'Body';
    const w = chest ? v(.16, -.09, .5) : v(.13, -.10, .93), lo = chest ? .085 * S : .63 * S;
    if (Math.abs(p[0]) < w[0] && p[1] > lo && p[1] < w[1] && p[2] > w[2]) return { kind: 'flap', name: chest ? 'chest' : 'face' };
  }
  return { kind: 'part', name: B.part };
}
export { volume };
