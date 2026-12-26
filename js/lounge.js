// The moderators' den: no portal leads here, only the TELEPORT tab of the mod menu.
import * as T from '../vendor/three.module.js';
import { AREA, NAMES, Solid, areaAt, clock, flat, portal, sign } from './areas.js';
import { Panel, C } from './panel.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), W = 5, D = 4, H = 3.4, UP = V(0, 1, 0);

/** people(): [{ name, y }], everybody in the room and how high up they are, which says where. */
export function buildLounge(scene, phys, people) {
  const g = new T.Group(), O = V(0, AREA.lounge, 0), s = new Solid(), glow = new Solid(), c = x => new T.Color(x), at = (x, y, z) => V(x, y, z).add(O), put = (x, y, z, h, k, q) => s.box(at(x, y, z), h, c(k), q), solid = (x, y, z, h, q) => phys.addBox(at(x, y, z), h, q); scene.add(g);
  const n = (i, j) => ((i * 31 + j * 17 + 400) % 13) / 13;
  // floor boards, brick walls, a beamed ceiling
  for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) s.box(at(-W + (i + .5) * .5, -.05, -D + (j + .5) * 2 + (i % 2 ? .3 : 0) * (j < 3 ? 1 : 0)), [.24, .05, .99], c(0x7a5236).multiplyScalar(.75 + n(i, j) * .5));
  const wall = (x, z, side, len) => { for (let y = 0; y < 10; y++) for (let i = 0; i < len / .5; i++) { const a = -len / 2 + (i + .5) * .5, k = .6 + n(i, y) * .6; put(side ? x : a, .17 + y * .34, side ? a : z, side ? [.1, .158, .237] : [.237, .158, .1], c(0x7d4a48).multiplyScalar(k)); } put(x, H / 2, z, side ? [.05, H / 2, len / 2] : [len / 2, H / 2, .05], 0x120908); };
  wall(0, -D - .1, false, W * 2); wall(0, D + .1, false, W * 2); wall(-W - .1, 0, true, D * 2); wall(W + .1, 0, true, D * 2); put(0, H + .1, 0, [W + .2, .1, D + .2], 0x4a3022);
  for (const [x, y, z, h] of [[0, -.5, 0, [W + 1, .5, D + 1]], [0, H + .5, 0, [W + 1, .5, D + 1]], [-W - .5, H / 2, 0, [.5, H, D + 1]], [W + .5, H / 2, 0, [.5, H, D + 1]], [0, H / 2, -D - .5, [W + 1, H, .5]], [0, H / 2, D + .5, [W + 1, H, .5]]]) solid(x, y, z, h);
  for (const x of [-3, 0, 3]) { put(x, 2.75, 0, [.09, .09, D], 0x6b4526); solid(x, 2.75, 0, [.09, .09, D]); } // to swing from
  for (let i = 0; i < 3; i++) put(0, .006 + i * .004, .1, [2.3 - i * .22, .004, 1.7 - i * .22], [0x5c0d0d, 0xc79a34, 0x741414][i]); // rug
  // two sofas and a table
  for (const e of [-1, 1]) { const x = e * 1.75; put(x, .2, .1, [.4, .2, 1.15], 0x7d1518); put(x + e * .34, .55, .1, [.12, .33, 1.15], 0x64100f); for (const z of [-1.1, 1.3]) put(x, .36, z, [.42, .2, .11], 0x5a0e0d); for (const z of [-.46, .66]) put(x - e * .06, .44, z, [.34, .06, .52], 0x932024); solid(x, .25, .1, [.42, .25, 1.2]); solid(x + e * .34, .55, .1, [.12, .33, 1.2]); }
  put(0, .33, .1, [.55, .035, .8], 0x5b3a20); for (const x of [-.45, .45]) for (const z of [-.6, .8]) put(x, .15, z, [.045, .15, .045], 0x3d2513); solid(0, .185, .1, [.55, .185, .8]);
  const nana = (x, y, z, turn) => { for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const a = turn + (k - 1.5) * .35, u = (i - 1.5) * .055; s.geo(new T.SphereGeometry(.024, 6, 5), at(x + Math.cos(a) * u - Math.sin(a) * k * .01, y + .03 + u * u * 6, z + Math.sin(a) * u + k * .035), null, c(i === 0 || i === 3 ? 0x8a6a1c : 0xf2c832)); } }; nana(.1, .37, -.1, .4); nana(-.15, .37, .45, 2);
  // fireplace
  put(0, .55, -D + .3, [1.05, .55, .3], 0x3a3436); put(0, 1.16, -D + .32, [1.2, .06, .36], 0x5b3a20); put(0, 2.3, -D + .2, [.6, 1.1, .2], 0x332d2f); put(0, .42, -D + .59, [.62, .36, .02], 0x090504); solid(0, .6, -D + .33, [1.15, .62, .33]); for (const [x, t] of [[-.2, .3], [.2, -.35], [0, .1]]) s.box(at(x, .13, -D + .68), [.26, .05, .05], c(0x3b2010), new T.Quaternion().setFromAxisAngle(UP, t));
  const fire = new T.Mesh(new T.PlaneGeometry(1.1, .62), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: clock }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float uT; void main(){ float x=(u.x-.5)*2.; float w=sin(x*9.+uT*5.)*.10+sin(x*17.-uT*8.)*.07+sin(x*31.+uT*13.)*.04; float h=(1.-x*x)*(.72+w)-u.y; float a=smoothstep(0.,.10,h); vec3 c=mix(vec3(1.,.16,.02),vec3(1.,.85,.25),smoothstep(.12,.55,h)); gl_FragColor=vec4(c,a);\n#include <colorspace_fragment>\n}' })); fire.position.copy(at(0, .4, -D + .635)); g.add(fire);
  // a bar with stools and bottles
  put(W - .95, .5, 1.9, [.3, .5, 1.5], 0x4a2c17); put(W - .95, 1.02, 1.9, [.38, .035, 1.58], 0x6c4524); solid(W - .95, .525, 1.9, [.36, .53, 1.56]); put(W - .16, 1.45, 1.9, [.14, .025, 1.4], 0x5b3a20); for (const z of [.9, 1.9, 2.9]) { s.geo(new T.CylinderGeometry(.17, .19, .07, 12), at(W - 1.75, .55, z), null, c(0x8b1a1a)); put(W - 1.75, .27, z, [.035, .27, .035], 0x24211f); solid(W - 1.75, .29, z, [.15, .29, .15]); }
  for (let i = 0; i < 9; i++) { const z = .72 + i * .3, k = [0x3fae4a, 0xc23a2a, 0xe0a02c, 0x4a78d0][i % 4]; glow.geo(new T.CylinderGeometry(.04, .045, .2, 8), at(W - .16, 1.575, z), null, c(k)); glow.geo(new T.CylinderGeometry(.015, .02, .1, 6), at(W - .16, 1.72, z), null, c(k)); } nana(W - .95, 1.06, 1.3, 1);
  // red candles in the corners
  for (const x of [-W + .3, W - .3]) for (let i = 0; i < 3; i++) { const h = .12 + i * .07, z = -D + .3 + (i % 2) * .16; s.geo(new T.CylinderGeometry(.035, .04, h, 8), at(x + (i - 1) * .1, h / 2, z), null, c(0xa81818)); glow.geo(new T.ConeGeometry(.018, .07, 6), at(x + (i - 1) * .1, h + .035, z), null, c(0xffc24a)); }
  g.add(s.mesh(flat())); g.add(new T.Mesh(glow.mesh(flat()).geometry, new T.MeshBasicMaterial({ vertexColors: true }))); g.add(new T.HemisphereLight(0xffe2c4, 0x9a5a44, 4.6)); const l = new T.DirectionalLight(0xffc48c, 2.2); l.position.copy(at(1, 5, -4)); l.target.position.copy(O); g.add(l, l.target);
  const name = sign('MODERATOR DEN', 'WHAT HAPPENS HERE STAYS HERE', C.blood, 3); name.position.copy(at(0, 2.2, -D + .42)); g.add(name);
  // who is in the room, and where
  const list = new Panel(760, 900, 1.35), rows = () => people().map(o => [o.name, NAMES[areaAt(o.y)]]); let was = '', wait = 0; list.mesh.position.copy(at(-W + .04, 1.6, .1)); list.mesh.rotation.y = Math.PI / 2; g.add(list.mesh);
  list.draw = p => { p.title('WHO IS WHERE', 58); const L = rows(), h = L.length > 10 ? 34 : 64; L.forEach(([a, b], i) => { const y = 176 + i * h, z = L.length > 10 ? 25 : 34; p.text(a, 50, y, z, C.text, 'left', 330); p.text(b, 710, y, z, C.dim, 'right', 310); }); }; list.refresh();
  return { g, back: portal(g, 'back', at(0, 0, D - .5), O), floor: AREA.lounge, bg: 0x0a0504, fog: 0, list, spawn: () => ({ p: at((Math.random() - .5) * 1.4, 1, 2.1), yaw: 0 }), tick(dt) { if ((wait -= dt) > 0) return; wait = .5; const now = JSON.stringify(rows()); if (now !== was) { was = now; list.refresh(); } } };
}
