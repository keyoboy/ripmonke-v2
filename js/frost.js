// Players the moderators froze on their website. Not a block of ice: frost creeps over their fur, thickest on top, icicles grow down from whatever
// overhangs, and a little cold mist sinks around them. Also holds their pose still, for the game of whoever is frozen and for whoever runs the room.
import * as T from '../vendor/three.module.js';
import { noise } from './gore.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), DOWN = V(0, -1, 0);
/** grace: milliseconds until whoever runs the room holds a frozen player still, so that their own game can take them out of a round first. tall: from the floor to the head. drop: how fast they fall, at most. */
export const FREEZE = { grace: 1500, tall: .48, drop: 9 };

/** One step of a fall for somebody who froze in the air: straight down until something is below them, or until they float. at: their head. Gives the new speed. cast: see physics.js, sea: how high the water or the lava is here, or null. */
export function settle(at, vy, dt, cast, sea = null) {
  if (sea !== null && at.y <= sea + .07) return 0; vy = Math.max(-FREEZE.drop, vy - 9.8 * dt); const way = V(0, vy * dt - (FREEZE.tall - .1), 0), hit = cast(at, way, .1);
  const room = hit ? hit.t * way.length() - (FREEZE.tall - .1) : -vy * dt; at.y -= clamp(room, 0, -vy * dt); return room < -vy * dt - 1e-6 ? 0 : vy;
}
/** What the others get to see of a frozen player, whatever their own game says. P: { ice, iced: when that began }, a: the numbers of packPose(). They can only go down, as they do when they froze in the air. */
export function pin(P, a, now = Date.now()) {
  if (!P.ice) { P.still = null; return a; } if (now - P.iced < FREEZE.grace || !P.still && a[21] & 64) return a; const S = P.still ||= Array.from(a), d = Math.min(0, a[1] - S[1]); if (d < 0) for (const i of [1, 8, 15]) S[i] += d; return S.slice();
}

// ---------------------------------------------------------------- icicles
const CELL = .02, key = (x, z) => Math.round(x / CELL) * 4096 + Math.round(z / CELL), MOST = { B: 18, H: 9, U: 5, F: 8 };
/**
 * Where icicles grow: on undersides, the lowest spots first, a finger's breadth apart, and only where there is air below.
 * pieces: [{ part, pos, nor, idx: of its mesh, c: the middle it turns around, p, q, s }] as they stand in the world. floor(x, z, y): the ground. Gives [{ k: which piece, at: on that piece, len, r }].
 */
export function drips(pieces, floor = () => -Infinity, rnd = Math.random) {
  const grid = new Map(), all = pieces.map(P => { const W = new Float32Array(P.pos.length), v = V(); for (let i = 0; i < W.length; i += 3) { v.set(P.pos[i] - P.c[0], P.pos[i + 1] - P.c[1], P.pos[i + 2] - P.c[2]).multiplyScalar(P.s).applyQuaternion(P.q).add(P.p).toArray(W, i); } return W; });
  const mark = (x, y, z, k) => { const c = key(x, z); let L = grid.get(c); if (!L) grid.set(c, L = []); L.push(y, k); };
  pieces.forEach(({ idx }, k) => { const W = all[k]; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; mark(W[a], W[a + 1], W[a + 2], k); mark((W[a] + W[b] + W[c]) / 3, (W[a + 1] + W[b + 1] + W[c + 1]) / 3, (W[a + 2] + W[b + 2] + W[c + 2]) / 3, k); } });
  const around = (x, z, f) => { for (const i of [0, -1, 1]) for (const j of [0, -1, 1]) { const L = grid.get(key(x + i * CELL, z + j * CELL)); if (L) for (let n = 0; n < L.length; n += 2) f(L[n], L[n + 1]); } }, out = [], took = [];
  pieces.forEach((P, k) => {
    const W = all[k], n = V(), L = []; for (let i = 0; i < W.length; i += 3) {
      if (n.set(P.nor[i], P.nor[i + 1], P.nor[i + 2]).applyQuaternion(P.q).y > (P.part === 'Head' ? -.3 : -.55)) continue; const [x, y, z] = [W[i], W[i + 1], W[i + 2]]; let low = 0, next = -Infinity;
      around(x, z, (h, o) => { if (h < y - .002 && h > y - .035) low = Math.max(low, y - h); if (h < y - .035) next = Math.max(next, h); }); const air = Math.min(y - next, y - floor(x, z, y)); if (air > (P.part === 'Head' ? .022 : .032)) L.push({ i, x, y, z, air, low, rank: low * (P.part === 'Head' ? 8 : 26) + rnd() * .5 });
    }
    L.sort((a, b) => a.rank - b.rank); let left = MOST[P.part[0]] || 6; for (const o of L) {
      if (!left || o.low > (P.part === 'Head' ? .03 : .016)) break; const gap = .021 + rnd() * .012; if (took.some(t => Math.abs(t.y - o.y) < .05 && Math.hypot(t.x - o.x, t.z - o.z) < gap)) continue; took.push(o); left--;
      const len = Math.min(.018 + .085 * rnd() ** 1.7, o.air * .72); const r = .0036 + len * .05; out.push({ k, at: [0, 1, 2].map(j => P.pos[o.i + j] - P.c[j] - P.nor[o.i + j] * r * .7), len, r }); // its root is under the skin
    }
  }); return out;
}
/** An icicle one metre long and one metre thick, from its root at 0 downwards: a little lumpy, and it ends in a point. */
let spike = null; const icicle = () => spike ||= (() => {
  const rings = [[-.16, .55], [-.03, 1.1], [.07, .9], [.24, .72], [.38, .62], [.52, .5], [.66, .37], [.82, .22], [1, .02]], n = 7, pos = [], idx = [], col = []; rings.forEach(([t, r], k) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI + k * .25, w = r * (1 + .09 * Math.sin(k * 2.3 + i * 1.9)); pos.push(Math.cos(a) * w, -t, Math.sin(a) * w); const b = clamp((t + .02) / .2); col.push(1, 1, 1, .12 + .88 * b); } }); // it melts into the frost at its root
  for (let k = 1; k < rings.length; k++) for (let i = 0; i < n; i++) { const a = (k - 1) * n + i, b = (k - 1) * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
})();

// ---------------------------------------------------------------- what it is made of
/** The layer over the fur. Set userData.grow: 0 is none, 1 all of it. */
function rime() {
  const m = new T.MeshPhongMaterial({ color: 0xffffff, specular: 0x9fc4d8, shininess: 46, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), grow = m.userData.grow = { value: 0 }, uN = noise();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { grow, uN }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying float vUp; uniform float grow;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt = position; vUp = normalize(mat3(modelMatrix)*objectNormal).y; transformed += objectNormal*.0032*grow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying float vUp; uniform float grow; uniform highp sampler3D uN;').replace('#include <color_fragment>', `#include <color_fragment>
 vec4 big = texture(uN, vAt*5.3), mid = texture(uN, vAt*17. + .31), dust = texture(uN, vAt*71. + .17); float up = vUp*.5 + .5, rim = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)));
 // powder: fine grain, read along turned axes so that no rows show
 const mat3 turn = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6); vec3 at = turn*vAt; float fluff = texture(uN, at*43.).r*.5 + texture(uN, (turn*at)*97. + .43).r*.5, needle = smoothstep(.40, .66, fluff);
 float patchy = big.r*.55 + mid.r*.33 + dust.a*.12, cover = smoothstep(0., .34, grow*(.30 + .86*up + .34*rim*rim) - patchy*.92 - (fluff - .5)*.35 + .10*grow);
 diffuseColor.rgb = mix(vec3(.47, .70, .88), vec3(.93, .98, 1.), clamp(.18 + .62*up + .35*needle, 0., 1.)); diffuseColor.a = clamp(cover*(.40 + .36*up + .30*needle + .22*(dust.r - .5)) + grow*rim*rim*.35 + grow*needle*.13, 0., .94);
 float glint = smoothstep(.78, .9, dust.a)*cover;`).replace('#include <specularmap_fragment>', 'float specularStrength = .35 + 3.2*glint;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.035, .06, .08)*cover + vec3(.25, .32, .36)*glint*up;');
  }; m.customProgramCacheKey = () => 'rime'; return m;
}
let clear = null, puff = null; const ice = () => clear ||= new T.MeshPhongMaterial({ color: 0xb4def5, specular: 0xffffff, shininess: 130, emissive: 0x1d3a4a, vertexColors: true, transparent: true, opacity: .84 });
const cloud = () => puff ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#ffffff'); g.addColorStop(.35, '#6a6a6a'); g.addColorStop(.7, '#1c1c1c'); g.addColorStop(1, '#000000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.PointsMaterial({ map: new T.CanvasTexture(c), size: .36, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }); })();
/** Everything above, once, for meanwhile(): so nothing stands still when somebody freezes for the first time. */
export const samples = () => { const L = [new T.Mesh(icicle(), rime()), new T.InstancedMesh(icicle(), ice(), 1), new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0], 3)).setAttribute('color', new T.Float32BufferAttribute([0, 0, 0], 3)), cloud())]; return L; };

/** The frost on one player. */
class Coat {
  constructor() { this.g = 0; this.age = 0; this.calm = 0; this.mat = rime(); this.skins = new Map(); this.spikes = []; this.ref = null; this.mist = null; }
  /** The same mesh once more, over the fur. It bends and talks along with it. */
  skin(view) {
    for (const [o, s] of this.skins) if (o.parent === null || ![...view.parts.values()].some(P => P.fur === o)) { s.removeFromParent(); this.skins.delete(o); }
    for (const P of view.parts.values()) { const o = P.fur; if (!o) continue; let s = this.skins.get(o); if (!s) { s = new T.Mesh(o.geometry, this.mat); s.raycast = () => {}; s.position.copy(o.position); s.renderOrder = 1; this.skins.set(o, s); } if (s.parent !== o.parent) o.parent.add(s); if (s.geometry !== o.geometry) s.geometry = o.geometry; s.morphTargetInfluences = o.morphTargetInfluences; s.morphTargetDictionary = o.morphTargetDictionary; }
  }
  bare() { for (const s of this.spikes) { s.removeFromParent(); s.dispose(); } this.spikes = []; this.ref = null; }
  /** Icicles hang straight down from how the player stands right now. */
  hang(view, floor) {
    this.bare(); const Ps = [...view.parts].filter(([b, P]) => b < 8 && P.fur).map(([b, P]) => ({ P, part: view.model.body(b)?.part || 'Body', pos: P.fur.geometry.attributes.position.array, nor: P.fur.geometry.attributes.normal.array, idx: P.fur.geometry.index.array, c: P.center, p: P.g.position, q: P.g.quaternion, s: P.g.scale.x })); this.ref = Ps.map(({ P }) => ({ P, q: P.g.quaternion.clone(), fur: P.fur }));
    const L = drips(Ps, floor); Ps.forEach(({ P }, k) => { const own = L.filter(o => o.k === k); if (!own.length) return; const m = new T.InstancedMesh(icicle(), ice(), own.length), back = P.g.quaternion.clone().invert(); m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = 2; m.userData.own = own.map(o => ({ ...o, wait: Math.random() * 1.6, q: new T.Quaternion().setFromAxisAngle(V(Math.random() - .5, 0, Math.random() - .5).normalize(), Math.random() * .07).premultiply(back).multiply(new T.Quaternion().setFromAxisAngle(DOWN, Math.random() * 6)) })); P.g.add(m); this.spikes.push(m); }); this.size();
  }
  size() { const M = new T.Matrix4(); for (const m of this.spikes) { m.userData.own.forEach((o, i) => { const k = this.full ? this.g : clamp((this.age - o.wait) / 3.2) ** .8, w = o.r * Math.min(1, k * 2.2) + 1e-5; m.setMatrixAt(i, M.compose(V(...o.at), o.q, V(w, o.len * k + 1e-5, w))); }); m.instanceMatrix.needsUpdate = true; } }
  /** Did the player turn into something else, or move, since the icicles grew? */
  stale(view) { return this.ref.some(({ P, q, fur }) => P.fur !== fur || P.g.quaternion.angleTo(q) > .2) || this.ref.length !== [...view.parts].filter(([b, P]) => b < 8 && P.fur).length; }
  tick(dt, view, on, floor) {
    this.g = clamp(this.g + (on ? dt / 2.6 : -dt / .9)); this.mat.userData.grow.value = this.g; this.skin(view); const body = view.parts.get(0);
    if (on) { // until they stand still there is nothing to hang icicles on
      this.full = false; let move = 0; for (const [b, P] of view.parts) if (b < 8) { const w = P.rimeAt ||= P.g.quaternion.clone(); move = Math.max(move, w.angleTo(P.g.quaternion)); w.copy(P.g.quaternion); } const y = body?.g.position.y ?? 0; if (Math.abs(y - this.y) > .002) move = 1; this.y = y; this.calm = move < .01 ? this.calm + dt : 0;
      if (this.calm > .3 && body && (!this.ref || this.stale(view))) this.hang(view, floor); if (this.ref && this.age < 6) { this.age += dt; this.size(); }
    } else { this.full = this.full || this.age > 4.9; if (!this.full) this.age = Math.max(0, this.age - dt * 6); this.size(); }
    this.fog(dt, view, body);
  }
  fog(dt, view, body) {
    const n = 18; if (!this.mist) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3)); this.mist = new T.Points(g, cloud()); this.mist.frustumCulled = false; this.mist.raycast = () => {}; this.mist.renderOrder = 3; this.bits = Array.from({ length: n }, (_, i) => ({ t: i / n, a: 0, r: 0, y: 0 })); }
    if (this.mist.parent !== view.root) view.root.add(this.mist); if (!body) return; const p = this.mist.geometry.attributes.position, c = this.mist.geometry.attributes.color, o = body.g.position;
    this.bits.forEach((b, i) => { b.t += dt / 3; if (b.t >= 1 || !b.r) { b.t %= 1; b.a = Math.random() * 6.28; b.r = .1 + Math.random() * .12; b.y = Math.random() * .24 - .06; } const r = b.r + b.t * .12, k = Math.sin(b.t * Math.PI) * .05 * this.g; p.setXYZ(i, o.x + Math.cos(b.a) * r, o.y + b.y - b.t * .2, o.z + Math.sin(b.a) * r); c.setXYZ(i, k * .8, k * .95, k); }); p.needsUpdate = c.needsUpdate = true;
  }
  dispose() { this.bare(); for (const s of this.skins.values()) s.removeFromParent(); this.skins.clear(); this.mist?.removeFromParent(); this.mist?.geometry.dispose(); this.mat.dispose(); }
}
export class Frost {
  constructor(floor) { this.floor = floor; this.coats = new Map(); }
  /** views: body by player, on(id): is that player frozen? */
  tick(dt, views, on) {
    for (const [id, v] of views) { const is = on(id); let c = this.coats.get(id); if (!c && is) this.coats.set(id, c = new Coat()); if (!c) continue; if (c.view !== v) { if (c.view) { c.bare(); for (const s of c.skins.values()) s.removeFromParent(); c.skins.clear(); } c.view = v; } if (is || c.g > 0) c.tick(dt, v, is, this.floor); if (!is && c.g <= 0) { c.dispose(); this.coats.delete(id); } }
    for (const [id, c] of this.coats) if (!views.has(id)) { c.dispose(); this.coats.delete(id); }
  }
}
