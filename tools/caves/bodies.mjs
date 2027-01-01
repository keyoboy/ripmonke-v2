// Bodies for the lab: the game's own ape, monster and robot. Dead apes fall over like they do in the game, the rest is posed by hand.
// Everything is thinned out and goes into the kit as plain triangles.
import { readFileSync } from 'node:fs'; import { Matrix4, Quaternion, Vector3, Euler } from '../../vendor/three.module.js';
import { JOINTS, PARTS } from '../../js/ape.js'; import { parseApe } from '../../js/assets.js'; import { parseMonster } from './legacy-monster.mjs'; import { MADE, madeOf } from '../../js/meat.js'; import { ApeSim } from '../../js/apesim.js'; import { makeWorld } from '../../js/physics.js';
import { mat, hex } from './kit.mjs'; import { perlin, fbm, clamp, smooth, mix, random } from './noise.mjs';
const { MeshoptSimplifier: S } = await import(process.env.MESHOPT || 'meshoptimizer'); await S.ready; S.useExperimentalFeatures = true;
const read = (n, text) => { const b = readFileSync(new URL('../../assets/' + n, import.meta.url)); return text ? JSON.parse(b) : b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, V = (x, y, z) => new Vector3(x, y, z);
const ape = parseApe(read('ape.json', true), read('ape.bin')), beast = parseMonster(read('monster.json', true), read('monster.bin')), metal = { meta: read('robot.json', true), buf: read('robot.bin') };
export const FUR = { purple: [.155, .035, .30], black: [.016, .016, .020], brown: [.17, .065, .022], grey: [.22, .22, .24], blue: [.02, .07, .42], red: [.36, .02, .02], green: [.03, .26, .05] };
const centre = PARTS.map(p => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const m of Object.values(ape.meshes)) if (m.part === p && (m.kind === 'skin' || m.kind === 'flap')) for (let i = 0; i < m.geo.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.geo.pos[i]); hi[i % 3] = Math.max(hi[i % 3], m.geo.pos[i]); } return lo.map((v, i) => (v + hi[i]) / 2); });
const turn = r => new Quaternion().setFromEuler(new Euler(...r, 'YXZ'));

/** Thins a mesh to about n triangles and drops the corners nobody uses. at: numbers that belong to a corner, k of them, that should survive. */
export function thin(g, n, err = .03) {
  { // corners that only look like two are made one first, or nothing could be taken away there
    const seen = new Map(), to = [], o = { pos: [], nor: [], uv: [], col: [], blood: [], idx: [], keep: g.keep, strict: g.strict }, r = (v, k) => Math.round(v * k); for (let i = 0; i < g.pos.length / 3; i++) { const key = [r(g.pos[i * 3], 4e3), r(g.pos[i * 3 + 1], 4e3), r(g.pos[i * 3 + 2], 4e3), r(g.uv[i * 2], 200), r(g.uv[i * 2 + 1], 200), g.col?.length ? r(g.col[i * 3] * 9 + g.col[i * 3 + 1] * 31 + g.col[i * 3 + 2] * 77, 2) : 0].join(); let v = seen.get(key); if (v === undefined) { seen.set(key, v = o.pos.length / 3); for (let k = 0; k < 3; k++) { o.pos.push(g.pos[i * 3 + k]); o.nor.push(0); if (g.col?.length) o.col.push(g.col[i * 3 + k]); } o.uv.push(g.uv[i * 2], g.uv[i * 2 + 1]); if (g.blood?.length) o.blood.push(g.blood[i]); } for (let k = 0; k < 3; k++) o.nor[v * 3 + k] += g.nor[i * 3 + k]; to.push(v); }
    for (let i = 0; i < o.nor.length; i += 3) { const l = Math.hypot(o.nor[i], o.nor[i + 1], o.nor[i + 2]) || 1; for (let k = 0; k < 3; k++) o.nor[i + k] /= l; } for (let t = 0; t < g.idx.length; t += 3) { const [a, b, c] = [to[g.idx[t]], to[g.idx[t + 1]], to[g.idx[t + 2]]]; if (a !== b && b !== c && a !== c) o.idx.push(a, b, c); } if (!g.col?.length) delete o.col; if (!g.blood?.length) delete o.blood; g = o;
  }
  let I = Uint32Array.from(g.idx); const A = new Float32Array(g.pos.length / 3 * 5); for (let i = 0; i < g.pos.length / 3; i++) { for (let k = 0; k < 3; k++) A[i * 5 + k] = g.nor[i * 3 + k]; A[i * 5 + 3] = g.uv[i * 2]; A[i * 5 + 4] = g.uv[i * 2 + 1]; }
  if (I.length / 3 > n) [I] = S.simplifyWithAttributes(I, Float32Array.from(g.pos), 3, A, 5, [.12, .12, .12, g.keep || .2, g.keep || .2], null, Math.round(n) * 3, err, g.strict ? ['Prune'] : ['Permissive', 'Prune']); const map = new Map(), o = { pos: [], nor: [], uv: [], idx: [], col: [], blood: [], of: [] };
  for (const v of I) { if (!map.has(v)) { map.set(v, map.size); for (let k = 0; k < 3; k++) { o.pos.push(g.pos[v * 3 + k]); o.nor.push(g.nor[v * 3 + k]); if (g.col) o.col.push(g.col[v * 3 + k]); } o.uv.push(g.uv[v * 2], g.uv[v * 2 + 1]); if (g.blood) o.blood.push(g.blood[v]); } o.idx.push(map.get(v)); } return o;
}
const soup = () => ({ pos: [], nor: [], uv: [], idx: [], col: [], blood: [] });
const put = (K, g, m) => g.idx.length && K.mesh(g.pos, g.nor, g.uv, g.idx, m, { tint: g.col.length ? g.col : null, blood: g.blood.length ? g.blood : null });

/** Where every part is when the joints are turned: { neck, shoulderL, elbowL, wristL, … } as [x, y, z] turns. */
export function pose(P = {}) { const at = { Body: new Matrix4() }; for (const j of JOINTS) at[j.b] = at[j.a].clone().multiply(new Matrix4().makeTranslation(...j.anchor)).multiply(new Matrix4().makeRotationFromQuaternion(turn(P[j.name] || [0, 0, 0]))).multiply(new Matrix4().makeTranslation(...j.anchor.map(v => -v))); return PARTS.map(p => at[p]); }

// ---------------------------------------------------------------- the monster and what came before it
const flesh = mat('flesh', [1, 1, 1], { size: .55, shine: .75 });
/** The flesh monster. o.pose, o.tris, o.warp(p, n, part): moves a corner before it is posed, or returns false to leave it out. o.pale: 0 to 1, o.tint. */
export function monster(K, o = {}) {
  const M = beast, at = pose(o.pose), g = soup(), n = M.pos.length / 3, p = V(0, 0, 0), q = V(0, 0, 0), a = V(0, 0, 0), out = new Uint8Array(n), pale = o.pale || 0;
  for (let i = 0; i < n; i++) {
    const P = [M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]], part = M.I[i * 4 + (M.W[i * 4] >= M.W[i * 4 + 1] ? 0 : 1)]; if (o.warp && o.warp(P, i, PARTS[part]) === false) out[i] = 1; p.set(0, 0, 0); q.set(0, 0, 0);
    for (let k = 0; k < 2; k++) { const w = M.W[i * 4 + k]; if (!w) continue; const T = at[M.I[i * 4 + k]]; p.addScaledVector(a.set(...P).applyMatrix4(T), w); q.addScaledVector(a.set(M.nor[i * 3], M.nor[i * 3 + 1], M.nor[i * 3 + 2]).transformDirection(T), w); } q.normalize(); g.pos.push(p.x, p.y, p.z); g.nor.push(q.x, q.y, q.z); g.uv.push(P[0] + P[2] * .8, P[1] + P[2] * .3);
    const c = [M.col[i * 3], M.col[i * 3 + 1], M.col[i * 3 + 2]], l = (c[0] + c[1] + c[2]) / 3, blot = M.kind[i] > .5 && M.kind[i] < 1.5 ? smooth(.30, .68, .5 + .5 * fbm(P[0] * 14, P[1] * 14, P[2] * 14, 3)) : 1; g.col.push(...c.map((v, k) => mix(v * [.13, .03, .18][k] * 1.6, v, blot)).map((v, k) => mix(v, (l * .5 + .25) * [.95, .72, .62][k], pale) * (o.tint ? o.tint[k] : 1)));
  }
  for (let t = 0; t < M.idx.length; t += 3) if (!out[M.idx[t]] && !out[M.idx[t + 1]] && !out[M.idx[t + 2]]) g.idx.push(M.idx[t], M.idx[t + 1], M.idx[t + 2]); if (o.warp) round(g); g.keep = .01; put(K, thin(g, o.tris || 4000, .05), { ...flesh, ...(o.mat || {}) }); return K;
}
/** Works out again which way every corner looks. */
function round(g) { const N = new Map(), key = i => `${Math.round(g.pos[i * 3] * 2e3)},${Math.round(g.pos[i * 3 + 1] * 2e3)},${Math.round(g.pos[i * 3 + 2] * 2e3)}`; for (let t = 0; t < g.idx.length; t += 3) { const [a, b, c] = [g.idx[t], g.idx[t + 1], g.idx[t + 2]], e = [0, 1, 2].map(k => g.pos[b * 3 + k] - g.pos[a * 3 + k]), f = [0, 1, 2].map(k => g.pos[c * 3 + k] - g.pos[a * 3 + k]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (const i of [a, b, c]) { const k = key(i), w = N.get(k) || [0, 0, 0]; x.forEach((v, j) => { w[j] += v; }); N.set(k, w); } } for (let i = 0; i < g.pos.length / 3; i++) { const w = N.get(key(i)); if (!w) continue; const l = Math.hypot(...w) || 1; for (let k = 0; k < 3; k++) g.nor[i * 3 + k] = w[k] / l; } }

// ---------------------------------------------------------------- skeletons of metal
const steel = mat('steel', [.50, .52, .55], { size: .16, shine: .95 }), dark = mat('steel', [.16, .165, .18], { size: .2, shine: .8 }), hose = c => mat('plain', c, { shine: .5 }), eye = c => mat('plain', hex(c), { glow: 5.5, ghost: true });
const BONES = { skull: 'Head', skullcap: 'Head', jaw: 'Head', neck: 'Head', spine: 'Body', cage: 'Body', ribs: 'Body', humerusL: 'UpperArmL', humerusR: 'UpperArmR', ulnaL: 'ForearmL', ulnaR: 'ForearmR', handbonesL: 'HandL', handbonesR: 'HandR' };
/** An ape's bones in steel, with pistons, cables and lamps for eyes. o.without: names of bones, o.on: the colour of its eyes, or 0 for off. */
export function endo(K, o = {}) {
  const at = pose(o.pose), g = soup(), no = o.without || [], p = V(0, 0, 0); for (const [name, part] of Object.entries(BONES)) { if (no.includes(name) || no.includes(part)) continue; const m = ape.meshes[name].geo, T = at[PARTS.indexOf(part)], b = g.pos.length / 3; for (let i = 0; i < m.pos.length; i += 3) { p.set(m.pos[i], m.pos[i + 1], m.pos[i + 2]).applyMatrix4(T); g.pos.push(p.x, p.y, p.z); p.set(m.nor[i], m.nor[i + 1], m.nor[i + 2]).transformDirection(T); g.nor.push(p.x, p.y, p.z); g.uv.push(m.pos[i] + m.pos[i + 2], m.pos[i + 1]); } for (const i of m.idx) g.idx.push(b + i); }
  g.keep = .01; put(K, thin(g, o.tris || 1100, .08), { ...steel, ...(o.mat || {}) });
  const has = part => !no.includes(part), inPart = (part, fn) => { if (!has(part)) return; const T = at[PARTS.indexOf(part)], P = V(0, 0, 0), q = new Quaternion(), s = V(1, 1, 1); T.decompose(P, q, s); K.at(P.toArray(), q, fn); };
  const [, sL, eL, wL] = JOINTS, R = j => j.anchor.map((v, i) => (i ? v : -v)); for (const [side, sh, el, wr] of [['L', sL.anchor, eL.anchor, wL.anchor], ['R', R(sL), R(eL), R(wL)]]) {
    const rod = (a, b, d, r) => { const c = a.map((v, i) => mix(v, b[i], .52) + d[i]); K.bar(a.map((v, i) => v + d[i]), c, r, r, 5, dark, { soft: true, caps: false }); K.bar(c, b.map((v, i) => v + d[i]), r * .55, r * .55, 4, steel, { soft: true, caps: false }); };
    inPart('UpperArm' + side, k => { k.ball(.030, 6, ...sh, dark); rod(sh, el, [0, .008, .026], .011); rod(sh, el, [0, -.004, -.024], .008); k.pipe([sh, sh.map((v, i) => mix(v, el[i], .5) + [0, -.035, .01][i]), el], .004, 3, hose([.40, .02, .015]), { step: .11, ends: false }); }); inPart('Forearm' + side, k => { k.ball(.026, 6, ...el, dark); rod(el, wr, [0, .006, .022], .009); rod(el, wr, [0, .004, -.020], .007); k.pipe([el, el.map((v, i) => mix(v, wr[i], .5) + [side === 'L' ? .03 : -.03, 0, 0][i]), wr], .0035, 3, hose([.45, .28, .02]), { step: .11, ends: false }); }); inPart('Hand' + side, k => k.ball(.018, 5, ...wr, dark));
  }
  inPart('Body', k => { const [x, y, z] = [0, .10, .02]; k.turn([[.018, .30], [.050, .27], [.058, .16], [.040, .05], [.016, .03]].map(([r, h]) => [r, h]).reverse(), 8, dark); k.at([x, y + .08, z + .052], 0, q => { q.at([0, 0, 0], [1.571, 0, 0], w => w.turn([[0, .008], [.022, .006], [.026, 0]].reverse(), 10, o.on ? eye(o.on) : mat('glass', [.2, .22, .22]))); }); for (const s of [-1, 1]) k.pipe([[s * .02, .27, -.03], [s * .06, .18, -.07], [s * .03, .06, -.05]], .006, 3, hose(s < 0 ? [.02, .06, .32] : [.03, .03, .035]), { step: .1, ends: false }); });
  inPart('Head', k => { for (const n of ['eyeL', 'eyeR']) { const m = ape.meshes[n].geo.pos, c = [0, 0, 0]; for (let i = 0; i < m.length; i++) c[i % 3] += m[i] / (m.length / 3); k.ball(.0165, 6, c[0], c[1], c[2] + .004, o.on ? eye(o.on) : mat('glass', [.10, .03, .03])); k.at([c[0], c[1], c[2] + .010], [1.571, 0, 0], q => q.turn([[.017, 0], [.022, 0], [.022, .008], [.017, .008]].slice(1, 3), 7, dark, { sharp: true })); } if (o.on) k.lamp(0, .40, .20, hex(o.on), .16, { size: .04, reach: 1.6, from: .02 }); }); return K;
}
/** One piece of the robot, lying at the origin the way it was modelled, its middle moved to nought. part: ForearmR, HandL, HandR or UpperArmR. */
export function limb(K, part, tris = 420) {
  const { verts: n, tris: t, at } = metal.meta.meshes.find(m => m.part === part), P = new Float32Array(metal.buf.slice(at, at + n * 12)), code = new Uint8Array(metal.buf, at + n * 12, n * 4), I = new Uint16Array(metal.buf.slice(at + n * 16, at + n * 16 + t * 6)), g = soup(), c = [0, 0, 0]; for (let i = 0; i < n * 3; i++) c[i % 3] += P[i] / n;
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { g.pos.push(P[i * 3 + k] - c[k]); g.nor.push(0); } g.uv.push(P[i * 3] + P[i * 3 + 2], P[i * 3 + 1]); const h = (code[i * 4 + 1] * 7 + (code[i * 4 + 2] >> 5) * 3) % 5; g.col.push(...[[.52, .54, .57], [.20, .21, .22], [.52, .54, .57], [.62, .22, .03], [.10, .10, .11]][h]); } g.idx = [...I]; round(g); g.keep = .01; put(K, thin(g, tris, .06), steel); return K;
}

// ---------------------------------------------------------------- dead apes
const RAW = { [MADE.bone]: [.70, .58, .42], [MADE.marrow]: [.45, .12, .08], [MADE.muscle]: [.30, .018, .018], [MADE.organ]: [.22, .035, .03], [MADE.lung]: [.42, .13, .13], [MADE.gut]: [.46, .15, .12], [MADE.brain]: [.50, .24, .20], [MADE.heart]: [.32, .02, .02], [MADE.tongue]: [.40, .08, .08], [MADE.slab]: [.30, .06, .05], [MADE.tube]: [.36, .09, .07], [MADE.strand]: [.34, .03, .03], [MADE.eye]: [.8, .75, .7] };
let world = null;
/** Gets the room ready in which the dead fall over: what can be stood on, from the kit. */
export async function morgue(K, more = []) { world = await makeWorld(); world.addMesh(Float32Array.from(K.cpos), Uint32Array.from(K.cidx)); for (const [p, h] of more) world.addBox(V(...p), h); world.step(1 / 72); return world; }
/**
 * Lets an ape die and lie down. o: at, yaw, tilt [x, z], v (how it is thrown), spin, tear [joints], open (the chest), smash (the head), take [organs], fur, seconds, pin: [part, [x, y, z]] (hangs from there), tris.
 * All in the kit's plain coordinates.
 */
export function corpse(K, o = {}) {
  const old = Math.random, R = random(o.seed || 1); Math.random = () => R(0, 1); const sim = new ApeSim(world, ape), at = V(...o.at), a = sim.spawn(V(at.x, at.y, at.z), o.yaw || 0, 7, 0), all = () => [...a.rb.entries()];
  if (o.tilt) { const q = new Quaternion().setFromEuler(new Euler(o.tilt[0], 0, o.tilt[1])), mid = at.clone().add(V(0, .2, 0)); for (const [, b] of all()) { const p = b.translation(), r = b.rotation(), w = V(p.x, p.y, p.z).sub(mid).applyQuaternion(q).add(mid); b.setTranslation(w, true); b.setRotation(q.clone().multiply(new Quaternion(r.x, r.y, r.z, r.w)), true); } }
  sim.op(a, { t: 'die' }); if (o.pin) { const b = a.rb.get(PARTS.indexOf(o.pin[0])), p = V(...o.pin[1]), d = b.translation(), s = p.clone().sub(V(d.x, d.y, d.z)); for (const [, x] of all()) { const t = x.translation(); x.setTranslation({ x: t.x + s.x, y: t.y + s.y, z: t.z + s.z }, true); } b.setBodyType(1, true); }
  if (o.v) for (const [, b] of all()) { b.setLinvel(V(...o.v), true); if (o.spin) b.setAngvel(V(...o.spin), true); }
  const N = Math.round((o.seconds || 3.4) * 72), acts = [...(o.tear || []).map(j => ({ t: 'tear', j })), ...(o.open ? [{ t: 'flap', b: 0, id: 60 }] : []), ...(o.face ? [{ t: 'flap', b: 1, id: 61 }] : []), ...(o.smash ? [{ t: 'smash', b: 1, id: 70 }] : [])]; for (let i = 0; i < N; i++) { if (i === Math.round(N * .12)) for (const op of acts) { try { sim.op(a, op); } catch { /* that part is gone already */ } } sim.step(1 / 72); }
  Math.random = old; const T = new Map(); for (const [id, b] of all()) { const B = a.model.body(id); if (!B) continue; const p = b.translation(), q = b.rotation(); T.set(id, new Matrix4().compose(V(p.x, p.y, p.z), new Quaternion(q.x, q.y, q.z, q.w), V(1, 1, 1)).multiply(new Matrix4().makeTranslation(...B.center.map(v => -v)))); }
  const fur = soup(), raw = soup(), dye = FUR[o.fur || 'purple'], w = V(0, 0, 0), J = a.model.joints.filter(j => j.state < 2), seams = J.map(j => ({ j, r: j.i === 0 ? .055 : .045 })), hurt = a.model.joints.filter(j => j.state === 2).map(j => j.anchor), far = p => Math.min(9, ...hurt.map(h => Math.hypot(p[0] - h[0], p[1] - h[1], p[2] - h[2]))), noisy = random(o.seed || 3)(0, 50);
  for (const B of a.model.bodies.values()) { const M = T.get(B.id); if (!M || (o.lose || []).includes(B.part)) continue; for (const m of B.meshes) {
    if (!m.fur && (!B.open || (o.take || []).includes(m.name))) continue; const G = m.fur ? fur : raw, b = G.pos.length / 3, P = m.geo.pos, made = m.fur ? 0 : (m.name === 'stump' || m.name === 'cut' ? null : madeOf(m.name));
    for (let i = 0; i < P.length / 3; i++) {
      const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n = [m.geo.nor[i * 3], m.geo.nor[i * 3 + 1], m.geo.nor[i * 3 + 2]], q = w.set(...p).applyMatrix4(M).clone(), N = w.set(...n).transformDirection(M).clone();
      if (m.fur) for (const { j, r } of seams) { const other = j.a === B.id ? j.b : j.b === B.id ? j.a : -1; if (other < 0 || !T.has(other)) continue; const d = Math.hypot(p[0] - j.anchor[0], p[1] - j.anchor[1], p[2] - j.anchor[2]), t = (p[0] - j.anchor[0]) * j.axis[0] + (p[1] - j.anchor[1]) * j.axis[1] + (p[2] - j.anchor[2]) * j.axis[2]; if (d > .17) continue; const near = 1 - smooth(.09, .17, d), child = j.b === B.id, k = (child ? .5 - .5 * clamp(t / r, 0, 1) : .5 + .5 * clamp(t / r, -1, 0)) * near; if (k <= 0) continue; q.lerp(w.set(...p).applyMatrix4(T.get(other)), k); N.lerp(w.set(...n).transformDirection(T.get(other)), k).normalize(); }
      G.pos.push(q.x, q.y, q.z); G.nor.push(N.x, N.y, N.z); if (m.fur) { G.uv.push(m.geo.uv[i * 2], 1 - m.geo.uv[i * 2 + 1]); /* the pile of pictures starts at the top */ G.col.push(...dye); const f = .5 + .5 * perlin(p[0] * 9 + noisy, p[1] * 9, p[2] * 9); G.blood.push(clamp(Math.max((o.blood ?? .85) * smooth(.40, .72, f), 1.35 - far(p) * 4.2 + f * .5))); }
      else { const c = made === null ? RAW[Math.round(m.geo.uv[i * 2 + 1])] || [.30, .02, .02] : RAW[made] || [.30, .02, .02], v = .55 + .9 * (.5 + .5 * perlin(p[0] * 55, p[1] * 55, p[2] * 55)); G.uv.push(p[0] * 2 + p[2], p[1] * 2); G.col.push(...c.map(x => x * v)); G.blood.push(clamp(.25 + .5 * perlin(p[0] * 30, p[1] * 30 + 5, p[2] * 30))); }
    }
    for (const i of m.geo.idx) G.idx.push(b + i);
  } }
  fur.keep = .8; fur.strict = true; raw.keep = .01; put(K, thin(fur, o.tris || 1050, .05), mat('fur', [1, 1, 1], { shine: .16 })); if (raw.idx.length) put(K, thin(raw, (o.tris || 1050) * .42, .08), mat('flesh', [1, 1, 1], { size: .35, shine: .9 })); for (const id of [...sim.apes.keys()]) sim.remove(id); const t = T.get(0) || [...T.values()][0]; return w.set(0, .18, 0).applyMatrix4(t).toArray();
}
