// The fish of the Nerite Rift. Every school swims along a loop through open water that came with the map (tools/caves/shoals.mjs). The graphics card works out where each
// fish is from the time alone, how it bends while it swims, and that it gets out of the way of whoever comes close: all the game does is say where the players are.
import * as T from '../vendor/three.module.js';
import { BASE } from './caveplan.js';
import { FISH, SCHOOLS } from './riftplan.js';
import { look } from './cavelook.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
/** How many players and hands they swim away from at once. */
const SHY = 6, SIGHT = 62; // metres: further away nobody can make them out in the haze
/**
 * How each kind looks. high, wide: its body against its length, nose: how blunt (smaller: blunter), tail: [how long, how high, how deep the fork], back, belly: [where it starts, where it ends, how high] of those fins, side: how long the ones on its sides are,
 * a, b, c: the colours of its back, its belly and what is painted on it, mark: [1: a line along its side, 2: bands, 3: spots; how many, how wide, how much of it glows], shine: how much its scales mirror, move: [how far it wags, flaps and pumps, how often a second].
 */
const LOOKS = {
  neon: { high: .26, wide: .15, nose: .62, tail: [.20, .24, .55], back: [.42, .58, .12], belly: [.55, .72, .08], side: .10, a: [.02, .06, .16], b: [.55, .05, .04], c: [.10, 1.0, 1.25], mark: [1, 1, .16, 1.5], shine: .5, move: [.09, 0, 0, 3.2] },
  silver: { high: .25, wide: .13, nose: .60, tail: [.24, .30, .62], back: [.40, .60, .10], belly: [.62, .80, .06], side: .12, a: [.05, .12, .19], b: [.62, .70, .74], c: [.30, .52, .62], mark: [1, 1, .06, 0], shine: 1.6, move: [.10, 0, 0, 2.4] },
  reef: { high: .62, wide: .15, nose: .52, tail: [.20, .34, .25], back: [.20, .82, .15], belly: [.45, .82, .14], side: .17, a: [.95, .58, .03], b: [1, .82, .20], c: [.02, .08, .42], mark: [2, 3, .30, 0], shine: .35, move: [.08, 0, 0, 1.6] },
  clown: { high: .42, wide: .20, nose: .50, tail: [.18, .28, .06], back: [.24, .78, .11], belly: [.55, .78, .10], side: .18, a: [.98, .22, .02], b: [1, .34, .06], c: [.95, .95, .92], mark: [2, 3, .20, 0], shine: .25, move: [.13, 0, 0, 2.0] },
  angel: { high: .78, wide: .11, nose: .74, tail: [.22, .30, .20], back: [.42, .74, .62], belly: [.42, .74, .60], side: .10, a: [.30, .34, .44], b: [.78, .80, .78], c: [.05, .03, .12], mark: [2, 4, .22, 0], shine: .6, move: [.05, 0, 0, 1.1] },
  ghost: { high: .24, wide: .17, nose: .46, tail: [.26, .20, .10], back: [.30, .92, .09], belly: [.50, .92, .09], side: .16, a: [.80, .66, .70], b: [.92, .82, .84], c: [.95, .46, .55], mark: [1, 1, .09, .25], shine: .5, move: [.17, 0, 0, 1.1] },
  lantern: { high: .30, wide: .18, nose: .44, tail: [.20, .24, .50], back: [.44, .62, .12], belly: [.62, .84, .09], side: .12, a: [.010, .014, .030], b: [.02, .03, .06], c: [.25, 1.1, 1.5], mark: [3, 7, .42, 2.6], shine: .9, move: [.10, 0, 0, 1.8] },
  ember: { high: .34, wide: .17, nose: .48, tail: [.24, .32, .40], back: [.26, .80, .16], belly: [.56, .80, .12], side: .18, a: [.018, .010, .012], b: [.05, .014, .010], c: [1.5, .36, .03], mark: [2, 5, .26, 1.9], shine: .5, move: [.12, 0, 0, 1.7] },
  ray: { wing: 1.7, thick: .22, whip: .9, a: [.035, .07, .12], b: [.66, .70, .72], c: [.30, .62, .80], mark: [3, 11, .30, .16], shine: .8, move: [0, .62, 0, .36] },
  jelly: { bell: true, a: [.22, .42, .95], b: [.60, .34, 1.0], c: [.75, .85, 1.3], mark: [1, 1, .10, 1.1], shine: .7, move: [0, 0, .20, .38], glass: .9 },
  giant: { high: .40, wide: .24, nose: .44, tail: [.20, .30, .06], back: [.28, .84, .12], belly: [.62, .84, .11], side: .17, a: [.09, .11, .08], b: [.34, .33, .26], c: [.025, .030, .025], mark: [3, 6, .46, 0], shine: .3, move: [.06, 0, 0, .55] },
};

/** Collects corners: where, which way it faces, along (0 nose, 1 tail) and across (-1 belly, 1 back), and what it is: 0 body, 1 a fin that sticks out, 2 a side fin, 3 a tentacle. */
class Cut {
  constructor() { this.p = []; this.n = []; this.u = []; this.k = []; this.i = []; }
  at(p, n, u, v, k = 0) { this.p.push(...p); const l = Math.hypot(...n) || 1; this.n.push(...n.map(x => x / l)); this.u.push(u, v); this.k.push(k); return this.k.length - 1; }
  tri(...a) { this.i.push(...a); }
  geo() { const g = new T.InstancedBufferGeometry(); for (const [n, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['kind', this.k, 1]]) g.setAttribute(n, new T.Float32BufferAttribute(a, s)); g.setIndex(this.i); return g; }
}
/** A fish one metre long: its nose is at z .5, its back is up. rings, sides: how finely it is made. */
function body(L, rings, sides) {
  const C = new Cut(), long = 1 - L.tail[0], form = u => Math.max(Math.sin(Math.PI * u ** L.nose) ** .82, u > .5 ? .17 : 0), z = u => .5 - u * long, H = u => L.high / 2 * form(u), W = u => L.wide / 2 * Math.max(Math.sin(Math.PI * Math.min(1, u ** (L.nose * .9))) ** .8, u > .5 ? .10 : 0);
  const nose = C.at([0, 0, .5], [0, 0, 1], 0, 0), R = []; for (let i = 1; i <= rings; i++) { const u = (i / rings) ** 1.12, row = []; for (let j = 0; j < sides; j++) { const a = j / sides * 2 * Math.PI, x = Math.sin(a), y = Math.cos(a); row.push(C.at([x * W(u), y * H(u), z(u)], [x / Math.max(.02, W(u)), y / Math.max(.02, H(u)), (H(u) - H(u - .06)) * -9], u, y)); } R.push(row); }
  for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; C.tri(nose, R[0][k], R[0][j]); for (let i = 1; i < rings; i++) C.tri(R[i - 1][j], R[i - 1][k], R[i][j], R[i - 1][k], R[i][k], R[i][j]); }
  const flat = (P, k, v) => P.map(([y, zz, u]) => C.at([0, y, zz], [1, 0, 0], u, v, k)), [tl, th, fork] = L.tail, r = H(1) * .9, e = z(1); { const [a, b, c, d, m] = flat([[r, e + .02, .02], [-r, e + .02, .02], [th / 2, e - tl, 1], [-th / 2, e - tl, 1], [0, e - tl * (1 - fork), .7]], 1, 1.4); C.tri(a, c, m, a, m, b, b, m, d); }
  for (const [[from, to, h], s] of [[L.back, 1], [L.belly, -1]]) { const n = 3, A = []; for (let i = 0; i <= n; i++) { const t = i / n, u = mix(from, to, t), up = h * Math.sin(Math.PI * Math.min(1, .16 + t * .80)) ** .8; A.push(flat([[s * H(u) * .92, z(u), .05], [s * (H(u) + up), z(u) - h * .55 * (1 - t * .3), 1]], 1, 1.3)); } for (let i = 1; i <= n; i++) C.tri(A[i - 1][0], A[i - 1][1], A[i][0], A[i - 1][1], A[i][1], A[i][0]); }
  for (const s of [-1, 1]) { const u = .33, x = W(u) * .92, l = L.side, a = C.at([s * x, -H(u) * .10, z(u)], [s, .3, 0], .05, 1.3, 2), b = C.at([s * x, -H(u) * .42, z(u + .03)], [s, .3, 0], .05, 1.3, 2), c = C.at([s * (x + l * .75), -H(u) * .5, z(u) - l * .8], [s, .3, 0], 1, 1.3, 2); C.tri(a, b, c); }
  return C.geo();
}
/** A ray: one metre from nose to where its whip begins: a thick back between long wings that hang a little, two lobes beside its mouth, and a small fin where the whip starts. */
function ray(L) {
  const C = new Cut(), n = 9, m = 8, W = L.wing / 2, rim = t => { const a = Math.abs(t); return [.42 - .50 * a ** 1.7 + .05 * Math.exp(-((a - .16) ** 2) * 90), -.5 + .46 * a ** .9]; }, P = (t, u, s) => { const a = Math.abs(t), [f, b] = rim(t), k = Math.sin(Math.PI * Math.min(1, .03 + u * .97)), h = L.thick * (s > 0 ? 1 : .55) * (.30 * (1 - a) ** .7 * k ** .6 + .62 * Math.exp(-((a * 3.4) ** 2)) * Math.sin(Math.PI * Math.min(1, u ** .75)) ** .8); return [t * W, s * h - .20 * (a * W) ** 1.6 + .05 * a, mix(f, b, u)]; };
  const face = (t, u, s) => { const e = .02, [a, b, c, d] = [P(Math.max(-1, t - e), u, s), P(Math.min(1, t + e), u, s), P(t, Math.max(0, u - e), s), P(t, Math.min(1, u + e), s)], x = b.map((v, k) => v - a[k]), z = c.map((v, k) => v - d[k]), q = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; return Math.hypot(...q) < 1e-9 ? [0, s, 0] : q.map(v => v * s); };
  for (const s of [1, -1]) { const G = []; for (let i = -n; i <= n; i++) { const t = i / n, row = []; for (let j = 0; j <= m; j++) { const u = j / m; row.push(C.at(P(t, u, s), face(t, u, s), u, s * (1 - Math.abs(t) * .55))); } G.push(row); } for (let i = 1; i <= 2 * n; i++) for (let j = 1; j <= m; j++) { const [a, b, c, d] = [G[i - 1][j - 1], G[i][j - 1], G[i - 1][j], G[i][j]]; if (s > 0) C.tri(a, b, c, b, d, c); else C.tri(a, c, b, b, c, d); } }
  for (const s of [-1, 1]) { const o = [[.10, .40], [.17, .39], [.125, .60], [.165, .57]].map(([x, z], i) => C.at([s * x, i > 1 ? -.045 : 0, z], [s * .4, 1, 0], .05, i > 1 ? .8 : 1, 1)); C.tri(o[0], o[1], o[2], o[1], o[3], o[2]); } { const o = [[0, .02, -.36], [0, .13, -.52], [0, .02, -.50]].map((q, i) => C.at(q, [1, 0, 0], i / 2, 1, 1)); C.tri(...o); }
  let was = null; for (let i = 0; i <= 6; i++) { const t = i / 6, w = .020 * (1 - t) + .002, now = [-1, 1].map(s => C.at([s * w, .01, -.46 - L.whip * t], [0, 1, 0], 1, 1, 1)); if (was) C.tri(was[0], was[1], now[0], was[1], now[1], now[0]); was = now; } return C.geo();
}
/** A jellyfish, upright: its bell is at the top, its tentacles hang down from the rim. */
function jelly() {
  const C = new Cut(), S = 14, N = 5, R = []; const top = C.at([0, .30, 0], [0, 1, 0], 0, 1); for (let i = 1; i <= N; i++) { const a = i / N * 1.75, r = .30 * Math.sin(Math.min(a, 1.571)) * (a > 1.571 ? 1 - (a - 1.571) * .5 : 1), y = .30 * Math.cos(a) - (a > 1.571 ? .02 : 0), row = []; for (let j = 0; j < S; j++) { const t = j / S * 2 * Math.PI; row.push(C.at([Math.cos(t) * r, y, Math.sin(t) * r], [Math.cos(t) * Math.sin(a), Math.cos(a) + .1, Math.sin(t) * Math.sin(a)], i / N, 1 - i / N)); } R.push(row); }
  for (let j = 0; j < S; j++) { const k = (j + 1) % S; C.tri(top, R[0][k], R[0][j]); for (let i = 1; i < N; i++) C.tri(R[i - 1][j], R[i - 1][k], R[i][j], R[i - 1][k], R[i][k], R[i][j]); }
  for (let j = 0; j < 9; j++) { const inner = j > 5, t = j * (inner ? 2.094 : 1.047) + .3, r = inner ? .08 : .26, l = inner ? .55 : .95, w0 = inner ? .055 : .014; let was = null; for (let i = 0; i <= 6; i++) { const u = i / 6, w = w0 * (1 - u * .75), x = Math.cos(t) * r, z = Math.sin(t) * r, now = [-1, 1].map(s => C.at([x - Math.sin(t) * w * s, -.02 - l * u, z + Math.cos(t) * w * s], [Math.cos(t), 0, Math.sin(t)], u, .1, 3)); if (was) C.tri(was[0], was[1], now[0], was[1], now[1], now[0]); was = now; } } return C.geo();
}

const SWIM = `attribute vec4 fish; attribute float kind; uniform highp sampler2D uWay; uniform vec4 uRow, uMove; uniform vec3 uBig; uniform float uClock; uniform vec4 uShy[${SHY}];
varying vec3 vP, vN, vE; varying vec2 vU; flat varying float vK, vS;
vec4 spot(float i, int r){ return texelFetch(uWay,ivec2(int(mod(i,uRow.y)),int(uRow.x)+r),0); }
void main(){
 float s=mod(uClock*uRow.z-fish.x*uRow.w,uRow.y), i=floor(s), f=s-i; vec4 a=spot(i-1.,0), b=spot(i,0), c=spot(i+1.,0), d=spot(i+2.,0), m=2.*a-5.*b+4.*c-d, n=3.*(b-c)+d-a, w=.5*(2.*b+(c-a)*f+m*f*f+n*f*f*f);
 vec3 ahead=normalize((c-a).xyz+2.*m.xyz*f+3.*n.xyz*f*f+vec3(0.,1e-5,0.)), side=normalize(cross(vec3(0.,1.,0.),ahead)+vec3(1e-5,0.,0.)), up=cross(ahead,side); float room=max(w.w-uBig.y,.05), t=uClock+fish.w*61.;
 vec2 o=fish.yz*min(room,uBig.z)+.10*uBig.z*vec2(sin(t*.61),cos(t*.47)); vec3 p=w.xyz+side*o.x+up*o.y, away=vec3(0.);
 for(int k=0;k<${SHY};k++){ vec3 q=p-uShy[k].xyz; float l=length(q); away+=q/max(l,.05)*uShy[k].w*smoothstep(1.9,.2,l); } float l=length(away); p+=away*min(1.,room/max(l,.001)); /* never into the rock */
 float big=uBig.x*(.78+.44*fract(fish.w*17.3)), beat=t*uMove.w*6.2832; vec3 q=position, N=normal;
#ifdef BELL
 float squeeze=sin(beat), k=kind>2.5?uv.x:0.; q.xz*=1.+uMove.z*squeeze*(.35+uv.x*.65)*(kind>2.5?.5:1.); q.y*=1.-uMove.z*.5*squeeze; q.xz+=k*k*vec2(.16*sin(beat*.7-uv.x*5.+position.x*9.),.16*cos(beat*.6-uv.x*4.+position.z*9.)); ahead=normalize(vec3(ahead.x*.35+away.x,1.,ahead.z*.35+away.z)); up=normalize(cross(ahead,side)); side=cross(up,ahead); p+=ahead*(.10*big*sin(beat-.9)); vec3 x=side, y=ahead, z=up;
#else
 float u=.5-q.z; q.x+=uMove.x*sin(beat-u*4.4)*(.12+u*u*1.15)*(1.+.8*min(l,1.)); if(kind>1.5) q.y+=.05*sin(t*7.)*uv.x; float fl=abs(q.x); if(uMove.y>0.) q.y+=uMove.y*fl*fl*sin(beat-fl*1.5-u*.7); N.z+=uMove.x*cos(beat-u*4.4)*2.2*u*N.x; ahead=normalize(ahead+away*.9); side=normalize(cross(vec3(0.,1.,0.),ahead)+vec3(1e-5,0.,0.)); up=cross(ahead,side); vec3 x=side, y=up, z=ahead;
#endif
 p+=(x*q.x+y*q.y+z*q.z)*big; vN=normalize(x*N.x+y*N.y+z*N.z); vP=p; vU=uv; vK=kind; vS=fish.w;
 vec3 hi=mix(spot(i,1).rgb,spot(i+1.,1).rgb,f), lo=mix(spot(i,2).rgb,spot(i+1.,2).rgb,f); vE=mix(lo,hi,vN.y*.5+.5); vE=mix(vE,vec3(max(vE.r,max(vE.g,vE.b))),.62)*1.35+.03; /* or nobody could tell what colour they are in all that blue */ gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const SCALE = `varying vec3 vP, vN, vE; varying vec2 vU; flat varying float vK, vS; uniform vec4 uFog, uMark; uniform vec3 uA, uB, uC; uniform vec2 uSkin; uniform float uT;
void main(){
 vec3 N=normalize(vN), V=normalize(cameraPosition-vP); if(dot(N,V)<0.) N=-N; float u=vU.x, v=vU.y, m=0., d=length(cameraPosition-vP), rim=1.-max(dot(N,V),0.); vec3 c=mix(uB,uA,smoothstep(-.35,.45,v)), g=vec3(0.);
 if(vK<.5){
  if(uMark.x<1.5) m=smoothstep(uMark.z,uMark.z*.45,abs(v-.18))*smoothstep(.10,.20,u)*smoothstep(1.02,.86,u);
  else if(uMark.x<2.5){ float x=fract(u*uMark.y+.12*v+.18), e=abs(x-.5); m=smoothstep(uMark.z,uMark.z-.07,e); c=mix(c,uA*.12,smoothstep(uMark.z+.07,uMark.z,e)*(1.-m)*.8); }
  else { vec2 q=vec2(u*uMark.y,v*uMark.y*.42+vS*3.), a=floor(q), f=fract(q)-.5; m=smoothstep(uMark.z,uMark.z*.5,length(f+.22*vec2(sin(a.x*7.+a.y*3.),cos(a.x*5.+a.y*11.)))+(uMark.w>.5?.16+.30*step(-.15,v):0.)); }
  c=mix(c,uC,m*(1.-min(uMark.w,.7))); g=uC*uMark.w*m; float eye=length(vec2((u-.13)*1.7,(v-.30)*.36)); c=mix(c,vec3(.75,.72,.62),smoothstep(.085,.070,eye)); c=mix(c,vec3(.004),smoothstep(.058,.044,eye)); g*=smoothstep(.07,.09,eye);
 } else if(vK<2.5) { c=mix(c,mix(uA,uC,.25),.6)*(.62+.38*sin(vU.x*3.+vP.y*0.))*(.8+.2*u); }
 float up=max(reflect(-V,N).y,0.); vec3 col=c*vE+vE*uSkin.x*(.10*pow(up,3.)+.55*pow(up,24.))+vE*pow(rim,3.)*.35*uSkin.x+g*(.85+.15*sin(uT*2.+vS*40.));
 float a=1.;
#ifdef BELL
 col=mix(uA,uB,u)*(vE*.8+.05)*(.35+1.5*rim*rim)+uC*uMark.w*(vK>2.5?.16*(1.-u):.10+.75*pow(rim,2.5)+.35*smoothstep(.10,.0,abs(u-.92))+.28*smoothstep(.75,1.,sin(atan(vN.z,vN.x)*8.))*(1.-u)); a=vK>2.5?.55*(1.-u*.7):.30+.62*rim;
#endif
 gl_FragColor=vec4(mix(uFog.rgb,col,exp(-uFog.w*uFog.w*d*d)),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

export class Fish {
  /** ways: from the map: [kind, [x, y, z, room] for every point] for every school. light(p, out): how bright it is there. parent: what they are shown in. */
  constructor(parent, ways, light) {
    const { uT, uFog } = look, many = Math.max(...ways.map(w => w[1].length)), D = new Float32Array(many * ways.length * 3 * 4), six = []; this.g = new T.Group(); this.g.name = 'fish'; parent.add(this.g);
    ways.forEach(([, W], n) => W.forEach(([x, y, z, r], i) => { const o = (n * 3 * many + i) * 4; D.set([x, y + BASE, z, r], o); if (light(V(x, y + BASE, z), six)) for (const k of [0, 1]) D.set([0, 1, 2].map(c => six[k * 3 + c] * 1.7 + .02), o + (k + 1) * many * 4); }));
    const way = this.way = new T.DataTexture(D, many, ways.length * 3, T.RGBAFormat, T.FloatType); way.needsUpdate = true; this.clock = { value: 0 }; this.shy = { value: Array.from({ length: SHY }, () => new T.Vector4(0, 1e5, 0, 0)) }; const forms = {}, small = ['neon', 'silver', 'lantern'];
    this.schools = ways.map(([kind, W], n) => {
      if (!W.length) return null; const L = LOOKS[kind], F = FISH[kind], count = SCHOOLS[n][2], base = forms[kind] ||= L.wing ? ray(L) : L.bell ? jelly() : body(L, small.includes(kind) ? 6 : 9, small.includes(kind) ? 6 : 10), g = new T.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'uv', 'kind']) g.setAttribute(k, base.getAttribute(k)); g.instanceCount = count;
      const s = new Float32Array(count * 4), rnd = i => { const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); }; for (let i = 0; i < count; i++) { const a = rnd(i * 3) * 6.2832, r = Math.sqrt(rnd(i * 3 + 1)); s.set([count > 1 ? (i + rnd(i * 5 + 2) * .8) / count : 0, Math.cos(a) * r, Math.sin(a) * r * .8, rnd(i * 7 + 4)], i * 4); } g.setAttribute('fish', new T.InstancedBufferAttribute(s, 4));
      const size = W.reduce((l, p, i) => { const q = W[(i + 1) % W.length]; return l + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }, 0), step = size / W.length, mid = [0, 1, 2].map(k => W.reduce((t, p) => t + p[k], 0) / W.length), sphere = new T.Sphere(V(mid[0], mid[1] + BASE, mid[2]), Math.max(...W.map(p => Math.hypot(...mid.map((v, k) => p[k] - v)))) + F.apart + F.long); g.boundingSphere = sphere;
      const m = new T.Mesh(g, new T.ShaderMaterial({ defines: L.bell ? { BELL: 1 } : {}, uniforms: { uT, uFog, uWay: { value: way }, uClock: this.clock, uShy: this.shy, uRow: { value: new T.Vector4(n * 3, W.length, F.pace / step, F.train / step) }, uMove: { value: new T.Vector4(...L.move) }, uBig: { value: V(F.long, F.long * .45, F.apart) }, uA: { value: V(...L.a) }, uB: { value: V(...L.b) }, uC: { value: V(...L.c) }, uMark: { value: new T.Vector4(...L.mark) }, uSkin: { value: new T.Vector2(L.shine, 0) } }, vertexShader: SWIM, fragmentShader: SCALE, side: T.DoubleSide, transparent: !!L.glass, depthWrite: !L.glass }));
      m.renderOrder = L.glass ? 5 : 0; m.name = kind; m.visible = false; this.g.add(m); return { m, kind, n, count, W, step, sphere, pace: F.pace / step };
    }).filter(Boolean);
  }
  /** Once a frame. time: the clock everybody in the room shares, eye: who looks, near: heads and hands to swim away from. */
  tick(time, eye, near) { this.clock.value = time; const L = near.map(p => ({ p, d: p.distanceToSquared(eye) })).sort((a, b) => a.d - b.d); this.shy.value.forEach((v, i) => { const o = L[i]; if (o) v.set(o.p.x, o.p.y, o.p.z, 1.1); else v.set(0, 1e5, 0, 0); }); for (const s of this.schools) s.m.visible = eye.distanceTo(s.sphere.center) < s.sphere.radius + SIGHT; }
  /** Where the middle of school n is at that time: for tests and for sounds. */
  at(s, time) { const n = s.W.length, x = ((time * s.pace) % n + n) % n, i = Math.floor(x), f = x - i, a = s.W[i], b = s.W[(i + 1) % n]; return V(mix(a[0], b[0], f), mix(a[1], b[1], f) + BASE, mix(a[2], b[2], f)); }
}
