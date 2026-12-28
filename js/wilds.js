// The wall around the forest, and the places to find between it and the giant tree.
import * as T from '../vendor/three.module.js';
import { V, R, rr, noise, smooth, mossy } from './grow.js';
import { WOODS } from './areas.js';
import { PLACES, WATER, FALL, streamX, banks } from './land.js';
import { tree, rock, stump, deck, rail, bridge, pegs, plank } from './trees.js';
import { C, words, wet, plank as board, ink } from './theme.js';

const UP = V(0, 1, 0), turn = a => new T.Quaternion().setFromAxisAngle(UP, a), noiseGLSL = 'float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}';
const SPRITE = 'uniform float uT; attribute vec3 tint; attribute vec2 s; varying vec3 c; varying float k; void main(){ vec4 e=modelViewMatrix*vec4(position,1.); c=tint; k=s.y; gl_PointSize=clamp(s.x*900./max(.1,-e.z),1.,900.); gl_Position=projectionMatrix*e; }';
/** Points that always face you. list: [point, size, [r, g, b], seed]. */
function sprites(lobby, list, time, fragmentShader, vertexShader = SPRITE, o = {}) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap(([p]) => [p.x, p.y, p.z]), 3)); g.setAttribute('tint', new T.Float32BufferAttribute(list.flatMap(l => l[2] || [1, .62, .26]), 3)); g.setAttribute('s', new T.Float32BufferAttribute(list.flatMap((l, i) => [l[1], l[3] ?? i * 7.31]), 2));
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: time }, vertexShader, fragmentShader, ...o })); lobby.add(m); return m;
}
/** Soft light around every flame and lantern. */
export const halos = (K, time) => sprites(K.lobby, K.halos, time, 'varying vec3 c; varying float k; uniform float uT; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),2.4)*(.42+.05*sin(uT*9.+k)+.04*sin(uT*23.+k*3.)); gl_FragColor=vec4(c*a,1.); }');

/** Logs with points on, all the way round, and dark hills behind them. */
function border(K, time) {
  const n = 496, gate = V(streamX(FALL), 0, FALL - 1), face = r => a => V(WOODS.x + Math.cos(a) * r, 0, WOODS.z + Math.sin(a) * r), logs = face(WOODS.r + .42), beams = face(WOODS.r + .12), iron = () => [54, 48, 46];
  const cliff = p => Math.hypot(p.x - gate.x, p.z - gate.z) < 6.4, skin = mossy([112, 82, 58], 1.9), tops = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, p = logs(a), y = K.height(p.x, p.z), h = rr(4.5, 5.7), r = rr(.27, .335), u = rr(-.10, .10), v = rr(-.10, .10); if (cliff(p)) continue; K.go(p.x, p.z);
    if (banks(p.x, p.z) < 1.35) { for (const k of [-1, 0, 1]) { const q = logs(a + k * .0042); K.bark.limb([V(q.x, y - .4, q.z), V(q.x, 4.9, q.z)], () => .045, iron, 6); } continue; } // iron bars where the stream runs out
    K.bark.limb([V(p.x, y - .4, p.z), V(p.x + u, y + h * .55, p.z + v), V(p.x + u * 1.6, y + h, p.z + v * 1.6), V(p.x + u * 1.8, y + h + .75, p.z + v * 1.8)], t => (t > .9 ? .012 : r * (1 - .12 * t)), (t, q) => (t > .9 ? [214, 172, 118] : skin(t, q).map(c => c * (.62 + .38 * smooth(0, 1.6, q.y - y)))), 7, [2, .5]); tops.push(V(p.x + u * 1.8, y + h + .75, p.z + v * 1.8));
  }
  for (let i = 0; i < 100; i++) for (const up of [1.35, 3.55]) { const a = i / 100 * Math.PI * 2, b = (i + 1) / 100 * Math.PI * 2, p = beams(a), q = beams(b); if (cliff(p) || cliff(q)) continue; K.go(p.x, p.z).bark.limb([p.setY(K.height(p.x, p.z) + up), q.setY(K.height(q.x, q.z) + up)], () => .10, () => [104, 74, 50], 6, [1, .5]); }
  for (let i = 0; i < 72; i++) { const a = (i + .5) / 72 * Math.PI * 2, y = [i, i + .5, i + 1].map(k => logs(k / 72 * Math.PI * 2)).map(p => K.height(p.x, p.z)), c = face(WOODS.r + .5)(a); K.phys.addBox(c.setY((Math.min(...y) - 1 + Math.max(...y) + 5.3) / 2), [.5, (Math.max(...y) - Math.min(...y) + 6.3) / 2, (WOODS.r + 1) * Math.PI / 72 + .02], turn(-a)); }
  for (let i = 0; i < 18; i++) { const p = tops[Math.floor((i + R() * .7) / 18 * tops.length)]; skull(K, p.clone().add(V(0, -.12, 0)), rr(.30, .40), Math.atan2(WOODS.x - p.x, WOODS.z - p.z) + rr(-.5, .5), i % 3 === 0); }
  // out there: trees nobody can reach, and something that looks back
  for (let i = 0; i < 64; i++) { const a = (i + R() * .8) / 64 * Math.PI * 2, r = WOODS.r + rr(3.5, 13), x = WOODS.x + Math.cos(a) * r, z = WOODS.z + Math.sin(a) * r; if (Math.abs(x - streamX(z)) < 3) continue; tree(K, x, z, rr(.22, .36), rr(8, 13), { ghost: true, branches: 4, first: .4, base: [70, 56, 46] }); }
  const eyes = []; for (let i = 0; i < 26; i++) { const a = (i + R()) / 26 * Math.PI * 2, r = WOODS.r + rr(2.4, 6), p = V(WOODS.x + Math.cos(a) * r, rr(6.6, 9.6), WOODS.z + Math.sin(a) * r); eyes.push([p, rr(.34, .5), i % 4 ? [1, .20, .06] : [1, .72, .10]]); }
  sprites(K.lobby, eyes, time, 'varying vec3 c; varying float k; uniform float uT; void main(){ vec2 p=(gl_PointCoord-.5)*2.; float t=fract(uT*.045+k*.137), on=smoothstep(.0,.03,t)*smoothstep(.62,.59,t); float b=fract(uT*.21+k); on*=1.-smoothstep(.02,.0,abs(b-.5)-.012); vec2 e=vec2(abs(p.x)-.46,p.y+abs(p.x)*.22-.05); float d=length(e*vec2(2.7,6.2)); float a=on*(smoothstep(1.,.35,d)+.28*max(0.,1.-length(e)*2.2)); a*=1.-smoothstep(.16,.10,abs(e.x))*smoothstep(.13,.10,abs(e.y))*.0; gl_FragColor=vec4(c*a,1.); }');
}

/** A small ape skull, looking along yaw. */
function skull(K, p, s, yaw, lit = false) {
  K.go(p.x, p.z); const q = turn(yaw), put = (g, v, k, c, b = K.stone) => b.geo(g, V(...v).multiplyScalar(s).applyQuaternion(q).add(p), q, V(...k).multiplyScalar(s), c), ball = new T.SphereGeometry(1, 12, 9), bone = (v, n) => { const c = .72 + .34 * noise(v.x * 9, v.y * 9 + v.z * 7); return [226 * c, 208 * c, 168 * c]; };
  put(ball, [0, .42, -.08], [.44, .42, .50], bone); put(ball, [0, .36, .26], [.40, .16, .20], bone); put(ball, [0, .04, .30], [.27, .24, .27], bone); put(new T.BoxGeometry(2, 2, 2), [0, -.12, .28], [.23, .055, .22], bone);
  for (const x of [-1, 1]) { put(ball, [x * .18, .24, .35], [.125, .12, .12], [22, 14, 12]); if (lit) { put(new T.SphereGeometry(1, 8, 6), [x * .18, .24, .43], [.045, .045, .045], [255, 60, 24], K.glow); K.halos.push([V(x * .18, .24, .46).multiplyScalar(s).applyQuaternion(q).add(p), .20, [1, .16, .05]]); } } put(new T.ConeGeometry(1, 2, 3), [0, .10, .53], [.06, .07, .04], [22, 14, 12]);
  for (let i = -3; i <= 3; i++) put(new T.ConeGeometry(1, 2, 4), [i * .068, -.05, .50 - Math.abs(i) * .022], [.036, Math.abs(i) === 2 ? .085 : .05, .036], [240, 228, 196]);
}

function waterfall(K, time) {
  const X = streamX(FALL), z0 = FALL - 1.5, top = 6.7;
  for (let l = 0; l < 4; l++) for (let k = -3; k <= 3; k++) { const s = rr(1.7, 2.15), x = X + (k + (l % 2) * .5) * 2.05 + rr(-.2, .2), z = z0 + Math.abs(k) ** 1.5 * .42 - l * .36 - (k === 0 ? .5 : 0); rock(K, x, z, s, 0, { y: -.2 + l * 1.95, wide: [1, .82, .95], wet: Math.abs(k) < 2 }); }
  for (const s of [-1, 1]) rock(K, X + s * 1.95, z0 + .35, 1.05, 0, { y: top - .15, wide: [.9, .8, 1.1], wet: true }); K.spots.push([X, FALL, 7]);
  const g = new T.PlaneGeometry(1, 1, 8, 18), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const u = P.getX(i) * 2, t = .5 - P.getY(i), y = t < .16 ? top - t * .8 : top - .13 - (top - .13 - WATER) * ((t - .16) / .84) ** 1.25, out = t < .16 ? -2.4 + t * 13.6 : -.22 + .95 * Math.sqrt((t - .16) / .84); P.setXYZ(i, X + u * (1.15 + t * .32) + Math.sin(u * 7 + 2) * .03, y, z0 + 1.05 + out + .12 * Math.cos(u * 3.5)); }
  K.lobby.add(new T.Mesh(g, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: { uT: time }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float uT; ${noiseGLSL}
 void main(){ float t=1.-u.y, f=n(vec2(u.x*15.,t*3.2-uT*2.3))*.5+n(vec2(u.x*34.,t*7.-uT*4.1))*.32+n(vec2(u.x*6.,t*1.4-uT*1.5))*.28, e=smoothstep(0.,.13,u.x+(f-.5)*.12)*smoothstep(1.,.87,u.x-(f-.5)*.12); vec3 c=mix(vec3(.16,.34,.34),vec3(.90,.97,.95),smoothstep(.36,.78,f+t*.16)); gl_FragColor=vec4(c,e*(.60+.36*smoothstep(.3,.7,f)));\n#include <colorspace_fragment>\n }` })));
  const mist = []; for (let i = 0; i < 34; i++) mist.push([V(X + rr(-1.9, 1.9), WATER + .05, z0 + 1.9 + rr(-.3, .9)), rr(.7, 1.5), [.86, .95, .93]]);
  sprites(K.lobby, mist, time, 'varying vec3 c; varying float k; varying float f; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c,pow(max(0.,1.-d),1.6)*.30*f); }', 'uniform float uT; attribute vec3 tint; attribute vec2 s; varying vec3 c; varying float k; varying float f; void main(){ float t=fract(uT*(.22+fract(s.y*.37)*.2)+s.y); vec3 p=position+vec3(sin(s.y*9.)*t*.9,t*1.5,t*.8); f=smoothstep(0.,.2,t)*smoothstep(1.,.35,t); vec4 e=modelViewMatrix*vec4(p,1.); c=tint; k=s.y; gl_PointSize=clamp(s.x*(.5+t)*900./max(.1,-e.z),1.,700.); gl_Position=projectionMatrix*e; }', { blending: T.NormalBlending });
  for (const [x, z, s] of [[-5.4, 3.4, .8], [-4.2, 9.6, .7], [5.6, 4.2, .95], [4.7, 9.4, .6], [-2.2, 5.6, .5], [1.6, 7.6, .42]]) rock(K, X + x, FALL + z, s, s < .6 ? -.4 : .3);
}

/** An ape as long as a truck, on its back. It is the skeleton every ape in the game has, fourteen times the size. */
function bones(K, asset) {
  const [x, z] = PLACES.bones, S = 14, Y = V(.97, 0, .24).normalize(), base = new T.Matrix4().makeBasis(Y.clone().cross(UP), Y, UP).scale(V(S, S, S)).setPosition(x - Y.x * .1 * S, K.height(x, z) + .92, z - Y.z * .1 * S); K.go(x, z); if (!asset) return;
  const move = (p, ax, r, o = V()) => base.clone().multiply(new T.Matrix4().makeTranslation(p.x + o.x, p.y + o.y, p.z + o.z)).multiply(new T.Matrix4().makeRotationAxis(ax, r)).multiply(new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z)), neck = V(0, .42, -.04), roll = move(neck, V(0, 1, 0), 1.18, V(.022, .016, .036)), solid = [], idx = []; // it looks at whoever comes up the path
  const add = (n, M, hull) => {
    const g = asset.meshes[n].geo, N = new T.Matrix3().getNormalMatrix(M), p = V(), m = V(), at = K.stone.pos.length / 3, P = []; for (let i = 0; i < g.pos.length; i += 3) {
      p.fromArray(g.pos, i).applyMatrix4(M); m.fromArray(g.nor, i).applyMatrix3(N).normalize(); const j = i / 3 * 4, up = p.y - K.height(p.x, p.z), moss = smooth(.25, .85, m.y) * smooth(.42, .72, noise(p.x * .9 + 5, p.z * .9)) * .85 + smooth(.7, 0, up) * .45, w = .80 + .34 * noise(p.x * 2.3, p.z * 2.3 + p.y * 3); K.stone.vert(p, m, 0, 0, [0, 1, 2].map(c => Math.min(250, g.col[j + c] * 1.28) * w * (1 - moss) + [70, 92, 40][c] * moss)); P.push(p.x, p.y, p.z);
    } for (const i of g.idx) K.stone.idx.push(at + i); if (hull) K.hull(P); else { const o = solid.length / 3; solid.push(...P); for (const i of g.idx) idx.push(o + i); }
  };
  for (const n of ['cage', 'ribs', 'spine', 'neck', 'humerusL', 'humerusR', 'ulnaL', 'ulnaR', 'handbonesL', 'handbonesR']) add(n, base); add('skull', roll, true); add('skullcap', roll, true); add('jaw', roll.clone().multiply(new T.Matrix4().makeTranslation(0, -.018, .004)), true);
  K.phys.addMesh(new Float32Array(solid), new Uint32Array(idx)); K.spots.push([x, z, 7.4]);
}

function stones(K) {
  const [X, Z] = PLACES.stones, square = .5; K.spots.push([X, Z, 6.4]);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * 6.2832 + .2, x = X + Math.cos(a) * 4.7, z = Z + Math.sin(a) * 4.7, h = i === 4 ? 1.1 : rr(2.1, 3.3), w = rr(.95, 1.3), d = rr(.42, .56), y = K.height(x, z), yaw = Math.atan2(X - x, Z - z) + rr(-.14, .14), lean = new T.Quaternion().setFromEuler(new T.Euler(rr(-.09, .06), yaw, rr(-.07, .07), 'YXZ')); const face = rock(K, x, z, 1, 0, { y: y + h * .40, wide: [w / 2, h * .62, d / 2], q: lean, square });
    if (i === 4) continue; const f = V(0, 0, 1).applyQuaternion(lean), s = V(1, 0, 0).applyQuaternion(lean), u = V(0, 1, 0).applyQuaternion(lean), mid = V(x, y + h * .55, z), on = (a, b) => face(new T.Ray(mid.clone().addScaledVector(s, a).addScaledVector(u, b).addScaledVector(f, 2), f.clone().negate())) || mid.clone().addScaledVector(f, d * .5), line = (p, q) => { for (let k = 0; k < 3; k++) { const at = t => on(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t), A = at(k / 3), B = at((k + 1) / 3), e = B.clone().sub(A), l = e.length(), side = e.clone().normalize().cross(f).normalize(); K.glow.box(A.lerp(B, .5), [.018, l / 2 + .012, .014], new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(side, e.normalize(), side.clone().cross(e))), [255, 46, 20]); } };
    const P = [[-.16, -.3], [.16, -.3], [-.18, 0], [.18, 0], [0, .3], [0, -.05], [-.14, .24], [.14, .24]], L = [[4, 5], [5, 0], [5, 1], [2, 3], [6, 2], [7, 3], [6, 4], [4, 7], [2, 0], [3, 1]]; for (let k = 0; k < 4; k++) { const [p, q] = L[(i * 3 + k * (1 + i % 2 * 2)) % L.length]; line(P[p], P[q]); } K.halos.push([on(0, 0).addScaledVector(f, .1), .85, [.55, .07, .03]]);
  }
  const y = K.height(X, Z); for (const s of [-1, 1]) rock(K, X + s * .62, Z, 1, 0, { y: y + .18, wide: [.26, .34, .40], square }); rock(K, X, Z, 1, 0, { y: y + .56, wide: [1.12, .17, .62], square, q: turn(.1) }); K.go(X, Z);
  for (const [a, b, r] of [[.1, .05, .34], [.42, -.10, .16], [-.32, .16, .13], [-.55, -.08, .09]]) K.stone.geo(new T.CircleGeometry(r, 18).rotateX(-Math.PI / 2), V(X + a, y + .775, Z + b), null, 1, [112, 8, 6]); for (const [a, b, l] of [[.2, .61, .42], [-.1, .60, .25], [.46, .58, .3]]) K.stone.box(V(X + a, y + .70 - l / 2, Z + b), [.022, l / 2, .012], null, [104, 8, 6]);
  skull(K, V(X - .62, y + .86, Z - .06), .42, 1.2);
}

/** Mushrooms to jump across. */
function shrooms(K) {
  const [X, Z] = PLACES.shrooms, N = 24, line = [[.001, .56], [.22, .545], [.45, .49], [.66, .39], [.84, .24], [.96, .08], [1, -.04], [.95, -.10], [.70, -.045], [.42, 0], [.16, .04]]; K.spots.push([X, Z, 5.4]);
  [[0, 0, 1.75, 2.9], [2.5, 1.0, 1.2, 1.9], [-2.4, .8, 1.3, 2.25], [1.0, -2.5, 1.05, 1.35], [-1.5, -2.6, .85, .85], [3.9, -1.3, .9, .95], [-4.0, -1.2, .95, 1.2], [1.3, 3.4, 1.0, 1.3], [-1.6, 3.5, .75, .75], [4.3, 3.2, .62, .5], [-3.9, 3.0, .6, .5]].forEach(([dx, dz, r, h], k) => {
    const x = X + dx, z = Z + dz, y = K.height(x, z), lean = V(rr(-.12, .12), 0, rr(-.12, .12)).multiplyScalar(h), red = k % 3 !== 1, top = V(x + lean.x, y + h, z + lean.z); K.go(x, z); const stem = []; for (let i = 0; i <= 6; i++) { const t = i / 6; stem.push(V(x + lean.x * t * t, y - .15 + (h + .15 + r * .02) * t, z + lean.z * t * t)); }
    K.stone.limb(stem, t => r * (.20 + .13 * (1 - t) ** 2.4 + .05 * Math.max(0, t - .8) * 5), (t, p) => { const c = .78 + .3 * noise(p.x * 6, p.z * 6 + p.y * 2); return [226 * c, 214 * c, 184 * c]; }, 12); K.hold(stem, () => r * .21, 3);
    const G = line.map(([a, b]) => Array.from({ length: N + 1 }, (_, j) => { const w = j / N * 6.2832, q = a * r * (1 + .035 * Math.sin(w * 3 + k) + .02 * Math.sin(w * 7)); return V(top.x + Math.sin(w) * q, top.y + b * r + lean.x * .10 * Math.sin(w) * a, top.z - Math.cos(w) * q); })), dot = p => noise((p.x - top.x) * 3.3 / r + 20, (p.z - top.z) * 3.3 / r + 20) > .66;
    K.stone.skin(G.slice(0, 8), (p, n, i, j) => (i > 5 ? [236, 220, 190] : dot(p) ? [246, 238, 220] : red ? [188 - i * 7, 34 + i * 3, 24] : [74 + i * 4, 60, 168 - i * 5]), () => [0, 0], { round: true, flip: true }); K.glow.skin(G.slice(7), (p, n, i) => (red ? [255, 176, 96] : [70, 230, 240]).map(c => c * (.36 + .16 * i)), () => [0, 0], { round: true, flip: true });
    K.hull(G.slice(0, 8).flatMap(L => L.slice(0, N).flatMap(p => [p.x, p.y, p.z]))); K.halos.push([top.clone().add(V(0, -.12 * r, 0)), r * 1.5, red ? [.42, .22, .08] : [.08, .34, .40]]);
  });
}

/** A fallen giant that rotted from the inside: wide enough to run through. */
function hollowLog(K) {
  const [x, z] = PLACES.log, a = .5, d = V(Math.cos(a), 0, Math.sin(a)), L = 9.4, q = [], n = 12; K.spots.push([x, z, 4.6]); for (let i = 0; i <= n; i++) { const t = i / n - .5, p = V(x, 0, z).addScaledVector(d, t * L); p.y = K.height(x, z) + .80 + Math.sin(t * 5) * .04; q.push(p); } K.go(x, z);
  const out = (t, g) => 1.18 * (1 - t * .14) * (1 + .05 * Math.sin(g * 6 + t * 4) + .03 * Math.sin(g * 11)), ins = (t, g) => out(t, g) - .17 - .03 * Math.sin(g * 9 + t * 9); const A = K.bark.limb(q, out, mossy([124, 94, 66], 3.4), 22, [6, .5]), B = K.bark.limb(q, ins, () => [92, 64, 44], 22, [5, .5]);
  const P = i => V(...K.bark.pos.slice(i * 3, i * 3 + 3)); for (const e of [0, n]) for (let k = 0; k < 22; k++) { const [i, j, u, v] = [A[e][k], A[e][k + 1], B[e][k], B[e][k + 1]].map(P), m = d.clone().multiplyScalar(e ? 1 : -1), I = [i, j, u, v].map((p, w) => K.bark.vert(p, m, w % 2, w > 1 ? 1 : 0, [198, 152, 104])); K.bark.idx.push(I[0], I[1], I[2], I[1], I[3], I[2]); }
  for (let k = 0; k < 22; k++) { const g = [k, k + 1], C0 = []; for (const e of [0, 4, 8, 12]) for (const j of g) for (const M of [A, B]) { const p = P(M[e][j]); C0.push([p.x, p.y, p.z]); } for (let s = 0; s < 3; s++) K.hull(C0.slice(s * 4, s * 4 + 8).flat()); }
  for (let i = 0; i < 6; i++) { const t = rr(-.4, .4), g = rr(-.7, .7), p = V(x, K.height(x, z) + .8, z).addScaledVector(d, t * L).add(V(-d.z, 0, d.x).multiplyScalar(Math.sin(g) * 1.12)).add(V(0, Math.cos(g) * 1.08, 0)); K.stone.geo(new T.CylinderGeometry(1, .7, .22, 12), p, null, rr(.14, .26), [214, 168, 104]); }
}

function camp(K, time) {
  const [X, Z] = PLACES.camp, y = K.height(X, Z); K.spots.push([X, Z, 4.4]); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.2832; rock(K, X + Math.cos(a) * .72, Z + Math.sin(a) * .72, rr(.13, .19), -.6); } K.go(X, Z);
  for (let i = 0; i < 5; i++) { const a = i * 1.256; K.bark.limb([V(X + Math.cos(a) * .52, y + .04, Z + Math.sin(a) * .52), V(X - Math.cos(a) * .06, y + .42, Z - Math.sin(a) * .06)], () => .055, t => [70 - t * 44, 50 - t * 34, 38 - t * 28], 7); }
  const g = new T.BufferGeometry(), p = [], u = [], id = []; for (let k = 0; k < 3; k++) { const a = k * 1.047, c = Math.cos(a) * .52, s = Math.sin(a) * .52, o = p.length / 3; p.push(X - c, y, Z - s, X + c, y, Z + s, X - c, y + 1.35, Z - s, X + c, y + 1.35, Z + s); u.push(0, 0, 1, 0, 0, 1, 1, 1); id.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(id);
  const fire = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT: time }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float uT; ${noiseGLSL} void main(){ float x=(u.x-.5)*2., y=u.y, w=n(vec2(u.x*4.,y*2.6-uT*2.4))*.6+n(vec2(u.x*9.,y*5.-uT*4.2))*.4, f=smoothstep(0.,.5,w*1.35-y*.95-abs(x)*(.55+y*.8)+.06); vec3 c=mix(vec3(.9,.13,.01),vec3(1.,.72,.20),f)*f*1.15; gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n }` })); fire.renderOrder = 4; K.lobby.add(fire); K.halos.push([V(X, y + .5, Z), 4.2, [.95, .40, .11]]);
  for (const [a, l] of [[.5, .95], [2.5, .85], [4.4, 1]]) { const c = V(X + Math.cos(a) * 2.1, 0, Z + Math.sin(a) * 2.1), d = V(-Math.sin(a), 0, Math.cos(a)), P = [-1, -.33, .33, 1].map(t => { const q = c.clone().addScaledVector(d, t * l); q.y = K.height(q.x, q.z) + .2; return q; }); K.go(c.x, c.z); K.bark.limb(P, (t, g) => .24 + .015 * Math.sin(g * 5), mossy([124, 92, 64], 1.6), 12, [3, .6]); for (const [q, s] of [[P[0], -1], [P[3], 1]]) K.wood.geo(new T.CircleGeometry(.235, 14), q.clone().addScaledVector(d, s * .004), new T.Quaternion().setFromUnitVectors(V(0, 0, 1), d.clone().multiplyScalar(s)), 1, [190, 146, 96]); K.capsule(P[0], P[3], .235); }
  { // a roof of branches to sit under
    const c = V(X + 2.5, 0, Z - 2.9), q0 = turn(Math.atan2(X - c.x, Z - c.z)), up = K.height(c.x, c.z), q = q0.clone().multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), .62)), mid = c.clone().setY(up + 1.02), at = (x, z) => V(x, 0, z).applyQuaternion(q).add(mid); K.go(c.x, c.z);
    for (let i = 0; i < 12; i++) K.bark.limb([at(-1.5 + i * .273, -1.55), at(-1.5 + i * .273 + rr(-.05, .05), 1.3)], () => rr(.06, .085), mossy([120, 92, 62], 3), 6); for (const z of [-1.1, .1, 1.05]) K.bark.limb([at(-1.65, z).add(V(0, -.10, 0)), at(1.65, z).add(V(0, -.10, 0))], () => .05, () => [110, 80, 54], 6); K.phys.addBox(mid, [1.6, .09, 1.5], q);
    for (const s of [-1, 1]) { const t = at(s * 1.45, 1.05), b = V(t.x, K.height(t.x, t.z) - .1, t.z); K.bark.limb([b, t.clone().add(V(0, .12, 0))], () => .06, () => [116, 84, 56], 7); K.capsule(b, t, .06); }
  }
  stump(K, X - 2.9, Z + 2.5, .34, .34);
}

/** Three tall trees with floors in them, and rope bridges between. */
function skyway(K) {
  const [a, b, c] = [PLACES.walk, PLACES.walk2, PLACES.walk3], g = p => K.height(p[0], p[1]), H = [g(a) + 4.1, g(b) + 4.8, g(c) + 4.3], s = 1.95; [[a, .86, 14], [b, .9, 15], [c, .85, 14]].forEach(([p, r, h]) => tree(K, p[0], p[1], r, h, { first: .46 }));
  deck(K, a[0], a[1], H[0], s, Math.PI); deck(K, b[0], b[1], H[1], s); deck(K, c[0], c[1], H[2], s, Math.PI); for (const k of [-1, 1]) rail(K, a[0], a[1], H[0], s, 'x', k); rail(K, a[0], a[1], H[0], s, 'z', -1); rail(K, b[0], b[1], H[1], s, 'x', 1); rail(K, b[0], b[1], H[1], s, 'z', 1); for (const k of [-1, 1]) rail(K, c[0], c[1], H[2], s, 'z', k); rail(K, c[0], c[1], H[2], s, 'x', -1);
  bridge(K, V(a[0] + s, H[0], a[1]), V(b[0] - s, H[1], b[1]), .5); bridge(K, V(b[0], H[1], b[1] - s), V(c[0], H[2], c[1] + s), .5); pegs(K, a[0], a[1], .86, Math.PI, 4.3); pegs(K, c[0], c[1], .85, Math.PI, 4.5);
}

/** Signposts at the ways out of the tree. from: where you stand to read them; the arrows work themselves out. */
const GUIDES = [
  { at: [.5, -13.4], from: [-1.6, -16.4], to: { 'SPAWN APES': [2.1, -2.6], COSMETICS: [3.2, -.35], TREEHOUSES: [0, 5], CAMP: PLACES.camp } },
  { at: [5.7, -21.4], from: [3.2, -19.9], to: { 'SKY BRIDGES': PLACES.walk, WATERFALL: [9, FALL], CAMP: PLACES.camp } },
  { at: [-10.2, -21.7], from: [-7.4, -20], to: { 'OLD STONES': PLACES.stones, 'BIG BONES': PLACES.bones, MUSHROOMS: PLACES.shrooms } },
].map(g => { const v = [g.at[0] - g.from[0], g.at[1] - g.from[1]]; return { ...g, rows: Object.entries(g.to).map(([s, [x, z]]) => { const t = [x - g.at[0], z - g.at[1]]; return [Math.atan2(t[0] * -v[1] + t[1] * v[0], t[0] * v[0] + t[1] * v[1]) * 180 / Math.PI, s]; }) }; });
function guides(K) {
  const W = 700, H = 512, c = document.createElement('canvas'); c.width = W * GUIDES.length; c.height = H; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  ink(() => { x.clearRect(0, 0, c.width, H); GUIDES.forEach((g, i) => { const h = 512 / 4; g.rows.forEach(([a, s], j) => { const y = j * h + (4 - g.rows.length) * h / 2; x.drawImage(board(), 0, 8, 1024, 118, i * W + 6, y + 6, W - 12, h - 12); x.save(); x.translate(i * W + 74, y + h / 2); x.rotate(a * Math.PI / 180); x.strokeStyle = C.blood; x.lineWidth = 13; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(0, 31); x.lineTo(0, -31); x.moveTo(-23, -8); x.lineTo(0, -33); x.lineTo(23, -8); x.stroke(); x.restore(); words(x, s, i * W + 134, y + h / 2, 74, C.text, { align: 'left', max: W - 170, edge: '#050201', thick: 9 }); }); }); t.needsUpdate = true; });
  const pos = [], uv = [], idx = []; GUIDES.forEach((g, i) => {
    const [a, b] = g.at, y = K.height(a, b), q = turn(Math.atan2(g.from[0] - a, g.from[1] - b)), w = .56, h = .41, m = V(a, y + .98, b), at = (u, v, d) => V(u, v, d).applyQuaternion(q).add(m), o = pos.length / 3; K.go(a, b); for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = at(u * w, v * h, .045); pos.push(p.x, p.y, p.z); uv.push((i + (u + 1) / 2) / GUIDES.length, (v + 1) / 2); } idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    const n = g.rows.length; for (let j = 0; j < n; j++) plank(K, at(0, (n / 2 - j - .5) * h / 2, 0), [w * .97, h / 4 - .012, .02], q); for (const u of [-.36, .36]) K.wood.box(at(u, -.32, -.035), [.035, .80, .03], q, [116, 82, 54]); K.spots.push([a, b, .9]);
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); K.lobby.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: t, transparent: true, fog: false, toneMapped: false })));
}

/** Painted on boards nailed to the wall. */
function warnings(K) {
  const W = 1024, H = 256, S = ['KEEP OUT', 'TURN BACK', 'DEAD END', 'THEY SEE YOU'], c = document.createElement('canvas'); c.width = W; c.height = H * S.length; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; ink(() => { x.clearRect(0, 0, W, c.height); S.forEach((s, i) => { x.drawImage(board(), 0, i * H); wet(x, s, 512, i * H + 120, 124, C.blood, { max: 880, glow: 10, back: 12 }); }); t.needsUpdate = true; });
  const pos = [], uv = [], idx = [], n = 12; for (let i = 0; i < n; i++) { const a = (i + .35) / n * Math.PI * 2, r = WOODS.r - .06, p = V(WOODS.x + Math.cos(a) * r, 0, WOODS.z + Math.sin(a) * r); if (banks(p.x, p.z) < 3 || Math.hypot(p.x - streamX(FALL), p.z - FALL) < 8) continue; const q = turn(Math.atan2(-Math.cos(a), -Math.sin(a))).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), rr(-.07, .07))), m = p.setY(K.height(p.x, p.z) + 2.4), o = pos.length / 3, k = i % S.length; for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const e = V(u * 1.3, v * .325, 0).applyQuaternion(q).add(m); pos.push(e.x, e.y, e.z); uv.push((u + 1) / 2, 1 - (k + (1 - v) / 2) / S.length); } idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); K.lobby.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })));
}

export function buildWilds(K, time, asset) {
  waterfall(K, time); bones(K, asset); stones(K); shrooms(K); hollowLog(K); camp(K, time); skyway(K); guides(K);
  { const a = V(5.9, 0, -19.35), b = V(10.7, 0, -18.35); for (const p of [a, b]) p.y = K.height(p.x, p.z) + .05; bridge(K, a, b, -.34); } // over the stream
  border(K, time); warnings(K);
}
