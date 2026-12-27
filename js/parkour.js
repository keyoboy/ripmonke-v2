// Parkour over nothing: three levels of things to jump on and climb. Everybody plays at their own pace; falling puts you back at the last flag.
import * as T from '../vendor/three.module.js';
import { AREA, Solid, flat, portal, sign } from './areas.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), O = V(0, AREA.parkour, 0);
export const NAMES = ['THE CRATES', 'THE CLIMB', 'THE LONG DROP'];
/** Every stop on the way: [kind, x, height of the top, z, half width, half depth]. A kind ending in * is a flag you come back to. */
export const LEVELS = [
  [['pad*', 0, 0, 10, 1.5, 1.3], ['crate', 0, .1, 6.9, .7, .7], ['crate', .8, .4, 4.4, .6, .6], ['log', .2, .5, 1.4, .3, 1.2], ['stump', -1.2, .8, -1.5, .55, .55], ['stump', -.4, 1.2, -3.9, .5, .5], ['crate', 1, 1.6, -6, .6, .6], ['pad*', .6, 1.8, -9, 1.2, 1.1], ['log', .6, 1.8, -12.6, .28, 1.3], ['crate', -.8, 2.2, -15.6, .55, .55], ['crate', -1.7, 2.9, -17.6, .55, .55], ['book', -.4, 3.3, -19.9, .7, .5], ['book', 1.2, 3.6, -21.8, .7, .5], ['stump', .8, 3.2, -24.4, .5, .5], ['pad!', 0, 3.2, -27.8, 1.6, 1.4]],
  [['pad*', 0, 0, 10, 1.5, 1.3], ['crate', 0, .5, 7, .6, .6], ['ledge', -1.2, 1.2, 5.1, .55, .45], ['ledge', .5, 1.95, 4.1, .5, .4], ['ledge', -1.1, 2.7, 3.2, .5, .4], ['ledge', .5, 3.45, 2.3, .5, .4], ['pad*', 0, 4.1, -.4, 1.3, 1], ['beam', 0, 4.1, -4, .16, 1.7], ['stump', 0, 4.6, -7.3, .45, .45], ['ledge', 1.4, 5.4, -8.9, .45, .45], ['ledge', .2, 6.2, -10.4, .45, .45], ['ledge', 1.5, 7, -11.9, .45, .45], ['ledge', .1, 7.8, -13.3, .45, .45], ['pad*', 0, 8.3, -16, 1.2, 1], ['book', -1.4, 9, -18.4, .55, .45], ['book', .3, 9.7, -20, .55, .45], ['crate', -.6, 10.4, -22, .5, .5], ['log', 0, 10.6, -24.8, .26, 1.2], ['pad!', 0, 10.8, -28.6, 1.6, 1.4]],
  [['pad*', 0, 0, 10, 1.5, 1.3], ['stump', .4, .2, 6.3, .38, .38], ['stump', -.9, .6, 3.9, .34, .34], ['beam', -.5, .8, .5, .12, 1.6], ['stump', .8, 1.4, -3, .34, .34], ['ledge', -.7, 2.2, -4.9, .4, .35], ['ledge', .7, 3, -6.7, .4, .35], ['log', .2, 3.2, -10, .22, 1.4], ['pad*', 0, 3.2, -14, 1, .9], ['crate', .7, 1.4, -17.4, .5, .5], ['crate', -.8, -.6, -20.4, .5, .5], ['crate', .5, -2.6, -23.4, .5, .5], ['pad*', 0, -2.6, -26.8, 1, .9], ['stump', 1.4, -1.9, -29.4, .32, .32], ['stump', -.3, -1.1, -31.2, .32, .32], ['stump', 1.3, -.3, -33, .32, .32], ['beam', .6, .1, -36.4, .1, 1.7], ['beam', -.3, .3, -41.8, .1, 1.7], ['ledge', .8, 1.1, -45, .4, .35], ['ledge', -.5, 1.9, -46.7, .4, .35], ['pad!', 0, 2.4, -50, 1.7, 1.4]],
].map((L, l) => L.map(([k, x, y, z, w, d]) => ({ kind: k.replace(/[*!]/, ''), flag: k.endsWith('*'), end: k.endsWith('!'), x: x + (l - 1) * 26, y, z, w, d })));
const LOW = LEVELS.map(L => Math.min(...L.map(o => o.y)) - 5);
/** Which stop somebody with their head at p stands on, or -1. */
export const standing = (l, p) => LEVELS[l].findIndex(o => Math.abs(p.x - o.x) < o.w + .12 && Math.abs(p.z - o.z) < o.d + .12 && p.y - O.y - o.y > 0 && p.y - O.y - o.y < 1.5);
export const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export function buildParkour(scene, phys) {
  const g = new T.Group(), s = new Solid(), c = x => new T.Color(x), at = (x, y, z) => V(x, y, z).add(O); scene.add(g);
  const box = (x, y, z, h, k, hard = true) => { s.box(at(x, y, z), h, c(k)); if (hard) phys.addBox(at(x, y, z), h); }, across = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2);
  const slab = (o, k) => { box(o.x, o.y - .15, o.z, [o.w, .15, o.d], k); for (let i = 0; i < 6; i++) { const a = o.w * (.8 - i * .13); s.box(at(o.x, o.y - .45 - i * .3, o.z), [a, .16, o.d * (.8 - i * .13)], c(0x3a3242).multiplyScalar(1 - i * .1)); } };
  const DRAW = {
    pad: o => slab(o, o.end ? 0xb8862a : o.flag ? 0x4d7a3a : 0x5d5468),
    crate: o => { const h = Math.min(o.w, .6); box(o.x, o.y - h, o.z, [o.w, h, o.d], 0xa8743c); for (const a of [-1, 1]) for (const y of [-.06, -h * 2 + .06]) { s.box(at(o.x, o.y + y, o.z + a * o.d), [o.w + .02, .06, .025], c(0x6b4526)); s.box(at(o.x + a * o.w, o.y + y, o.z), [.025, .06, o.d + .02], c(0x6b4526)); } for (const a of [-1, 1]) for (const b of [-1, 1]) s.box(at(o.x + a * o.w, o.y - h, o.z + b * o.d), [.035, h, .035], c(0x5a3a1e)); },
    log: o => { const r = o.w, q = new T.CylinderGeometry(r, r * 1.05, o.d * 2, 10); s.geo(q, at(o.x, o.y - r, o.z), across, c(0x6b4a2c)); for (const e of [-1, 1]) s.geo(new T.CylinderGeometry(r * .82, r * .82, .02, 10), at(o.x, o.y - r, o.z + e * (o.d + .005)), across, c(0xd2a566)); phys.addCylinder(at(o.x, o.y - r, o.z), o.d, r, across); },
    stump: o => { s.geo(new T.CylinderGeometry(o.w, o.w * .8, 1.1, 12), at(o.x, o.y - .55, o.z), null, c(0x5d3f26)); s.geo(new T.CylinderGeometry(o.w * .88, o.w * .88, .02, 12), at(o.x, o.y, o.z), null, c(0xc79a5c)); s.geo(new T.ConeGeometry(o.w * .8, 1.2, 9), at(o.x, o.y - 1.7, o.z), new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI), c(0x3a2716)); phys.addCylinder(at(o.x, o.y - .55, o.z), .55, o.w); },
    beam: o => { box(o.x, o.y - .08, o.z, [o.w, .08, o.d], 0xb0392a); for (const e of [-1, 1]) { s.box(at(o.x, o.y - .16, o.z + e * (o.d - .15)), [o.w + .05, .05, .06], c(0x2a2a30)); s.box(at(o.x, o.y - .9, o.z + e * (o.d - .15)), [.03, .75, .03], c(0x2a2a30)); } },
    // a shelf on a pillar: jump up, or grab the pillar and climb
    ledge: o => { box(o.x, o.y - .08, o.z, [o.w, .08, o.d], 0xc79a5c); box(o.x, o.y - 1.5, o.z, [.17, 1.34, .17], 0x6b6478); for (let i = 0; i < 4; i++) s.box(at(o.x, o.y - .5 - i * .55, o.z), [.2, .035, .2], c(0x8d2a26)); },
    book: o => { const k = [0x8a2a24, 0x2f5d8a, 0x3a7a42][Math.abs(Math.round(o.z)) % 3]; box(o.x, o.y - .14, o.z, [o.w, .14, o.d], k); s.box(at(o.x + .03, o.y - .14, o.z), [o.w, .1, o.d + .012], c(0xe8e0c8)); },
  };
  const flags = LEVELS.map(L => L.map(o => { DRAW[o.kind](o); if (!o.flag && !o.end) return null; const x = o.x - o.w + .12, z = o.z - o.d + .12; box(x, o.y + .55, z, [.022, .55, .022], 0xd8d8d8, false); const m = new T.Mesh(new T.PlaneGeometry(.42, .26), new T.MeshBasicMaterial({ color: o.end ? 0xffc21c : 0x8a8294, side: T.DoubleSide })); m.position.copy(at(x + .23, o.y + .96, z)); g.add(m); return m; }));
  // the square where you choose a level
  const S = { x: 0, y: 1, z: 22 }; box(S.x, S.y - .2, S.z, [4.6, .2, 3.4], 0x5d5468); for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) s.box(at(S.x - 4.1 + i * 1.02, S.y + .003, S.z - 2.95 + j * .98), [.5, .003, .48], c(0x6f6480)); for (let i = 0; i < 7; i++) s.box(at(S.x, S.y - .7 - i * .5, S.z), [4 - i * .55, .26, 2.9 - i * .4], c(0x3a3242).multiplyScalar(1 - i * .09));
  const P = {}; [['l1', -3], ['l2', 0], ['l3', 3]].forEach(([k, x]) => { P[k] = portal(g, k, at(x, S.y, S.z - 2.6 + Math.abs(x) * .12), at(0, S.y, S.z + 1.5)); }); P.back = portal(g, 'hub', at(0, S.y, S.z + 2.9), at(0, S.y, S.z));
  const ends = LEVELS.map((L, l) => { const o = L.at(-1); return portal(g, l < 2 ? 'l' + (l + 2) : 'square', at(o.x, o.y, o.z - o.d + .35), at(o.x, o.y, o.z + 1)); });
  LEVELS.forEach((L, l) => { const o = L[0], m = sign(`LEVEL ${l + 1}`, NAMES[l], ['#8dff5a', '#ffc21c', '#ff4a36'][l], 2.4); m.position.copy(at(o.x + 2.6, o.y + 1.7, o.z - 1.8)); m.rotation.y = -.5; g.add(m); });
  // broken rock all around, far below and above
  const rocks = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial({ color: 0x4a4058, flatShading: true }), 120), M = new T.Matrix4(); for (let i = 0; i < 120; i++) { const lane = (i % 4 - 1.5) * 26, k = .5 + (i * 7 % 9) * .22; M.compose(V(lane + (i * 13 % 11 - 5) * .8, O.y - 9 + (i * 29 % 25), 24 - (i * 17 % 86)), new T.Quaternion().setFromAxisAngle(UP, i), V(k * 1.3, k * 1.7, k)); rocks.setMatrixAt(i, M); } rocks.frustumCulled = false; g.add(rocks);
  g.add(s.mesh(flat())); g.add(new T.HemisphereLight(0xe8dcff, 0x6a4a5c, 3.3)); const sun = new T.DirectionalLight(0xffe2c4, 2.2); sun.position.copy(at(14, 40, 26)); sun.target.position.copy(at(0, 0, -12)); g.add(sun, sun.target);
  let best = []; try { best = JSON.parse(localStorage.getItem('rm2-parkour')) || []; } catch { /* first time */ } if (!Array.isArray(best)) best = [];
  const R = { level: -1, t: 0, stop: 0, falls: 0, done: false, going: false };
  const label = () => LEVELS.forEach((_, l) => P['l' + (l + 1)].label.write(best[l] > 0 ? `BEST ${mmss(best[l])}` : NAMES[l])); label();
  const paint = () => flags.forEach((F, l) => F.forEach((m, i) => { if (m && !LEVELS[l][i].end) m.material.color.set(l === R.level && i <= R.stop ? 0x4dff5a : 0x8a8294); }));
  const start = l => { Object.assign(R, { level: l, t: 0, stop: 0, falls: 0, done: false, going: false }); paint(); }, spot = () => { if (R.level < 0) return { p: at((Math.random() - .5) * 2, S.y + 1, S.z + .6), yaw: 0 }; const o = LEVELS[R.level][R.stop]; return { p: at(o.x + (Math.random() - .5) * .3, o.y + 1, o.z + (R.stop ? 0 : .3)), yaw: 0 }; };
  return {
    g, floor: -1e9, rough: true, bg: 0x140a1e, fog: .013, run: R, portals: P, ends, spawn: () => { start(-1); return spot(); },
    /** Every frame while you are here. goto(spot): put the player there. Returns the line over your head; leave() goes back to the game modes room. */
    play(dt, p, { goto, leave, say, sound }) {
      const enter = l => { start(l); sound.play('portal'); goto(spot()); };
      for (const [k, o] of Object.entries(P)) if (o.through(p)) { if (k === 'back') { leave(); return ''; } enter(+k[1] - 1); return ''; }
      if (R.done && ends[R.level]?.through(p)) { enter(R.level < 2 ? R.level + 1 : -1); return ''; }
      const l = R.level; if (l < 0) { if (p.y < O.y + S.y - 5) goto(spot()); return 'WALK INTO A PORTAL TO PICK A LEVEL'; }
      const L = LEVELS[l], i = standing(l, p); if (!R.going && !R.done && i !== 0) R.going = true; if (R.going) R.t += dt;
      if (p.y < O.y + Math.max(LOW[l], L[R.stop].y - 9)) { R.falls++; sound.play('out'); goto(spot()); return ''; }
      if (i > R.stop && L[i].flag) { R.stop = i; paint(); sound.play('click'); say('CHECKPOINT', 1.5); }
      if (i >= 0 && L[i].end && !R.done) { R.done = true; R.going = false; R.stop = i; const t = R.t, new1 = !(best[l] > 0) || t < best[l]; if (new1) { best[l] = Math.round(t * 100) / 100; try { localStorage.setItem('rm2-parkour', JSON.stringify(best)); } catch { /* full */ } label(); } sound.play('unlock'); say(`LEVEL ${l + 1} DONE IN ${mmss(t)}${new1 ? '. NEW BEST!' : ''}`, 5); }
      return `LEVEL ${l + 1}   ·   ${mmss(R.t)}   ·   ${R.falls} FALL${R.falls === 1 ? '' : 'S'}${best[l] > 0 ? `   ·   BEST ${mmss(best[l])}` : ''}`;
    },
  };
}
