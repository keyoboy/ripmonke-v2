// How the caves look: rock, everything that was built in them, crystals, water and lava. The light is painted on beforehand
// (tools/caves), so a headset only has to look it up; the shaders add the grain, the wet shine and what moves.
import * as T from '../vendor/three.module.js';
import { LAYOUT, GRID, BRIGHT } from './cavefile.js';
import { BASE, WATER, FALLS, lands } from './caveplan.js'; import { LAKE, EDGE } from './abyssplan.js'; import { STILL, FALLS as RIFTFALLS } from './riftplan.js';

const f = v => Number(v).toFixed(4);
export const look = { uT: { value: 0 }, uTex: { value: null }, uFog: { value: new T.Vector4(0, 0, 0, .02) }, uTorch: { value: .5 }, uUnder: { value: 0 }, uAlarm: { value: 0 }, uBase: { value: BASE }, uPocket: { value: new T.Vector4(0, -900, 0, 0) } };

const COMMON = `
uniform float uT; uniform vec4 uFog; uniform float uTorch; uniform float uUnder; uniform float uBase; uniform highp sampler2DArray uTex;
float h1(float x){ return fract(sin(x*12.9898)*43758.5453); }
#ifdef RIFT
uniform vec4 uPocket;
/** The Rift is full of water up to its lake, but for the hollow with air in it that is closest (uPocket: its middle on the water, and how wide it is, squared). */
float waterAt(vec3 p){ vec2 q=p.xz-uPocket.xz; return dot(q,q)<uPocket.w&&p.y<uPocket.y+11.&&p.y>uPocket.y-6.?uPocket.y:${f(STILL)}; }
vec3 waterCol(vec3 p){ return vec3(.004,.060,.105); }
/** How the waves above push the net of light around that lies on everything under water. */
vec2 sway(vec3 p){ return uT*vec2(.0045,.0032)+.016*vec2(sin(p.z*1.25+p.y*.7+uT*1.05)+.6*sin(p.x*2.1-uT*1.6),cos(p.x*1.15-p.y*.6+uT*.9)+.6*sin(p.z*2.3+uT*1.45)); }
float flicker(vec3 p){ return 1. + .13*sin(uT*1.9+p.x*.35+p.z*.21) + .08*sin(uT*5.1+p.z*.7) + .05*sin(uT*11.7+p.x*1.3); }
#else
float waterAt(vec3 p){ return p.y < ${f(EDGE)} ? (p.x < -28. && p.z < -12. && p.y < -82. ? ${f(LAKE)} : -900.) : p.x < -34. ? (p.y > -4. && p.z > -20. && p.z < 13. ? ${f(WATER.pond)} : -900.) : p.y > -12. ? (p.z < 0. ? ${f(WATER.pool)} : -900.) : (p.x > 34. && p.z > -13. ? ${f(WATER.flood)} : -900.); }
vec3 waterCol(vec3 p){ return p.y < ${f(EDGE)} ? vec3(.012,.23,.27) : p.x < -34. ? vec3(.30,.07,.55) : p.y > -12. ? vec3(.015,.21,.30) : vec3(.02,.19,.16); }
float flicker(vec3 p){ if(p.y<-30.&&p.x<3.2&&p.y>${f(EDGE)}) return 1.-.62*step(.62,h1(floor(uT*.8)))*step(.45,h1(floor(uT*4.5)+7.)); return 1. + .13*sin(uT*1.9+p.x*.35+p.z*.21) + .08*sin(uT*5.1+p.z*.7) + .05*sin(uT*11.7+p.x*1.3); }
#endif
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
#ifdef RIFT
/** How far a point is from the edge of the plate it is on. */
float crust(vec2 p, float t){ vec2 i=floor(p), g=fract(p); float a=8., b=8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y), h=h2(i+o), r=o-g+.5+.34*sin(t+6.283*h); float d=dot(r,r); if(d<a){b=a;a=d;} else if(d<b) b=d; } return sqrt(b)-sqrt(a); }
#endif
float web(vec2 p, float t){ vec2 i=floor(p), g=fract(p); float a=8., b=8.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y), h=h2(i+o), r=o-g+.5+.38*sin(t+6.283*h); float d=dot(r,r); if(d<a){b=a;a=d;} else if(d<b) b=d; } return 1.-smoothstep(0.,.13,sqrt(b)-sqrt(a)); }
vec3 finish(vec3 c, vec3 wp){ float d=length(wp-cameraPosition); return mix(uFog.rgb, c, exp(-uFog.w*uFog.w*d*d)); }
/** Things under water, seen from above it: blue and dim the deeper they are. */
#ifdef RIFT
vec3 drown(vec3 c, vec3 E, vec3 p, vec3 V, float level){ float d=level-p.y; if(d<0.||uUnder>.5) return c; float way=d/max(.22,V.y); c*=exp(-d*vec3(.24,.055,.030)); return mix(waterCol(p)*(.05+.5*dot(E,vec3(.4))), c, exp(-way*.085)); }
#else
vec3 drown(vec3 c, vec3 E, vec3 p, vec3 V, float level){ float d=level-p.y; if(d<0.) return c; float way=uUnder>.5?0.:d/max(.22,V.y); vec3 W=waterCol(p); c*=exp(-d*vec3(.30,.10,.07)); return mix(W*(.10+.55*dot(E,vec3(.4))), c, exp(-way*.20)); }
#endif
`;
const VERT = `
attribute vec4 light; attribute vec4 toward; attribute vec4 tint; attribute vec4 aux;
varying vec3 vP; varying vec3 vN; varying vec4 vL; varying vec4 vD; varying vec4 vC; varying vec4 vA;
#ifdef PROPS
varying vec2 vU; flat varying float vK;
#endif
#ifdef MANY
varying vec3 vI;
#endif
#ifdef RIFT
uniform float uT;
#endif
void main(){
#ifdef MANY
mat4 M=modelMatrix*instanceMatrix; vI=instanceColor;
#else
mat4 M=modelMatrix;
#endif
vec4 w=M*vec4(position,1.);
#if defined(RIFT) && defined(PROPS) && !defined(MOVES)
if(aux.w>.01){ vec3 q=w.xyz*.31; w.xyz+=aux.w*vec3(.15*sin(uT*.8+q.z*1.7+q.y)+.05*sin(uT*1.9+q.x*3.1),.04*sin(uT*1.1+q.x*2.3),.13*cos(uT*.7+q.x*1.9-q.y)+.05*sin(uT*2.1+q.z*2.7)); } // what grows under water sways
#endif
vP=w.xyz; vN=normal;
#ifdef MOVES
vN=normalize(mat3(M)*normal);
#endif
 vL=light; vD=toward; vC=tint; vA=aux;
#ifdef PROPS
vU=uv; vK=floor(aux.x*255.+.5);
#endif
gl_Position=projectionMatrix*viewMatrix*w;
#ifdef PROPS
if(vK==23.) gl_Position.z-=.0006*gl_Position.w;
#endif
}`;
const ROCK = `${COMMON}
varying vec3 vP; varying vec3 vN; varying vec4 vL; varying vec4 vD; varying vec4 vC; varying vec4 vA;
vec4 stone(vec3 p, vec3 dx, vec3 dy, vec3 w, float s, float l, out vec3 g){
 vec4 a=vec4(0.); g=vec3(0.); p*=s; dx*=s; dy*=s;
 if(w.x>.02){ vec4 t=textureGrad(uTex,vec3(p.zy,l),dx.zy,dy.zy); a+=t*w.x; g.zy+=(t.ba-.5)*w.x; }
 if(w.y>.02){ vec4 t=textureGrad(uTex,vec3(p.xz+.37,l),dx.xz,dy.xz); a+=t*w.y; g.xz+=(t.ba-.5)*w.y; }
 if(w.z>.02){ vec4 t=textureGrad(uTex,vec3(p.xy+.71,l),dx.xy,dy.xy); a+=t*w.z; g.xy+=(t.ba-.5)*w.z; }
 return a; }
void main(){
 vec3 p=vP-vec3(0.,uBase,0.), N=normalize(vN), V=normalize(cameraPosition-vP), dx=dFdx(p), dy=dFdy(p);
 vec3 w=pow(abs(N),vec3(5.)); w/=w.x+w.y+w.z; w=max(w-.06,0.); w/=w.x+w.y+w.z;
 float basalt=step(.5,vC.w); vec3 g; 
#ifdef RIFT
 vec4 s=stone(p,dx,dy,w,basalt>.5?.55:vC.w>.1?.42:.26,mix(12.,14.,basalt),g);
#else
 vec4 s=stone(p,dx,dy,w,mix(.42,.55,basalt),mix(12.,14.,basalt),g);
#endif
 float big=textureLod(uTex,vec3(p.xz*.055+p.y*.041,12.),2.).g, away=.8*smoothstep(9.,32.,length(cameraPosition-vP)); if(away>.01){ vec4 b=texture(uTex,vec3(p.xz*.093+p.y*vec2(.071,-.052),12.)); s.rg=mix(s.rg,b.rg,away); g*=1.-.6*away; } // from far away nobody shall see that the pattern repeats
 vec3 c=vC.rgb*(.30+1.35*s.g)*(.62+.76*big); float wet=vD.w;
#ifdef RIFT
 c*=.48;
#endif
 float gr=vA.x; if(gr>.02){ vec4 t=textureGrad(uTex,vec3(p.xz*1.9,13.),dx.xz*1.9,dy.xz*1.9), m=textureGrad(uTex,vec3(p.zx*.83+.31,14.),dx.zx*.83,dy.zx*.83); float few=smoothstep(.40,.62,big+.35*(m.g-.45)); t=mix(vec4(m.r*.5+.3,m.g*.75+.16,mix(vec2(.5),m.ab,.5)),t,few*step(.42,t.r)); float k=smoothstep(.30,.66,gr*(.62+.62*big)+(t.r-s.r)*.30); c=mix(c,mix(vC.rgb,vec3(dot(vC.rgb,vec3(.33))),.25)*(.46+.95*t.g),k); g=mix(g,vec3(t.b-.5,0.,t.a-.5)*.62,k); s.r=mix(s.r,t.r,k); }
 float near=1.-smoothstep(1.5,6.,length(cameraPosition-vP)); if(near>.01){ vec3 q=p*4.7, a=dx*4.7, b=dy*4.7; vec4 t=w.y>.5?textureGrad(uTex,vec3(q.xz*.8,14.),a.xz*.8,b.xz*.8):w.x>w.z?textureGrad(uTex,vec3(q.zy,12.),a.zy,b.zy):textureGrad(uTex,vec3(q.xy,12.),a.xy,b.xy); c*=mix(1.,.62+.80*t.g,near); vec2 e=(t.ba-.5)*near*.55; g+=w.y>.5?vec3(e.x,0.,e.y):w.x>w.z?vec3(0.,e.y,e.x):vec3(e.x,e.y,0.); }
 vec3 n=normalize(N-(g-N*dot(g,N))*2.3); float puddle=smoothstep(.75,.95,wet)*smoothstep(.55,.35,s.r)*step(.7,N.y); n=normalize(mix(n,N,puddle));
 vec3 E=vL.rgb*vL.rgb*${f(BRIGHT)}; E*=mix(1.,flicker(p),vL.w);
 float dl=length(vD.xyz); vec3 D=vD.xyz/max(dl,.02); float k=clamp(1.+dl*1.9*(dot(n,D)-dot(N,D)),.12,2.8);
 float far=length(cameraPosition-vP); vec3 torch=vec3(1.,.86,.68)*uTorch*max(dot(n,V),0.)/(1.+far*far*.32);
 c*=mix(1.,.55,wet*.8); c*=.55+.75*s.r;
#ifdef RIFT
 { float d=waterAt(p)-p.y; if(d<79.&&d>-2.4){ vec2 m=sway(p); float r=0.; if(w.x>.02) r+=w.x*textureGrad(uTex,vec3(p.zy*vec2(.161,.085)+m,18.),dx.zy*.15,dy.zy*.15).r; if(w.y>.02) r+=w.y*textureGrad(uTex,vec3(p.xz*.161+m,18.),dx.xz*.15,dy.xz*.15).r; if(w.z>.02) r+=w.z*textureGrad(uTex,vec3(p.xy*vec2(.161,.085)+m,18.),dx.xy*.15,dy.xy*.15).r; // the net of light
  c=mix(c,max(c*3.4,vec3(.085,.215,.270)),r*.95*clamp((79.-d)/53.,0.,1.)*(d<0.?.55*(1.+d/2.4):1.)); } }
#endif
 vec3 col=c*(E*k+torch);
 float gloss=mix(.03,.42,wet)+puddle*.8; vec3 H=normalize(D+V); col+=E*dl*gloss*(pow(max(dot(n,H),0.),40.)*1.6+puddle*pow(max(dot(n,H),0.),260.)*6.)+torch*gloss*pow(max(dot(n,V),0.),50.)*.35;
 col+=waterCol(p)*pow(1.-max(dot(n,V),0.),4.)*wet*dot(E,vec3(.22));
 float level=waterAt(p), up=p.y-level;
#ifndef RIFT
 if(up<2.6&&level>-800.){ float q=web(p.xz*1.25+n.xz*.5,uT*1.1)*web(p.xz*.83+3.7,uT*.8+2.); col+=c*(waterCol(p)*3.+.25)*q*(E+.12)*(up<0.?2.6*exp(up*.12):.9*(1.-up/2.6)); }
#endif
 float hot=vA.y; if(hot>.01){ float v=textureLod(uTex,vec3((abs(N.y)>.6?p.xz:vec2(p.x+p.z,p.y))*.21,12.),1.5).r, crack=smoothstep(.62,.20,v+.62-hot*.72); col+=vec3(2.4,.42,.03)*(crack*crack*1.1+.10*hot)*hot*flicker(p*1.7); }
 col=drown(col,E,p,V,level); gl_FragColor=vec4(finish(col,vP),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const PROPS = `${COMMON}
uniform float uAlarm;
#ifdef MANY
varying vec3 vI;
#elif defined(MOVES)
uniform vec3 uUp; uniform vec3 uDown;
#endif
varying vec3 vP; varying vec3 vN; varying vec4 vL; varying vec4 vD; varying vec4 vC; varying vec4 vA; varying vec2 vU; flat varying float vK;
void main(){
 vec3 p=vP-vec3(0.,uBase,0.), N=normalize(vN), V=normalize(cameraPosition-vP); if(dot(N,V)<0.&&vK>21.5) N=-N;
#ifdef MANY
 vec3 E=vI*(1.+.45*N.y);
#elif defined(MOVES)
 vec3 E=mix(uDown,uUp,N.y*.5+.5)*(.25+.75*vL.r);
#else
 vec3 E=vL.rgb*vL.rgb*${f(BRIGHT)};
#endif
 E*=mix(1.,flicker(p),vL.w);
 float dl=length(vD.xyz), shine=vD.w, far=length(cameraPosition-vP), glow=vA.y*6.; vec3 D=vD.xyz/max(dl,.02), c, n=N, extra=vec3(0.); vec4 t; float beat=vA.z>.5?flicker(p*2.):1.;

#ifdef RIFT
 if(vK>23.5){ // lava that runs out under water: a black crust, and it glows in the cracks
  vec3 a=abs(N); vec2 q=(a.y>.55?p.xz:a.x>a.z?p.zy:p.xy)*.92; vec4 s=textureLod(uTex,vec3(q*.17+uT*.006,12.),1.5); q+=(s.ba-.5)*.7+vec2(uT*.012,uT*(a.y>.55?.009:.055)); float w=crust(q,uT*.16)+.16*(s.r-.45), h=w<.05?1.:w<.13?mix(1.,.72,(w-.05)/.08):w<.24?mix(.72,.36,(w-.13)/.11):mix(.36,0.,smoothstep(.24,.44,w));
  vec3 r=h>.72?mix(vec3(3.0,1.05,.10),vec3(4.6,3.1,1.1),(h-.72)/.28):h>.36?mix(vec3(1.7,.16,.010),vec3(3.0,1.05,.10),(h-.36)/.36):mix(vec3(.020,.012,.014),vec3(1.7,.16,.010),h/.36); gl_FragColor=vec4(finish(r*(.86+.14*flicker(p*2.))+vec3(.02,.014,.018)*vL.rgb,vP),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  return; }
#endif
 if(vK>11.5&&vK<14.5){ t=texture(uTex,vec3(vU,vK)); c=vC.rgb*(.30+1.35*t.g)*(.55+.75*t.r); n=normalize(N+((t.b-.5)*vec3(1.,.2,.5)+(t.a-.5)*vec3(-.4,1.,.4))*1.2); }
 else if(vK==17.){ t=texture(uTex,vec3(vU,17.)); vec3 q=t.rgb*t.rgb; float hi=max(q.r,max(q.g,q.b)), lo=min(q.r,min(q.g,q.b)); c=mix(q,(vC.rgb+.015)*clamp(hi*hi*2.6+.12,.2,1.2)*1.3,smoothstep(.3,.6,(hi-lo)/max(hi,.001))); }
 else if(vK<18.){ t=texture(uTex,vec3(vU,vK)); c=t.rgb*t.rgb*vC.rgb; float l=dot(t.rgb,vec3(.33)); vec2 q=vec2(dFdx(l),dFdy(l)); vec3 a=dFdx(vP), b=dFdy(vP); n=normalize(N-clamp((cross(b,N)*q.x+cross(N,a)*q.y)/max(1e-9,dot(cross(a,b),N))*sign(dot(cross(a,b),N))*.006,-.35,.35)); extra=vC.rgb*t.rgb*t.rgb*glow*beat; }
 else if(vK<20.5){ // crystal: bright edges, clouds and cracks inside, light that sits deep in it
  vec3 r=refract(-V,N,.62), a=p*1.9; vec2 q=vec2(a.x+a.z*.6,a.y*.7)+vec2(r.x+r.z,r.y)*.5; t=textureLod(uTex,vec3(q*.34,12.),.5); vec4 u=textureLod(uTex,vec3(vec2(a.z-a.x*.6,a.y*.6)*.5+vec2(r.z-r.x,r.y)*.95,12.),.5); float fog=t.g*.6+u.g*.4, crack=smoothstep(.30,.12,t.r)+.6*smoothstep(.26,.10,u.r), e=pow(1.-max(dot(N,V),0.),2.6), up=clamp(vU.x,0.,1.), rim=smoothstep(.80,1.,abs(vU.y*2.-1.)); vec3 R=reflect(-V,N), pale=mix(vC.rgb,vec3(1.),.5);
  c=vC.rgb*(.18+.45*fog); float deep=mix(1.15,.42,up)+.55*smoothstep(.55,1.,up), core=deep*(.22+1.35*fog*fog)*(.80+.20*sin(uT*.7+p.x*1.7+p.z*2.3)); float sun=dot(E,vec3(.33)); extra=vC.rgb*glow*core+pale*glow*(.26*rim+.45*crack*fog)+pale*e*(.25+glow*.40+sun*.5)+pale*(smoothstep(.35,.95,R.y)*.35+pow(max(R.y,0.),14.)*1.2)*(sun+.05); shine=1.;
#ifdef MOVES
  if(vK>19.5&&vC.g<.01&&vC.r<.12) extra-=pale*.90*(e*(.25+glow*.40+sun*.5)+(smoothstep(.35,.95,R.y)*.35+pow(max(R.y,0.),14.)*1.2)*(sun+.05)); // black glass
  if(vK<18.5){ // stardust: specks of gold at different depths that twinkle, in the haze of a nebula
   vec3 w=(p+r*.035)*78., i=mod(floor(w),64.), o=fract(w)-.5; float h=fract(sin(dot(i,vec3(12.9898,78.233,37.719)))*4375.8547), s=smoothstep(.34,.04,length(o+.5*vec3(h-.5,fract(h*7.)-.5,fract(h*13.)-.5))), b=step(.70,h)*(.22+.78*pow(.5+.5*sin(uT*(1.5+3.5*fract(h*31.))+h*210.),4.));
   extra=extra*.40+mix(vec3(.07,.14,.95),vec3(.62,.10,.80),smoothstep(.35,.65,u.g))*glow*fog*fog*.60+vec3(1.,.66,.24)*s*b*3.0+vec3(.30,.45,1.)*e*(.25+sun*.4); }
  else if(vK<19.5){ // opal: milk with fire in it, whose colour depends on where you look from
   vec4 g=textureLod(uTex,vec3(q*1.15,14.),1.+4.*e); float w=dot(N,V)*1.7+g.r*2.6+g.g*1.3+r.x*.6; vec3 hue=.5+.5*cos(6.2832*(w+vec3(0.,.33,.67)));
   hue*=hue; float lit=smoothstep(.26,.50,g.g+.14*sin(w*9.)); c=vC.rgb*mix(.62+.2*fog,.22,lit); extra=vC.rgb*(.04+glow*.10)*(.5+.8*fog)*(1.-lit*.6)+hue*lit*(glow*1.25+sun*1.0)+pale*e*(.25+sun*.5)+pale*(smoothstep(.35,.95,R.y)*.35+pow(max(R.y,0.),14.)*1.2)*(sun+.05); }
#endif
 }
 else if(vK<21.5){ t=texture(uTex,vec3(vU*1.3,12.)); vec4 v=texture(uTex,vec3(vU*.45+.3,14.)); c=vC.rgb*(.45+1.1*t.g)*mix(vec3(1.),vec3(.55,.25,.35),smoothstep(.45,.2,v.r)); n=normalize(N+((t.b-.5)*vec3(1.,0.,.4)+(t.a-.5)*vec3(0.,1.,.3))*.9); extra=vC.rgb*glow*beat; shine=max(shine,.8); }
 else if(vK>22.5){ vec2 q=p.xz+p.y*vec2(.9,1.1); float b=vC.w*1.35-texture(uTex,vec3(vU,12.)).r*.58-texture(uTex,vec3(q*1.7,12.)).r*.30-texture(uTex,vec3(q*5.3,14.)).r*.22; if(b<0.) discard; float w=texture(uTex,vec3(q*.7,14.)).g, thick=smoothstep(.05,.42,b); c=mix(vec3(.050,.0025,.002),mix(vec3(.125,.0035,.003),vec3(.045,.001,.0015),w*.6+thick*.4),smoothstep(0.,.09,b)); shine=.10+.75*thick*thick; vec3 R=reflect(-V,N); if(R.y>.05) extra=E*vec3(.75,.62,.60)*thick*(.05+.6*pow(1.-max(dot(N,V),0.),3.))*smoothstep(.50,.72,textureLod(uTex,vec3(R.xz/R.y*.10+p.xz*.07,12.),2.).r); }
 else { c=vC.rgb*.35; shine=1.; extra=vC.rgb*(pow(1.-abs(dot(N,V)),3.)*(E+.1)*1.2+glow); }
 if(vC.w>.01&&vK<22.5){ vec4 v=texture(uTex,vec3(p.xz*.45+vec2(p.y*.33,-p.y*.27),12.)), u=texture(uTex,vec3(p.xz*1.7+p.y*.9,12.)); float b=smoothstep(.02,.16,vC.w*1.15-(v.r*.72+u.r*.28)); c=mix(c,vec3(.19,.006,.004)*(.45+.9*u.g),b); shine=mix(shine,1.,b); extra*=1.-b*.9; n=normalize(n+vec3(u.b-.5,0.,u.a-.5)*.5*b); }
 float k=clamp(1.+dl*1.6*(dot(n,D)-dot(N,D)),.15,2.6); vec3 torch=vec3(1.,.86,.68)*uTorch*max(dot(n,V),0.)/(1.+far*far*.32), H=normalize(D+V); float hs=max(dot(n,H),0.);
 vec3 col=c*(E*k+torch)+E*dl*shine*(pow(hs,28.)*.5+pow(hs,180.)*2.2*shine)*mix(vec3(1.),vC.rgb,.35)+torch*shine*pow(max(dot(n,V),0.),60.)*.4+extra; 
#ifndef RIFT
 if(vA.w>.5) col+=vec3(1.4,.04,.02)*uAlarm*(.5+.5*sin(uT*7.))*c*2.;
#endif
 float level=waterAt(p);
#ifdef RIFT
 if(p.y<level&&p.y>level-79.) col*=1.+1.1*textureLod(uTex,vec3(p.xz*.161+p.y*.09+sway(p),18.),1.).r*clamp(n.y*.6+.6,0.,1.);
#else
 if(p.y<level){ float q=web(p.xz*1.25,uT*1.1)*web(p.xz*.83+3.7,uT*.8+2.); col+=c*(waterCol(p)*3.+.25)*q*(E+.12)*2.; }
#endif
 col=drown(col,E,p,V,level); gl_FragColor=vec4(finish(col,vP),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const shader = (fragmentShader, o = {}) => new T.ShaderMaterial({ uniforms: look, vertexShader: VERT, fragmentShader, ...o });
export const rock = shader(ROCK), props = shader(PROPS, { defines: { PROPS: 1 }, side: T.DoubleSide });
/** The same two for the Nerite Rift, where nearly everything is under water. */
export const riftRock = shader(ROCK, { defines: { RIFT: 1 } }), riftProps = shader(PROPS, { defines: { PROPS: 1, RIFT: 1 }, side: T.DoubleSide });
/** Things that move are lit from above and from below, the same everywhere: up and down are colours. */
export const mover = (rift = false) => { const up = { value: new T.Vector3(.3, .3, .3) }, down = { value: new T.Vector3(.1, .1, .1) }, m = shader(PROPS, { defines: { PROPS: 1, MOVES: 1, ...(rift && { RIFT: 1 }) }, side: T.DoubleSide }); m.uniforms = { ...look, uUp: up, uDown: down }; return Object.assign(m, { up: up.value, down: down.value }); };

/** Many of the same thing that all move (an InstancedMesh). The colour of each is the light that falls on it. */
export const many = (rift = false) => shader(PROPS, { defines: { PROPS: 1, MOVES: 1, MANY: 1, ...(rift && { RIFT: 1 }) } });

/** The net of light that waves draw on the ground: the borders between cells, with everything pushed a little to and fro. It fits to itself on all sides. */
function* ripples(out, o, N) {
  const M = 8, P = [], TAU = Math.PI * 2; for (let i = 0; i < M * M; i++) { const h = k => { const s = Math.sin(i * 127.1 + k * 311.7 + 4.2) * 43758.5453; return s - Math.floor(s); }; P.push(h(1), h(2)); }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const u = i / N, v = j / N, x = u * M + .34 * Math.sin(TAU * (3 * v + .2) + 1.7 * Math.sin(TAU * 2 * u)) + .13 * Math.sin(TAU * (7 * v + 4 * u)), y = v * M + .34 * Math.sin(TAU * (3 * u + .7) + 1.7 * Math.sin(TAU * 2 * v)) + .13 * Math.sin(TAU * (7 * u - 4 * v)), X = Math.floor(x), Y = Math.floor(y); let a = 9, ax = 0, ay = 0;
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = (((Y + q) % M + M) % M * M + ((X + p) % M + M) % M) * 2, dx = X + p + P[k] - x, dy = Y + q + P[k + 1] - y, d = dx * dx + dy * dy; if (d < a) { a = d; ax = dx; ay = dy; } }
      let e = 9; for (let q = -2; q < 3; q++) for (let p = -2; p < 3; p++) { const k = (((Y + q) % M + M) % M * M + ((X + p) % M + M) % M) * 2, dx = X + p + P[k] - x, dy = Y + q + P[k + 1] - y, l = Math.hypot(dx - ax, dy - ay); if (l > 1e-5) e = Math.min(e, ((dx + ax) * (dx - ax) + (dy + ay) * (dy - ay)) / 2 / l); }
      const r = e < .055 ? 1 - .72 * e / .055 : Math.max(0, .28 * (1 - (e - .055) / .11)); out.fill(Math.round(255 * r), o + (j * N + i) * 4, o + (j * N + i) * 4 + 4);
    } if (!(j & 15)) yield;
  }
}
/** The sheet of pictures (tools/caves/textures.py) as a pile of layers. The three kinds of stone also get their slopes worked out, for the bumps. */
export function* layers(image, fur) {
  const N = 512, c = document.createElement('canvas'); c.width = image.width; c.height = image.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(image, 0, 0); const out = new Uint8Array(N * N * 4 * 19), cut = (i, j) => x.getImageData(i * N, j * N, N, N).data; yield;
  for (let k = 0; k < 12; k++) { out.set(cut(k % 4, 2 + (k >> 2)), k * N * N * 4); yield; }
  for (let k = 0; k < 3; k++) { const h = cut(k, 0), l = cut(k, 1), o = (12 + k) * N * N * 4, at = (i, j) => h[((j & 511) * N + (i & 511)) * 4]; for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const q = (j * N + i) * 4; out[o + q] = h[q]; out[o + q + 1] = l[q]; out[o + q + 2] = Math.max(0, Math.min(255, 127.5 + (at(i + 1, j) - at(i - 1, j)) * 1.1 + (at(i + 3, j) - at(i - 3, j)) * .5)); out[o + q + 3] = Math.max(0, Math.min(255, 127.5 + (at(i, j + 1) - at(i, j - 1)) * 1.1 + (at(i, j + 3) - at(i, j - 3)) * .5)); } if (!(j & 63)) yield; } }
  for (let k = 0; k < 2; k++) out.set(cut(3, k), (15 + k) * N * N * 4);
  if (fur) { x.drawImage(fur, 0, 0, N, N); out.set(x.getImageData(0, 0, N, N).data, 17 * N * N * 4); } // the apes' own fur
  yield* ripples(out, 18 * N * N * 4, N); const t = new T.DataArrayTexture(out, N, N, 19); t.format = T.RGBAFormat; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; look.uTex.value = t;
}
/** One piece of the caves. L: the lists of numbers in the order of LAYOUT, then uv if there is one, then the corners of the triangles. */
export function piece(at, L, uv, idx, material) {
  const g = new T.BufferGeometry(); LAYOUT.forEach(([n, , k, norm], i) => g.setAttribute(n, new T.BufferAttribute(L[i], k, norm))); if (uv) g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(idx, 1));
  const p = L[0]; let r = 0; const hi = [0, 0, 0]; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) if (p[i + k] > hi[k]) hi[k] = p[i + k]; r = Math.hypot(...hi) / 2; g.boundingSphere = new T.Sphere(new T.Vector3(...hi).multiplyScalar(.5), r); const m = new T.Mesh(g, material); m.position.set(at[0], at[1] + BASE, at[2]); m.scale.setScalar(1 / GRID); m.matrixAutoUpdate = false; m.updateMatrix(); return m;
}

/** Panes and tanks full of murky water: only a tint, with an edge that catches the light, and bubbles in what glows. */
export const panes = shader(`${COMMON}
varying vec3 vP; varying vec3 vN; varying vec4 vL; varying vec4 vD; varying vec4 vC; varying vec4 vA; varying vec2 vU; flat varying float vK;
void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vP); float c=abs(dot(N,V)), glow=vA.y*6., e=pow(1.-c,2.4); vec3 E=vL.rgb*vL.rgb*${f(BRIGHT)}, R=reflect(-V,N); float a=clamp(.05+e*.55+glow*.22,0.,.9); vec3 col=vC.rgb*(E*.35+glow*(.35+.65*e))+vec3(.9,1.,1.)*e*(.10+dot(E,vec3(.25)))+vec3(.8,.95,1.)*pow(max(R.y,0.),24.)*.35;
 if(glow>.05){ vec2 q=vec2(vU.x*2.2,vU.y*1.1-uT*.22), i=floor(q*3.), g=fract(q*3.)-.5; vec2 h=h2(i); float r=length(g-(h-.5)*.6), b=step(.80,h.x)*smoothstep(.16*h.y+.05,.02,abs(r-.10*h.y)); col+=vC.rgb*b*1.6; a=min(1.,a+b*.5); }
 if(vA.w>.5){ a+=.20; col+=vec3(.55,.68,.66)*(dot(E,vec3(.33))*.5+.04); }
 float dirt=texture(uTex,vec3(vU*.35,12.)).r; a+=.10*smoothstep(.5,.8,dirt)*(1.-glow); if(vC.w>.01){ float s=vC.w*1.2-texture(uTex,vec3(vU*.8,12.)).r*.9; if(s>0.){ col=mix(col,vec3(.16,.005,.004)*(E+.15),.9); a=max(a,.85*smoothstep(0.,.08,s)); } }
 gl_FragColor=vec4(finish(col,vP),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`, { defines: { PROPS: 1 }, side: T.DoubleSide, transparent: true, depthWrite: false });

const FLAT = `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
/** A sheet of water. Mostly mirror and sparkle: what lies in it colours itself (see drown). */
/** rift: { uRoom, uMid }, for the water in the Nerite Rift: a picture of what is around it (see mirrors() in tools/caves/riftrock.mjs), and where that was taken from. */
export const water = rift => new T.ShaderMaterial({ uniforms: rift ? { ...look, ...rift } : look, defines: rift ? { RIFT: 1 } : {}, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: FLAT, fragmentShader: `${COMMON}
varying vec3 vP;
#ifdef RIFT
uniform sampler2D uRoom; uniform vec4 uMid;
vec4 room(vec3 d){ return textureLod(uRoom,vec2(atan(d.z,d.x)*.15915494+.5,(uMid.w+clamp(sqrt(max(d.y,0.)),.008,.992))/5.),0.); }
/** What one sees from p in direction r. The picture was taken from one point, but it also knows how far away everything is. */
vec3 around(vec3 p, vec3 r){ vec3 o=p-uMid.xyz; vec4 a=room(r); a=room(normalize(o+r*a.w*64.)); a=room(normalize(o+r*a.w*64.)); return a.rgb*a.rgb*8.; }
#endif
float wv(vec2 q){ vec4 a=textureLod(uTex,vec3(q*.11+uT*vec2(.013,.009),12.),1.), b=textureLod(uTex,vec3(q*.17-uT*vec2(.011,.016)+.5,12.),1.); return a.r+b.r; }
void main(){ vec3 p=vP-vec3(0.,uBase,0.), V=normalize(cameraPosition-vP); vec2 q=p.xz; float e=.12, o=wv(q); vec2 g=vec2(wv(q+vec2(e,0.))-o,wv(q+vec2(0.,e))-o)/e; float far=length(cameraPosition-vP); g*=.09/(1.+far*.05);

#ifdef RIFT
 if(p.y>${f(STILL - 1)}){ vec2 s; float r; ${RIFTFALLS.map(F => { const [x, z] = lands(F); return `s=q-vec2(${f(x)},${f(z)}); r=length(s); g+=normalize(s+1e-4)*sin(r*5.-uT*7.)*.09*exp(-r*.40);`; }).join(' ')} }
#else
 vec2 s=q-vec2(${lands(FALLS[0]).map(f)}); float r=length(s); if(p.y>-10.&&p.x>-34.) g+=normalize(s+1e-4)*sin(r*5.-uT*7.)*.10*exp(-r*.35);
#endif
 vec3 n=normalize(vec3(-g.x,1.,-g.y)); if(uUnder>.5) n=-n;
#ifdef RIFT
 { float c=max(dot(n,V),0.), a; vec3 col; if(uUnder>.5){ vec3 r=refract(-V,n,1.333), deep=uFog.rgb*(1.1+2.2*web(q*.9,uT*1.1)*web(q*.55+5.,uT*.8+1.)); float t=max(-dot(r,n),0.); col=t>0.?mix(around(p,normalize(r+vec3(0.,.02,0.)))*vec3(.80,.96,1.)+uFog.rgb*.25,deep,smoothstep(.34,.0,t)):deep; a=.97; } // a round window to what is above, and all around it the water mirrors itself
  else { vec3 r=reflect(-V,n); r.y=abs(r.y)+.015; a=.03+.97*pow(1.-c,5.); col=around(p,normalize(r)); a=clamp(a*1.06,0.,.97); }
  gl_FragColor=vec4(finish(col,vP),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
  return; }
#endif
 float c=max(dot(n,V),0.), F=.03+.97*pow(1.-c,5.); vec3 R=reflect(-V,n), W=waterCol(p); float spark=pow(clamp(1.-length(fract(R.xz*3.1+.5)-.5)*2.2,0.,1.),9.);
 vec3 sky=W*(.55+1.5*smoothstep(0.,.8,R.y))+vec3(.55,.75,.8)*spark*.35; vec3 col=mix(W*.35,sky,F); float a=uUnder>.5?mix(.35,.96,smoothstep(.72,.55,c)):clamp(.16+F*1.1,0.,.92); if(uUnder>.5) col=W*(1.0+1.5*web(q*1.3,uT*1.2)*web(q*.8+5.,uT*.9+1.)+.5*smoothstep(.55,.9,c)); gl_FragColor=vec4(finish(col,vP),a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
/** Lava: black crust that drifts and breaks open. */
export const lava = () => new T.ShaderMaterial({ uniforms: look, vertexShader: FLAT, fragmentShader: `${COMMON}
varying vec3 vP; void main(){ vec3 p=vP-vec3(0.,uBase,0.); vec2 q=p.xz, d=vec2(.021,.013)*uT; vec4 w=textureLod(uTex,vec3(q*.045+d*.4,12.),2.); vec2 b=(w.ba-.5)*.16; float a=texture(uTex,vec3(q*.13+b+d,12.)).r, c=texture(uTex,vec3(q*.31-b*1.6-d*1.7,14.)).r, s=textureLod(uTex,vec3(q*.03-d*.3,12.),3.).r;
 float heat=smoothstep(.62,.18,a*.72+c*.28)+.55*smoothstep(.52,.36,s); heat*=.85+.15*sin(uT*1.3+q.x*.4+q.y*.3); vec3 col=mix(vec3(.035,.012,.008),vec3(1.9,.23,.015),smoothstep(.12,.65,heat)); col=mix(col,vec3(4.6,1.7,.22),smoothstep(.62,1.25,heat)); gl_FragColor=vec4(finish(col,vP),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
/** Falling water or falling lava on a curved sheet: uv.x across, uv.y metres down. */
/** blue: the falls of the Rift, where everything around them is blue. */
export const falling = (hot, blue) => new T.ShaderMaterial({ uniforms: look, transparent: !hot, depthWrite: !!hot, side: T.DoubleSide, vertexShader: 'varying vec3 vP; varying vec2 vU; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `${COMMON}
varying vec3 vP; varying vec2 vU; void main(){ float v=vU.y; ${hot ? `float a=texture(uTex,vec3(vU.x*.55,v*.06-uT*.05,12.)).r, b=texture(uTex,vec3(vU.x*1.3+.3,v*.11-uT*.09,14.)).r, e=abs(vU.x*2.-1.), h=smoothstep(.70,.24,a*.6+b*.4)*(1.-.55*e*e); if(e>1.02-.55*a-.18*b*min(1.,v*.12)) discard; vec3 col=mix(vec3(.30,.022,.004),vec3(1.9,.26,.02),smoothstep(.05,.45,h)); col=mix(col,vec3(4.4,1.45,.18),smoothstep(.45,.95,h)); gl_FragColor=vec4(finish(col,vP),1.);`
  : `float s=sqrt(v+.3), a=texture(uTex,vec3(vU.x*.8,s*.55-uT*.62,12.)).r, b=texture(uTex,vec3(vU.x*2.1+.4,s*.8-uT*.93,12.)).r, e=smoothstep(0.,.16,vU.x)*smoothstep(1.,.84,vU.x), k=smoothstep(${blue ? '.42,.80' : '.36,.74'},a*.6+b*.4+.10); gl_FragColor=vec4(finish(mix(${blue ? 'vec3(.015,.15,.34),vec3(.21,.68,1.28)' : 'vec3(.062,.26,.31),vec3(.465,.651,.682)'},k),vP),e*${blue ? '(.10+.66*k)' : '(.16+.74*k)'});`}
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
