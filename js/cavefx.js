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
    const pos = [], uv = [], id = [], rows = []; for (let i = 0; i < 4; i++) rows.push([-(F.run || 1.2) * (1 - i / 3) + i / 3 * -.001, 0]); for (let i = 0; i <= 30; i++) { const t = i / 30 * time; rows.push([F.v * t, 4.9 * t * t]); } let down = 0;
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

/** Light that falls in through cracks in the roof: list: see SHAFTS. One mesh for all of them. */
export function shafts(list) {
  const P = [], N = [], A = [], U = [], id = [], n = 20; list.forEach((s, k) => { const a = V(s.a[0], s.a[1] + BASE, s.a[2]), b = V(s.b[0], s.b[1] + BASE, s.b[2]), way = b.clone().sub(a).normalize(), x = V(0, 1, 0).cross(way).normalize(), y = way.clone().cross(x), o = P.length / 3; for (let i = 0; i <= n; i++) { const t = i / n * 2 * Math.PI, r = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); for (const e of [0, 1]) { const p = (e ? b : a).clone().addScaledVector(r, s.r * (e ? .62 : 1)); P.push(p.x, p.y, p.z); N.push(r.x, r.y, r.z); A.push(way.x, way.y, way.z); U.push(i / n + k * 3.7, e); } if (i) id.push(o + i * 2 - 2, o + i * 2, o + i * 2 - 1, o + i * 2 - 1, o + i * 2, o + i * 2 + 1); } });
  const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['axis', A, 3], ['uv', U, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); g.setIndex(id);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: look, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'attribute vec3 axis; varying vec3 vP, vN, vA; varying vec2 vU; void main(){ vP=position; vN=normal; vA=axis; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP, vN, vA; varying vec2 vU; uniform vec4 uFog; uniform float uT; uniform highp sampler2DArray uTex;
void main(){ vec3 V=cameraPosition-vP; float d=length(V); vec3 a=normalize(vA), f=V-a*dot(V,a); float k=abs(dot(normalize(vN),f/max(length(f),.01))), s=texture(uTex,vec3(vU.x*.9+uT*.004,vU.y*.10-uT*.007,12.)).r*.6+texture(uTex,vec3(vU.x*2.1-uT*.006,vU.y*.07+.4,12.)).g*.5;
 float i=k*k*k*smoothstep(0.,.30,vU.y)*smoothstep(1.,.80,vU.y)*(.25+1.3*s*s)*smoothstep(.6,6.,d)*exp(-uFog.w*uFog.w*d*d*.5); gl_FragColor=vec4(vec3(.026,.060,.078)*i,1.);${END}}` })); m.renderOrder = 6; return m;
}
/** White water where a fall comes down: it boils up in the middle and drifts away in streaks. x, y, z: where, wide: how wide the fall is there, half. */
export function foam(x, y, z, wide) {
  const g = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...look, uForm: { value: V(wide, wide + 1.5, 0) } }, transparent: true, depthWrite: false, vertexShader: 'uniform vec3 uForm; varying vec2 vU; varying vec3 vP; void main(){ vU=position.xz*uForm.xy+vec2(0.,uForm.y*.25*(position.z+1.)); vec4 w=modelMatrix*vec4(position.x*(uForm.x+1.3),0.,position.z*uForm.y+uForm.y*.35,1.); vU=w.xz-modelMatrix[3].xz; vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `uniform vec3 uForm; varying vec2 vU; varying vec3 vP; uniform vec4 uFog; uniform float uT; uniform highp sampler2DArray uTex;
void main(){ vec2 q=vec2(max(abs(vU.x)-uForm.x*.7,0.),vU.y); float r=length(q), a=texture(uTex,vec3(vU*.55-normalize(vU+vec2(.001,.2))*uT*.16,12.)).r, b=texture(uTex,vec3(vU*1.4+vec2(uT*.05,-uT*.31),12.)).g, k=smoothstep(uForm.y*1.15,.1,r), f=smoothstep(.95-.80*k,1.25-.75*k,a*.65+b*.55)*k+smoothstep(.55,.05,r)*.8; float d=length(vP-cameraPosition); f*=smoothstep(1.,.86,abs(vU.x)/(uForm.x+1.3)); if(f<.01) discard; gl_FragColor=vec4(mix(uFog.rgb,vec3(.42,.85,1.15)*(.55+.5*a),exp(-uFog.w*uFog.w*d*d)),min(f,.92));${END}}` })); m.position.set(x, y + .025, z); m.renderOrder = 4; return m;
}
/** Black smoke that billows out of the ground under water. o: see SMOKE. */
export function chimney(o) {
  const g = quad(); seeds(g, 26); const more = { uAt: { value: V(o.at[0], o.at[1] + BASE, o.at[2]) }, uForm: { value: V(o.high, o.wide, o.hot) } }, m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...look, ...more }, transparent: true, depthWrite: false, vertexShader: `attribute float seed; varying vec2 vU; varying float vA, vS; varying vec3 vP, vC, vG; uniform float uT; uniform vec3 uAt, uForm; ${HASH}
void main(){ float n=seed+uT*1.5/uForm.x, t=fract(n), turn=floor(n), k=h1(seed*91.+turn), a=seed*39.+turn*2.4+t*2.6, w=uForm.y*.5; vec3 p=uAt+vec3(cos(a),0.,sin(a))*w*.42*pow(t,.75)*(.4+.6*k)+vec3(.05*t*uForm.x*sin(uT*.11+uAt.x),uForm.x*t*(.94+.06*t),.05*t*uForm.x*cos(uT*.09+uAt.z)); vec4 e=viewMatrix*vec4(p,1.); e.xy+=position.xy*mix(.34,w*.92,pow(t,.6))*(.8+.4*k);
 vU=position.xy; vS=seed; vP=p; vC=mix(vec3(2.6,.62,.06)*uForm.z,mix(vec3(.030,.027,.030),vec3(.050,.056,.070),t),smoothstep(0.,.11+.05*k,t)); vG=vec3(.95,.21,.025)*uForm.z*exp(-t*3.4)+vec3(.035,.045,.060); vA=.86*smoothstep(0.,.04,t)*pow(1.-t,1.05); gl_Position=projectionMatrix*e; }`, fragmentShader: `varying vec2 vU; varying float vA, vS; varying vec3 vP, vC, vG; uniform vec4 uFog; uniform float uT; uniform highp sampler2DArray uTex;
void main(){ vec2 o=vU*.23+vS*7.3+vec2(0.,-uT*.04); float q=texture(uTex,vec3(o,12.)).r, up=texture(uTex,vec3(o+vec2(0.,.035),12.)).r, r=length(vU), a=smoothstep(1.,.25,r)*smoothstep(.12,.50,q+.18*(1.-r))*vA; if(a<.004) discard; float d=length(vP-cameraPosition), low=clamp(.45-vU.y*.55+(q-up)*2.6,0.,1.6); /* lit from below by what it comes out of */ gl_FragColor=vec4(mix(uFog.rgb,vC*(.5+1.1*q)+vG*low*low*q,exp(-uFog.w*uFog.w*d*d)),a*smoothstep(.3,1.6,d));${END}}` }));
  g.boundingSphere = new T.Sphere(V(o.at[0], o.at[1] + BASE + o.high / 2, o.at[2]), Math.hypot(o.high / 2, o.wide) + 1); m.renderOrder = 6; return m;
}

/** What rises where a stream of lava or water lands. at: [x, y, z] in the world, blue: where the light is blue, as in the Rift. */
export const landing = (hot, [x, y, z], blue) => (hot ? [
  { at: [x, y + .1, z], box: [.9, .1, .9], n: 44, life: 1.5, size: [.024, .008], v: [0, 2.8, 0], spread: 1.3, g: 6, color: [4.5, 1.3, .15], a: 1, hard: true, add: true }, { at: [x, y + .4, z], box: [1.2, .2, 1.2], n: 20, life: 5, size: [.5, 2.4], v: [0, 1.1, 0], spread: .3, color: [.11, .035, .018], a: .30 },
] : [
  { at: [x, y + .1, z], box: [1.5, .1, .8], n: 46, life: 2.6, size: [.25, 1.5], v: [0, .75, .25], spread: .5, color: blue ? [.035, .18, .35] : [.16, .30, .34], a: .34 }, { at: [x, y + .05, z], box: [1.3, .05, .5], n: 60, life: .8, size: [.018, .010], v: [0, 2.6, .4], spread: 1.1, g: 9.8, color: blue ? [.22, .62, 1.05] : [.55, .85, .95], a: .7, hard: true, add: true },
]).map(plume);
/** A fire with its embers and its smoke. at: the middle of the wood on the ground. */
export const bonfire = (at, wide, high) => [flames(at, wide, high), plume({ at: [at.x, at.y + .5, at.z], box: [.16, .2, .16], n: 14, life: 1.7, size: [.012, .004], v: [0, 1.3, 0], spread: .3, color: [3.5, 1.2, .15], a: 1, hard: true, add: true }), plume({ at: [at.x, at.y + 1.2, at.z], box: [.15, .1, .15], n: 16, life: 4.5, size: [.15, .8], v: [.08, .7, 0], spread: .1, color: [.030, .028, .028], a: .30 })];
