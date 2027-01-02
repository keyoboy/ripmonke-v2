// Blood once it leaves the body: marks where it lands, red mist, scraps of meat and ropes of guts.
import * as T from '../vendor/three.module.js';
import { goreMaterial, goreClock, noise, BUMP, SHINE } from './gore.js';
import { cheese, CHEDDAR } from './cheese.js';
import { MADE } from './meat.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = (a = 0, b = 1) => a + Math.random() * (b - a);
const M = new T.Matrix4(), Q = new T.Quaternion(), S = V(), X = V(), Y = V(), Z = V(), UP = V(0, 1, 0);

/** Eight shapes: 0-2 a hit, 3-4 thrown sideways, 5 fine spray, 6 a pool, 7 running down a wall. Brighter means thicker. */
function shapes() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512); x.globalCompositeOperation = 'lighter';
  const blob = (px, py, r, h = 1, long = 1, turn = 0) => { x.save(); x.translate(px, py); x.rotate(turn); x.scale(long, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, r); for (const [t, a] of [[0, .78], [.5, .55], [.78, .24], [1, 0]]) g.addColorStop(t, `rgba(255,255,255,${a * h})`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.restore(); };
  const cell = (k, draw) => { x.save(); x.beginPath(); x.rect((k % 4) * 256 + 2, (k >> 2) * 256 + 2, 252, 252); x.clip(); x.translate((k % 4) * 256 + 128, (k >> 2) * 256 + 128); draw(); x.restore(); };
  for (const k of [0, 1, 2]) cell(k, () => {
    for (let i = 0; i < 8; i++) { const a = R(0, 6.28), d = R(0, 24); blob(Math.cos(a) * d, Math.sin(a) * d, R(24, 40), .7); }
    for (let i = 0; i < 17; i++) { const a = i / 17 * 6.28 + R(-.2, .2), L = R(44, 104); for (let d = 26; d < L; d += 5) blob(Math.cos(a) * d, Math.sin(a) * d, 12 * (1 - d / L) + 3, .42); blob(Math.cos(a) * L, Math.sin(a) * L, R(4, 9), .9, R(1, 1.7), a); }
    for (let i = 0; i < 22; i++) { const a = R(0, 6.28), d = R(60, 112); blob(Math.cos(a) * d, Math.sin(a) * d, R(2.5, 6.5), .95, R(1, 2), a); }
  });
  for (const k of [3, 4]) cell(k, () => {
    for (let i = 0; i < 5; i++) blob(-84 + i * 9, R(-7, 7), R(16, 24), .7, 1.4); let px = -46; for (let i = 0; i < 26 && px < 104; i++) { px += R(4, 12); blob(px, R(-1, 1) * (5 + (px + 60) * .10), Math.max(2.6, 14 - (px + 60) * .072) * R(.6, 1.2), .85, R(1.6, 3.4)); }
  });
  cell(5, () => { for (let i = 0; i < 95; i++) { const a = R(0, 6.28), d = Math.sqrt(-Math.log(R(.03, 1))) * 58; if (d < 114) blob(Math.cos(a) * d, Math.sin(a) * d, R(2.4, 7), .95, R(1, 1.8), a); } });
  cell(6, () => { blob(0, 0, 80, 1); for (let i = 0; i < 12; i++) { const a = R(0, 6.28), d = R(30, 56); blob(Math.cos(a) * d, Math.sin(a) * d, R(22, 40), .7); } });
  cell(7, () => { for (let i = 0; i < 9; i++) blob(R(-44, 44), R(-104, -66), R(12, 30), .8); for (let i = 0; i < 9; i++) { const px = -52 + i * 13 + R(-4, 4), end = R(-40, 104); for (let y = -86; y < end; y += 4) blob(px + Math.sin(y * .06 + i) * 1.5, y, R(4.6, 6.4), .5); blob(px, end, R(6, 9), .9, .8); } });
  const t = new T.CanvasTexture(c); t.anisotropy = 2; return { t, rims: outlines(x) };
}
const SPOKES = 24;
/** How far each shape reaches in every direction, 1 is the edge of its square. A mark is only drawn that far: the empty corners would cost as much as the blood. */
function outlines(x) {
  const out = new Float32Array(8 * SPOKES).fill(1), d = x.getImageData?.(0, 0, 1024, 512)?.data; if (!d) return out; out.fill(.06); const turn = 6.2832 / SPOKES, grow = 1 / Math.cos(turn / 2) / 126;
  for (let y = 0; y < 512; y += 2) for (let px = 0; px < 1024; px += 2) if (d[(y * 1024 + px) * 4] > 30) { const u = px % 256 - 127, v = y % 256 - 127, k = ((y >> 8) * 4 + (px >> 8)) * SPOKES, a = Math.atan2(v, u) / turn + SPOKES, i = Math.floor(a), r = (Math.hypot(u, v) + 3) * grow; for (const j of [i, i + 1]) { const o = k + j % SPOKES; if (r > out[o]) out[o] = r; } }
  return out;
}
/** One mark as a wheel of that many spokes, or every nth of them. */
function wheel(nth = 1) { const g = new T.BufferGeometry(), n = SPOKES / nth, idx = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3 + 3), 3)); g.setAttribute('normal', new T.BufferAttribute(Float32Array.from({ length: n * 3 + 3 }, (_, i) => +(i % 3 === 1)), 3)); g.setAttribute('spoke', new T.BufferAttribute(Float32Array.from({ length: n + 1 }, (_, i) => (i ? (i - 1) * nth + (nth > 1 ? .25 : 0) : -1)), 1)); for (let i = 0; i < n; i++) idx.push(0, 1 + (i + 1) % n, 1 + i); g.setIndex(idx); return g; }

const SIDE = [0, 1, -1, 0, 0, 0, 0, 0, 1, -1]; // the middle and four sides: x of all five, then z
/** Everything blood has landed on. The oldest mark goes when there are too many. deep: how many may lie on top of each other. like: other marks that are drawn the same way. */
export class Marks {
  constructor(scene, height, { max = 240, deep = 2, like = null } = {}) {
    this.height = height; this.max = max; this.deep = deep; this.n = this.made = 0; this.at = Array.from({ length: max }, () => ({ x: 0, y: 0, z: 0, r: 0, t: 0 })); this.cover = new Uint8Array(5); const g = wheel(like ? 3 : 1); this.how = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('how', this.how); const m = like?.mesh.material || this.look();
    this.mesh = new T.InstancedMesh(g, m, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.receiveShadow = true; scene.add(this.mesh);
  }
  look() {
    const m = new T.MeshPhongMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, shininess: 70, specular: 0x6a5a58 }), { t, rims } = shapes(), shape = { value: t }, rim = { value: Array.from({ length: rims.length / 4 }, (_, i) => new T.Vector4(...rims.subarray(i * 4, i * 4 + 4))) };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { shape, rim, uCheese:cheese, uN: noise(), uT: goreClock });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 how; attribute float spoke; varying vec2 vC, vL; varying vec3 vW; varying vec4 vHow; uniform float uT; uniform vec4 rim[${2 * SPOKES}];
float reach(float k) { int i = int(how.x + .5)*${SPOKES} + int(mod(floor(k) + ${SPOKES}., ${SPOKES}.) + .5), j = i - i/4*4; vec4 r = rim[i/4]; return j == 0 ? r.x : j == 1 ? r.y : j == 2 ? r.z : r.w; }`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
 float age = uT - how.y, spread = how.z > 0. ? 1. - exp(-max(age, 0.)*3./how.z) : clamp(.5 + age*7., 0., 1.);
 vec2 part = vec2(.5); if (spoke > -.5) { float far = reach(spoke); if (fract(spoke) > .1) far = max(far, max(max(reach(spoke - 1.), reach(spoke + 1.)), max(reach(spoke - 2.), reach(spoke + 2.))))*1.08; float a = floor(spoke)*${(2 * Math.PI / SPOKES).toFixed(6)}; part += .5*far*vec2(cos(a), -sin(a)); } // its outline: the wheel with few spokes has to reach further
 transformed.xz = vec2(part.x - .5, .5 - part.y); if (how.x < 6.5) transformed.xz *= how.z > 0. ? mix(.16, 1., spread) : spread;
 vL = part; vC = (vec2(mod(how.x, 4.), 1. - floor(how.x/4.)) + part)*vec2(.25, .5); vHow = vec4(how.x, age, how.w, how.z > 0. ? 1. : .22); vW = (modelMatrix*instanceMatrix*vec4(transformed, 1.)).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vC, vL; varying vec3 vW; varying vec4 vHow; ${CHEDDAR} uniform sampler2D shape; uniform sampler3D uN;`)
        .replace('#include <color_fragment>', `
 float thick_ = texture2D(shape, vC).r; if (thick_ < .13) discard; vec4 q = texture(uN, vW*11.); float h = thick_ + ((q.r-.5)*.20 + (q.a-.5)*.08)*smoothstep(.04, .3, thick_);
 if (vHow.x > 6.5) h *= smoothstep(0., .05, .34 + .70*(1. - exp(-vHow.y*.55)) - (1. - vL.y)); // still running down
 float cover = smoothstep(.29, .37, h); if (cover < .01) discard; float thick = smoothstep(.33, .92, h), dry = smoothstep(22., 170., vHow.y*(1.7 - thick));
 vec3 c = mix(vec3(.30,.0030,.0070), vec3(.128,.0009,.0024), thick)*(.55 + .45*smoothstep(.36, .50, h)); c = mix(c, vec3(.045,.0050,.0030)*(.7 + .6*q.a), dry*.88);
 diffuseColor = vec4(c, cover*mix(.80, .97, thick)*(1. - smoothstep(vHow.z - 8., vHow.z, vHow.y))); float wet = (1. - .94*dry)*(.30 + .9*thick)*vHow.w, high = smoothstep(.29, .62, h)*.0030 + thick*q.r*.0006;
 if (uCheese) {
   float dip;
   diffuseColor.rgb = cheddar(vW*.53,.20+.56*thick,dip)*(1.-.30*dry);
   high+=dip*thick*.62;
 }`)
        .replace('#include <specularmap_fragment>', 'float specularStrength = wet;').replace('#include <normal_fragment_maps>', BUMP).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${SHINE(false, 'reflectedLight.indirectSpecular', '.17')}`);
    }; return m;
  }
  /** The place in the list for a new mark that covers r metres around x, z. Where the ground is bloody enough, in the middle or on two sides, it takes that of an old mark there, or -1: more layers show nothing and cost time. must: it is a puddle, which always comes. */
  slot(x, y, z, r, must) {
    const now = goreClock.value, q = r * .7, C = this.cover.fill(0); let old = -1; for (let i = Math.min(this.n, this.max); i--;) {
      const a = this.at[i], X = a.x - x, Z = a.z - z, R = a.r * a.r; if (X * X + Z * Z > (a.r + q) ** 2 || Math.abs(a.y - y) > .5) continue; let c = 0;
      for (let k = 0; k < 5; k++) if ((X - SIDE[k] * q) ** 2 + (Z - SIDE[k + 5] * q) ** 2 < R) { C[k]++; c++; }
      const t = now - a.t; if (c > 1 && t > (a.r < r * 1.2 ? 4 : 45) && (old < 0 || a.t < this.at[old].t)) old = i;
    } let full = C[0] >= this.deep ? 2 : 0; for (let k = 1; k < 5; k++) if (C[k] >= this.deep) full++; return full > 1 && (old >= 0 || !must) ? old : this.n++ % this.max;
  }
  /** s: metres across. n: the way the surface faces (the ground there if left out). along: which way it was flying. grow: seconds it keeps spreading. */
  add(p, s, { n = null, along = null, cell = Math.floor(R(0, 3)), grow = 0, lasts = 240, wide = 1 } = {}) {
    const wall = !!n, e = .12, h = (x, z) => this.height(x, z, p.y, true); let y = p.y;
    if (wall) Y.copy(n); else { y = h(p.x, p.z); if (!(y > -1e6)) return; /* over a drop there is nothing to land on */ if (s < .2) Y.set(y - h(p.x + e, p.z), e, y - h(p.x, p.z + e)); else Y.set(h(p.x - e, p.z) - h(p.x + e, p.z), 2 * e, h(p.x, p.z - e) - h(p.x, p.z + e)); if (!(Y.lengthSq() < 9)) Y.set(0, 1, 0); Y.normalize(); }
    if (wall && cell === 7) Z.set(0, -1, 0); else if (along && along.lengthSq() > 1e-6) { Z.crossVectors(along, Y); } else { const a = R(0, 6.28); Z.set(Math.cos(a), wall ? Math.sin(a) : 0, wall ? .3 : Math.sin(a)); }
    Z.addScaledVector(Y, -Z.dot(Y)); if (Z.lengthSq() < 1e-6) Z.set(1, 0, 0).addScaledVector(Y, -Y.x); Z.normalize(); X.crossVectors(Y, Z);
    const r = s * (cell === 3 || cell === 4 ? .34 : cell > 4 ? .37 : .42), i = this.slot(p.x, y, p.z, r, cell === 6 && grow > 0); if (i < 0) return; const a = this.at[i]; a.x = p.x; a.y = y; a.z = p.z; a.r = r; a.t = goreClock.value; this.made++; M.makeBasis(X, Y, Z).scale(S.set(s, 1, s * wide)); const up = .006 + (this.made % 9) * .0008; M.setPosition(p.x + Y.x * up, (wall ? p.y : y) + Y.y * up, p.z + Y.z * up);
    this.mesh.setMatrixAt(i, M); this.how.setXYZW(i, cell, goreClock.value, grow, lasts); this.mesh.count = Math.min(this.max, this.n); this.mesh.instanceMatrix.addUpdateRange(i * 16, 16); this.how.addUpdateRange(i * 4, 4); this.mesh.instanceMatrix.needsUpdate = this.how.needsUpdate = true;
  }
  clear() { this.n = this.mesh.count = 0; }
}

/** A puff of fine red spray that hangs for a moment. Lit like everything else, so it stays dark in the dark. */
export class Mist {
  constructor(scene, max = 60, color = 0x74080a, life = .8) {
    this.life = life;
    this.p = Array.from({ length: max }, () => ({ t: 9, p: V(), v: V(), s: 0 })); this.i = 0; const m = new T.MeshLambertMaterial({ color, transparent: true, depthWrite: false });
    m.onBeforeCompile = s => {
      s.uniforms.uN = noise(); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vL; varying float vA, vI;').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);')
        .replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix*vec4(instanceMatrix[3].xyz, 1.); mvPosition.xy += position.xy*length(instanceMatrix[0].xyz); vL = position.xy; vA = length(instanceMatrix[1].xyz); vI = float(gl_InstanceID); gl_Position = projectionMatrix*mvPosition;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vL; varying float vA, vI; uniform sampler3D uN;').replace('#include <color_fragment>', 'float q = texture(uN, vec3(vL*.9 + vI*.37, vI*.21)).r; diffuseColor.a = vA*smoothstep(.5, .05, length(vL))*smoothstep(.25, .85, q); if (diffuseColor.a < .004) discard;');
    };
    this.mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), m, max); this.mesh.frustumCulled = false; this.mesh.count = 0; scene.add(this.mesh);
  }
  puff(p, d, n = 4, s = .16) { for (let i = 0; i < n; i++) { const o = this.p[this.i = (this.i + 1) % this.p.length]; o.t = 0; o.p.copy(p).add(X.set(R(-.03, .03), R(-.03, .03), R(-.03, .03))); o.v.copy(d).multiplyScalar(R(.2, 1.1)).add(X.set(R(-.3, .3), R(-.1, .4), R(-.3, .3))); o.s = s * R(.7, 1.3); } }
  update(dt) {
    let k = 0; for (const o of this.p) { if (o.t > this.life) continue; o.t += dt; o.v.multiplyScalar(Math.exp(-dt * 5)); o.v.y -= dt * .5; o.p.addScaledVector(o.v, dt); const u = Math.min(1, o.t / this.life); this.mesh.setMatrixAt(k++, M.compose(o.p, Q.identity(), S.set(o.s * (.5 + 1.6 * Math.sqrt(u)), Math.max(1e-4, .55 * (1 - u) ** 1.6), 1))); }
    this.mesh.count = k; if (k) this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { for (const o of this.p) o.t = 9; }
}

/** Scraps of meat and fat that fly off, bounce and stay on the ground for a while. */
export class Bits {
  constructor(scene, height, max = 76) {
    this.height = height; this.p = Array.from({ length: max }, () => ({ t: 99, p: V(), v: V(), q: new T.Quaternion(), w: V(), s: V(), down: false })); this.i = 0;
    const g = new T.IcosahedronGeometry(1, 2), P = g.attributes.position, n = P.count, uv = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(.3);
    for (let i = 0; i < n; i++) { X.fromBufferAttribute(P, i); const k = 1 + .28 * Math.sin(X.x * 3.1 + 1) * Math.cos(X.y * 2.7) + .22 * Math.sin(X.z * 5.3 + X.x * 2); uv[i * 2] = .006 + .02 * (.5 + .5 * X.y); uv[i * 2 + 1] = MADE.torn; P.setXYZ(i, X.x * k * .012, X.y * k * .012, X.z * k * .012); }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
    this.mesh = new T.InstancedMesh(g, goreMaterial({ crowd: true }), max); this.mesh.frustumCulled = false; for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); scene.add(this.mesh); this.live = false; this.mesh.visible = false;
  }
  throw(p, d, n, speed) { for (let i = 0; i < n; i++) { const o = this.p[this.i = (this.i + 1) % this.p.length]; o.t = 0; o.down = false; o.p.copy(p); o.v.set(R(-1, 1), R(0, 1.2), R(-1, 1)).multiplyScalar(.6).add(d).multiplyScalar(speed * R(.35, 1)); o.w.set(R(-9, 9), R(-9, 9), R(-9, 9)); o.q.random(); const s = R(.45, 1.25); o.s.set(s * R(.8, 1.7), s * R(.4, .8), s); } this.live = this.mesh.visible = true; }
  update(dt, landed) {
    if (!this.live) return; this.live = false;
    this.p.forEach((o, i) => {
      if (o.t > 40) return; this.live = true; o.t += dt; if (o.down && o.t < 38) return; // lying still
      if (!o.down) {
        o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); o.q.premultiply(Q.set(o.w.x * dt / 2, o.w.y * dt / 2, o.w.z * dt / 2, 1).normalize()); const y = this.height(o.p.x, o.p.z, o.p.y) + .006;
        if (o.p.y < y) { o.p.y = y; if (o.v.y < -1.1) { landed?.(o.p, o.v); o.v.set(o.v.x * .45, -o.v.y * .22, o.v.z * .45); o.w.multiplyScalar(.5); } else o.down = true; }
      }
      this.mesh.setMatrixAt(i, M.compose(o.p, o.q, S.copy(o.s).multiplyScalar(Math.min(1, Math.max(0, (40 - o.t) / 2))))); this.mesh.instanceMatrix.needsUpdate = true;
    }); this.mesh.visible = this.live;
  }
  clear() { this.p.forEach((o, i) => { o.t = 99; this.mesh.setMatrixAt(i, M.makeScale(0, 0, 0)); }); this.mesh.instanceMatrix.needsUpdate = true; this.live = this.mesh.visible = false; }
}

const RINGS = 40, SIDES = 7, NODES = 17, ROPES = 4;
/** Guts on their way out: a chain of points that swings and drags along the ground, with a wet tube around it. */
export class Guts {
  constructor(scene, height) {
    this.height = height; const n = ROPES * RINGS * (SIDES + 1), idx = []; this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); const rest = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
    for (let r = 0; r < ROPES; r++) for (let i = 0; i < RINGS; i++) for (let k = 0; k <= SIDES; k++) { const v = (r * RINGS + i) * (SIDES + 1) + k, a = k / SIDES * 6.2832; rest.set([Math.cos(a) * .014 + r * .3, i / RINGS * 1.6, Math.sin(a) * .014], v * 3); uv.set([1, MADE.gut], v * 2); col.set([.62, .22, .18], v * 3); if (i + 1 < RINGS && k < SIDES) { const w = v + SIDES + 1; idx.push(v, w, v + 1, v + 1, w, w + 1); } }
    const g = this.geo = new T.BufferGeometry(); for (const [name, a, s] of [['position', this.pos, 3], ['normal', this.nor, 3], ['rest', rest, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(name, new T.BufferAttribute(a, s)); g.attributes.position.setUsage(T.DynamicDrawUsage); g.attributes.normal.setUsage(T.DynamicDrawUsage); g.setIndex(idx);
    this.mesh = new T.Mesh(g, goreMaterial({ rest: true })); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** One frame of one rope. a: where it starts, b: where it ends or null when that end hangs free. */
  step(r, a, b, dt) {
    const L = r.len ?? 1.9; if (!r.at) { r.at = Array.from({ length: NODES }, (_, i) => { const t = i / (NODES - 1), p = a.clone().lerp(b || a, t); return { p, o: p.clone() }; }); r.seed = R(0, 9); }
    const N = r.at, seg = L / (NODES - 1), st = Math.min(dt, .025);
    for (const o of N) { X.subVectors(o.p, o.o).multiplyScalar(.965).clampLength(0, .12); o.o.copy(o.p); o.p.add(X); o.p.y -= 9.8 * st * st; }
    for (let k = 0; k < 9; k++) {
      N[0].p.copy(a); if (b) N[NODES - 1].p.copy(b);
      for (let i = 0; i < NODES - 1; i++) { const p = N[i].p, q = N[i + 1].p; X.subVectors(q, p); const d = X.length() || 1e-5; if (d > seg) { X.multiplyScalar((d - seg) / d); const wp = i === 0 ? 0 : i + 2 === NODES && b ? 1 : .5; p.addScaledVector(X, wp); q.addScaledVector(X, wp - 1); } }
      for (const o of N) { const y = this.height(o.p.x, o.p.z, o.p.y) + .014; if (o.p.y < y) { o.p.y = y; o.o.x += (o.p.x - o.o.x) * .35; o.o.z += (o.p.z - o.o.z) * .35; } }
    } N[0].p.copy(a); if (b) N[NODES - 1].p.copy(b);
  }
  draw(ropes) {
    this.mesh.visible = ropes.length > 0; if (!ropes.length) return; const P = this.pos, W = this.nor, c = V(), d = V();
    for (let r = 0; r < ROPES; r++) {
      const o = ropes[r]; if (!o?.at) { P.fill(0, r * RINGS * (SIDES + 1) * 3, (r + 1) * RINGS * (SIDES + 1) * 3); continue; } const at = t => { const f = Math.min(NODES - 1.0001, Math.max(0, t)), i = Math.floor(f), u = f - i, A = o.at[Math.max(0, i - 1)].p, B = o.at[i].p, C = o.at[i + 1].p, D = o.at[Math.min(NODES - 1, i + 2)].p, k = (a, b, e, g) => .5 * (2 * b + (e - a) * u + (2 * a - 5 * b + 4 * e - g) * u * u + (3 * b - a - 3 * e + g) * u ** 3); return c.set(k(A.x, B.x, C.x, D.x), k(A.y, B.y, C.y, D.y), k(A.z, B.z, C.z, D.z)); };
      for (let i = 0; i < RINGS; i++) {
        const t = i / (RINGS - 1) * (NODES - 1), wig = Math.min(1, i / 4, (RINGS - 1 - i) / 4) * .011; d.copy(at(t + .15)).sub(at(t - .15)); if (d.lengthSq() < 1e-9) d.set(0, 1, 0); d.normalize(); at(t);
        if (i === 0) Y.set(0, 0, 1); Y.addScaledVector(d, -Y.dot(d)); if (Y.lengthSq() < 1e-6) Y.set(1, 0, 0).addScaledVector(d, -d.x); Y.normalize(); Z.crossVectors(d, Y); c.addScaledVector(Y, Math.sin(i * 1.05 + o.seed) * wig).addScaledVector(Z, Math.cos(i * .83 + o.seed) * wig);
        const w = (.0118 + .0030 * Math.abs(Math.sin(i * 1.7 + o.seed)) + .0016 * Math.sin(i * .6)) * (i === RINGS - 1 && o.cut ? .35 : 1);
        for (let k = 0; k <= SIDES; k++) { const a = k / SIDES * 6.2832, x = Math.cos(a), z = Math.sin(a), v = ((r * RINGS + i) * (SIDES + 1) + k) * 3; for (const [n, q] of [[0, 'x'], [1, 'y'], [2, 'z']]) { const m = Y[q] * x + Z[q] * z; W[v + n] = m; P[v + n] = c[q] + m * w; } }
      }
    } this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}
