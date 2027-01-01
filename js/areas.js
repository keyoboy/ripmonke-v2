// Where everything is. The places sit above and below each other so positions stay small; only the one you are in is drawn.
import * as T from '../vendor/three.module.js';
import { C, plank, words, wet, ink } from './theme.js';
import { BASE, LID } from './caveplan.js';
/** The forest is a circle inside a wall of logs. In its middle stands the giant tree where everybody starts. */
export const WOODS = { x: -2, z: -21, r: 46 };
export const AREA = { hub: -40, acid: -110, blackout: 60, hex: 100, monster: -170, lounge: 160, school: 180, parkour: 228, karts: 310, sunbay: 350, copper: 390, neon: 430, caves: BASE }, MODES = ['acid', 'blackout', 'hex', 'monster'];
export const TITLE = { acid: 'FLOOR IS ACID MODE', blackout: 'BLACKOUT', hex: 'HEXAGON FALL', monster: 'BE THE MONSTER', hub: 'GAME MODES', forest: 'GAME MODES', back: 'BACK TO THE FOREST', parkour: 'PARKOUR', karts: 'GO KARTING', sunbay: 'SUNBAY CIRCUIT', copper: 'COPPER CANYON', neon: 'NEON HEIGHTS', l1: 'LEVEL 1', l2: 'LEVEL 2', l3: 'LEVEL 3', square: 'BACK TO THE START' };
/** How high you can fly on each map before you would come out in the one above it. */
export const TOP = { caves: LID - 6, monster: -136, acid: -62, hub: -26, forest: 43, blackout: 75, hex: 134, lounge: 168, school: 199, parkour: 275, karts: 323, sunbay: 364, copper: 404, neon: 462 };
export const areaAt = y => (y < LID ? 'caves' : y < -130 ? 'monster' : y < -56 ? 'acid' : y < -20 ? 'hub' : y < 50 ? 'forest' : y < 80 ? 'blackout' : y < 140 ? 'hex' : y < 172 ? 'lounge' : y < 204 ? 'school' : y < 290 ? 'parkour' : y < 330 ? 'karts' : y < 370 ? 'sunbay' : y < 410 ? 'copper' : 'neon');
/** The same places by name, for the menu and the den. Positions further out than 620 are refused by readPose. The lab, the third level, the saucer and the Rift are parts of the caves. */
export const NAMES = { ...TITLE, forest: 'FOREST', hub: 'GAME MODES ROOM', lounge: 'MODERATOR DEN', school: 'SECRET SCHOOL', caves: 'CAVES', lab: 'LAB', abyss: 'LEVEL 3 OF THE MINE', saucer: 'CRASHED SAUCER', rift: 'NERITE RIFT' };
/** The parts of the caves that have a name, and which spot there you get to: see Caves.spawn. */
export const SPOTS = { lab: 1, abyss: 2, saucer: 3, rift: 4 };
/** Can somebody be sent there? */
export const known = a => a === 'forest' || (typeof a === 'string' && (Object.hasOwn(AREA, a) || Object.hasOwn(SPOTS, a)));
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

/** Collects boxes, quads and tubes into one mesh with colours per corner. */
export class Solid {
  constructor() { this.pos = []; this.col = []; this.idx = []; }
  v(p, c) { this.pos.push(p.x, p.y, p.z); this.col.push(c.r, c.g, c.b); return this.pos.length / 3 - 1; }
  quad(a, b, c, d, col) { const [i, j, k, l] = [a, b, c, d].map(p => this.v(p, col)); this.idx.push(i, j, k, i, k, l); }
  geo(g, p, q, c, s = 1) { const o = this.pos.length / 3, P = g.attributes.position; for (let i = 0; i < P.count; i++) this.v(V().fromBufferAttribute(P, i).multiplyScalar(s).applyQuaternion(q || new T.Quaternion()).add(p), c); const I = g.index; for (let i = 0; i < (I ? I.count : P.count); i++) this.idx.push(o + (I ? I.getX(i) : i)); }
  box(p, h, c, q) { this.geo(new T.BoxGeometry(h[0] * 2, h[1] * 2, h[2] * 2), p, q, c); }
  mesh(mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx); g.computeVertexNormals(); return new T.Mesh(g, mat); }
}
export const flat = (o = {}) => new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...o });

const COLORS = { forest: [0x7d3bff, 0x35d6ff], back: [0x2fae55, 0xd4ff8a], acid: [0x1fae1a, 0xd8ff3a], blackout: [0x12040a, 0xff1f3d], hex: [0xff7a1f, 0xffe45c], monster: [0x3a0406, 0xffc21c], hub: [0x7d3bff, 0x35d6ff], karts: [0xff333a, 0xe4ff54], parkour: [0x0d5c8a, 0x5affc8], l1: [0x2fae55, 0xd4ff8a], l2: [0xb0700a, 0xffe45c], l3: [0x7a0a12, 0xff5a3a], square: [0x7d3bff, 0x35d6ff] };
export const clock = { value: 0 };
export function sign(text, sub, col, w = 2) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(w, w / 4), new T.MeshBasicMaterial({ map: t, transparent: true, fog: false, toneMapped: false })); let was = null;
  m.write = s => { if (s === was) return; was = s; ink(() => { x.clearRect(0, 0, 1024, 256); x.drawImage(plank(), 0, 0); wet(x, text, 512, s ? 90 : 120, s ? 98 : 114, col, { max: 880, glow: 16, back: 14 }); if (s) words(x, s, 512, 198, 50, C.text, { max: 880, edge: '#050201', thick: 8 }); t.needsUpdate = true; }); };
  m.write(sub); return m;
}
/** A stone ring with a swirl in it. Front is +z. `through(p)` says whether a head at p is going through. */
export function portal(parent, kind, at, look, stone = 0x5d6470) {
  const g = new T.Group(); g.position.copy(at); g.lookAt(V(look.x, at.y, look.z)); parent.add(g); const [a, b] = COLORS[kind].map(c => new T.Color(c)), hex = '#' + new T.Color(COLORS[kind][1]).getHexString();
  const swirl = new T.Mesh(new T.CircleGeometry(.84, 40), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uT: clock, a: { value: a }, b: { value: b } }, vertexShader: 'varying vec2 u; void main(){ u=position.xy/.84; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float uT; uniform vec3 a,b; void main(){ float r=length(u), t=atan(u.y,u.x); float s=sin(t*3.+9.*r-uT*3.)*.5+.5, k=sin(t*5.-14.*r+uT*2.)*.5+.5; vec3 c=mix(a,b,s*s*.7+k*.3*r); c=mix(c*.25,c,smoothstep(0.,.7,r)); c+=b*pow(r,9.)*.8; gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }));
  swirl.position.y = 1; g.add(swirl); const s = new Solid(), n = 18; for (let i = 0; i < n; i++) { const t = i / n * 6.2832, k = .8 + ((i * 37) % 11) / 30; s.box(V(Math.cos(t) * .97, 1 + Math.sin(t) * .97, 0), [.13, .175, .13 + (i % 3) * .012], new T.Color(stone).multiplyScalar(k), new T.Quaternion().setFromAxisAngle(V(0, 0, 1), t)); }
  const ring = s.mesh(flat()); g.add(ring); const label = sign(TITLE[kind], '', hex); label.position.set(0, 2.42, .05); g.add(label); g.updateMatrixWorld(true);
  return { g, kind, label, at, ring: s, through(p) { const l = g.worldToLocal(p.clone()); return Math.abs(l.z) < .24 && Math.hypot(l.x, l.y - 1) < .84; } };
}
/** The room with the portals. */
export function buildHub(scene, phys) {
  const g = new T.Group(), O = V(0, AREA.hub, 0), s = new Solid(), W = 5.2, H = 3.6, D = 4.2, c = x => new T.Color(x); scene.add(g);
  for (let i = 0; i < 13; i++) for (let j = 0; j < 11; j++) { const k = .75 + ((i * 7 + j * 13) % 9) / 24; s.box(O.clone().add(V(-W + (i + .5) * .8, -.05, -D + (j + .5) * .764)), [.39, .05, .372], c(0x3f4757).multiplyScalar(k)); }
  const wall = (n, u, d) => { for (let y = 0; y < 6; y++) for (let i = -8; i < 8; i++) { const o = (y % 2) * .35, k = .65 + ((i * 31 + y * 17 + 300) % 13) / 30; const a = (i + .5) * .7 + o; if (Math.abs(a) > d + .3) continue; s.box(O.clone().add(n).add(u.clone().multiplyScalar(a)).add(V(0, y * .6 + .3, 0)), u.x ? [.34, .29, .1] : [.1, .29, .34], c(0x59606f).multiplyScalar(k)); } };
  wall(V(0, 0, -D - .1), V(1, 0, 0), W); wall(V(0, 0, D + .1), V(1, 0, 0), W); wall(V(-W - .1, 0, 0), V(0, 0, 1), D); wall(V(W + .1, 0, 0), V(0, 0, 1), D); s.box(O.clone().add(V(0, H + .1, 0)), [W + .2, .1, D + .2], c(0x262b36));
  for (const x of [-W + .3, W - .3]) for (const z of [-D + .3, D - .3]) s.box(O.clone().add(V(x, H / 2, z)), [.16, H / 2, .16], c(0x747d90)); g.add(s.mesh(flat()));
  for (const [p, h] of [[V(0, -.5, 0), [W + 1, .5, D + 1]], [V(0, H + .5, 0), [W + 1, .5, D + 1]], [V(-W - .5, H / 2, 0), [.5, H, D + 1]], [V(W + .5, H / 2, 0), [.5, H, D + 1]], [V(0, H / 2, -D - .5), [W + 1, H, .5]], [V(0, H / 2, D + .5), [W + 1, H, .5]]]) phys.addBox(O.clone().add(p), h);
  g.add(new T.HemisphereLight(0xdfe6ff, 0x6a6488, 3.4)); const l = new T.DirectionalLight(0xffffff, 1.6); l.position.set(2, 8, 5); l.position.add(O); l.target.position.copy(O); g.add(l, l.target);
  const P = {}; [['acid', -3.95, -2.3], ['blackout', -1.35, -3.5], ['hex', 1.35, -3.5], ['monster', 3.95, -2.3]].forEach(([k, x, z]) => { P[k] = portal(g, k, O.clone().add(V(x, 0, z)), O.clone().add(V(0, 0, 1.2))); }); P.parkour = portal(g, 'parkour', O.clone().add(V(-4.25, 0, 1.1)), O.clone().add(V(0, 0, 1.1))); P.karts = portal(g, 'karts', O.clone().add(V(4.25, 0, 1.1)), O.clone().add(V(0, 0, 1.1))); P.karts.label.write('3 CIRCUITS   /   RACE FRIENDS'); P.back = portal(g, 'back', O.clone().add(V(0, 0, 3.6)), O);
  return { g, portals: P, spawn: () => ({ p: O.clone().add(V((Math.random() - .5) * 1.6, 1, 1.7)), yaw: 0 }), floor: AREA.hub, bg: 0x0a0c12, fog: 0 };
}
