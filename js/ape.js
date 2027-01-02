// The ape as pure data: bodies, joints and what is inside them. Every gore change is a small
// "op" so the host and all friends replay the same list and end up with the same ape.
import { clipGeometry, mergeGeometry, volume, loops } from './slice.js';
import { fracture, isRib, ribAt } from './ribs.js';
import { MADE, tornCap, rags, strands, wires, skinFace, cutFace, cutLook } from './meat.js';

export const S = 0.62;
const v = (x, y, z) => [x * S, z * S, -y * S]; // blender -> three
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const sub = (a, b) => a.map((x, i) => x - b[i]);
const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Fur colours apes can spawn in. 0 is the original purple, which players keep. */
export const COLORS = [null, '#d81e1e', '#ff7a12', '#ffd21c', '#2fbf3a', '#1450e6', '#17c8d8', '#ff4fa8', '#22222a', '#f2f2f2', '#7a4a22'];
export const cleanColor = c => (Number.isInteger(c) && c > 0 && c < COLORS.length ? c : 0);

/** The bodies a player can have. What each is made of comes from models.js. */
export const SHAPES = ['APE', 'FLESHY', 'ROBOT', 'GIGAMONK', 'THRAGG', 'HELLO HELLO'], FLESHY = 1, ROBOT = 2, GIGA = 3, THRAGG = 4, HELLO = 5;
export const cleanShape = s => (Number.isInteger(s) && s > 0 && s < SHAPES.length ? s : 0);

export const PARTS = ['Body', 'Head', 'UpperArmL', 'UpperArmR', 'ForearmL', 'ForearmR', 'HandL', 'HandR'];
export const MASS = { Body: 13, Head: 4, UpperArmL: 3, UpperArmR: 3, ForearmL: 2.2, ForearmR: 2.2, HandL: .9, HandR: .9 };
const sideJoints = (s, L, [sx, sy, sz] = [.25, 0, .49], [ex, ey, ez] = [.55, .15, .11], [oa, ob] = [-.03, .045]) => {
  const sh = v(sx * s, sy, sz), el = v(ex * s, ey, ez), wr = v(.5 * s, -.25, -.37);
  const d = norm(sub(el, sh)), f = norm(sub(wr, el));
  return [
    { name: 'shoulder' + L, a: 'Body', b: 'UpperArm' + L, anchor: sh, axis: d, na: norm([s, .55, 0]), oa, nb: d, ob },
    { name: 'elbow' + L, a: 'UpperArm' + L, b: 'Forearm' + L, anchor: el, axis: f, na: d, oa: -.05, nb: f, ob: .04 },
    { name: 'wrist' + L, a: 'Forearm' + L, b: 'Hand' + L, anchor: wr, axis: f, na: f, oa: -.035, nb: f, ob: .022 },
  ];
};
const NECK = { name: 'neck', a: 'Body', b: 'Head', anchor: v(0, .03, .61), axis: [0, 1, 0], na: [0, 1, 0], oa: -.012, nb: [0, 1, 0], ob: .010 };
export const JOINTS = [NECK, ...sideJoints(1, 'L'), ...sideJoints(-1, 'R')];
/** Gigamonk is much wider at the shoulders. The same numbers are in tools/build_giga.py. */
const GIGA_ARM = [[.3145, .0085, .4505], [.60, .10, .05], [-.03, .045]], GIGA_JOINTS = [NECK, ...sideJoints(1, 'L', ...GIGA_ARM), ...sideJoints(-1, 'R', ...GIGA_ARM)];
export const jointsFor = shape => (shape === GIGA ? GIGA_JOINTS : JOINTS);

const has = (b, n) => b.meshes.some(m => m.name === n);
// What has to be true before a hand can reach an item.
const exposed = (b, side) => !has(b, 'ribs') || (b.flags.chest &&
  [2,3,4].some(tier => b.flags.cracks?.includes('rib'+side+tier) && !has(b, 'rib'+side+tier)));
const REACH = {
  ribs: b => b.flags.chest, lungL: b => exposed(b,'L'), lungR: b => exposed(b,'R'), heart: b => exposed(b,'L'),
  liver: b => b.flags.chest, stomach: b => b.flags.chest, guts: b => b.flags.chest,
  kidneyL: b => !has(b, 'guts'), kidneyR: b => !has(b, 'guts'),
  jaw: b => b.flags.face, eyeL: b => b.flags.face, eyeR: b => b.flags.face, tongue: b => b.flags.face, skullcap: b => b.flags.face,
  brain: b => !has(b, 'skullcap'),
};
export const VITAL = new Set(['heart', 'brain']);
export const canReach = (b, name) => b.open && !b.sealed && !b.flags.smashed && (b.flags.sliced || (isRib(name) ? b.flags.chest : REACH[name] ? REACH[name](b) : true));

/** A player without a head lies there like a dead ape until they heal: it was torn off, it burst, or less than this much of it is left on the neck. */
const ENOUGH = .7;
export const headless = m => { const B = m.body(1); return !B || !!B.flags.smashed || B.mass < MASS.Head * ENOUGH || !m.connected(0).has(1); };
/** What a player carries around with them. Everything else lies about by itself. */
export const carried = m => (headless(m) ? new Set() : m.connected(0));

function rng(seed) { let a = seed >>> 0 || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 4294967296; }; }

const gore = (name, geo, tag) => ({ name, kind: 'gore', fur: false, geo, ...tag });
/** Black thread across a seam. */
function stitches(segs, n) {
  if (!segs.length) return null; const mid = [0, 0, 0]; for (const [a] of segs) for (let i = 0; i < 3; i++) mid[i] += a[i] / segs.length;
  const pos = [], nor = [], uv = [], col = [], idx = []; let left = 0;
  for (const [a, b] of segs) {
    const l = Math.hypot(...sub(b, a)); left -= l; if (left > 0 || l < 1e-6) continue; left = .021;
    const p = a.map((x, i) => (x + b[i]) / 2), t = norm(sub(b, a)); let o = sub(p, mid); o = norm(add(o, n, -dot(o, n)));
    for (const [w, h, d] of [[t, .0022, 0], [o, .0026, 1]]) { const base = pos.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...add(add(add(p, o, .0022), n, x * .013), w, y * h)); nor.push(...(d ? t : o)); uv.push(0, MADE.thread); col.push(20, 9, 12, 255); } idx.push(base, base + 1, base + 2, base, base + 2, base + 3); }
  }
  return idx.length ? { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), col: new Uint8Array(col), idx: new Uint32Array(idx) } : null;
}
const isSkin = m => m.kind === 'skin' || m.kind === 'flap';
export const isHull = B => B.meshes.some(m => m.hull); // metal, with cables inside
/** The biggest of some outlines. */
const widest = L => { let best = null, far = -1; for (const o of L) { const c = [0, 0, 0]; for (const [a] of o) for (let k = 0; k < 3; k++) c[k] += a[k] / o.length; const r = o.reduce((s, [a]) => s + Math.hypot(...sub(a, c)), 0) / o.length; if (r > far) { far = r; best = o; } } return best ? [best] : []; };
const bounds = meshes => {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const m of meshes) for (let i = 0, p = m.geo.pos; i < p.length; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; }
  return { lo, hi, center: lo.map((x, i) => (x + hi[i]) / 2) };
};

/** The size of a piece without the bits that dangle from it. */
const solid = L => { const q = L.filter(m => m.kind !== 'gore' && m.kind !== 'rag'); return bounds(q.length ? q : L); };

/** Split the actual hide twice along its longest dimensions. The second plane
 * cuts through the first wound too, so the exposed interiors stay closed. */
function burstShell(meshes, random, depth = 0) {
  const { lo, hi, center } = bounds(meshes), span = sub(hi, lo);
  const axis = span.indexOf(Math.max(...span)), tilt = () => (random() - .5) * .86;
  const normal = [tilt(), tilt(), tilt()]; normal[axis] = 1;
  const n = norm(normal), d = dot(n, center) + span[axis] * tilt() * .23;
  const sides = [[], []], rim = [];
  for (const m of meshes) {
    const cut = clipGeometry(m.geo, n, d);
    if (!cut) { sides[+(dot(n, m.geo.pos) > d)].push(m); continue; }
    if (cut.neg) sides[0].push({ ...m, geo: cut.neg });
    if (cut.pos) sides[1].push({ ...m, geo: cut.pos });
    rim.push(...cut.cap.flat());
  }
  if (!sides.every(L => L.some(isSkin))) return [meshes];
  const out = loops(rim);
  return sides.flatMap((L, i) => {
    const face = i ? n.map(x => -x) : n;
    const raw = tornCap(out, face, 0, .35, MADE.torn, depth ? [1, .7, .35, 0] : [1, .6, 0]);
    if (raw) L.push(gore('rupture', raw));
    return depth ? [L] : burstShell(L, random, 1);
  });
}

export class Ape {
  constructor(asset, id, color = 0, shape = 0) {
    this.id = id; this.color = cleanColor(color); this.asset = asset; this.ops = []; this.alive = true; this.shape = asset.shapes?.[cleanShape(shape)] ? cleanShape(shape) : 0;
    const all = Object.values(this.shape ? asset.shapes[this.shape] : asset.meshes);
    this.bodies = new Map();
    PARTS.forEach((part, i) => {
      const meshes = all.filter(m => m.part === part).map(m => ({ name: m.name, kind: m.kind, fur: m.fur, geo: m.geo, ...(m.hull && { hull: true }), ...(m.win && { win: m.win }) }));
      this.bodies.set(i, { id: i, part, meshes, center: bounds(meshes.filter(isSkin)).center, open: false, pristine: true, flags: {}, wounds: [], mass: MASS[part] });
    });
    this.joints = jointsFor(this.shape).map((j, i) => ({ ...j, i, partA: j.a, partB: j.b, a: PARTS.indexOf(j.a), b: PARTS.indexOf(j.b), state: 0 }));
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

  op_wound({ b, p, r, k, n }) {
    const B = this.body(b); if (!B) return null;
    B.wounds.push(k === 2 ? [p[0], p[1], p[2], r + 10, n[0], n[1], n[2]] /* a hole from there along n, all the way through */ : [p[0], p[1], p[2], k ? r : -r]);
    if (B.wounds.length > 16) B.wounds.splice(B.wounds.findIndex(w => w[3] < 0) >= 0 ? B.wounds.findIndex(w => w[3] < 0) : 0, 1);
    return { changed: [] };
  }

  op_dis({ j }) { const J = this.joints[j]; if (!J || J.state) return null; J.state = 1; return { changed: [], dislocated: J }; }

  op_tear({ j }) {
    const J = this.joints[j]; if (!J || J.state === 2) return null;
    J.state = 2;
    const r = rng(977 + j * 31 + this.id * 7);
    const A = this.body(J.a), B = this.body(J.b);
    if (B) B.meshes = B.meshes.filter(m => !(m.name === 'stitch' && m.j === j));
    if (A) this.stump(A, J.na, J.anchor, J.oa, r, j);
    if (B) this.stump(B, J.nb.map(x => -x), J.anchor, -J.ob, r, j);
    if (j === 0) {
      this.alive = false;
      const bone = m => m.name === 'spine'; // the backbone slides out with the head
      if (A && B && A.meshes.some(bone)) { B.meshes.push(...A.meshes.filter(bone)); A.meshes = A.meshes.filter(m => !bone(m)); B.flags.spine = true; }
    }
    return { changed: [A, B].filter(Boolean), torn: J };
  }

  /** Trims the rounded end of a part and leaves raw, uneven meat with rags of skin, sinew and the bone sticking out. */
  stump(B, n, anchor, off, r, j) {
    const d = dot(n, add(anchor, n, off));
    const segs = [], edges = [], keep = [], extra = [], hull = isHull(B);
    for (const m of B.meshes) {
      if (!isSkin(m) && m.kind !== 'inner' && m.kind !== 'shell') { keep.push(m); continue; }
      const c = clipGeometry(m.geo, n, d);
      if (!c || !c.neg) { keep.push(m); continue; }
      if (isSkin(m)) { segs.push(...c.cap.flat()); edges.push(...c.edges); }
      keep.push({ ...m, geo: c.neg, base: m.base || m.geo, trims: [...(m.trims || []), [j, n, d]] }); // remembers its whole shape for sewing back on
    }
    if (segs.length) {
      const out = hull ? widest(loops(segs)) : loops(segs), pit = !j && B.part === 'Body' ? 2.6 : .5; // the backbone leaves a hole
      extra.push(gore('stump', mergeGeometry([tornCap(out, n, -.002, pit, hull ? MADE.scrap : MADE.torn), hull ? wires(out, n, r) : strands(out, n, r, !j, pit)]), { j })); if (!hull) extra.push({ name: 'stump', kind: 'rag', fur: true, geo: rags(edges, n), j });
    }
    B.meshes = keep.concat(extra.filter(m => m.geo));
    B.open = true; B.pristine = false; B.sealed = false; B.flags.torn = true;
    B.wounds.push([...add(anchor, n, off), .15]); // the fur around it is soaked
  }

  /** Sews a torn joint back together. */
  op_join({ j }) {
    const J = this.joints[j], A = J && this.body(J.a), B = J && this.body(J.b); if (!A || !B || (A.id === 0 && A.flags.smashed) || J.state !== 2 || this.connected(J.a).has(J.b)) return null;
    J.state = 0; J.give = 0;
    for (const X of [A, B]) X.meshes = X.meshes.filter(m => !(m.name === 'stump' && m.j === j)).map(m => {
      if (!m.trims?.some(t => t[0] === j)) return m; const { base, trims, ...o } = m, rest = trims.filter(t => t[0] !== j); let geo = base;
      for (const [, n, d] of rest) geo = clipGeometry(geo, n, d)?.neg || geo; return rest.length ? { ...o, geo, base, trims: rest } : { ...o, geo };
    });
    if (j === 0 && B.flags.spine) { const s = m => m.name === 'spine'; A.meshes.push(...B.meshes.filter(s)); B.meshes = B.meshes.filter(m => !s(m)); B.flags.spine = false; }
    const at = dot(J.nb, add(J.anchor, J.nb, J.ob)), segs = B.meshes.filter(isSkin).flatMap(m => clipGeometry(m.geo, J.nb, at)?.cap.flat() || []), geo = stitches(segs, J.nb); if (geo) B.meshes.push(gore('stitch', geo, { j }));
    this.seal(A); this.seal(B); return { changed: [A, B], joined: J };
  }
  /** Puts a cut-off half, a face, a belly or an organ back where it came from. */
  op_merge({ b, id }) {
    const B = this.body(b), N = this.body(id); if (!B || !N || N.from !== b || B === N) return null;
    const mine = m => m.name === 'cut' && m.cid === id; B.meshes = B.meshes.filter(m => !mine(m)).concat(N.meshes.filter(m => !mine(m)));
    const geo = N.seam && stitches(N.seam.segs, N.seam.n); if (geo) B.meshes.push(gore('stitch', geo));
    if (N.flags.flap) B.flags[B.part === 'Body' ? 'chest' : 'face'] = false;
    for (const j of this.joints) { if (j.a === id) j.a = b; if (j.b === id) j.b = b; } for (const x of this.bodies.values()) if (x.from === id) x.from = b;
    if (N.flags.sliced && !N.item) { B.center = bounds(B.meshes.filter(isSkin).length ? B.meshes.filter(isSkin) : B.meshes).center; B.mass += N.mass; if (!N.gib) B.gib = false; }
    B.flags.sliced = B.meshes.some(m => m.name === 'cut'); B.pristine = false; this.bodies.delete(id); this.seal(B); return { changed: [B], removed: [N], merged: N, from: B };
  }
  /** Closed skin keeps hands out again. */
  seal(B) { B.sealed = !B.meshes.some(m => m.trims || m.name === 'cut' || m.name === 'stump') && !B.flags.chest && !B.flags.face; }

  detach(B, pick, id, mass) {
    const got = B.meshes.filter(pick); if (!got.length) return null;
    B.meshes = B.meshes.filter(m => !pick(m)); B.pristine = false; B.open = true; B.sealed = false;
    const N = { id, from: B.id, part: B.part, meshes: got, center: bounds(got).center, open: true, pristine: false, flags: { loose: true }, wounds: B.wounds.slice(), mass, gib: true };
    this.bodies.set(id, N); this.next = Math.max(this.next, id + 1);
    return N;
  }

  op_flap({ b, id }) {
    const B = this.body(b); if (!B || this.bodies.has(id)) return null;
    const N = this.detach(B, m => m.kind === 'flap' || m.kind === 'flap_inner', id, .8);
    if (!N) return null;
    const chest = B.part === 'Body'; B.flags[chest ? 'chest' : 'face'] = true; N.flags.flap = true; B.wounds.push([...N.center, chest ? .21 : .15]);
    return { changed: [B], added: [N], from: B, flap: chest ? 'chest' : 'face' };
  }

  op_jaw({ b }) {
    const B = this.body(b);
    if (!B || B.gib || B.flags.jaw || !has(B, 'jaw') || isHull(B)) return null;
    B.flags.jaw = true;
    return { changed: [], jaw: B };
  }

  op_rib({ b, name }) {
    const B = this.body(b), cage = B?.meshes.find(m => m.name === 'ribs');
    if (!cage || B.gib || isHull(B) || !isRib(name) || B.flags.cracks?.includes(name)) return null;
    const back = B.meshes.find(m => m.name === 'cage');
    const halves = fracture(cage.geo, name, back?.geo);
    if (!halves) return null;
    B.flags.cracks = [...(B.flags.cracks || []), name];
    if (halves.back) B.meshes[B.meshes.indexOf(back)] = { ...back, geo: halves.back };
    B.meshes.push({ ...cage, name, geo: halves.loose });
    B.meshes[B.meshes.indexOf(cage)] = { ...cage, geo: halves.cage };
    return { changed: B.open ? [B] : [], rib: name };
  }

  op_snap({ b }) {
    const B = this.body(b);
    if (!B?.tether) return null;
    delete B.tether;
    return { changed: [], snapped: B };
  }

  op_item({ b, name, id }) {
    const B = this.body(b);
    if (!B || this.bodies.has(id)) return null;
    if (!B.meshes.some(m => m.kind === 'item' && m.name === name)) {
      if (!isRib(name) || !canReach(B, name) || !this.op_rib({ b, name })) return null;
    }
    const N = this.detach(B, m => m.name === name && m.kind === 'item', id, .4);
    N.item = name;
    if (isRib(name)) N.mass = .12;
    if (name === 'jaw') delete B.flags.jaw;
    if (!B.gib && !isHull(B) && /^(heart|lung[LR]|liver|stomach|kidney[LR]|tongue|eye[LR]|brain)$/.test(name)) {
      const small = /^(eye|tongue)/.test(name);
      N.tether = { anchor: N.center.map((x,i) => i === 2 ? x - (small ? .018 : .028) : x),
        slack: small ? .05 : .105, limit: small ? .24 : .52 };
    }
    if (VITAL.has(name) && !B.gib) this.alive = false;
    return { changed: [B], added: [N], from: B, item: name };
  }

  op_slice({ b, n, d, id }) {
    const B = this.body(b); if (!B || this.bodies.has(id)) return null;
    const P = [], N = [], skin = [], caps = [];
    let hit = false;
    for (const m of B.meshes) {
      const c = clipGeometry(m.geo, n, d);
      const whole = m.base && clipGeometry(m.base, n, d), half = k => (m.base ? { base: whole?.[k] || m.base } : {});
      if (!c) { const p = m.geo.pos, up = dot(n, p) > d; (up ? P : N).push(whole ? { ...m, ...half(up ? 'pos' : 'neg') } : m); continue; }
      hit = true;
      P.push({ ...m, geo: c.pos, ...half('pos') }); N.push({ ...m, geo: c.neg, ...half('neg') });
      if (isSkin(m)) skin.push(...c.cap.flat());
      else if (m.kind === 'item' || m.kind === 'frame') caps.push([m, c.cap]);
    }
    if (!hit || !P.length || !N.length) return null; const ring = skin.flat(), mid = ring.length && [0, 1, 2].map(i => ring.reduce((t, p) => t + p[i], 0) / ring.length), red = mid && [[...mid, Math.max(.09, Math.max(...ring.map(p => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]))) * 1.55)]] || []; // both sides of the cut bleed into the fur
    // refuse shavings too thin to be worth a body
    const size = L => { const q = solid(L); return Math.min(...q.hi.map((x, i) => x - q.lo[i])); };
    if (size(P) < .008 || size(N) < .008) return null;
    const m = n.map(x => -x), cap = (fill, segs, look) => { P.push(gore('cut', fill(segs, m, look), { cid: id })); N.push(gore('cut', fill(segs, n, look), { cid: id })); };
    if (skin.length) cap(skinFace, skin, B.part === 'Body' ? { made: MADE.belly, wall: .034 } : { made: isHull(B) ? MADE.scrap : B.part === 'Head' ? MADE.head : MADE.limb, wall: .02, apart: /^Hand/.test(B.part) });
    for (const [q, o] of caps) { const look = cutLook(q.name); if (look) cap(cutFace, o.flat(), { ...look, lift: skin.length ? (look.made === MADE.marrow ? .0014 : .0022) : 0 }); }
    for (const L of [P, N]) for (let i = L.length; i--;) if (!L[i].geo) L.splice(i, 1);
    const mine = this.jointsOf(b), side = j => dot(n, j.anchor) > d;
    // the piece still hanging from the ape keeps its id
    const root = mine.find(j => j.b === b) || mine.find(j => j.i === 0) || mine[0];
    const vol = L => { const q = solid(L); return q.hi.reduce((s, x, i) => s * (x - q.lo[i]), 1); };
    const keepPos = root ? side(root) : vol(P) >= vol(N);
    const keep = keepPos ? P : N, lose = keepPos ? N : P;
    const share = vol(lose) / (vol(lose) + vol(keep) || 1);
    const New = { id, from: b, seam: { segs: skin, n }, part: B.part, meshes: lose, center: solid(lose).center, open: true, pristine: false, flags: { ...B.flags, sliced: true, loose: true }, wounds: [...B.wounds, ...red], mass: Math.max(.2, B.mass * share), item: B.item, gib: B.gib || share < .25 };
    B.wounds.push(...red); B.meshes = keep; B.oldCenter = B.center; B.center = solid(keep).center; B.mass = Math.max(.2, B.mass * (1 - share)); B.open = true; B.pristine = false; B.sealed = false; B.flags.sliced = true;
    this.bodies.set(id, New); this.next = Math.max(this.next, id + 1);
    const moved = mine.filter(j => side(j) !== keepPos);
    for (const j of moved) { if (j.a === b) j.a = id; else j.b = id; }
    if (moved.length) New.gib = false;
    if (B.part === 'Body' || B.part === 'Head') if (!B.item && !B.flags.flap) this.alive = false;
    return { changed: [B], added: [New], from: B, moved, sliced: { n: keepPos ? m : n, B, New } };
  }

  /** One replayable impact. Only the contents still inside this piece can
   * come out. In particular, never reload whole organs from the asset. */
  op_burst({ b, id }) {
    const B = this.body(b);
    if (!B || B.gib || B.item || B.flags.flap || B.flags.smashed || B.part === 'Head' || isHull(B) || !Number.isSafeInteger(id) || id < this.next) return null;
    const skin = B.meshes.filter(isSkin);
    if (!skin.length) return null;
    const random = rng(3127 + this.id * 71 + b * 23 + id), changed = [], added = [];
    const pieces = burstShell(skin, random);
    // Only trim the surviving ends. A neck tear would move the spine to
    // the head, but a torso impact ejects it along with the ribs.
    for (const J of this.jointsOf(b)) {
      J.state = 2;
      const parent = J.b === b, A = this.body(parent ? J.a : J.b);
      if (!A) continue;
      this.stump(A, parent ? J.na : J.nb.map(x => -x), J.anchor, parent ? J.oa : -J.ob, random, J.i);
      changed.push(A);
      if (!J.i) this.alive = false;
    }
    if (B.part === 'Body') this.alive = false;
    for (const N of this.bodies.values()) if (N.from === b) N.from = null;
    const inside = B.meshes.filter(m => m.kind === 'item' || m.kind === 'frame');
    const share = B.mass / (pieces.length * 2 + inside.length);
    const emit = (meshes, item) => {
      const center = bounds(meshes).center;
      const N = { id: id + added.length, part: B.part, from: null, meshes, center, item,
        open: true, pristine: false, flags: { loose: true, smashed: true, sliced: !!B.flags.sliced },
        mass: Math.max(.08, share * (item ? 1 : 2)), gib: true, wounds: item ? [] : [...B.wounds, [...center, .16]] };
      this.bodies.set(N.id, N); added.push(N);
    };
    // The body at index zero anchors the ragdoll and the network pose.
    // Keep one physical piece there, even if the torso was already sliced.
    const removed = [];
    if (b === 0) {
      B.meshes = pieces.shift(); B.center = bounds(B.meshes).center;
      B.open = true; B.pristine = B.sealed = false; B.flags = { smashed: true, loose: true };
      B.mass = Math.max(.15, share * 2); B.wounds.push([...B.center, .16]); changed.push(B);
    } else { this.bodies.delete(b); removed.push(B); }
    for (const L of pieces) emit(L);
    for (const m of inside) emit([m], m.name);
    this.next = id + added.length;
    return { changed, added, removed, from: B, smashed: B };
  }

  /** The head bursts: jaw, eyes, brain and four pieces of skull fly off, the face is gone, and only the neck is left. */
  op_smash({ b, id }) {
    const B = this.body(b); if (!B || B.part !== 'Head' || B.gib || B.flags.smashed || this.bodies.has(id)) return null;
    const up = [0, 1, 0], top = this.shape === GIGA ? 0 : .386, /* just under the chin. Gigamonk's jaw goes all the way down, so nothing stays */ high = g => { let s = 0; for (let i = 1; i < g.pos.length; i += 3) s += g.pos[i]; return s / (g.pos.length / 3) > top; }, rest = [], shell = [], added = [];
    const put = (meshes, mass, item) => { if (!meshes.length) return; const N = { id: id + added.length, from: null, part: B.part, meshes, center: bounds(meshes).center, open: true, pristine: false, flags: { loose: true, smashed: true }, wounds: B.wounds.slice(), mass, gib: true, item }; this.bodies.set(N.id, N); added.push(N); };
    const loose = [];
    for (const m of B.meshes) {
      if (m.name === 'face_skin' || m.name === 'face_inner' || m.name === 'Head_face') continue;
      if (m.kind === 'item' && m.name !== 'skullcap') { loose.push(m); continue; } if (m.name === 'spine' || m.name === 'neck' || (m.kind === 'gore' || m.kind === 'rag') && !high(m.geo)) { rest.push(m); continue; } if (m.kind === 'gore' || m.kind === 'rag') continue;
      if (m.name === 'skull' || m.name === 'skullcap') { shell.push(m); continue; } const c = clipGeometry(m.geo, up, top); if (c) { if (c.neg) rest.push(m); if (c.pos) shell.push({ name: m.name, kind: m.kind, fur: m.fur, geo: c.pos }); } else (high(m.geo) ? shell : rest).push(m);
    }
    for (const [name, mass] of [['brain', .4], ['jaw', .3], ['eyeL', .1], ['eyeR', .1]]) put(loose.filter(m => m.name === name || (name === 'jaw' && m.name === 'tongue')), mass, name);
    let parts = [shell]; for (const n of [norm([.9, .12, .42]), norm([-.42, .18, .9])]) { const d = dot(n, [0, .49, .02]); parts = parts.flatMap(L => { const P = [], N = []; for (const m of L) { const c = clipGeometry(m.geo, n, d), q = m.geo.pos; if (!c) { let s = 0; for (let i = 0; i < q.length; i += 3) s += q[i] * n[0] + q[i + 1] * n[1] + q[i + 2] * n[2]; (s / (q.length / 3) > d ? P : N).push(m); } else { if (c.pos) P.push({ name: m.name, kind: m.kind, fur: m.fur, geo: c.pos }); if (c.neg) N.push({ name: m.name, kind: m.kind, fur: m.fur, geo: c.neg }); } } return [P, N]; }); }
    for (const L of parts) put(L, .4);
    this.next = Math.max(this.next, id + added.length); this.alive = false; const out = { changed: [], added, from: B, smashed: B }, skin = rest.some(isSkin); B.flags.smashed = true; B.flags.face = false; B.open = true; B.pristine = false; B.sealed = false; B.meshes = rest;
    if (skin) { this.stump(B, up, [0, top, 0], 0, rng(311 + this.id * 7), 'smash'); B.wounds.push([0, top, .02, .1]); out.changed.push(B); const J = this.joints[0], A = J.b === b && J.state < 2 && this.body(J.a); if (A) { A.wounds.push([0, J.anchor[1] - .02, .07, .2]); out.soaked = A; } /* it runs down the chest */ return out; }
    // nothing to hang on to is left of it
    for (const J of this.jointsOf(b)) { J.state = 2; const A = J.i === 0 && this.body(J.a); if (A) { this.stump(A, J.na, J.anchor, J.oa, rng(977 + this.id * 7), 0); out.changed.push(A); } }
    this.bodies.delete(b); out.removed = [B]; return out;
  }

  /** A hand bursts into pieces: that is what happens to whoever hits an invincible player. Nobody can sew them back on. */
  op_pop({ b, id }) {
    const B = this.body(b); if (!B || !/^Hand/.test(B.part) || B.gib || this.bodies.has(id)) return null; const J = this.joints.find(j => j.b === b && j.state < 2), A = J && this.body(J.a); if (J) this.op_tear({ j: J.i });
    const mid = bounds(B.meshes).center, f = J ? J.axis : [0, -1, 0], x = norm(Math.abs(f[0]) < .8 ? [0, f[2], -f[1]] : [-f[2], 0, f[0]]), y = [f[1] * x[2] - f[2] * x[1], f[2] * x[0] - f[0] * x[2], f[0] * x[1] - f[1] * x[0]], list = [B]; this.next = Math.max(this.next, id);
    for (const [n, o] of [[norm(add(f, x, .35)), .004], [norm(add(x, y, .5)), .003], [norm(add(y, f, -.3)), -.004]]) for (const P of [...list]) { const r = this.op_slice({ b: P.id, n, d: dot(n, mid) + o, id: this.next }); if (r) list.push(r.added[0]); }
    this.bodies.delete(b); const first = { ...B, id: this.next++, flags: { ...B.flags } }; this.bodies.set(first.id, first); list[0] = first; for (const P of list) { P.from = null; P.gib = true; P.mass = Math.max(.1, P.mass); P.flags.loose = true; P.seam = undefined; }
    return { changed: A ? [A] : [], added: list, from: B, removed: [B], smashed: B };
  }

  op_gone({ b }) {
    const B = this.body(b); if (!B) return null;
    for (const j of this.jointsOf(b)) j.state = 2;
    this.bodies.delete(b);
    return { changed: [], removed: [B] };
  }
}

const CHEST = [.16 * S, .085 * S, .5 * S, .09 * S], FACE = [.13 * S, .63 * S, .93 * S, .10 * S];
/** Closest thing a hand at rest-space point p would take hold of in this body. */
export function pickInside(B, p) {
  let best = null, bd = .055;
  // a bone only comes out of a torn limb at the torn end, so you can still pick the limb up
  const ends = /Arm|arm|Hand/.test(B.part) && !B.flags.sliced ? B.meshes.flatMap(m => (m.kind === 'skin' && m.trims) || []) : null;
  if (B.open && !B.sealed && !B.gib) for (const m of B.meshes) {
    if (m.kind !== 'item' || !canReach(B, m.name)) continue;
    if (ends && !ends.some(([, n, d]) => Math.abs(dot(n, p) - d) < .05)) continue;
    const pos = m.geo.pos, step = Math.max(1, Math.floor(pos.length / 3 / 160)) * 3; let d = 1e9;
    for (let i = 0; i < pos.length; i += step) d = Math.min(d, Math.hypot(pos[i] - p[0], pos[i + 1] - p[1], pos[i + 2] - p[2]));
    let name = m.name;
    if (name === 'ribs' && Math.abs(p[0]) >= .022) {
      name = ribAt(...p);
      if (!name || B.flags.cracks?.includes(name)) continue;
    }
    if (d < bd) { bd = d; best = { kind: 'item', name }; }
  }
  if (best) return best;
  const flap = !B.gib && !B.flags.smashed && B.meshes.find(m => m.kind === 'flap');
  if (flap) {
    const chest = B.part === 'Body', [wide, lo, hi, front] = flap.win || (chest ? CHEST : FACE); // where a hand takes hold of the belly or the face
    if (Math.abs(p[0]) < wide && p[1] > lo && p[1] < hi && p[2] > front) return { kind: 'flap', name: chest ? 'chest' : 'face' };
  }
  return { kind: 'part', name: B.part };
}
export { volume };
