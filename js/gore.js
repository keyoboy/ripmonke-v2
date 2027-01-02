// How raw insides and wounded fur look. Every surface inside an ape knows what it is made of and how
// deep under the skin it lies (see meat.js). The graphics chip paints fibres, fat, veins, marrow and
// old blood from that and one small block of noise, so a cut face always matches what was cut.
import * as T from '../vendor/three.module.js';
import { COLORS, FLESHY, ROBOT } from './ape.js';
import { tissueTexture, organTexture } from './tissue.js';
import { MADE } from './meat.js';
import { cheese, CHEDDAR } from './cheese.js';
import { plain, plainFur, RAW } from './meanwhile.js';

export const MAXW = 17;
const uT = { value: 0 }, uN = { value: null }, NAMES = Object.entries(MADE).map(([k, v]) => `#define M_${k.toUpperCase()} ${v}`).join('\n');
/** Blood runs, dries and drips with this clock. */
export const goreClock = uT, bleedOn = dt => { uT.value += dt; };

/** One tile of noise: red = soft clouds, green = distance to the edge of a cell, blue = which cell, alpha = fine grain. */
export function noise() {
  if (uN.value) return uN; const n = 48, d = new Uint8Array(n ** 3 * 4); let s = 20260712; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const smooth = t => t * t * (3 - 2 * t), grid = k => {
    const g = Float32Array.from({ length: k ** 3 }, rnd), ax = Array.from({ length: n }, (_, i) => { const x = (i + .5) / n * k, f = Math.floor(x); return [f % k, (f + 1) % k, smooth(x - f)]; });
    return (x, y, z) => { const [a, b, u] = ax[x], [c, e, v] = ax[y], [f, h, w] = ax[z], q = (i, j, l) => g[(l * k + j) * k + i], m = (p, r, t) => p + (r - p) * t; return m(m(m(q(a, c, f), q(b, c, f), u), m(q(a, e, f), q(b, e, f), u), v), m(m(q(a, c, h), q(b, c, h), u), m(q(a, e, h), q(b, e, h), u), v), w); };
  };
  const g1 = grid(4), g2 = grid(8), g3 = grid(16), g4 = grid(24), C = 7, pt = Float32Array.from({ length: C ** 3 * 4 }, rnd), byte = x => Math.max(0, Math.min(255, Math.round(x * 255)));
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    const px = (x + .5) / n * C, py = (y + .5) / n * C, pz = (z + .5) / n * C, i = Math.floor(px), j = Math.floor(py), k = Math.floor(pz); let a = 9, b = 9, id = 0;
    for (let c = k - 1; c <= k + 1; c++) for (let e = j - 1; e <= j + 1; e++) for (let f = i - 1; f <= i + 1; f++) { const q = ((((c + C) % C) * C + (e + C) % C) * C + (f + C) % C) * 4, dx = f + pt[q] - px, dy = e + pt[q + 1] - py, dz = c + pt[q + 2] - pz, r = dx * dx + dy * dy + dz * dz; if (r < a) { b = a; a = r; id = pt[q + 3]; } else if (r < b) b = r; }
    d[o] = byte(((g1(x, y, z) * .5 + g2(x, y, z) * .32 + g3(x, y, z) * .18) - .5) * 2.1 + .5); d[o + 1] = byte((Math.sqrt(b) - Math.sqrt(a)) * 1.25); d[o + 2] = byte(id); d[o + 3] = byte(((g3(x, y, z) * .45 + g4(x, y, z) * .55) - .5) * 1.9 + .5);
  }
  const t = new T.Data3DTexture(d, n, n, n); t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = T.LinearMipmapNearestFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; uN.value = t; return uN;
}

// little bumps, so wet things glisten instead of looking like plastic. `high` is in metres
export const BUMP = `
 vec3 calm = normal; { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), near = clamp(1.35 - max(length(sx), length(sy))/.0014, 0., 1.); // far away they would only shimmer
   normal = normalize(abs(det)*normal - sign(det)*near*(dFdx(high)*r1 + dFdy(high)*r2)); }`;
// what a wet surface mirrors: patches of bright sky between dark leaves or walls, and the sun
export const SHINE = (sun, out, much = '.22') => `
 #if NUM_HEMI_LIGHTS > 0
 { vec3 e = normalize(vViewPosition), m = normalize(calm*.7 + normal*.3), up = inverseTransformDirection(reflect(-e, m), viewMatrix); float fr = .05 + .45*pow(1. - min(abs(dot(e, m)) + .04, 1.), 4.);
   ${out} += hemisphereLights[0].skyColor*(smoothstep(-.25, .8, up.y)*fr*wet*${much}*smoothstep(.36, .80, textureLod(uN, up*.62 + .13, 1.).r + .10*up.y)); }
 #endif
 ${sun ? `#if NUM_DIR_LIGHTS > 0
 { vec3 h = normalize(directionalLights[0].direction + normalize(vViewPosition)); ${out} += directionalLights[0].color*(pow(max(dot(normal, h), 0.), 90.)*wet*wet*.10*step(0., dot(normal, directionalLights[0].direction))); }
 #endif` : ''}`;

const INSIDE = `
 int made = int(vS.y + .5);
 float wet = .8, high = 0., glint = .6;
 if (uCheese) {
   // Solid cheese on every internal surface. Keep the molten strands glossy.
   bool stringy = made==M_STRAND || made==M_BUNDLE || made==M_GUT;
   float butter = stringy ? .95 : .2+.5*fract(float(made)*.73);
   diffuseColor.rgb = cheddar(vG,butter,high);
   wet = stringy ? .81 : .34;
 } else {
 vec3 P = vG, c = diffuseColor.rgb; float deep = vS.x, shade = 1., film = 1.;
 vec4 A = texture(uN, P*21.), B = texture(uN, P*7.3 + .37); float blot = B.r*.62 + A.r*.26 + A.a*.12;
 // Three projections in undeformed metres, with mipmaps on both sides of a cut.
 vec3 tissueDir = abs(cross(dFdx(P), dFdy(P)));
 tissueDir /= max(1.e-16, tissueDir.x+tissueDir.y+tissueDir.z);
 vec3 tc = (P + (A.rgb-.5)*.0009)*9.1;
 vec4 micro = texture(uTissue,tc.yz+.23)*tissueDir.x + texture(uTissue,tc.zx+.59)*tissueDir.y + texture(uTissue,tc.xy)*tissueDir.z;
 float arterial = micro.r, venous = micro.g, pore = smoothstep(.18,.89,micro.b), stria=micro.a-.5;
 vec3 local=(P + .0013*(A.rgb-.5))*17.;
 vec4 cell=texture(uOrgan,local.yz)*tissueDir.x+texture(uOrgan,local.zx)*tissueDir.y+texture(uOrgan,local.xy)*tissueDir.z;
 float widthPx = max(length(dFdx(P)),length(dFdy(P)));
 float detail = 1.-smoothstep(.001,.004,widthPx);
 bool skeletal = made==M_BONE || made==M_SKULL || made==M_CROWN || made==M_RIB || made==M_ENAMEL;
 if (skeletal) {
  shade=deep; vec4 F=texture(uN,P*64.);
  float fibre=texture(uTissue,vec2((P.x+.64*P.z)*14.,P.y*6.)+A.rr*.015).a;
  float stain=smoothstep(.38,.79,blot+.12*(F.r-.5));
  float pits=pore*smoothstep(.28,.80,A.r);
  c=mix(vec3(.39,.245,.134),vec3(.93,.785,.57),.28+.32*B.a+.24*F.r+.16*fibre)*(.54+.57*c.r);
  c=mix(c,vec3(.285,.060,.032),stain*.75);
  c=mix(c,vec3(.092,.003,.006),smoothstep(.58,.80,blot+F.a*.10)*.90);
  c*=1.-.55*pits; c*=.86+.21*fibre;
  high=(fibre*.00029+F.a*.00013-pits*.00042)*detail;
  wet=.22+.95*stain; film=.08;
  if(made==M_SKULL || made==M_CROWN) {
   // Interlocking coronal and sagittal sutures. Darken the orbital floors
   // behind the movable eyeballs and the paired nasal openings.
   float seam=min(abs(P.z+.004+.27*abs(P.x)),abs(P.x)+max(0.,P.z-.004));
   float seamMask=(1.-smoothstep(.00038,.00112,abs(seam-.0008+(F.r-.5)*.0024)))*smoothstep(.52,.55,P.y);
   vec2 socket=(vec2(abs(P.x),P.y)-vec2(.035,.5))/vec2(.024,.022);
   float orbit=(1.-smoothstep(.69,1.14,length(socket)+.09*(A.r-.5)))*smoothstep(.016,.04,P.z);
   float nose=1.-smoothstep(.6,1.,length(vec2((abs(P.x)-.006)/.006,(P.y-.463)/.011)));
   float cavity=max(orbit,nose*smoothstep(.054,.075,P.z));
   c=mix(c,vec3(.023,.004,.002),max(cavity*.97,seamMask*.72));
   high-=.00094*seamMask+.004*cavity; wet+=.25*cavity;
  }
  if(made==M_RIB) {
   float joint=smoothstep(.007,.014,abs(P.x))*(1.-smoothstep(.022,.036,abs(P.x)+.004*A.a));
   c=mix(c,vec3(.58,.416,.28)*(.65+.45*F.a),joint*.76);
   c=mix(c,vec3(.24,.012,.016),max(arterial,venous)*.56); wet+=joint*.52;
  }
  if(made==M_ENAMEL || made==M_SKULL) {
   float teeth=smoothstep(.061,.077,P.z)*(1.-smoothstep(.006,.013,abs(P.y-.418)));
   c=mix(c,vec3(.86,.75,.55)*(.66+.39*B.a),teeth*.86); wet+=teeth*.55;
  }
 } else if(made==M_VESSEL) {
  c*=vec3(.91,.54,.52)*(.68+.5*A.a); high=.00024*A.a; wet=1.5; film=.16;
 } else if (made == M_MUSCLE || made == M_WALL || made == M_HEART || made == M_TONGUE) {
  shade = deep; vec3 ax = made != M_MUSCLE ? vec3(.8,.6,0.) : abs(P.x) < .145 ? vec3(0.,1.,0.) : P.y > .075 ? vec3(sign(P.x)*.591,-.750,-.296) : vec3(sign(P.x)*-.080,-.765,.638);
  vec4 F = texture(uN, (P - ax*dot(P, ax)*.92)*(made == M_WALL ? 30. : 46.));
  float fibre=texture(uTissue,vec2(dot(P,vec3(ax.y,-ax.x,.72))*12.+F.r*.021,dot(P,ax)*9.)).a;
  vec3 meat=mix(vec3(.072,.0009,.005),vec3(.385,.024,.017),.38*F.b+.32*fibre+.3*A.r);
  meat=mix(meat,vec3(.63,.31,.21),.43*(1.-smoothstep(.006,.081,F.g))*(.24+.76*A.a));
  if(made==M_WALL) meat=mix(meat*.83,vec3(.44,.15,.115),smoothstep(.63,.88,B.r)*.68);
  if(made==M_HEART) {
   float fat=smoothstep(.56,.84,.66*B.r+.34*A.a+.22*max(arterial,venous));
   meat=mix(meat*vec3(.93,.54,.94),vec3(.77,.42,.135)*(.55+.42*A.g),fat*.83);
  }
  if(made==M_TONGUE)meat=c*vec3(.78,.46,.54)*(.63+.55*F.a+.24*pore);
  c=meat; high=F.g*.00051+fibre*.00047+F.r*.00043; wet=1.16;
  if(made==M_HEART) {
   float groove=1.-smoothstep(.0005,.0028,abs(P.x-.015+.17*(P.y-.235)+.001*A.a));
   c*=(.74+.52*cell.a)*(1.-.3*groove);
   high+=detail*(.00037*cell.a-.00082*groove);
  }
 } else if (made == M_GUT || made == M_BRAIN || made == M_LUNG || made == M_ORGAN || made==M_LIVER || made==M_KIDNEY) {
  shade=deep; vec4 F=texture(uN,P*45.);
  if (made==M_GUT) {
   c=mix(vec3(.26,.036,.025),vec3(.73,.34,.24),.42*A.r+.58*B.r)*(.82+.24*F.a);
   c=mix(c,vec3(.68,.44,.23),.51*smoothstep(.64,.87,F.b*.44+B.r*.56));
   high=A.r*.0008+stria*.0003;wet=1.36;
  } else if (made==M_BRAIN) {
   vec4 fold=texture(uN,P*vec3(10.,8.,7.)+(A.rrr-.5)*.099);
   float cleft=1.-smoothstep(.016,.19,fold.g);
   cleft=max(cleft,(1.-smoothstep(.0007,.0036,abs(P.x+.001*(A.r-.5))))*smoothstep(.53,.565,P.y));
   c=mix(vec3(.72,.412,.327)*(.74+.28*B.a),vec3(.185,.031,.034),cleft);
   high=.0011*fold.r-.00215*cleft;wet=1.15-.46*cleft;
  } else if (made==M_LUNG) {
   float septum=max(cell.r,1.-smoothstep(.008,.119,A.g));
   float fissure=abs(P.y-.238-.43*P.z+.33*(abs(P.x)-.055)+.002*B.r);
   if(P.x<0.) fissure=min(fissure,abs(P.y-.261+.16*P.z-.001*A.r));
   float fold=1.-smoothstep(.0005,.0031,fissure);
   c=mix(vec3(.194,.03,.036),vec3(.685,.29,.22),B.r*.46+A.b*.22+F.r*.32);
   c=mix(c,vec3(.19,.044,.052),septum*.62);c*=1.-.36*pore;
   c*=(.72+.54*cell.g)*(1.-.59*fold);
   high=A.g*.00054-septum*.00023-pore*.00024-fold*.0017; wet=.92;
  } else {
   c=mix(vec3(.06,.005,.008),made==M_KIDNEY?vec3(.39,.05,.044):vec3(.28,.043,.024),B.r*.61+.27*A.r+.12*F.a);
   c*=(.88+.16*smoothstep(.015,.1,F.g))*(.72+.53*cell.g-.24*cell.r);
   high=.00062*B.r+.00024*A.r+.00019*F.g;wet=1.59;
  }
 } else if (made == M_EYE) {
  float white=smoothstep(.37,.74,min(c.g,c.b));
  c=mix(c,c*vec3(1.,.88,.82),white); c=mix(c,vec3(.43,.012,.018),white*arterial);
  shade=max(deep,.63);wet=1.95;film=0.;
 } else if (made == M_TORN || made == M_LIMB || made == M_BELLY || made == M_HEAD) {
  bool torn = made == M_TORN; vec4 F = texture(uN, P*44. + .11), G = texture(uN, P*8.6 + .71); float d = deep + (A.r-.5)*(torn ? .0060 : .0016) + (B.r-.5)*(torn ? .0085 : .0030);
  vec3 meat = mix(vec3(.46,.020,.020), vec3(.17,.003,.006), G.b*.55 + F.b*.45) * (.74 + .42*F.a);   // every bundle has its own red
  meat = mix(vec3(.60,.22,.18), meat, smoothstep(.0,.09,F.g)*.35 + .65);                        // hair-thin skins around the bundles
  meat = mix(vec3(.72,.42,.32), meat, smoothstep(.015,.055,G.g + (A.a-.5)*.03));                // and thick ones around whole muscles
  meat = mix(meat, vec3(.09,.001,.003), smoothstep(.50,.85,B.r)*(torn ? .8 : .3));
  float thick = torn ? .0046 + .0045*(B.b-.5) : .0062 + .003*(G.b-.5); vec3 fat = mix(vec3(.78,.44,.17), vec3(.88,.62,.36), F.b)*(.62 + .42*smoothstep(0.,.28,F.g)); fat = mix(fat, vec3(.42,.020,.018), smoothstep(torn ? .30 : .55, torn ? .62 : .95, blot + (F.r-.5)*.3)*.9);
  c = mix(vec3(.10,.012,.010), vec3(.62,.24,.19), smoothstep(.0003,.0009,d));                   // hide
  c = mix(c, fat, smoothstep(.0016,.0023,d)); c = mix(c, vec3(.74,.44,.38), smoothstep(thick - .0006,thick,d)); c = mix(c, meat, smoothstep(thick + .0004,thick + .0012,d));
  high = F.g*.0004 + smoothstep(0.,.16,G.g)*.0012 + A.r*.0008 + B.r*.0030; wet = 1.15; film = torn ? 1.2 : .7;
  if (made == M_BELLY) { float hollow = smoothstep(.0205,.0245,d); c = mix(c, vec3(.70,.40,.34), smoothstep(.0185,.0195,d)*(1.-hollow)*.8); c = mix(c, mix(vec3(.16,.006,.009), vec3(.03,.001,.002), B.r), hollow); wet += hollow*.4; }
  if (made == M_HEAD) c = mix(c, c*.45, smoothstep(.02,.06,d));
 } else if (made == M_MARROW) {
  vec4 F = texture(uN, P*80.); c = c*vec3(1.05,.93,.78)*(.80 + .3*F.a); vec3 core = mix(vec3(.34,.010,.012), vec3(.56,.22,.13), F.b*.6); core *= .45 + .65*smoothstep(.02,.26,F.g); c = mix(c, core, smoothstep(.0013,.0021,deep)); high = F.g*.0006; wet = .9; film = .5;
 } else if (made == M_SLAB) {
  vec4 F = texture(uN, P*40.); c = c*vec3(.86,.56,.52)*(.60 + .55*A.r + .2*F.a); c = mix(c*.45, c, smoothstep(.0004,.0010,deep)); float on = step(.90,F.b), pipe = smoothstep(.60,.72,F.g)*on; c = mix(c, vec3(.74,.42,.38), smoothstep(.44,.58,F.g)*on*.8); c = mix(c, vec3(.03,.001,.001), pipe); high = A.r*.0009 - pipe*.001; wet = 1.2; film = .8;
 } else if (made == M_TUBE) {
  float hole = step(.5, deep); c = mix(c*vec3(1.02,.62,.56)*(.75 + .4*A.a), mix(vec3(.05,.010,.004), vec3(.16,.066,.018), A.r), hole); wet = 1.3; film = .6; high = A.a*.0005;
 } else if (made == M_STRAND) {
  vec4 F = texture(uN, P*88.); c = c*(.50 + .8*F.a)*mix(vec3(1.), vec3(.62,.08,.07), smoothstep(.35,.7,A.r)*.75); high = F.r*.0005 + A.r*.0022 + B.a*.002; wet = .55 + .5*F.a; film = .9;
 } else if (made == M_SCRAP) { // torn or cut metal: a steel shell around a bunch of cables
  vec4 F = texture(uN, P*30. + .21); float d = deep + (A.r-.5)*.0014, id = F.b; vec3 hose = id < .17 ? vec3(.36,.016,.012) : id < .32 ? vec3(.02,.06,.30) : id < .46 ? vec3(.50,.32,.02) : id < .56 ? vec3(.16,.17,.16) : vec3(.022,.020,.022);
  c = mix(vec3(.006,.005,.005), hose*(.6 + .8*F.a), smoothstep(.03,.11,F.g)); c = mix(c, vec3(.60,.25,.08)*(.55 + .9*A.a), smoothstep(.33,.40,F.g)); // copper in the middle of every cable
  c = mix(vec3(.24,.27,.26)*(.45 + .8*A.a), c, smoothstep(.0030,.0042,d)); high = smoothstep(0.,.3,F.g)*.0022; wet = .5; film = 0.;
 } else if (made == M_WIRE) { c = c*(.55 + .6*A.a); wet = .5; film = 0.;
 } else { wet = .2; film = 0.; }
 if ((made>=M_WALL && made<=M_TONGUE && made!=M_BONE && made!=M_EYE) || made==M_LIVER || made==M_KIDNEY) {
  float vessels=max(arterial,venous);
  c=mix(c,vec3(.093,.008,.024),venous*.81);
  c=mix(c,vec3(.32,.004,.008),arterial*.74);
  high+=(.00095*vessels+.00023*stria)*detail;wet+=vessels*.28;
 } else if (made>=M_TORN && made<=M_SLAB) {
  c*=1.+.42*stria;high+=stria*.00061;
  if(made==M_MARROW) {
   float marrow=smoothstep(.00062,.0016,deep);
   float lattice=smoothstep(.13,.73,cell.b);
   vec3 core=mix(vec3(.14,.002,.006),vec3(.52,.061,.028),cell.g);
   core=mix(core,vec3(.82,.54,.28),lattice*.86);
   c=mix(c,core*(1.-.57*pore),marrow);
   high+=marrow*(lattice*.00094-pore*.00081); wet=.47+marrow*.74;
  }
 }
 { float b = smoothstep(.56,.80,blot)*film; c = mix(c, vec3(.17,.001,.004), min(b*.66, .9)); wet = (wet + b*.7)*shade; }
 high *= .63; diffuseColor.rgb = c*shade*(shade*.5 + .5);
 glint = .28 + .87*A.r + .31*micro.a;
 }`;

/** Where a point is on a straight hand: `rest` has it for the hands of players, whose fingers bend. Everything else goes without, and then a graphics card reads zeros, or what somebody left there. */
const UNBENT = '(dot(rest, rest) > .001 && dot(rest, rest) < 1.5 ? rest : position)';
/** For everything under the skin. rest: the mesh moves its points itself and says in `rest` where they belong. */
export function goreMaterial({ rest = false, crowd = false, seeds = false } = {}) {
  const m = new T.MeshPhongMaterial({ vertexColors: true, shininess: 58, specular: 0x5c4440, side: T.DoubleSide }), bent = !rest && !crowd; noise(); if (!crowd) m.meanwhile = plain(RAW); // seeds: skin that tears open where `hole` says so
  m.onBeforeCompile = s => {
    s.uniforms.uCheese = cheese; s.uniforms.uN = uN; s.uniforms.uT = uT; s.uniforms.uTissue = { value: tissueTexture() }; s.uniforms.uOrgan = { value: organTexture() };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${NAMES}\nvarying vec3 vG; varying vec2 vS; uniform float uT; ${rest || bent ? 'attribute vec3 rest;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vG = ${rest ? 'rest' : crowd ? 'position + float(gl_InstanceID)*vec3(.371,.173,.733)' : UNBENT}; vS = uv;`)
      // loose strips hang down in the world however the piece is turned, and sway a little
      .replace('#include <project_vertex>', `#include <project_vertex>${rest || crowd ? '' : `\n if (int(uv.y + .5) == M_STRAND || int(uv.y + .5) == M_WIRE) { mvPosition.xyz += (viewMatrix*vec4(sin(uT*2.7 + position.x*90.)*uv.x*.16, -uv.x, cos(uT*2.3 + position.z*90.)*uv.x*.16, 0.)).xyz; gl_Position = projectionMatrix*mvPosition; }`}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NAMES}\nvarying vec3 vG; varying vec2 vS; uniform sampler3D uN; uniform sampler2D uTissue, uOrgan;\n${CHEDDAR}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${INSIDE}${seeds ? '\n if (texture(uN, vG*vec3(24.,11.,24.)).r < vHole) discard;' : ''}`).replace('#include <specularmap_fragment>', 'float specularStrength = wet*glint;')
      .replace('#include <normal_fragment_maps>', BUMP).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${SHINE(false, 'reflectedLight.indirectSpecular', '.38')}`);
    if (seeds) { s.vertexShader = s.vertexShader.replace('varying vec3 vG;', 'varying vec3 vG; varying float vHole; attribute float hole;').replace('vS = uv;', 'vS = uv; vHole = hole;'); s.fragmentShader = s.fragmentShader.replace('varying vec3 vG;', 'varying vec3 vG; varying float vHole;'); }
  };
  m.customProgramCacheKey = () => `gore2${+rest}${+crowd}${+seeds}`; return m;
}

/** Blood on something that is not flesh, like a blade. Set the value it returns: 0 is clean, 1 is covered. */
export function bloodied(m) {
  const amount = { value: 0 }; noise();
  m.onBeforeCompile = s => {
    s.uniforms.uCheese = cheese; s.uniforms.uN = uN; s.uniforms.stain = amount; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; uniform float stain; uniform sampler3D uN; uniform bool uCheese;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n vec4 q = texture(uN, vG*vec3(12.,7.,3.4)); float cover = smoothstep(.02, .10, stain*.95 - q.r*.75 - q.a*.25 + .12*step(.001, stain)); diffuseColor.rgb = mix(diffuseColor.rgb, uCheese ? vec3(1.,.51,.016)*(.86+.26*q.r) : mix(vec3(.30,.002,.006), vec3(.07,.0005,.002), q.r), cover);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= 1. - cover;');
  }; m.customProgramCacheKey = () => 'bloodied'; return amount;
}

// What covers the other bodies (see models.js). The second picture coordinate says what a point is made of; the ape's own skin stays below 2.
const COAT = ['', `
 { float made = floor(vMade.x + .5);
   if (made < 2.) {
     // Amethyst's dark purple fibres and lighter muzzle share one atlas.
     vec3 a = diffuseColor.rgb;
     float fur = smoothstep(.10,.88,(a.b - a.g) / max(.01, a.b));
     float shade = smoothstep(-.255,.285, vRest.y);
     vec3 cherry = mix(vec3(.215,.016,.074),vec3(.97,.051,.098),shade) * a.b * 1.24;
     vec3 peach = a * vec3(1.10,.69,.61);
     if (vMapUv.x < .75 || vMapUv.y > .375) {
       diffuseColor.rgb = mix(peach, cherry, fur);
       if (vRest.z > .084 && vRest.y > .42 && vRest.y < .48) {
         vec2 q = vec2(abs(vRest.x), vRest.y);
         float freckles = min(length(q-vec2(.049,.444))/.0038,
            min(length(q-vec2(.060,.450))/.0031, length(q-vec2(.055,.435))/.0025));
         diffuseColor.rgb *= mix(vec3(.67,.27,.35),vec3(1.),smoothstep(.64,1.45,freckles));
       }
     }
   } else if (made == 5.) {
     // The lid moves over this pattern. Draw the iris in metres so a blink
     // never stretches the pupil, or leaves an amber glow through the lid.
     vec2 p = (vMade.yz - vec2(0.,.498)) / .036;
     float r = length(p), edge = length(p * vec2(.59,1.125));
     vec3 wine = vec3(.038,.006,.025);
     vec3 white = mix(vec3(.99,.73,.43), vec3(.6,.16,.09), smoothstep(.70,1.,edge));
     vec3 amber = mix(vec3(1.,.76,.08), vec3(.93,.13,.006), smoothstep(-.78,.75,p.y));
     amber *= 1. - .64*smoothstep(.81,.98,r);
     vec3 iris = mix(amber, wine, smoothstep(.91,.98,r));
     vec3 c = mix(iris, white, smoothstep(1.03,1.07,r));
     c = mix(vec3(.009,.002,.019), c, smoothstep(.92,1.,length(p*vec2(2.32,1.35))));
     c = mix(c, wine,.55*smoothstep(.45,.92,p.y));
     c = mix(c, vec3(1.), 1. - smoothstep(.145,.17,length(p-vec2(-.3,.41))));
     c += vec3(.87,.60,.42)*(1. - smoothstep(.065,.087,length(p-vec2(.34,-.39))));
     diffuseColor.rgb = c * .58;
     glow = c * .57;
   } else {
     diffuseColor.rgb = pow(vMade.yzw, vec3(2.2)); // 3 ivory, 4 eyelid
     slick = made == 3. ? .12 : .04;
   }
 }`, `
 { float made = floor(vMade.x + .5);
   hard = made > 2.;
   if (!hard) {
     // Graphite and silver on the Amethyst fur. Leave the eyes, mouth and
     // nostrils in the atlas palette alone.
     if (vMapUv.x < .75 || vMapUv.y > .375) {
       vec3 a = diffuseColor.rgb;
       float fur = smoothstep(.10,.88,(a.b - a.g) / max(.01, a.b));
       vec3 ash = mix(vec3(.044,.048,.09),vec3(.21,.234,.31),smoothstep(-.29,.50,vRest.y));
       diffuseColor.rgb = mix(a * vec3(.86,.90,.93), ash * a.b * 1.20, fur);
     }
   } else if (made == 8.) {
     // Red glass lens, with two shutter blades driven by the same blink as
     // the natural eye. Its centre and radius come from tools/robot_eye.py.
     vec2 p = (vRest.xy - vec2(.040,.487))/.021;
     float r = length(p);
     float ring = 1. - smoothstep(.032,.086,abs(r-.65));
     vec3 ruby = mix(vec3(.12,.001,.014),vec3(.93,.01,.025),1. - smoothstep(-.8,.82,p.y));
     ruby = mix(ruby, vec3(.022,.003,.023),smoothstep(.68,1.,r));
     ruby += ring*vec3(.96,.044,.018);
     ruby = mix(vec3(.028,.001,.013),ruby,smoothstep(.37,.44,r));
     ruby += vec3(1.8,.075,.055)*(1. - smoothstep(.14,.28,r));
     float shutter = abs(p.y) - (1.05 - 1.08*vMade.w);
     vec3 blind = mix(vec3(.044,.048,.083),vec3(.18,.21,.29),abs(p.y));
     blind *= .23 + .77*smoothstep(.01,.09,abs(p.y));
     vec3 glass = mix(ruby, blind, smoothstep(-.02,.02,shutter));
     glass += vec3(1.,.76,.68)*(1. - smoothstep(.119,.16,length(p-vec2(-.32,.39))));
     glass += vec3(.94,.24,.20)*(1. - smoothstep(.04,.09,length(p-vec2(.43,-.31))));
     diffuseColor.rgb = glass*.41;
     glow = glass*mix(.70,.075,smoothstep(-.02,.02,shutter));
     sheen = vec3(.09,.05,.08);
   } else {
     // Brushed graphite, brass, blued steel, copper and the warm arc lamps.
     vec3 metal = made == 3. ? vec3(.032,.029,.048) : made == 4. ? vec3(.91,.535,.18)
                : made == 5. ? vec3(.112,.151,.243) : vec3(.62,.17,.043);
     float sky = .17 + .83*vMade.y;
     float grain = texture(uN, vRest * vec3(6.,34.,6.)).r;
     vec3 c = metal * sky * (.91 + .18*grain);
     sheen = c * .88;
     diffuseColor.rgb = c * .73;
     glow = vec3(.99,.23,.023)*vMade.z*(.12+c)*2.6;
     if (made == 7.) {
       diffuseColor.rgb = vec3(.45,.096,.006);
       // Bright centres inside the hub lamps and a warmer amber perimeter.
       float hub = min(distance(vRest, vec3(-.1933,.3099,.0814)) / .019,
                       distance(vRest, vec3(-.3693,.0805,-.036)) / .013);
       hub = min(hub, distance(vec3(abs(vRest.x),vRest.yz), vec3(.3072,-.2383,.2136)) / .011);
       glow = mix(vec3(2.3,1.48,.64), vec3(1.4,.20,.012), smoothstep(.48,1.,hub));
       sheen = vec3(0.);
     }
   }
   if (hard && !gl_FrontFacing) { diffuseColor.rgb = vec3(.027,.024,.04); sheen *= .1; glow *= .08; }
 }`, '', ''];
// light on bare metal: the sky above, the dark ground below and the sun
const METAL = `
 if (hard) { vec3 e = normalize(vViewPosition), u = inverseTransformDirection(reflect(-e, normal), viewMatrix), s = sheen*(1. - min(1., wet)); float fr = .5 + .5*pow(1. - min(abs(dot(e, normal)), 1.), 3.);
 #if NUM_HEMI_LIGHTS > 0
  float strip = 1. - smoothstep(.03,.26,abs(u.y-.42));
  float rimLight = smoothstep(.29,.97,fr);
  totalEmissiveRadiance += s*hemisphereLights[0].skyColor*(.1 + .27*smoothstep(-.42,.52,u.y) + .53*strip + .42*rimLight);
 #endif
 #if NUM_DIR_LIGHTS > 0
  totalEmissiveRadiance += s*directionalLights[0].color*pow(max(dot(normal, normalize(directionalLights[0].direction + e)), 0.), 38.)*.45;
 #endif
 }`;

/** Fur that shows bruises, blood and split skin around wound points, and raw flesh when seen from inside. shape: see SHAPES in ape.js. */
export function furMaterial(map, wounds, color = 0, shape = 0) {
  const m = new T.MeshLambertMaterial({ map: map ?? null, side: T.DoubleSide }); noise(); const coat = COAT[shape] ?? ''; m.meanwhile = plainFur(map, color, shape);
  const w = Array.from({ length: MAXW }, () => new T.Vector4(0, -99, 0, 0)), ways = Array.from({ length: MAXW }, () => new T.Vector4(0, 1, 0, 0)), n = { value: 0 }, soak = { value: new T.Vector4(0, -99, 0, 0) }, raw = { value: new T.Vector4(0, 0, 0, 0) };
  const dye = new T.Vector4(0, 0, 0, 0); if (COLORS[color]) { const c = new T.Color(COLORS[color]); dye.set(c.r, c.g, c.b, 1); }
  Object.assign(m.userData, { w, ways, n, soak, raw }); // ways: which way the skin splits, and when it happened setWounds(m, wounds);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uCheese:cheese, wounds: { value: w }, ways: { value: ways }, many: n, soak, raw, dye: { value: dye }, uN, uT });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uT; attribute vec4 color; attribute vec3 rest;' + (coat && 'varying vec4 vMade;')).replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = ${UNBENT};` + (coat && 'vMade = vec4(uv.y, color.rgb);')) // rags of skin hang down, see meat.js
      .replace('#include <project_vertex>', '#include <project_vertex>\n if (color.a < .999) { float sag = (1. - color.a)*.06375; mvPosition.xyz += (viewMatrix*vec4(sin(uT*2.1 + position.x*50.)*sag*.14, -sag, cos(uT*1.8 + position.z*50.)*sag*.14, 0.)).xyz; gl_Position = projectionMatrix*mvPosition; }');
    if (shape === FLESHY) s.vertexShader = s.vertexShader.replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\n if (uv.y == 5.) vMade.yz = transformed.xy;');
    if (shape === ROBOT) s.vertexShader = s.vertexShader.replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
#ifdef USE_MORPHTARGETS
 if (uv.y == 8.) vMade.w = morphTargetInfluences[0]; // Amethyst's first target is blink
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${CHEDDAR}
varying vec3 vRest; uniform vec4 wounds[${MAXW}], ways[${MAXW}]; uniform int many; uniform vec4 soak, raw, dye; uniform float uT; uniform sampler3D uN;${coat && ' varying vec4 vMade;'}
// how far this spot is from wound i, and how big that is. What a bullet bored counts from the line it took. Its true width is in t.x, 0 elsewhere
vec4 spot(int i, out float bore) { vec4 w = wounds[i]; vec3 e = vRest - w.xyz; bore = 0.; if (w.w < 5.) return vec4(e, w.w); vec3 n = ways[i].xyz; float L = length(n), t = dot(e, n)/L; if (t < -.03 || t > L + .03) return vec4(0., 99., 0., .001); bore = (w.w - 10.)*(1. + .7*clamp(t/L, 0., 1.)); return vec4(e - n/L*t, bore*2.7); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
 vec3 glow = vec3(0.), sheen = vec3(0.); float slick = 0.; bool hard = false;${coat}
 { float hi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), lo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); // only the purple fur takes the dye, not the grey face
  // The lower right of Amethyst's atlas contains eye, nose and mouth colours.
  float furMask = ${shape === 0 ? '1. - step(.75, vMapUv.x) * step(vMapUv.y, .375)' : '1.'};
  diffuseColor.rgb = mix(diffuseColor.rgb, (dye.rgb + .015) * clamp(hi * hi * 2.6 + .12, .2, 1.2), furMask * dye.w * smoothstep(.3, .6, (hi - lo) / max(hi, .001))); }
 float wet = 0., high = 0.; bool hurt = !gl_FrontFacing || many > 0 || soak.w > 0. || raw.y > 0.;
 if (hurt) {
  float px = max(length(dFdx(vRest)), length(dFdy(vRest)))*48.; // noise texels under a pixel, so that it can be read inside branches
  #define N(p, f) textureLod(uN, (p)*float(f), log2(px*float(f)))
  float slim = raw.w < -1.5 ? 1. - 140.*pow(max(vRest.y - .285, 0.), 2.) : raw.w < 0. ? mix(.86, 1., smoothstep(.18, .30, vRest.y)) - 66.*pow(max(vRest.y - .30, 0.), 2.) : 1.; // the chest narrows towards the neck and the hips
  float bore, near = 9.; for (int i = 0; i < many; i++) if (wounds[i].w > 5.) { vec4 e = spot(i, bore); if (bore > 0.) near = min(near, length(e.xyz)/bore + (N(vRest, 30).r - .5)*.55); }
  if (near < 1.) discard; float rim = 1. - smoothstep(1.05, 1.5, near); // not inside the loop: Windows refuses the whole shader then, and every ape loses its skin
  if (hard && !gl_FrontFacing) { } else if (!gl_FrontFacing || (raw.y > 0. && !hard && vRest.y > raw.w && length(vec2(vRest.x, vRest.z - raw.x)/(raw.yz*max(slim, .01))) < 1.)) { // the raw side of the hide: thin red skins and scraps of fat
   vec4 q = N(vRest, 24); diffuseColor.rgb = mix(mix(vec3(.40,.022,.022), vec3(.13,.003,.006), q.r), vec3(.66,.32,.18)*(.6+.5*q.g), smoothstep(.62,.86,q.b*.4+q.r*.6)*.75); wet = .9; high = q.r*.0006;
   if (uCheese) diffuseColor.rgb = cheddar(vRest,.48,high);
  } else {
   bool close = soak.w > 0. && distance(vRest, soak.xyz) < soak.w*1.5; for (int i = 0; i < many; i++) { vec4 e = spot(i, bore); float r = abs(e.w); if (dot(e.xz, e.xz) < r*r*2.6 && e.y < r*1.6 && e.y > -r*5.) close = true; }
   if (close) {
    vec4 q = N(vRest, 13), run = N(vRest*vec3(1., .076, 1.) + .02, 17); float hair = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), nz = q.r*.70 + q.a*.18 + min(hair, 1.)*.12, bl = 0., br = 0., gash = 0., old = 0.; vec3 way = vec3(0.,1.,0.);
    for (int i = 0; i < many; i++) { vec4 w = spot(i, bore); float r = abs(w.w), age = uT - ways[i].w; vec3 dd = w.xyz;
     if (w.w < 0.) { if (!hard) br = max(br, 1. - smoothstep(.2, 1., length(dd)/r + (nz-.5)*.9)); continue; }
     vec3 e = dd; if (e.y < 0.) e.y *= .6; float d = length(e)/r + (nz-.5)*.95, b = 1. - smoothstep(.56, .88, d); if (hard) { br = max(br, b); continue; } // metal burns, it does not bleed
     float down = -dd.y/r, far = .6 + 4.2*clamp(age*.22, 0., 1.); // it runs down, slower and slower
     if (down > 0. && down < far) b = max(b, smoothstep(.60, .70, run.r + .13*(1. - down/far) - .55*max(0., length(dd.xz)/r - .45)));
     if (b > bl) { bl = b; old = age; }
     if (r > .046 && r < .0845 && !hard && bore == 0.) { vec3 along = ways[i].xyz, g = dd - along*dot(dd, along)*.72; float gap = 1. - smoothstep(.03, .36, length(g)/r + (q.r-.5)*.30 + (q.a-.5)*.10); if (gap > gash) { gash = gap; way = along; } } // hard hits split the skin
    }
    if (soak.w > 0.) { float b = 1. - smoothstep(.62, .95, length(vRest - soak.xyz)/soak.w + (nz-.5)*.9); if (b > bl) { bl = b; old = 4.; } }
    if (uCheese) {
      float coat = max(max(bl,br*.76),gash);
      if (coat>0.) {
        float lip;
        vec3 sauce = cheddar(vRest,.23+.5*q.r,lip);
        diffuseColor.rgb = mix(diffuseColor.rgb,sauce,smoothstep(0.,.55,coat));
        high=(.0023+lip*.54)*coat;
        wet=.78*coat;
      }
    } else {
    if (hard) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012,.010,.009)*(.4 + nz), br*.9); sheen *= 1. - .9*br; glow *= 1. - .8*br; } else diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.42,.20,.36) + vec3(.045,0.,.035), br*.85);
    vec3 fresh = mix(vec3(.285,.002,.009), vec3(.047,.0004,.002), nz), dry = mix(vec3(.11,.007,.006), vec3(.04,.003,.003), nz); float d2 = smoothstep(6., 90., old);
    fresh = mix(fresh, dry, d2)*(.45 + .55*smoothstep(.1, .8, bl) + .5*(hair - .3)*(1. - bl));
    diffuseColor.rgb = mix(diffuseColor.rgb, fresh, smoothstep(.0, .55, bl)*.96); wet = bl*bl*(1. - .8*d2)*(.54 + 1.12*q.r); high = bl*(.0011*q.r+.00033*q.a);
    if (gash > .02) { // from the outside in: swollen skin, a pale torn edge with blood over most of it, then fibres going down into the dark
     vec4 f = N(vRest - way*dot(vRest, way)*.82, 54);
     vec3 meat = mix(vec3(.42,.014,.016), vec3(.13,.002,.005), f.r)*(.7 + .5*f.a); meat = mix(vec3(.58,.24,.17), meat, smoothstep(.0,.12,f.g)); meat *= 1. - .88*smoothstep(.40, .92, gash + (f.r-.5)*.25);
     vec3 rim = mix(vec3(.60,.27,.21), vec3(.26,.006,.010), smoothstep(.38, .60, q.r*.55 + f.b*.45)); vec3 cut = mix(rim, meat, smoothstep(.15, .24, gash));
     diffuseColor.rgb = mix(diffuseColor.rgb*(1. - .5*smoothstep(.02,.10,gash)), cut, smoothstep(.08, .13, gash)); wet = max(wet, smoothstep(.08,.3,gash)*1.2)*(1. - .8*smoothstep(.45,.9,gash)); high -= smoothstep(.06,.55,gash)*.0060 - f.r*gash*.0010; }
    }
   }
  }
  if (rim > 0.) { diffuseColor.rgb = mix(diffuseColor.rgb, uCheese ? vec3(1.,.45,.009) : hard ? vec3(.02) : vec3(.10,.002,.004), rim*.9); wet = max(wet, hard ? 0. : rim*.8); }
 }
 wet = max(wet, slick);`).replace('#include <normal_fragment_maps>', BUMP.replace('{', 'if (hurt) {')).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n if (wet > 0.) {${SHINE(true, 'totalEmissiveRadiance')}\n }${shape === 2 ? METAL : ''}${coat && '\n totalEmissiveRadiance += glow*(1. - min(1., max(0., wet - slick)));'}`);
  };
  m.customProgramCacheKey = () => 'fur10-' + shape; return m;
}
/** list: [x, y, z, radius], newest last. A radius below 0 is a bruise. */
export function setWounds(m, list) {
  const { w, ways, n } = m.userData; n.value = Math.min(MAXW, list.length);
  for (let i = 0; i < n.value; i++) { const x = list[list.length - 1 - i]; w[i].set(x[0], x[1], x[2], x[3]); const a = Math.sin(x[0] * 91 + 1), b = Math.cos(x[1] * 77), c = Math.sin(x[2] * 83), l = Math.hypot(a, b, c) || 1; x.born ??= uT.value; if (x[3] > 5) ways[i].set(x[4], x[5], x[6], x.born); else ways[i].set(a / l, b / l, c / l, x.born); }
}
