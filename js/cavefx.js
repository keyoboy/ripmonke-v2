// What moves in the caves all by itself: water and lava that fall, spray, steam, smoke, embers, bubbles and fire.
// The graphics card works all of it out from the time alone, so none of it costs the game anything while nobody looks.
import * as T from '../vendor/three.module.js';
import { BASE, drops } from './caveplan.js';
import { look, falling } from './cavelook.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), f = v => Number(v).toFixed(4), v3 = a => `vec3(${a.map(f)})`;
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const HASH = 'float h1(float n){ return fract(sin(n*12.9898)*43758.5453); } vec3 h3(float n){ return vec3(h1(n),h1(n+17.31),h1(n+53.7)); }';

/** A curtain of falling water or lava: it comes over the edge and bends down in the arc that its speed gives it. f: see FALLS. */
export function curtain(F, mats) {
  const g = new T.Group(), time = drops(F) + .02, side = [-F.to[1], F.to[0]], M = 6; for (const [k, wide] of F.hot ? [[0, 1]] : [[0, 1], [.16, .72], [-.12, .55]]) {
    const pos = [], uv = [], id = [], rows = []; for (let i = 0; i < 4; i++) rows.push([-1.2 + i * .4, 0]); for (let i = 0; i <= 30; i++) { const t = i / 30 * time; rows.push([F.v * t, 4.9 * t * t]); } let down = 0;
    rows.forEach(([out, y], i) => { if (i) down += Math.hypot(out - rows[i - 1][0], y - rows[i - 1][1]); const w = F.w * wide * (F.hot ? 1 - .30 * Math.min(1, y / 9) : 1 + .16 * y / 15), o = out + k; for (let j = 0; j <= M; j++) { const s = (j / M - .5) * w, sag = F.hot ? .10 * (1 - (j / M * 2 - 1) ** 2) : 0; pos.push(F.at[0] + F.to[0] * (o + sag) + side[0] * (s + k * 1.6), F.at[1] + BASE + .04 - y, F.at[2] + F.to[1] * (o + sag) + side[1] * (s + k * 1.6)); uv.push(j / M, down + k * 9); if (i && j) { const a = i * (M + 1) + j; id.push(a, a - 1, a - M - 1, a - 1, a - M - 2, a - M - 1); } } });
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); G.setIndex(id); const m = new T.Mesh(G, mats[+!!F.hot] ||= falling(F.hot)); m.renderOrder = F.hot ? 0 : 5; g.add(m);
  } return g;
}

const quad = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const seeds = (g, n) => { const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = (i + .5) / n; g.setAttribute('seed', new T.InstancedBufferAttribute(s, 1)); g.instanceCount = n; };
const PUFF = `varying vec2 vU; varying float vA, vS; varying vec3 vP; uniform vec4 uFog; uniform float uT; uniform vec3 uCol; uniform highp sampler2DArray uTex;`;
const LOOK = o => `${PUFF} void main(){ float r=length(vU), a; ${o.hard ? 'a=smoothstep(1.,.35,r);' : o.ring ? 'a=smoothstep(1.,.82,r)*(.18+.82*smoothstep(.55,.92,r))+.8*smoothstep(.22,.05,length(vU-vec2(-.35,.4)));' : 'float q=texture(uTex,vec3(vU*.21+vS*7.3+vec2(0.,-uT*.03),12.)).r; a=smoothstep(1.,.15,r)*smoothstep(.22,.72,q);'} a*=vA; if(a<.003) discard;
 float d=length(vP-cameraPosition), k=exp(-uFog.w*uFog.w*d*d); gl_FragColor=vec4(${o.add ? 'uCol*k' : 'mix(uFog.rgb,uCol,k)'},a);${END}}`;
const matter = (o, vertexShader, more = {}) => new T.ShaderMaterial({ uniforms: { ...look, uCol: { value: V(...o.color) }, ...more }, transparent: true, depthWrite: false, blending: o.add ? T.AdditiveBlending : T.NormalBlending, vertexShader, fragmentShader: LOOK(o) });

/**
 * Puffs or specks that come out of a place, move and fade away.
 * o: { at: [x, y, z] in the world, box: how far from there they start, n, life: seconds, size: [first, last], v: how fast [x, y, z], spread: how much faster to any side, g: how strongly they fall, color, a: how thick,
 *      add: they are light, hard: round specks instead of clouds, once: only when go() is called, all at the same time and not again }
 */
export function plume(o) {
  const g = quad(); seeds(g, o.n); const more = { uAt: { value: V(...o.at) }, uGo: { value: -99 }, uBig: { value: 1 } }, box = o.box || [0, 0, 0], [s0, s1] = o.size, far = Math.max(...box) + Math.hypot(...(o.v || [0, 0, 0])) * o.life + (o.spread || 0) * o.life + .5 * (o.g || 0) * o.life ** 2 + s1;
  const m = new T.Mesh(g, matter(o, `attribute float seed; ${PUFF} uniform vec3 uAt; uniform float uGo, uBig; ${HASH}
void main(){ ${o.once ? `float t=(uT-uGo)/${f(o.life)}*(.75+.5*h1(seed*91.)), turn=floor(uGo*7.);` : `float n=seed+uT/${f(o.life)}*(.8+.4*h1(seed*91.)), t=fract(n), turn=floor(n);`} vec3 a=h3(seed*113.+turn*3.1), b=h3(seed*57.+turn*1.7+9.)*2.-1.; float s=t*${f(o.life)};
 vec3 p=uAt+(a*2.-1.)*${v3(box)}+(${v3(o.v || [0, 0, 0])}*(.6+.8*a.z)+b*${f(o.spread || 0)})*s*uBig; p.y-=${f((o.g || 0) / 2)}*s*s; vec4 w=modelMatrix*vec4(p,1.), e=viewMatrix*w; float z=mix(${f(s0)},${f(s1)},sqrt(clamp(t,0.,1.)))*(.7+.6*a.x)*mix(1.,uBig,.5);
 e.xy+=position.xy*z; vU=position.xy; vS=seed; vP=w.xyz; vA=${f(o.a)}*smoothstep(0.,${f(o.hard ? .02 : .14)},t)*(1.-t)*${o.hard ? '1.4' : '(1.-t)*1.6'}; if(t<0.||t>1.) vA=0.; gl_Position=vA>0.?projectionMatrix*e:vec4(2.,2.,2.,1.); }`, more));
  g.boundingSphere = new T.Sphere(V(...o.at), far); m.frustumCulled = !o.once; m.renderOrder = 6; m.visible = !o.once; let off = 0;
  /** Lets them fly, from there, that much stronger. */
  m.go = (p, big = 1) => { if (p) more.uAt.value.copy(p); more.uGo.value = look.uT.value; more.uBig.value = big; m.visible = true; off = look.uT.value + o.life * 1.4; };
  m.rest = () => { if (o.once && m.visible && look.uT.value > off) m.visible = false; }; m.big = more.uBig; return m;
}

/** Specks everywhere around whoever looks: dust, spores, embers or bubbles. They stay where they are in the world, and leave on one side to come back in on the other. */
export function motes(n = 170, wide = 11) {
  const g = quad(); seeds(g, n); const o = { color: [1, 1, 1], add: true, hard: true }, more = { uMany: { value: 0 }, uUp: { value: .05 }, uWild: { value: .2 }, uSize: { value: .008 } };
  const m = new T.Mesh(g, matter(o, `attribute float seed; ${PUFF} uniform float uMany, uUp, uWild, uSize; ${HASH}
void main(){ vec3 a=h3(seed*113.), b=h3(seed*57.+9.); float W=${f(wide)}; vec3 way=vec3(sin(uT*(.3+b.x)+a.y*40.)*uWild,uT*uUp*(.5+b.y),cos(uT*(.3+b.z)+a.x*40.)*uWild), p=cameraPosition+(fract(a+(way-cameraPosition)/W)-.5)*W; float d=length(p-cameraPosition); vec4 e=viewMatrix*vec4(p,1.);
 vU=position.xy; vS=seed; vP=p; vA=step(seed,uMany)*smoothstep(W*.5,W*.3,d)*smoothstep(.12,.5,d)*(.55+.45*sin(uT*(1.+3.*b.x)+a.z*50.)); e.xy+=position.xy*uSize*(.5+b.x); gl_Position=vA>.01?projectionMatrix*e:vec4(2.,2.,2.,1.); }`, more));
  m.frustumCulled = false; m.renderOrder = 6; const U = m.material.uniforms; let now = null;
  /** What floats around now: { color, many (0 to 1), up, wild, size }. Fades from one kind to the next. */
  m.be = (k, dt) => { if (now !== k) { more.uMany.value -= dt * 1.6; if (more.uMany.value > 0 && now) return; now = k; more.uMany.value = 0; U.uCol.value.set(...k.color); more.uUp.value = k.up; more.uWild.value = k.wild; more.uSize.value = k.size; } more.uMany.value = Math.min(k.many, more.uMany.value + dt * .8); m.visible = more.uMany.value > .004; }; return m;
}

/** A camp fire: three sheets that cross. at: the middle of the wood on the ground. */
export function flames(at, wide = .52, high = 1.25) {
  const g = new T.BufferGeometry(), p = [], u = [], id = []; for (let k = 0; k < 3; k++) { const a = k * 1.047 + .3, c = Math.cos(a) * wide, s = Math.sin(a) * wide, o = p.length / 3; p.push(at.x - c, at.y, at.z - s, at.x + c, at.y, at.z + s, at.x - c, at.y + high, at.z - s, at.x + c, at.y + high, at.z + s); u.push(0, 0, 1, 0, 0, 1, 1, 1); id.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(id);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: look, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 u; varying vec3 vP; void main(){ u=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec2 u; varying vec3 vP; uniform float uT; uniform highp sampler2DArray uTex;
void main(){ float x=(u.x-.5)*2., y=u.y, s=vP.x*.7+vP.z*.9, w=texture(uTex,vec3(u.x*.30+s*.2,y*.17-uT*.33,12.)).g*.62+texture(uTex,vec3(u.x*.62-s*.3,y*.34-uT*.62,13.)).g*.38, f=smoothstep(0.,.42,w*1.55-y*.98-abs(x)*(.62+y*.7)-.06); vec3 c=mix(vec3(1.5,.16,.01),vec3(2.6,1.35,.32),f*f)*f; gl_FragColor=vec4(c,1.);${END}}` })); m.renderOrder = 6; return m;
}

/** What rises where a stream of lava or water lands. at: [x, y, z] in the world. */
export const landing = (hot, [x, y, z]) => (hot ? [
  { at: [x, y + .1, z], box: [.9, .1, .9], n: 44, life: 1.5, size: [.024, .008], v: [0, 2.8, 0], spread: 1.3, g: 6, color: [4.5, 1.3, .15], a: 1, hard: true, add: true }, { at: [x, y + .4, z], box: [1.2, .2, 1.2], n: 20, life: 5, size: [.5, 2.4], v: [0, 1.1, 0], spread: .3, color: [.11, .035, .018], a: .30 },
] : [
  { at: [x, y + .1, z], box: [1.5, .1, .8], n: 46, life: 2.6, size: [.25, 1.5], v: [0, .75, .25], spread: .5, color: [.16, .30, .34], a: .34 }, { at: [x, y + .05, z], box: [1.3, .05, .5], n: 60, life: .8, size: [.018, .010], v: [0, 2.6, .4], spread: 1.1, g: 9.8, color: [.55, .85, .95], a: .7, hard: true, add: true },
]).map(plume);
/** A fire with its embers and its smoke. at: the middle of the wood on the ground. */
export const bonfire = (at, wide, high) => [flames(at, wide, high), plume({ at: [at.x, at.y + .5, at.z], box: [.16, .2, .16], n: 14, life: 1.7, size: [.012, .004], v: [0, 1.3, 0], spread: .3, color: [3.5, 1.2, .15], a: 1, hard: true, add: true }), plume({ at: [at.x, at.y + 1.2, at.z], box: [.15, .1, .15], n: 16, life: 4.5, size: [.15, .8], v: [.08, .7, 0], spread: .1, color: [.030, .028, .028], a: .30 })];
