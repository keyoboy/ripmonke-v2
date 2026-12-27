// Floor is acid: a desert canyon with rock towers you can run up in a spiral, plank bridges and loose pillars.
import * as T from '../vendor/three.module.js';
import { AREA, Solid, flat, clock } from './areas.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), PITCH = 2.5, LEDGE = 1.75;
const O = V(0, AREA.acid, 0), hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const TOWERS = [{ x: 0, z: 0, n: 8, a: 0 }, ...[4, 5, 3, 5, 4].map((n, i) => ({ x: Math.cos(i * 1.2566 + .4) * 34, z: Math.sin(i * 1.2566 + .4) * 34, n, a: i * 1.9 }))];
for (const t of TOWERS) t.R = LEDGE * (t.n + 1) + (t.n > 6 ? 2.2 : 1.9);
/** How high the acid stands `t` seconds into the round, above the canyon floor. It never stops. */
export const acidAt = t => (t < 12 ? -1.2 : -1.2 + .075 * (t - 12) + .00035 * (t - 12) ** 2);
export const acidSpawn = i => { const a = i * 1.2566 + 1.03 + (i >= 5 ? .35 : 0); return { p: O.clone().add(V(Math.cos(a) * 25, 1.1, Math.sin(a) * 25)), yaw: Math.atan2(Math.cos(a), Math.sin(a)) }; };
const band = (y, k) => { const c = [0xcb7040, 0xe09a5c, 0xb95c35, 0xefb983, 0xd58350, 0xa95232, 0xe9ab74][Math.abs(Math.floor(y / 1.15 + k)) % 7]; return new T.Color(c); };

export function canyonGeometry() {
  const s = new Solid(), planks = new Solid(), hard = [], seg = 40;
  // floor
  const F = 34; for (let i = -F / 2; i < F / 2; i++) for (let j = -F / 2; j < F / 2; j++) { const u = 104 / F, h = (a, b) => V(a * u, Math.hypot(a, b) * u < 46 ? hash(a, b) * .22 - .11 : 0, b * u).add(O); s.quad(h(i, j), h(i, j + 1), h(i + 1, j + 1), h(i + 1, j), new T.Color(0xe0a066).multiplyScalar(.82 + hash(i + 50, j) * .25)); }
  // canyon wall all round
  const ys = [-1, 3, 7, 10, 15, 19, 25, 32], wall = (i, k) => { const a = i / 72 * 6.2832, r = 47 + (k % 2) * .9 + k * .55 + hash(i % 72, k) * 2.2 + Math.sin(a * 5) * 2; return V(Math.cos(a) * r, ys[k] + (k && k < 7 ? hash(i % 72, k + 9) * .8 : 0), Math.sin(a) * r).add(O); };
  for (let i = 0; i < 72; i++) for (let k = 0; k < 7; k++) s.quad(wall(i, k), wall(i, k + 1), wall(i + 1, k + 1), wall(i + 1, k), band(ys[k] + 1, 0).multiplyScalar(.85 + hash(i, k + 40) * .2));
  // towers: one ledge winds up around each
  for (const t of TOWERS) {
    const at = (r, a, y) => { const w = 1 + .05 * Math.sin(a * 3 + t.a) + .035 * Math.sin(a * 7); return V(t.x + Math.cos(a) * r * w, y, t.z + Math.sin(a) * r * w).add(O); }, ro = u => Math.max(0, t.R - LEDGE * u), hi = u => Math.min(u, t.n) * PITCH, N = (t.n + 1) * seg;
    for (let i = 0; i < N; i++) {
      const u = i / seg, w = (i + 1) / seg, a = t.a + u * 6.2832, b = t.a + w * 6.2832, k = .84 + hash(i, t.n + t.x) * .24, y0 = Math.max(-1, hi(u - 1)), y1 = Math.max(-1, hi(w - 1));
      const inner = x => (x >= t.n ? 0 : ro(x + 1) - .05);
      s.quad(at(ro(u), a, u < 1 ? -1 : y0), at(ro(u), a, hi(u)), at(ro(w), b, hi(w)), at(ro(w), b, w <= 1 ? -1 : y1), band(hi(u) - .6, t.n).multiplyScalar(k)); // cliff
      s.quad(at(ro(u), a, hi(u)), at(inner(u), a, hi(u)), at(inner(w - 1e-6), b, hi(w)), at(ro(w), b, hi(w)), new T.Color(0xf2bd82).multiplyScalar(k)); // path
    }
  }
  // plank bridges from the top of each outer tower to the middle one
  const mid = TOWERS[0];
  for (const t of TOWERS.slice(1)) {
    const phi = Math.atan2(t.z, t.x), H = t.n * PITCH, d = Math.hypot(t.x, t.z), turn = ((phi - mid.a) / 6.2832 + 2) % 1; let k = Math.round(H / PITCH - turn); const u = k + turn, r1 = mid.R - LEDGE * (u + .45), a = V(Math.cos(phi) * r1, u * PITCH, Math.sin(phi) * r1).add(O), b = V(Math.cos(phi) * (d - (t.R - LEDGE * (t.n + 1)) + .5), H, Math.sin(phi) * (d - (t.R - LEDGE * (t.n + 1)) + .5)).add(O);
    const n = Math.ceil(a.distanceTo(b) / .62), p = i => a.clone().lerp(b, i / n).add(V(0, -Math.sin(i / n * Math.PI) * 1.1 + .03, 0)), side = V(-Math.sin(phi), 0, Math.cos(phi));
    for (let i = 0; i < n; i++) { const A = p(i), B = p(i + 1), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(side, V(0, 1, 0).addScaledVector(B.clone().sub(A).normalize(), -B.clone().sub(A).normalize().y).normalize(), side.clone().cross(V(0, 1, 0).addScaledVector(B.clone().sub(A).normalize(), -B.clone().sub(A).normalize().y).normalize()))), m = A.clone().add(B).multiplyScalar(.5); planks.box(m, [.8, .045, .27], new T.Color(0x8a5a34).multiplyScalar(.75 + hash(i, k) * .45), q); hard.push({ p: m, h: [.8, .05, .33], q }); }
    for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const A = p(i).add(V(0, .62, 0)).addScaledVector(side, e * .8), B = p(i + 1).add(V(0, .62, 0)).addScaledVector(side, e * .8), dir = B.clone().sub(A), q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), dir.clone().normalize()); planks.box(A.clone().add(B).multiplyScalar(.5), [.018, .018, dir.length() / 2], new T.Color(0xcfae7c), q); if (i % 3 === 0) planks.box(p(i).add(V(0, .3, 0)).addScaledVector(side, e * .8), [.025, .33, .025], new T.Color(0x6d4526)); }
  }
  // loose pillars to jump between, boulders and cacti
  for (let i = 0; i < 26; i++) { const a = i * 2.39996, d = 20.5 + (i * 7 % 12) * 2, x = Math.cos(a) * d, z = Math.sin(a) * d; if (TOWERS.some(t => Math.hypot(t.x - x, t.z - z) < t.R + 1.6) || Math.min(...[0, 1, 2, 3, 4, 5].map(j => acidSpawn(j).p.distanceTo(V(x, AREA.acid + 1, z)))) < 2.6) continue; const r = .8 + hash(i, 1) * .7, h = 1.4 + hash(i, 2) * 6; let y = -.3; for (let k = 0; y < h; k++) { const th = .6 + hash(i, k) * .7, R = r * (.82 + hash(k, i) * .3), g = new T.CylinderGeometry(R * .96, R, th, 9); s.geo(g, V(x, y + th / 2, z).add(O), new T.Quaternion().setFromAxisAngle(V(0, 1, 0), k), band(y, i)); y += th; } }
  const green = new T.Color(0x4f8a3c); for (let i = 0; i < 16; i++) { const a = i * 1.7 + .3, d = 41 + hash(i, 5) * 3, x = Math.cos(a) * d, z = Math.sin(a) * d; if (TOWERS.some(t => Math.hypot(t.x - x, t.z - z) < t.R + 1)) continue; const h = 1.2 + hash(i, 6); s.geo(new T.CylinderGeometry(.16, .18, h, 8), V(x, h / 2, z).add(O), null, green); s.box(V(x + .3, h * .55, z).add(O), [.2, .08, .08], green); s.box(V(x + .45, h * .75, z).add(O), [.08, .28, .08], green); }
  return { s, planks, hard };
}
export function buildCanyon(scene, phys) {
  const g = new T.Group(); scene.add(g); const { s, planks, hard } = canyonGeometry(), rock = s.mesh(flat({ side: T.DoubleSide })), pos = new Float32Array(s.pos); g.add(rock, planks.mesh(flat())); phys.addMesh(pos, new Uint32Array(s.idx)); for (const b of hard) phys.addBox(b.p, b.h, b.q);
  g.add(new T.HemisphereLight(0xffe2c0, 0x9a5a3a, 1.7)); const sun = new T.DirectionalLight(0xffe0b0, 2.4); sun.position.copy(O).add(V(30, 60, 18)); sun.target.position.copy(O); g.add(sun, sun.target);
  const acid = new T.Mesh(new T.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: { uT: clock }, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `varying vec3 w; uniform float uT; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } float n(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec2 p=w.xz; float a=n(p*.7+vec2(uT*.25,-uT*.2))*.6+n(p*2.1-vec2(uT*.5,uT*.3))*.4; vec2 c=floor(p*1.4),q=fract(p*1.4)-.5; float k=h(c),b=fract(uT*.45+k); float ring=smoothstep(.05,.0,abs(length(q-(vec2(h(c+3.),h(c+7.))-.5)*.4)-b*.26))*(1.-b)*step(.55,k); vec3 col=mix(vec3(.10,.42,.02),vec3(.62,1.,.08),smoothstep(.3,.75,a)); col+=ring*vec3(.8,1.,.4); gl_FragColor=vec4(col,.93);
  #include <colorspace_fragment>
  }` })); acid.position.copy(O).setY(AREA.acid - 1.2); g.add(acid);
  return { g, acid, spawn: acidSpawn, floor: AREA.acid - .12, rough: true, bg: 0xf3b27a, fog: .0075, tick(dt, round) { acid.position.y = AREA.acid + (round.ph === 'play' || round.ph === 'over' ? acidAt(round.time) : -1.2); } };
}
