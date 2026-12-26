// The lobby: a hollow in an old forest. Everything is generated, nothing is downloaded.
import * as T from '../vendor/three.module.js';
import { mergeGeometry } from './slice.js';
import { toBuffer } from './apeview.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
let seed = 11; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rr = (a, b) => a + (b - a) * R();

// ---------------------------------------------------------------- noise and terrain
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - w) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * w; }
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 9, y * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 5) * .17;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const streamX = z => 7.5 + Math.sin(z * .19) * 3.2 + Math.sin(z * .47 + 1) * .8;
export function height(x, z) {
  const r = Math.hypot(x, z), clear = smooth(3.5, 13, r);
  let h = (fbm(x * .11 + 40, z * .11 + 40) - .45) * 3.2 * clear + (fbm(x * .6, z * .6) - .5) * .16;
  h += smooth(23, 33, r) * 11 * (.7 + .6 * noise(x * .16, z * .16));
  const d = Math.abs(x - streamX(z)); const bed = -.42 + (noise(x * 2, z * 2) - .5) * .1;
  return h * smooth(.6, 4, d) * (1 - .0) + bed * (1 - smooth(.7, 2.3, d));
}
const WATER = -.24;

// ---------------------------------------------------------------- textures
function canvas(n, draw) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
const barkTex = () => canvas(256, (x, n) => {
  x.fillStyle = '#b9ab9a'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 260; i++) { const a = R() * n, w = rr(2, 9), l = rr(30, 130), y = R() * n, c = R(); for (const o of [-n, 0, n]) { x.fillStyle = c < .6 ? `rgba(52,38,30,${rr(.12, .5)})` : `rgba(240,228,205,${rr(.08, .3)})`; x.beginPath(); x.ellipse(a, y + o, w / 2, l / 2, rr(-.08, .08), 0, 7); x.fill(); } }
  for (let i = 0; i < 34; i++) { const a = R() * n, y = R() * n, l = rr(40, 110); x.strokeStyle = 'rgba(28,18,14,.7)'; x.lineWidth = rr(1.5, 4); for (const o of [-n, 0, n]) { x.beginPath(); x.moveTo(a, y + o); x.quadraticCurveTo(a + rr(-7, 7), y + o + l / 2, a + rr(-4, 4), y + o + l); x.stroke(); } }
});
const groundTex = () => canvas(256, (x, n) => {
  x.fillStyle = '#c9c9c0'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) { const s = rr(1, 5), k = R(); x.fillStyle = k < .5 ? `rgba(50,58,34,${rr(.1, .35)})` : k < .85 ? `rgba(255,255,230,${rr(.08, .3)})` : `rgba(120,72,34,${rr(.2, .55)})`; x.save(); x.translate(R() * n, R() * n); x.rotate(R() * 7); x.fillRect(0, 0, s * 1.8, s * .6); x.restore(); }
});
const plankTex = () => canvas(128, (x, n) => { x.fillStyle = '#c69a68'; x.fillRect(0, 0, n, n); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(70,38,16,${rr(.06, .3)})`; x.fillRect(0, R() * n, n, rr(.6, 3)); } x.fillStyle = '#0005'; x.fillRect(0, 0, n, 3); });
const leafTex = () => { const t = canvas(256, (x, n) => {
  x.clearRect(0, 0, n, n);
  for (let i = 0; i < 120; i++) { const a = R() * 7, d = Math.sqrt(R()) * n * .40, s = rr(15, 29), l = rr(45, 100); x.save(); x.translate(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d); x.rotate(a + rr(-.8, .8)); x.fillStyle = `hsl(${rr(72, 118)},${rr(28, 48)}%,${l * .62}%)`; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * .62, s, 0); x.quadraticCurveTo(0, s * .62, -s, 0); x.fill(); x.strokeStyle = '#2f401c66'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(-s, 0); x.lineTo(s, 0); x.stroke(); x.restore(); }
}); return t; };

// ---------------------------------------------------------------- mesh building
class Build {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; }
  vert(p, n, u, v, c) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); this.col.push(c[0], c[1], c[2], 255); return this.pos.length / 3 - 1; }
  /** Bent, lumpy tube along pts. radius(t, angle), colour(t, p). */
  limb(pts, radius, colour, seg = 10, uvs = [3, 1.1]) {
    const rings = []; let side = null, len = 0;
    pts.forEach((p, i) => {
      const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      if (!side) side = V(1, 0, 0).addScaledVector(d, -d.x).normalize(); else side.addScaledVector(d, -side.dot(d)).normalize();
      const up = d.clone().cross(side); if (i) len += p.distanceTo(pts[i - 1]);
      const t = i / (pts.length - 1), ring = [];
      for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), q = p.clone().addScaledVector(n, radius(t, k === seg ? 0 : a, p.y)); ring.push(this.vert(q, n, k / seg * uvs[0], len * uvs[1], colour(t, q))); }
      rings.push(ring);
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < seg; k++) { const [a, b, c, d] = [rings[i][k], rings[i][k + 1], rings[i + 1][k], rings[i + 1][k + 1]]; this.idx.push(a, b, c, b, d, c); }
    return rings;
  }
  box(p, h, q, c) { const g = new T.BoxGeometry(h[0] * 2, h[1] * 2, h[2] * 2); this.geo(g, p, q, 1, c); }
  geo(g, p, q, s, c) {
    const m = new T.Matrix4().compose(p, q || new T.Quaternion(), s.isVector3 ? s : V(s, s, s)), nm = new T.Matrix3().getNormalMatrix(m), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, b = this.pos.length / 3, v = V(0, 0, 0), n = V(0, 0, 0);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.vert(v, n, U ? U.getX(i) : 0, U ? U.getY(i) : 0, typeof c === 'function' ? c(v, n) : c); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.idx.push(b + i);
  }
  data() { return { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor), uv: new Float32Array(this.uv), col: new Uint8Array(this.col.map(c => Math.max(0, Math.min(255, c)))), idx: new Uint32Array(this.idx) }; }
  mesh(mat, shadow = true) { const m = new T.Mesh(toBuffer(this.data()), mat); m.castShadow = m.receiveShadow = shadow; return m; }
}
const axisQ = d => new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d);

export function buildForest(scene, phys, lobby = scene) {
  seed = 11;
  const bark = new Build(), wood = new Build(), stone = new Build(), glow = new Build(), leaves = [], blobs = [];
  const capsule = (a, b, r) => { const d = b.clone().sub(a), l = d.length(); phys.addCapsule(a.clone().add(b).multiplyScalar(.5), l / 2, r, axisQ(d.normalize())); };

  // --- light and sky
  scene.fog = new T.FogExp2(0x9fb98c, .026);
  const sky = new T.Mesh(new T.SphereGeometry(90, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ vec3 n = normalize(d); float h = clamp(n.y,0.,1.); vec3 c = mix(vec3(.38,.52,.30), vec3(.42,.66,.72), smoothstep(.05,.75,h)); float s = max(dot(n, normalize(vec3(.45,.72,.38))),0.); c += vec3(1.,.78,.42)*(pow(s,6.)*.35+pow(s,90.)*.9); gl_FragColor = vec4(c,1.); #include <colorspace_fragment>\n }'.replace('#include', '\n#include') }));
  sky.frustumCulled = false; lobby.add(sky);
  lobby.add(new T.HemisphereLight(0xd8efd0, 0x7d6a48, 3.0));
  const sun = new T.DirectionalLight(0xffdfa6, 3.1); sun.position.set(27, 43, 23); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 5, far: 95 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .05; lobby.add(sun);

  // --- ground
  const N = 116, SZ = 84, gp = [], gc = [], gu = [], gi = [], spots = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = (i / N - .5) * SZ, z = (j / N - .5) * SZ, y = height(x, z); gp.push(x, y, z); gu.push(x * .55, z * .55);
    const n = fbm(x * .35, z * .35), d = Math.abs(x - streamX(z)), path = Math.exp(-((Math.abs(x + 1.5 + Math.sin(z * .5) * .8) / 1.1) ** 2)) * smooth(9, 5, Math.abs(z)) + Math.exp(-((Math.hypot(x, z) / 3.4) ** 4)) * .75;
    let c = [58 + n * 60, 92 + n * 62, 34 + n * 22]; const mixc = (t, q) => { c = c.map((v, k) => v + (q[k] - v) * Math.max(0, Math.min(1, t))); };
    mixc(path * (.55 + n * .7), [128, 94, 58]); mixc(smooth(2.3, 1.1, d) * .9, [120, 108, 82]); mixc(smooth(23, 29, Math.hypot(x, z)) * .55, [84, 86, 66]);
    gc.push(...c.map(v => v / 255));
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; gi.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(gp, 3)); gg.setAttribute('uv', new T.Float32BufferAttribute(gu, 2));
  const gcl = new T.Float32BufferAttribute(gc.map(v => Math.min(1, v * 1.12) ** 1.75), 3); gg.setAttribute('color', gcl); gg.setIndex(gi); gg.computeVertexNormals();
  const ground = new T.Mesh(gg, new T.MeshLambertMaterial({ map: groundTex(), vertexColors: true })); ground.receiveShadow = true; lobby.add(ground);
  phys.addMesh(new Float32Array(gp), new Uint32Array(gi));

  // --- trees
  const mossy = (base, amt) => (t, p) => { const m = Math.max(0, fbm(p.x * 2 + 7, p.y * 1.4 + p.z * 2) - .42) * amt * (1.25 - Math.min(1, p.y / 9)); return base.map((c, k) => c * (.8 + .4 * noise(p.x * 3, p.y * 2 + p.z * 3)) * (1 - m) + [92, 128, 44][k] * m); };
  const clump = (p, s) => leaves.push([p, s]);
  function tree(x, z, r, h, o = {}) {
    const y0 = height(x, z) - .3, lean = V(rr(-.06, .06), 1, rr(-.06, .06)), pts = [], n = Math.ceil(h / .9), ph = R() * 7;
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(V(x + lean.x * h * t + Math.sin(t * 4 + ph) * .16 * h * .07, y0 + h * t, z + lean.z * h * t + Math.cos(t * 3.4 + ph) * .16 * h * .07)); }
    const flare = o.flare ?? .75, lobes = 3 + Math.floor(R() * 3), rad = (t, a, y) => { const g = Math.max(0, y - y0); return r * (1 - t * .62) * (1 + flare * Math.exp(-g / (r * .9)) * (.55 + .5 * Math.sin(a * lobes + ph)) + .07 * Math.sin(a * 7 + t * 9 + ph) + .05 * Math.sin(a * 3 - t * 14)); };
    const base = o.base || [128, 96, 68], big = r > .5;
    bark.limb(pts, rad, mossy(base, big ? 2.4 : 1.4), big ? 18 : 9, [Math.max(2, Math.round(r * 6)), .5]);
    for (let i = 0; i + 1 < pts.length; i++) { // tight hull per section, so climbing matches what you see
      const q = []; for (const [k, p] of [[i, pts[i]], [i + 1, pts[i + 1]]]) for (let a = 0; a < 10; a++) { const g = a / 10 * Math.PI * 2, R1 = rad(k / n, g, p.y) ; q.push(p.x + Math.cos(g) * R1, p.y, p.z - Math.sin(g) * R1); }
      phys.addHull(new Float32Array(q));
    }
    if (big) for (let k = 0; k < 5; k++) { // roots
      const a = k / 5 * 6.28 + rr(-.3, .3), L = rr(1.2, 2.3) * r * 1.7, q = []; for (let i = 0; i <= 5; i++) { const t = i / 5, d = r * .8 + L * t, b = a + Math.sin(t * 3 + k) * .22, px = x + Math.cos(b) * d, pz = z + Math.sin(b) * d; q.push(V(px, height(px, pz) + .16 * r * (1 - t) + .05 - t * .16, pz)); }
      bark.limb(q, t => r * .3 * (1 - t * .8) + .015, mossy(base, 2.6), 7, [2, .8]); for (let i = 0; i < 4; i++) capsule(q[i], q[i + 1], r * .3 * (1 - (i + .5) / 5 * .8));
    }
    const nb = o.branches ?? (big ? 9 : 6), first = o.first ?? (big ? .2 : .32);
    for (let k = 0; k < nb; k++) {
      const t = first + (1 - first) * (k + R() * .6) / nb, i = Math.min(n - 1, Math.floor(t * n)), a = k * 2.4 + ph, L = (big ? rr(2.2, 4.2) : rr(1, 1.9)) * (1.15 - t * .55), br = r * (1 - t * .62) * (big ? .3 : .38), s = pts[i], q = [];
      for (let m = 0; m <= 6; m++) { const u = m / 6; q.push(V(s.x + Math.cos(a + u * .4) * L * u, s.y + .1 + L * (.16 * u + .34 * u * u) + Math.sin(u * 5 + k) * .08, s.z + Math.sin(a + u * .4) * L * u)); }
      bark.limb(q, u => br * (1 - u * .8) + .012, mossy(base, 1.8), big ? 8 : 6, [2, .8]); for (let m = 0; m < 6; m += 1) if (m < 5) capsule(q[m], q[m + 1], br * (1 - (m + .5) / 6 * .8) + .012);
      clump(q[6], rr(.9, 1.35) * (big ? 1.35 : .95)); if (big) { clump(q[4].clone().add(V(rr(-.5, .5), .5, rr(-.5, .5))), rr(.9, 1.2)); clump(q[5].clone().add(V(rr(-.6, .6), .2, rr(-.6, .6))), rr(.9, 1.2)); }
    }
    const top = pts[n]; for (let k = 0; k < (big ? 7 : 4); k++) clump(top.clone().add(V(rr(-1, 1) * (big ? 1.9 : .8), rr(-.6, .9), rr(-1, 1) * (big ? 1.9 : .8))), rr(1.1, 1.7) * (big ? 1.3 : .9));
    spots.push([x, z, r * 2.4]); return { pts, rad, y0 };
  }
  const giants = [[-4.6, 4.8, .82, 13], [4.2, 5.6, .9, 14], [3.9, -6.6, .78, 13], [-10.5, 1.5, .95, 15], [12.5, -3.5, .9, 14], [-2.5, 12, .85, 14], [12, 8.5, .85, 13], [-12, -9.5, .9, 14], [1.8, -14, .9, 14], [-13, 10.5, .85, 14]];
  giants.forEach(g => tree(...g));
  const door = { x: -5.6, z: -5.4, r: 1.22 }; spots.push([door.x, door.z, 3.1], [0, 0, 3], [2.1, -2.6, 1.3], [-2.1, -3, 1.2]);
  for (let i = 0, k = 0; i < 400 && k < 46; i++) { const a = R() * 6.28, d = rr(6.5, 30), x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x - streamX(z)) < 2 || spots.some(s => Math.hypot(s[0] - x, s[1] - z) < s[2] + 1.5)) continue; k++; const birch = R() < .22; tree(x, z, rr(.15, .32), rr(6.5, 11), { flare: .5, base: birch ? [196, 188, 170] : R() < .5 ? [122, 88, 62] : [104, 86, 70] }); }

  // --- fallen log over the stream, stumps, rocks
  { const z = 1.5, x = streamX(z), a = V(x - 2.7, height(x - 2.7, z - .6) + .25, z - .7), b = V(x + 2.7, height(x + 2.7, z + .7) + .25, z + .8), q = []; for (let i = 0; i <= 8; i++) q.push(a.clone().lerp(b, i / 8).add(V(0, Math.sin(i / 8 * 3.14) * .12, 0)));
    bark.limb(q, (t, g) => .3 + .02 * Math.sin(g * 5 + t * 8), mossy([120, 88, 60], 3), 14, [3, .6]); for (let i = 0; i < 8; i++) capsule(q[i], q[i + 1], .28); for (const [e, d] of [[q[0], -1], [q[8], 1]]) wood.geo(new T.CircleGeometry(.29, 14), e.clone().add(V(d * .005, 0, 0)), new T.Quaternion().setFromUnitVectors(V(0, 0, 1), V(d, 0, 0)), 1, [186, 142, 92]); }
  function stump(x, z, r, h) { const y = height(x, z) - .15, p = [V(x, y, z), V(x, y + h * .4 + .06, z), V(x, y + h + .15, z)]; bark.limb(p, (t, a) => r * (1 + .45 * Math.exp(-t * 4) * (.6 + .4 * Math.sin(a * 5)) + .03 * Math.sin(a * 9)), mossy([124, 90, 62], 2.6), 18, [4, .8]);
    const g = new T.CircleGeometry(r * 1.01, 22); wood.geo(g, V(x, y + h + .15, z), new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2), 1, [196, 152, 100]); for (let k = 1; k < 5; k++) wood.geo(new T.RingGeometry(r * k / 5.2, r * k / 5.2 + .008, 22), V(x, y + h + .152, z), new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2), 1, [140, 98, 58]);
    phys.addCylinder(V(x, y + (h + .15) / 2, z), (h + .15) / 2, r * 1.03); return y + h + .15; }
  const spawnTop = stump(2.1, -2.6, .42, .42); stump(-3.6, 1.2, .34, .3); stump(6, -3.4, .3, .35); stump(-7.5, 7.2, .4, .5);
  const ico = new T.IcosahedronGeometry(1, 3), icoS = new T.IcosahedronGeometry(1, 1);
  function rock(x, z, s, sink = .3) { const g = (s > .25 ? ico : icoS).clone(), P = g.attributes.position, k = R() * 99, v = V(0, 0, 0), sq = V(rr(.8, 1.25), rr(.55, .85), rr(.8, 1.25)); const hull = [];
    const y = height(x, z) - s * sink * .4; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const f = 1 + (fbm(v.x * 1.7 + k, v.y * 1.7 + v.z * 1.9 + k) - .5) * .75; v.multiplyScalar(f * s).multiply(sq); P.setXYZ(i, v.x, v.y, v.z); hull.push(v.x + x, v.y + y, v.z + z); } g.computeVertexNormals();
    stone.geo(g, V(x, y, z), null, 1, (p, n) => { const m = smooth(.45, .9, n.y) * (.35 + .65 * noise(p.x * 3, p.z * 3)), c = 74 + 46 * noise(p.x * 5, p.y * 5 + p.z * 4); return [c * (1 - m) + 58 * m, c * (1 - m) + 88 * m, c * .95 * (1 - m) + 26 * m]; }); if (s > .16) phys.addHull(new Float32Array(hull)); spots.push([x, z, s]); }
  [[-1.2, 3.6, .55], [-.3, 4.3, .34], [5.4, 2.4, .5], [4.9, -4.6, .6], [-7.8, -2.6, .7], [-8.6, -1.6, .4], [9.8, 4.6, .9], [2.5, 8.8, .8], [-6.8, 9.4, .7], [9, -9, 1.1], [-3.6, -10.6, .9], [-15, 3, 1.4], [16, 2, 1.3], [-1, 17, 1.2], [6, -13, .8]].forEach(p => rock(...p));
  for (let i = 0; i < 70; i++) { const z = rr(-26, 26), x = streamX(z) + (R() < .5 ? -1 : 1) * rr(.7, 1.7); rock(x, z, rr(.06, .24), .2); }

  // --- treehouse: planks round two trees, a bridge, and pegs to climb
  const plank = (p, h, q) => { wood.box(p, h, q, () => { const c = .8 + .35 * hash(Math.round(p.x * 50), Math.round(p.z * 50)); return [168 * c, 122 * c, 80 * c]; }); };
  const deck = (cx, cz, y, s) => { for (let i = -5; i <= 5; i++) { const x = cx + i * s / 5.5, w = s; if (Math.abs(i) <= 2) { for (const d of [-1, 1]) plank(V(x, y + (i % 2) * .006, cz + d * (s * .5 + .36)), [s / 11.6, .035, s * .5 - .34]); } else plank(V(x, y + (i % 2) * .006, cz), [s / 11.6, .035, w]); }
    for (const [dx, dz] of [[-.8, -.45], [.8, -.45], [-.8, .45], [.8, .45], [0, -.96], [0, .96]]) phys.addBox(V(cx + dx * s * (dx ? .92 : 1), y, cz + dz * s * (dx ? 1.1 : .78)), [dx ? s * .3 : s * .5, .04, dx ? s * .5 : s * .28]);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { bark.limb([V(cx + dx * s * .95, y - .1, cz + dz * s * .95), V(cx + dx * s * .95, y + .62, cz + dz * s * .95)], () => .045, () => [120, 84, 56], 7); capsule(V(cx + dx * s * .95, y, cz + dz * s * .95), V(cx + dx * s * .95, y + .6, cz + dz * s * .95), .045); }
    for (const dz of [-1, 1]) { bark.limb([V(cx - s * .95, y + .55, cz + dz * s * .95), V(cx, y + .5, cz + dz * s * .95), V(cx + s * .95, y + .55, cz + dz * s * .95)], () => .02, () => [170, 140, 92], 5); capsule(V(cx - s * .95, y + .53, cz + dz * s * .95), V(cx + s * .95, y + .53, cz + dz * s * .95), .025); } };
  deck(-4.6, 4.8, 3.1, 1.9); deck(4.2, 5.6, 3.7, 2);
  { const a = V(-2.7, 3.1, 4.9), b = V(2.2, 3.7, 5.4), n = 17, d = b.clone().sub(a), yaw = Math.atan2(-d.z, d.x); let last = null; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * .45; plank(p, [.115, .025, .42], new T.Quaternion().setFromEuler(new T.Euler(rr(-.05, .05), yaw + rr(-.05, .05), 0))); phys.addBox(p, [.15, .03, .42], new T.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw)); if (last) for (const s of [-.45, .45]) { bark.limb([last.clone().add(V(0, .5, s)), p.clone().add(V(0, .5, s))], () => .014, () => [176, 146, 98], 5); if (i % 3 === 0) bark.limb([p.clone().add(V(0, 0, s)), p.clone().add(V(0, .5, s))], () => .009, () => [176, 146, 98], 4); } last = p; } }
  for (const [tx, tz, r, a0, H] of [[-4.6, 4.8, .82, -.6, 3.3], [4.2, 5.6, .9, 3.6, 3.9]]) for (let i = 0; i < H / .34; i++) { const a = a0 + (i % 2 ? .16 : -.16), y = height(tx, tz) + .45 + i * .34, d = V(Math.cos(a), 0, Math.sin(a)), s = r * (1 + .5 * Math.exp(-y / .8)) * .85, p = V(tx, y, tz).addScaledVector(d, s), e = p.clone().addScaledVector(d, .24); bark.limb([p, e], () => .045, () => [176, 128, 80], 7); capsule(p, e, .045); }

  // --- the hollow tree with the door
  const D = V(door.x, height(door.x, door.z) - .1, door.z), face = Math.atan2(-door.z, -door.x), gap = .40, DH = 1.42; // door looks at the clearing
  { const seg = 44, rings = []; const rad = (a, y) => door.r * (1 + .5 * Math.exp(-y / .75) * (.6 + .4 * Math.sin(a * 5 + 1)) + .05 * Math.sin(a * 9 + y * 1.4) + .04 * Math.sin(a * 4 - y * 2)) * (1 - Math.max(0, y - 1.5) * .035);
    const ys = [0, .3, .6, 1, 1.25, DH, 1.9, 2.6, 3.6, 5, 7, 9.5, 12.5]; const inGap = (a, i) => { const d = Math.atan2(Math.sin(a - face), Math.cos(a - face)); return Math.abs(d) < gap && ys[i + 1] <= DH + .01; }; const tone = mossy([132, 98, 68], 2.8);
    ys.forEach(y => { const r = []; for (let k = 0; k <= seg; k++) { const a = face + k / seg * Math.PI * 2, n = V(Math.cos(a), 0, Math.sin(a)), p = D.clone().addScaledVector(n, rad(a - 0, y)).add(V(0, y, 0)); r.push([bark.vert(p, n, k / seg * 10, y * .5, tone(0, p)), a]); } rings.push(r); });
    for (let i = 0; i + 1 < ys.length; i++) for (let k = 0; k < seg; k++) { const a = (rings[i][k][1] + rings[i][k + 1][1]) / 2; if (inGap(a, i)) continue; const [p, q, r, s] = [rings[i][k][0], rings[i][k + 1][0], rings[i + 1][k][0], rings[i + 1][k + 1][0]]; bark.idx.push(p, r, q, q, r, s); }
    const inR = door.r * .80; const ins = []; for (const y of [0, .7, DH, 2.3]) { const r = []; for (let k = 0; k <= seg; k++) { const a = face + k / seg * 6.2832, n = V(Math.cos(a), 0, Math.sin(a)); const p = D.clone().addScaledVector(n, inR * (y > 2 ? .5 : 1) * (1 + .03 * Math.sin(a * 13))).add(V(0, y, 0)); r.push(bark.vert(p, n.clone().negate(), k / seg * 6, y * .8, [92, 60, 40])); } ins.push(r); }
    for (let i = 0; i < 3; i++) for (let k = 0; k < seg; k++) { const a = face + (k + .5) / seg * 6.2832; if (Math.abs(Math.atan2(Math.sin(a - face), Math.cos(a - face))) < gap && i < 2) continue; bark.idx.push(ins[i][k], ins[i][k + 1], ins[i + 1][k], ins[i][k + 1], ins[i + 1][k + 1], ins[i + 1][k]); }
    const cap = bark.vert(D.clone().add(V(0, 2.5, 0)), V(0, -1, 0), 0, 0, [40, 26, 18]); for (let k = 0; k < seg; k++) bark.idx.push(ins[3][k], ins[3][k + 1], cap);
    const n = 16, out = 1.13; for (let k = 0; k < n; k++) { const a0 = face + gap + (Math.PI * 2 - gap * 2) * k / n, a1 = face + gap + (Math.PI * 2 - gap * 2) * (k + 1) / n, pts = []; for (const a of [a0, a1]) for (const [y, o] of [[-.2, 1.42], [.7, 1.2], [DH, out], [5, 1.02]]) for (const r of [inR, door.r * o]) pts.push(D.x + Math.cos(a) * r, D.y + y, D.z + Math.sin(a) * r); phys.addHull(new Float32Array(pts)); }
    phys.addCylinder(D.clone().add(V(0, DH + 2.6, 0)), 2.55, door.r * 1.04); phys.addCylinder(D.clone().add(V(0, 9, 0)), 4, door.r * .82);
    // door frame
    const fr = d => V(Math.cos(face + d), 0, Math.sin(face + d)); for (const s of [-1, 1]) { const b = D.clone().addScaledVector(fr(s * gap * 1.03), door.r * 1.2); bark.limb([b.clone().add(V(0, -.05, 0)), b.clone().add(V(0, DH, 0)).addScaledVector(fr(s * gap), -.10)], () => .085, () => [150, 108, 70], 8); }
    bark.limb([-1, -.5, 0, .5, 1].map(s => D.clone().addScaledVector(fr(s * gap * 1.05), door.r * 1.13).add(V(0, DH + .10 * (1 - s * s) + .02, 0))), () => .085, () => [150, 108, 70], 8);
    for (let k = 0; k < 11; k++) { const a = k * 2.1, y = 2.6 + k * .85, L = rr(2.6, 4), q = []; for (let m = 0; m <= 6; m++) { const u = m / 6; q.push(D.clone().add(V(Math.cos(a + u * .4) * (.8 + L * u), y + L * (.12 * u + .36 * u * u), Math.sin(a + u * .4) * (.8 + L * u)))); } bark.limb(q, u => .24 * (1 - u * .8), mossy([132, 98, 68], 2), 8, [2, .8]); for (let m = 0; m < 5; m++) capsule(q[m], q[m + 1], .24 * (1 - (m + .5) / 6 * .8)); clump(q[6], 1.7); clump(q[4].clone().add(V(0, .6, 0)), 1.3); }
    for (let k = 0; k < 9; k++) clump(D.clone().add(V(rr(-2.4, 2.4), rr(11.5, 13.5), rr(-2.4, 2.4))), 1.9);
    for (let k = 0; k < 9; k++) { const a = face + Math.PI + rr(-1.5, 1.5), p = D.clone().add(V(Math.cos(a) * inR * .86, rr(.12, 1.1), Math.sin(a) * inR * .86)); glow.geo(new T.ConeGeometry(.05, rr(.18, .34), 5), p, new T.Quaternion().setFromEuler(new T.Euler(rr(-.8, .8), 0, rr(-.8, .8))), 1, [40, 170, 255]); } }

  // --- mushrooms, flowers, ferns, grass
  const capG = new T.SphereGeometry(1, 12, 6, 0, 6.3, 0, 1.7), stemG = new T.CylinderGeometry(.22, .3, 1, 7);
  const shroom = (p, s, c, lit) => { const b = lit ? glow : stone; stone.geo(stemG, p.clone().add(V(0, s * .5, 0)), null, V(s, s, s), [226, 214, 188]); b.geo(capG, p.clone().add(V(0, s * .8, 0)), null, V(s * .95, s * .62, s * .95), (q, n) => { const d = noise(q.x * 60 / (s * 14), q.z * 60 / (s * 14)) > .72 && n.y > .3 ? 1 : 0; return lit ? c : c.map((v, k) => d ? 240 : v * (.75 + .3 * n.y)); }); };
  for (let i = 0; i < 90; i++) { const g = giants[i % giants.length], a = R() * 6.28, d = g[2] * rr(1.9, 3.2), x = g[0] + Math.cos(a) * d, z = g[1] + Math.sin(a) * d; if (Math.abs(x - streamX(z)) < 1.3) continue; const lit = i % 5 === 0; shroom(V(x, height(x, z) - .01, z), rr(.05, .15), lit ? [70, 220, 235] : i % 3 ? [196, 46, 34] : [206, 150, 84], lit); }
  for (let i = 0; i < 26; i++) { const g = giants[i % giants.length], a = R() * 6.28, y = rr(.8, 3), p = V(g[0] + Math.cos(a) * g[2] * .98, height(g[0], g[1]) + y, g[1] + Math.sin(a) * g[2] * .98); stone.geo(new T.CylinderGeometry(1, .7, .22, 12), p, null, rr(.1, .22), [206, 160, 96]); }

  spots.push([4.75, -.35, 2.5]); // the cosmetics hut
  const ok = (x, z, m) => Math.abs(x - streamX(z)) > 1.15 && !spots.some(s => s[2] < 3 ? Math.hypot(s[0] - x, s[1] - z) < s[2] * m : false) && Math.hypot(x - D.x, z - D.z) > 1.9;
  const inst = (geo, mat, list) => { const m = new T.InstancedMesh(geo, mat, list.length), M = new T.Matrix4(), c = new T.Color(); list.forEach(([p, q, s, col], i) => { m.setMatrixAt(i, M.compose(p, q, s.isVector3 ? s : V(s, s, s))); m.setColorAt(i, c.set(col)); }); m.receiveShadow = true; lobby.add(m); return m; };
  const yq = () => new T.Quaternion().setFromAxisAngle(V(0, 1, 0), R() * 6.28);
  const time = { value: 0 }, sway = (mat, amt) => { mat.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vec3 wp = (instanceMatrix*vec4(0.,0.,0.,1.)).xyz; transformed.x += sin(uT*1.4+wp.x*1.3+wp.z+position.y*2.)*${amt}*(position.y+.4); transformed.z += cos(uT*1.1+wp.z*1.7+position.x)*${amt}*(position.y+.4);`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; return mat; };
  { const g = new Build(); for (let b = 0; b < 6; b++) { const a = b * 1.05 + R(), d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x), o = d.clone().multiplyScalar(rr(0, .07)), h = rr(.12, .26), k = b; const p = [[o.clone().addScaledVector(s, -.014), 0], [o.clone().addScaledVector(s, .014), 0], [o.clone().addScaledVector(d, h * .22).addScaledVector(s, -.008).add(V(0, h * .6, 0)), .6], [o.clone().addScaledVector(d, h * .22).addScaledVector(s, .008).add(V(0, h * .6, 0)), .6], [o.clone().addScaledVector(d, h * .6).add(V(0, h, 0)), 1]].map(([p, t]) => g.vert(p, V(0, 1, 0), 0, t, [90 + 150 * t, 100 + 150 * t, 80 + 120 * t])); g.idx.push(p[0], p[1], p[2], p[1], p[3], p[2], p[2], p[3], p[4]); }
    const L = []; for (let i = 0; i < 9000 && L.length < 4200; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * 21, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!ok(x, z, .5) || (d < 3.4 && R() < .6)) continue; if (fbm(x * .35, z * .35) < .38 && R() < .7) continue; L.push([V(x, height(x, z) - .01, z), yq(), rr(.5, 1.25), new T.Color().setHSL(rr(.22, .29), rr(.42, .6), rr(.17, .31))]); } inst(toBuffer(g.data()), sway(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), .05), L); }
  { const g = new Build(); for (let f = 0; f < 8; f++) { const a = f / 8 * 6.28 + R() * .3, d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x); const at = t => d.clone().multiplyScalar(t * .55).add(V(0, .42 * Math.sin(t * 2.3) * (1 - t * .25), 0)); for (let i = 1; i < 10; i++) { const t = i / 10, p = at(t), p2 = at(t + .06), w = .17 * Math.sin(Math.min(1, t * 1.25) * 3.0) + .015; for (const e of [-1, 1]) { const c = [120 + 90 * t, 150 + 90 * t, 90 + 40 * t], n = V(0, .9, 0).addScaledVector(s, e * .3); const i0 = g.vert(p, n, 0, 0, c), i1 = g.vert(p2, n, 0, 0, c), i2 = g.vert(p.clone().addScaledVector(s, e * w).addScaledVector(d, .06).add(V(0, -.03, 0)), n, 0, 0, c.map(x => x * 1.1)); g.idx.push(i0, i1, i2); } } }
    const L = []; for (let i = 0; i < 1500 && L.length < 240; i++) { const a = R() * 6.28, d = rr(4, 25), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!ok(x, z, .9)) continue; L.push([V(x, height(x, z) - .02, z), yq(), rr(.7, 1.7), new T.Color().setHSL(rr(.25, .33), rr(.4, .55), rr(.16, .27))]); } inst(toBuffer(g.data()), sway(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), .04), L); }
  { const g = new Build(); g.limb([V(0, 0, 0), V(.01, .1, 0), V(0, .2, .01)], () => .005, () => [90, 150, 60], 4); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28, d = V(Math.cos(a), .25, Math.sin(a)), s = V(-d.z, 0, d.x), c = V(0, .2, .01), w = [255, 255, 255], i = [c, c.clone().addScaledVector(d, .035).addScaledVector(s, .015), c.clone().addScaledVector(d, .035).addScaledVector(s, -.015)].map(p => g.vert(p, V(0, 1, 0), 0, 0, w)); g.idx.push(...i); }
    const L = [], cols = [0xffffff, 0xffd84f, 0xc58cff, 0xff8fb0]; for (let i = 0; i < 700 && L.length < 220; i++) { const a = R() * 6.28, d = rr(3, 20), x = Math.cos(a) * d, z = Math.sin(a) * d; if (!ok(x, z, 1)) continue; L.push([V(x, height(x, z), z), yq(), rr(.8, 1.5), cols[Math.floor(noise(x * .4, z * .4) * 3.99)]]); } inst(toBuffer(g.data()), sway(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), .06), L); }

  // --- leaf canopy
  { const g = new Build(); for (let i = 0; i < 11; i++) { const y = 1 - 2 * (i + .5) / 11, r = Math.sqrt(1 - y * y), a = i * 2.4, n = V(Math.cos(a) * r, y, Math.sin(a) * r), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().add(V(rr(-.7, .7), rr(-.7, .7), rr(-.7, .7))).normalize()), P = new T.PlaneGeometry(1.35, 1.35); const c = n.clone().multiplyScalar(.52), b = g.pos.length / 3; [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([u, v]) => { const p = V(u * .68, v * .68, 0).applyQuaternion(q).add(c), nn = p.clone().normalize().add(V(0, .4, 0)).normalize(), s = 150 + 90 * (p.y * .5 + .5); g.vert(p, nn, (u + 1) / 2, (v + 1) / 2, [s, s, s]); }); g.idx.push(b, b + 2, b + 1, b + 2, b + 3, b + 1); }
    const mat = sway(new T.MeshLambertMaterial({ map: leafTex(), alphaTest: .45, vertexColors: true, side: T.DoubleSide, emissive: 0x24360c }), .025), m = inst(toBuffer(g.data()), mat, leaves.map(([p, s]) => [p, yq(), s, new T.Color().setHSL(rr(.20, .32), rr(.45, .68), rr(.42, .62))])); m.castShadow = true; m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: mat.map, alphaTest: .45 }); }

  lobby.add(bark.mesh(new T.MeshLambertMaterial({ map: barkTex(), vertexColors: true, side: T.DoubleSide })), stone.mesh(new T.MeshLambertMaterial({ vertexColors: true })), wood.mesh(new T.MeshLambertMaterial({ map: plankTex(), vertexColors: true, side: T.DoubleSide })), glow.mesh(new T.MeshBasicMaterial({ vertexColors: true, fog: false }), false));

  // --- water
  { const p = [], u = [], id = []; const n = 90; for (let i = 0; i <= n; i++) { const z = -32 + 64 * i / n; for (const s of [-1, 1]) { p.push(streamX(z) + s * 1.7, WATER, z); u.push(s, z); } if (i < n) { const a = i * 2; id.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(id);
    lobby.add(new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: { uT: time }, vertexShader: 'varying vec2 u; varying vec3 w; void main(){ u=uv; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `varying vec2 u; varying vec3 w; uniform float uT; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 void main(){ vec2 p=w.xz; float a=n(p*vec2(5.,2.)+vec2(0.,uT*1.6))*.6+n(p*vec2(9.,5.)+vec2(uT*.4,uT*2.4))*.4; vec3 v=normalize(cameraPosition-w); float fr=pow(1.-abs(v.y),3.); vec3 c=mix(vec3(.05,.20,.17),vec3(.45,.66,.55),fr*.8+a*.15); c+=smoothstep(.70,.80,a)*.35; float foam=smoothstep(.62,.95,abs(u.x)+a*.22-.12); c=mix(c,vec3(.8,.9,.85),foam*.35); gl_FragColor=vec4(c,.80); #include <colorspace_fragment>\n }`.replace('#include', '\n#include') }))); }

  // --- light beams, blob shadows for moving things, fireflies
  { const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: time }, vertexShader: 'varying vec2 u; varying float k; varying float dst; void main(){ u=uv; vec4 m=modelMatrix*instanceMatrix*vec4(position,1.); k=instanceMatrix[3].x; vec4 e=viewMatrix*m; dst=-e.z; gl_Position=projectionMatrix*e; }', fragmentShader: 'varying vec2 u; varying float k; varying float dst; uniform float uT; void main(){ float a=pow(sin(u.x*3.1416),2.2)*smoothstep(0.,.35,u.y)*smoothstep(1.,.55,u.y); a*=.2*(.75+.25*sin(uT*.35+k*3.))*smoothstep(1.,4.,dst); gl_FragColor=vec4(vec3(1.,.86,.52)*a,a); }' });
    const g = new T.PlaneGeometry(1, 1), L = [], sd = sun.position.clone().normalize(); for (let i = 0; i < 18; i++) { const a = i * 2.4, d = 3 + (i % 6) * 2.6, x = Math.cos(a) * d, z = Math.sin(a) * d, w = rr(.7, 1.9); for (const t of [0, 1.57]) { const q = axisQ(sd).multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), t)); L.push([V(x, height(x, z) + 4.6, z), q, V(w, 11, 1), 0xffffff]); } } const m = inst(g, mat, L); m.frustumCulled = false; m.receiveShadow = false; m.renderOrder = 5; }
  const flies = new T.BufferGeometry(); { const p = []; for (let i = 0; i < 130; i++) p.push(rr(-14, 14), rr(.3, 4), rr(-14, 14)); flies.setAttribute('position', new T.Float32BufferAttribute(p, 3)); lobby.add(new T.Points(flies, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: time }, vertexShader: 'uniform float uT; varying float a; void main(){ vec3 p=position; float s=p.x*7.+p.z*3.; p+=vec3(sin(uT*.4+s),sin(uT*.6+s*2.)*.5,cos(uT*.33+s))*.8; a=.35+.65*max(0.,sin(uT*1.5+s*5.)); vec4 e=modelViewMatrix*vec4(p,1.); gl_PointSize=clamp(26./-e.z,1.5,14.); gl_Position=projectionMatrix*e; }', fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.92,.5)*a*pow(max(0.,1.-d),2.),1.); }' }))); }
  const blob = canvas(64, (x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); });
  const shade = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 24); shade.frustumCulled = false; shade.count = 0; scene.add(shade);

  // --- things you can use
  const hinge = new T.Group(); hinge.rotation.order = 'YXZ'; const w = Math.sin(gap) * door.r * 1.2, f = V(Math.cos(face), 0, Math.sin(face)), s = V(-f.z, 0, f.x);
  hinge.position.copy(D).addScaledVector(f, Math.cos(gap) * door.r * 1.13).addScaledVector(s, -w); const closed = Math.atan2(-s.z, s.x); hinge.rotation.y = closed; lobby.add(hinge);
  { const b = new Build(), W = w * 2; for (let i = 0; i < 5; i++) b.box(V(W * (i + .5) / 5, DH / 2, 0), [W / 10 - .006, DH / 2 - .01, .035], null, [146 + (i % 2) * 22, 102 + (i % 2) * 14, 62 + (i % 3) * 8]); for (const y of [.3, 1.12]) { b.box(V(W / 2, y, .045), [W / 2 - .03, .05, .014], null, [92, 64, 42]); b.box(V(.12, y, .064), [.12, .022, .008], null, [54, 54, 60]); } hinge.add(b.mesh(new T.MeshLambertMaterial({ map: plankTex(), vertexColors: true })));
    const k = new T.Mesh(new T.TorusGeometry(.055, .014, 8, 18), new T.MeshPhongMaterial({ color: 0x2fb4ff, emissive: 0x0a5a90, shininess: 90 })); k.position.set(W - .11, .62, .085); hinge.add(k); hinge.userData.knob = k; }
  hinge.userData.closed = closed; hinge.userData.width = w * 2; hinge.userData.open = 0; hinge.userData.height = DH;
  const inside = new T.PointLight(0x2aa8ff, 5, 4.5, 1.6); inside.position.copy(D).add(V(0, 1.2, 0)); lobby.add(inside);
  let doorCol = null; const placeDoor = () => { if (doorCol) { phys.remove(doorCol); doorCol = null; } const o = hinge.userData.open; hinge.rotation.y = closed + o; hinge.updateMatrixWorld(true); if (o > .04) return; /* only solid while shut, so it can swing past you */ const c = hinge.localToWorld(V(w, DH / 2, 0)); doorCol = phys.addBox(c, [w, DH / 2, .04], hinge.getWorldQuaternion(new T.Quaternion())); }; placeDoor();

  const button = (p, r, col, icon) => { const g = new T.Group(); g.position.copy(p); const rim = new T.Mesh(new T.CylinderGeometry(r * 1.25, r * 1.4, .05, 24), new T.MeshLambertMaterial({ color: 0x33302c })), top = new T.Mesh(new T.CylinderGeometry(r, r * 1.04, .07, 24), new T.MeshPhongMaterial({ color: col, emissive: new T.Color(col).multiplyScalar(.25), shininess: 60 })); rim.position.y = .02; top.position.y = .065; g.add(rim, top); lobby.add(g); return { g, top, r, p: p.clone().add(V(0, .1, 0)), down: 0 }; };
  const spawnBtn = button(V(2.02, spawnTop, -2.52), .12, 0xe02420), clearBtn = button(V(2.3, spawnTop, -2.86), .055, 0x2f8fff);
  // TEMPORARY: a small button on the river bed that opens the moderator door. Search for riverBtn to remove it.
  const riverZ = 3.3, riverX = streamX(riverZ), riverBtn = button(V(riverX, height(riverX, riverZ), riverZ), .055, 0xff2a1a);

  return {
    time, sun, shadeMesh: shade, spawnBtn, clearBtn, riverBtn, hinge, placeDoor, doorAt: D, doorFace: f, spawnPoint: V(0, height(0, 1.5) + 1, 1.5), height,
    board: { p: V(.1, height(.1, -3.5) + .82, -3.5), look: V(.2, .8, .2) },
    shade(list) { const M = new T.Matrix4(), q = new T.Quaternion(); shade.count = Math.min(24, list.length); for (let i = 0; i < shade.count; i++) { const [p, y, r] = list[i], k = r * (1 + Math.max(0, p.y - y) * .4); shade.setMatrixAt(i, M.compose(V(p.x, y + .02, p.z), q, V(k, 1, k))); } shade.instanceMatrix.needsUpdate = true; },
  };
}
