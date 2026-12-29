// The giant hollow tree in the middle of the forest. Everybody starts inside it: the boards, the computer,
// the way to the game modes and, some day, a tunnel through its floor.
// Directions are in degrees seen from above: 0 is north (-z), 90 is east (+x). The floor is at height 0.
import * as T from '../vendor/three.module.js';
import { OPEN, HOLE } from './caveplan.js';
import { V, R, rr, noise, smooth, axisQ, canvas, hollowTex, plankTex, mossy, Build } from './grow.js';
import { WOODS, sign } from './areas.js';
import { C as INK } from './theme.js';

const DEG = Math.PI / 180, MID = 5.1, SEG = 96, C = V(WOODS.x, 0, WOODS.z);
const dir = a => V(Math.sin(a * DEG), 0, -Math.cos(a * DEG)), at = (a, r, y = 0) => dir(a).multiplyScalar(r).add(C).setY(y), apart = (a, b) => ((a - b) % 360 + 540) % 360 - 180, facing = a => new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(Math.sin(a * DEG), -Math.cos(a * DEG)));
/** Three ways out and a knothole high up. a: direction, w: half the width, h: height. The knothole has a middle (y) and half a height (k) instead. */
export const HOLES = [{ a: 180, w: 1.55, h: 3 }, { a: 102, w: 1.02, h: 2.3 }, { a: -101, w: 1.02, h: 2.2 }, { a: 130.4, w: .72, y: 5.7, k: .84 }];
const ROOTS = [8, 38, 68, 136, 222, 290, 318, 345], SHAFT = { a: -62, r: 2.7, w: .98 };
/** A floor with the hole in it, once that is open. */
const holed = m => { if (OPEN) { const [a, b] = ['varying vec2 vOut;', `vOut = position.xz - vec2(${HOLE.x.toFixed(3)}, ${HOLE.z.toFixed(3)});`]; m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + a).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + b); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + a).replace('void main() {', `void main() { if (dot(vOut, vOut) < ${(SHAFT.w ** 2).toFixed(4)}) discard;`); }; m.customProgramCacheKey = () => 'hole'; } return m; };

const ridge = (a, y) => .11 * Math.sin(a * DEG * 17 + y * .3) + .07 * Math.sin(a * DEG * 31 - y * .5 + 2);
/** How thick the tree is: from its middle to the bark, and to the wall of the hollow. */
export function girth(a, y) {
  const g = Math.max(0, y), f = Math.exp(-g / 1.35); let foot = .42; if (f > .01) for (const r of ROOTS) foot += 1.6 * Math.exp(-((apart(a, r) / 9) ** 2));
  return 5.45 * (1 - .0225 * g) + foot * f + ridge(a, g) + .3 * (noise((a % 360 + 360) % 360 / 15, g * .35 + 3) - .5) * smooth(0, 25, Math.abs(apart(a, 0)));
}
export function hollow(a, y) { const r = y < 3.2 ? 4.6 : 4.6 - (y - 3.2) * .22, k = y > 7.2 ? Math.sqrt(Math.max(0, 1 - ((y - 7.2) / 1.9) ** 2)) : 1; return (r + .05 * Math.sin(a * DEG * 13) + .035 * Math.sin(a * DEG * 29 + y * 2)) * k; }
/** A point on the wall, as metres along it from the middle of a hole. */
const along = (H, a) => apart(a, H.a) * DEG * MID, core = (H, y) => H.y ?? Math.min(y, H.h - H.w * 1.1), inside = (H, u, y) => (u / H.w) ** 2 + ((y - core(H, y)) / (H.k ?? H.w * 1.1)) ** 2;

export function buildBigTree(K, mats, time) {
  const { phys, lobby } = K, wall = new Build(), room = new Build(), planks = new Build(), glow = new Build();

  // --- light inside is painted on, which costs a headset nothing
  const LAMPS = [[-62, 3.1, 2.25], [-14, 3.2, 2.55], [27, 3.2, 2.35], [148, 3.4, 2.5], [-147, 3.3, 2.4]].map(([a, r, y]) => at(a, r, y));
  const sun = V(27, 43, 23).normalize(), hole = at(HOLES[3].a, 4.4, HOLES[3].y), spot = hole.clone().addScaledVector(sun, -hole.y / sun.y), shaft = at(SHAFT.a, SHAFT.r);
  const LIGHTS = [...LAMPS.map(p => [p, [1, .60, .27], 1.75, 1.2]), [at(180, 5.3, 1.5), [.80, .95, .66], 1.5, 2.1], [at(102, 5.3, 1.1), [.74, .95, .70], .95, 1.5], [at(-101, 5.3, 1.1), [.74, .95, .70], .95, 1.5], [at(60, 3.9, 1), [.34, .52, 1], .8, .9], [shaft.clone().setY(.12), OPEN ? [.45, .75, 1] : [1, .16, .06], .75, .75], [spot.clone().setY(.4), [1, .80, .48], .55, .9]];
  const lit = (p, n) => { const L = [.13, .118, .125]; for (const [q, c, k, r] of LIGHTS) { const x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, D = Math.hypot(x, y, z) || .01, f = k * (.28 + .72 * Math.max(0, (x * n.x + y * n.y + z * n.z) / D)) / (1 + (D / r) ** 2); for (let i = 0; i < 3; i++) L[i] += c[i] * f; } return L; };
  const lamp = (base, k = () => 1) => (p, n, i, j) => { const L = lit(p, n), m = k(p, n, i, j); return (typeof base === 'function' ? base(p, n) : base).map((c, q) => c * L[q] * m); };

  // --- the trunk: bark outside, bare wood inside, the same grid for both so the ways out line up
  const LOW = [-.4, 0, .3, .6, .9, 1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3, 3.3, 3.6, 4, 4.4, 4.75, 5.1, 5.45, 5.8, 6.15, 6.5, 6.9, 7.3], OUT = [...LOW, 8.1, 9.1, 10.3, 11.6, 13, 15, 17, 19.5, 22, 24.6], IN = [...LOW, 7.7, 8.1, 8.45, 8.75, 8.95, 9.07, 9.099];
  const cell = (y, j) => { const a = j * 360 / SEG; for (const H of HOLES) { const u = along(H, a), f = inside(H, u, y); if (f < 1) { const s = 1 / Math.sqrt(Math.max(f, 1e-4)), c = core(H, y); return { a: H.a + u * s / MID / DEG, y: c + (y - c) * s, H }; } } return { a, y, H: null }; };
  const grid = OUT.map(y => Array.from({ length: SEG + 1 }, (_, j) => cell(y, j))), inner = IN.map(y => Array.from({ length: SEG + 1 }, (_, j) => cell(y, j)));
  const kept = G => (i, j) => { const q = [G[i][j], G[i][j + 1], G[i + 1][j], G[i + 1][j + 1]]; return !(q[0].H && q.every(c => c.H === q[0].H)); };
  const rough = mossy([126, 94, 66], 2.3); wall.skin(grid.map(L => L.map(c => at(c.a, girth(c.a, c.y), c.y))), (p, n, i, j) => { const k = .92 + ridge(grid[i][j].a, Math.max(0, grid[i][j].y)) * 1.9; return rough(0, p).map(c => c * k); }, (i, j) => [j / SEG * 22, grid[i][j].y * .34], { round: true, keep: kept(grid) });
  const grain = (a, y) => { const u = Math.cos(a * DEG), v = Math.sin(a * DEG); return .58 + .5 * noise(u * 14 + y * .3 + 40, v * 14 + 40) + .3 * noise(u * 34 + 90, v * 34 + y * .5 + 90); }; room.skin(inner.map(L => L.map(c => at(c.a, hollow(c.a, c.y), c.y))), (p, n, i, j) => { const c = inner[i][j], k = grain(c.a, c.y) * (1 - .55 * smooth(5.5, 9, c.y)) * (.55 + .45 * smooth(-.05, .5, c.y)); return lamp([182, 126, 80], () => k)(p, n); }, (i, j) => [j / SEG * 10, inner[i][j].y * .345], { round: true, flip: true, keep: kept(inner) });
  { // what hands and bodies feel: blocks between bark and hollow, small ones round the ways out
    const ends = (c, P) => { for (const r of [hollow(c.a, c.y), girth(c.a, c.y)]) { const p = at(c.a, r, c.y); P.push(p.x, p.y, p.z); } }, keep = kept(grid), whole = (i, j) => !grid[i][j].H && !grid[i][j + 1].H && !grid[i + 1][j].H && !grid[i + 1][j + 1].H, n = LOW.length - 1;
    for (let i = 0; i < n; i += 2) for (let j = 0; j < SEG; j += 3) {
      const I = Math.min(n, i + 2), Q = []; for (let a = i; a < I; a++) for (let b = j; b < j + 3; b++) Q.push([a, b]);
      if (Q.every(q => whole(...q))) { const P = []; for (let a = i; a <= I; a++) for (let b = j; b <= j + 3; b++) ends(grid[a][b], P); K.hull(P); } else for (const [a, b] of Q) if (keep(a, b)) { const P = []; for (const [x, y] of [[a, b], [a, b + 1], [a + 1, b], [a + 1, b + 1]]) ends(grid[x][y], P); K.hull(P); }
    }
    for (let j = 0; j < SEG; j += 8) { for (const [y0, y1] of [[7.3, 8.2], [8.2, 9.1]]) { const P = []; for (let b = j; b <= j + 8; b += 2) for (const y of [y0, y1]) ends({ a: b * 360 / SEG, y }, P); K.hull(P); } for (let i = OUT.indexOf(9.1); i + 1 < OUT.length; i++) { const P = [C.x, OUT[i], C.z, C.x, OUT[i + 1], C.z]; for (let b = j; b <= j + 8; b += 2) for (const y of [OUT[i], OUT[i + 1]]) { const p = at(b * 360 / SEG, girth(b * 360 / SEG, y), y); P.push(p.x, p.y, p.z); } K.hull(P); } }
  }
  // healed rims round the ways out
  const RIM = [[.10, .52], [0, .30], [0, .08], [.17, -.07], [.5, -.13], [.83, -.07], [1, .08], [1, .30], [.90, .54]];
  for (const H of HOLES) {
    const L = [], c = core(H, 99), k = H.k ?? H.w * 1.1; if (H.y === undefined) for (let y = -.4; y < c - .1; y += .32) L.push([-H.w, y, -1, 0]); const n = H.y === undefined ? 16 : 28; for (let i = 0; i <= n; i++) { const t = H.y === undefined ? Math.PI * (1 - i / n) : -Math.PI * 2 * i / n, u = Math.cos(t), v = Math.sin(t), l = Math.hypot(u / H.w, v / k); L.push([u * H.w, c + v * k, u / H.w / l, v / k / l]); } if (H.y === undefined) for (let y = c - .16; y > -.45; y -= .32) L.push([H.w, y, 1, 0]);
    const G = L.map(([u, y, a, b], i) => RIM.map(([s, o]) => { const w = o + .05 * Math.sin(i * 1.1 + H.a), d = H.a + (u + a * w) / MID / DEG, h = y + b * w; return at(d, hollow(d, h) - .09 + (girth(d, h) - hollow(d, h) + .23 + .05 * Math.sin(i * .8)) * s, h); }));
    wall.skin(G, (p, n, i) => mossy([150, 112, 78], 1.5)(0, p).map(v => v * (.78 + .26 * noise(i * .7, p.y * 4))), (i, j) => [j * .22, i * .16], { flip: true });
    for (let i = 0; i + 1 < G.length; i++) K.hull([...G[i], ...G[i + 1]].flatMap(p => [p.x, p.y, p.z]));
  }

  // --- the floor: a slice of the tree with all its rings
  const rings = canvas(1024, (x, n) => {
    const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, '#a9794c'); g.addColorStop(.3, '#c0925f'); g.addColorStop(.8, '#a87c50'); g.addColorStop(1, '#6b4a2e'); x.fillStyle = g; x.fillRect(0, 0, n, n); const O = [n * .47, n * .52];
    let r = 6; while (r < n * .54) { x.beginPath(); for (let k = 0; k <= 90; k++) { const a = k / 90 * 6.2832, w = r * (1 + .05 * Math.sin(a * 3 + r * .004) + .022 * Math.sin(a * 7 + 1 + r * .01)) + 3 * noise(k * .5, r * .1), X = O[0] + (n / 2 - O[0]) * r / (n * .54) + Math.cos(a) * w, Y = O[1] + (n / 2 - O[1]) * r / (n * .54) + Math.sin(a) * w; x[k ? 'lineTo' : 'moveTo'](X, Y); } x.closePath(); x.lineWidth = rr(.8, 3.4); x.strokeStyle = `rgba(66,36,16,${rr(.16, .5)})`; x.stroke(); r += rr(4, 13); }
    for (let k = 0; k < 13; k++) { let a = k / 13 * 6.28 + rr(-.2, .2), d = rr(20, 200), X = n / 2 + Math.cos(a) * d, Y = n / 2 + Math.sin(a) * d; x.lineCap = 'round'; while (d < n * .52) { const w = rr(14, 40), b = a + rr(-.05, .05), u = n / 2 + Math.cos(b) * (d + w), v = n / 2 + Math.sin(b) * (d + w); x.lineWidth = 1 + (d / n) * 7; x.strokeStyle = 'rgba(30,14,6,.75)'; x.beginPath(); x.moveTo(X, Y); x.lineTo(u, v); x.stroke(); X = u; Y = v; d += w; } }
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(40,22,10,${rr(.05, .28)})`; x.beginPath(); x.ellipse(R() * n, R() * n, rr(1, 7), rr(1, 4), R() * 3, 0, 7); x.fill(); }
  });
  { const floor = new Build(), RAD = [.001, .7, 1.4, 2, 2.6, 3.2, 3.7, 4.1, 4.4, 4.7, 5.35], F = RAD.map(r => Array.from({ length: 65 }, (_, j) => at(j * 360 / 64, r, 0)));
    floor.skin(F, (p, n) => { const r = p.distanceTo(C), k = .5 + .5 * smooth(4.65, 3.5, r), d = V(p.x - spot.x, 0, p.z - spot.z), e = Math.hypot(d.dot(dir(130.4)) / .92, d.dot(dir(220.4)) / .70), s = smooth(1.25, .55, e), L = lit(p, V(0, 1, 0)); return [255, 246, 236].map((c, i) => c * (L[i] * k + s * [1, .86, .58][i] * .75)); }, (i, j, p) => [.5 + (p.x - C.x) / 10.7, .5 + (p.z - C.z) / 10.7], { round: true });
    const m = floor.mesh(holed(new T.MeshBasicMaterial({ map: rings, vertexColors: true, side: T.DoubleSide })), false); m.renderOrder = -3; lobby.add(m); }

  // --- roots along the walls and over the ground, lanterns, glowing mushrooms
  for (let k = 0; k < 15; k++) { const a0 = k * 24 + rr(-6, 6); if (HOLES.some(H => H.y === undefined && Math.abs(along(H, a0)) < H.w + .8)) continue; const h = rr(1.6, 5.2), q = [], w = rr(-9, 9); for (let i = 0; i <= 9; i++) { const t = i / 9, a = a0 + w * t + 2.4 * Math.sin(t * 7 + k), y = h * (1 - t); q.push(at(a, hollow(a, y) - .04 - (t > .8 ? (t - .8) * 2.4 : 0), y + .02)); } room.limb(q, t => .035 + .075 * t, (t, p) => { const L = lit(p, V(C.x - p.x, 0, C.z - p.z).normalize()); return [150, 108, 72].map((c, i) => c * L[i]); }, 7, [.4, .35]); }
  const box = (p, h, q, c, k = 1) => planks.box(p, h, q, lamp(() => { const v = (.8 + .3 * noise(p.x * 9, p.z * 9 + p.y * 7)) * k; return c.map(x => x * v); }));
  for (const p of LAMPS) {
    const iron = [66, 58, 54], top = 8.4; box(p.clone().setY((p.y + .2 + top) / 2), [.012, (top - p.y - .2) / 2, .012], null, [150, 120, 82]);
    for (const y of [-.15, .15]) box(p.clone().add(V(0, y, 0)), [.105, .016, .105], null, iron, 3); for (const x of [-.09, .09]) for (const z of [-.09, .09]) box(p.clone().add(V(x, 0, z)), [.011, .15, .011], null, iron, 3); box(p.clone().add(V(0, .19, 0)), [.05, .03, .05], null, iron, 3);
    glow.geo(new T.SphereGeometry(1, 10, 8), p.clone().add(V(0, -.02, 0)), null, V(.058, .092, .058), (q, n) => (n.y > .2 ? [255, 214, 120] : [255, 150, 52]));
  }
  for (let k = 0; k < 34; k++) { const a = rr(0, 360), y = R() < .7 ? 0 : rr(.4, 3.4); if (HOLES.some(H => inside(H, along(H, a) * .8, y + .01) < 1.3) || Math.abs(apart(a, 0)) < 40 && y > .3) continue; const s = rr(.05, .13), p = at(a, hollow(a, y) - s * (y ? .5 : 1.3), y), c = k % 3 ? [28, 176, 196] : [96, 200, 60]; glow.geo(new T.CylinderGeometry(.22, .3, 1, 6, 1, true), p.clone().add(V(0, s * .5, 0)), null, V(s, s, s), lamp([200, 205, 190])); glow.geo(new T.SphereGeometry(1, 9, 4, 0, 6.3, 0, 1.7), p.clone().add(V(0, s * .8, 0)), null, V(s * .95, s * .62, s * .95), c); }
  for (const a of ROOTS) { const q = []; for (let i = 0; i <= 11; i++) { const t = i / 11, r = 5.3 + 4.6 * t, b = a + 9 * Math.sin(t * 2.6 + a) * t, p = at(b, r); p.y = K.height(p.x, p.z) + 1.25 * (1 - t) ** 2.2 + .24 * (1 - t) - .16 * t; q.push(p); } wall.limb(q, (t, g) => (.62 * (1 - t) ** 1.25 + .06) * (1 + .08 * Math.sin(g * 5 + a)), mossy([126, 94, 66], 2.8), 11, [3, .5]); K.hold(q, t => .60 * (1 - t) ** 1.25 + .05); }

  // --- things to climb: pegs up to the knothole, a balcony over the main way out, and shelf mushrooms to the crow's nest
  const peg = (a, y) => { const r = hollow(a, y), p = at(a, r + .05, y), e = at(a, r - .27, y + .03), q = axisQ(e.clone().sub(p).normalize()); planks.geo(new T.CylinderGeometry(.045, .05, p.distanceTo(e), 7), p.clone().lerp(e, .5), q, 1, lamp([190, 140, 90])); K.capsule(p, e, .045); return [e.clone().addScaledVector(dir(a), .06), dir(a + 180)]; };
  K.climbs.push({ name: 'pegs to the knothole', holds: Array.from({ length: 13 }, (_, i) => { const y = .45 + i * .345; return peg(138.5 - y * 1.1 + (i % 2 ? 2.6 : -2.6), y); }) });
  const ring = (a0, a1, y, deep, r0) => { // boards round the trunk, from one direction to another
    const step = 3.1, rad = a => (r0 ?? girth(a, y)) + deep, tone = a => { const c = .8 + .35 * noise(a * 3, y); return [168 * c, 122 * c, 80 * c]; };
    for (let a = a0; a <= a1; a += step) { const p = at(a, rad(a) - .02, y); K.go(p.x, p.z).wood.box(p, [Math.min(.17, rad(a) * step * DEG / 2 - .008), .035, deep], facing(a), tone(a)); }
    const posts = []; for (let a = a0; a <= a1 + .1; a += (a1 - a0) / Math.round((a1 - a0) / 11)) { const p = at(a, rad(a) + deep - .1, y); K.go(p.x, p.z); K.bark.limb([p.clone().setY(y - .1), p.clone().setY(y + .62)], () => .045, () => [120, 84, 56], 7); K.capsule(p.clone().setY(y), p.clone().setY(y + .6), .045); const foot = at(a, girth(a, y - .9) - .05, y - .9); if (Math.abs(apart(a, 180)) > 21) K.bark.limb([foot, p.clone().setY(y - .04)], () => .06, mossy([120, 84, 56], 2), 7); if (posts.length) { const l = posts.at(-1), up = V(0, .55, 0), m = l.clone().lerp(p, .5).add(V(0, .5, 0)); K.bark.limb([l.clone().add(up), m, p.clone().add(up)], () => .018, () => [176, 146, 98], 5); K.capsule(l.clone().add(up), p.clone().add(up), .022); } posts.push(p); }
    for (let a = a0 + step; a <= a1; a += step * 3) phys.addBox(at(a, rad(a), y - .01), [rad(a) * step * 1.55 * DEG, .045, deep], facing(a));
  };
  ring(119, 206, 4.72, .72); ring(173, 262, 12.6, .8);
  const shelf = (a, y, s = .46) => { const p = at(a, girth(a, y) + s * .28, y); K.go(p.x, p.z).stone.geo(new T.CylinderGeometry(1, .62, .3, 16), p, null, V(s, .5, s), (q, n) => { const d = Math.hypot(q.x - p.x, q.z - p.z) / s, b = n.y > .5 ? .55 + .5 * Math.abs(Math.sin(d * 9)) : 1.05; return d > .86 && n.y > -.3 ? [232, 200, 150] : [196 * b, 118 * b, 62 * b]; }); phys.addCylinder(p, .075, s * .97); return [p.clone().addScaledVector(dir(a), .2), dir(a)]; };
  K.climbs.push({ name: 'shelves to the balcony', holds: Array.from({ length: 11 }, (_, i) => shelf(i % 2 ? 228.5 : 213.5, .42 + i * .43)) }, { name: 'shelves to the nest', holds: Array.from({ length: 17 }, (_, i) => shelf(i % 2 ? 150 : 167, 5.3 + i * .45)) });

  // --- the crown
  const skin = mossy([126, 94, 66], 1.8);
  for (let k = 0; k < 11; k++) {
    const a = k * 137.5 + 20, y = 13.4 + k * .92, L = rr(9, 12.5) * (1.08 - k * .045), r0 = .66 * (1 - k * .045), q = []; for (let i = 0; i <= 9; i++) { const u = i / 9; q.push(at(a + u * 22 * (k % 2 ? 1 : -1), girth(a, y) * .7 + L * u, y + L * (.10 * u + .30 * u * u) + Math.sin(u * 6 + k) * .25)); }
    wall.limb(q, u => r0 * (1 - u * .86) + .03, skin, 10, [3, .5]); K.hold(q.slice(0, 9), u => r0 * (1 - u * .8) + .03, 2);
    for (const m of [3, 5, 7]) { const s = q[m], b = a + (m === 5 ? -48 : 44), l = L * .36, w = []; for (let i = 0; i <= 5; i++) { const u = i / 5; w.push(s.clone().addScaledVector(dir(b + u * 18), l * u).add(V(0, l * (.15 * u + .4 * u * u), 0))); } wall.limb(w, u => r0 * .34 * (1 - u * .8) + .02, skin, 6, [2, .8]); for (const [i, z] of [[5, rr(2.1, 2.8)], [3, rr(1.7, 2.3)]]) K.go(w[i].x, w[i].z).clump(w[i].clone().add(V(0, .5, 0)), z); }
    for (const i of [9, 8, 6]) K.go(q[i].x, q[i].z).clump(q[i].clone().add(V(rr(-.8, .8), rr(.3, 1.3), rr(-.8, .8))), rr(2.2, 3));
  }
  for (let k = 0; k < 17; k++) { const p = at(k * 137.5, 4.6 * Math.sqrt(k / 17), rr(23.6, 27.2)); K.go(p.x, p.z).clump(p, rr(2.4, 3.2)); }

  // --- the hole in the floor, nailed shut until OPEN says otherwise. What is under it: see caves.js
  { const shut = OPEN ? new Build() : planks, box = (p, h, q, c) => shut.box(p, h, q, lamp(() => { const v = .8 + .3 * noise(p.x * 9, p.z * 9 + p.y * 7); return c.map(x => x * v); }));
    if (!OPEN) { const m = new T.Mesh(new T.CircleGeometry(SHAFT.w, 40).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { uT: time, o: { value: V(shaft.x, 0, shaft.z) } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      // looks down a real shaft: the ray from the eye is followed to the wall of a round hole six metres deep
      fragmentShader: `varying vec3 w; uniform float uT; uniform vec3 o; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 void main(){ vec3 d=normalize(w-cameraPosition); vec2 p=w.xz-o.xz; float R=${(SHAFT.w + .02).toFixed(2)}, a=max(dot(d.xz,d.xz),1e-5), b=dot(p,d.xz), c=dot(p,p)-R*R, t=(-b+sqrt(max(0.,b*b-a*c)))/a; vec3 q=vec3(p.x,0.,p.y)+d*t; float deep=6.; bool floor_=q.y<-deep; if(floor_) q=vec3(p.x,0.,p.y)+d*(deep/max(-d.y,1e-3));
 float g=atan(q.z,q.x), e=n(vec2(g*4.,q.y*2.6))*.6+n(vec2(g*11.,q.y*8.))*.4, r=smoothstep(.78,.92,n(vec2(g*7.+sin(q.y*2.),q.y*.7))); vec3 k=mix(vec3(.085,.040,.020),vec3(.020,.009,.005),e); k=mix(k,vec3(.13,.075,.04),r*.7); k*=exp(q.y*.85)*1.2; if(floor_) k=vec3(0.);
 float beat=.62+.38*sin(uT*1.7)*sin(uT*.63); k+=vec3(1.,.10,.02)*beat*(floor_?.60*(1.-.5*length(q.xz)):.95*pow(clamp(-q.y/deep,0.,1.),1.5)*(1.25-e)); gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n }` })); m.position.copy(shaft).setY(.003); m.renderOrder = -2; lobby.add(m); }
    else { const q = [], thick = t => .150 + .022 * Math.sin(t * 6.2832 * 5) + .012 * Math.sin(t * 6.2832 * 13); for (let i = 0; i <= 44; i++) { const a = i / 44 * 6.2832; q.push(shaft.clone().add(V(Math.cos(a) * (SHAFT.w - .09), -.055 + .02 * Math.sin(a * 4), Math.sin(a) * (SHAFT.w - .09)))); } room.limb(q, thick, (t, p) => { const L = lit(p, V(0, 1, 0)); return [118, 84, 56].map((c, i) => c * L[i]); }, 9, [9, .4]); K.hold(q, thick, 2); } // a root has grown round the edge
    const across = facing(SHAFT.a), side = V(1, 0, 0).applyQuaternion(across), deep = V(0, 0, 1).applyQuaternion(across), nail = (p, y) => box(p.clone().setY(y), [.014, .008, .014], null, [70, 66, 66], 2);
    [[-.78, .15, .74, .05, 0], [-.44, .15, 1.10, -.07, 0], [-.03, .16, .30, .10, -.90], [.02, .15, .24, -.12, .96], [.43, .16, 1.12, -.03, 0], [.79, .14, .76, .09, 0]].forEach(([u, w, l, t, v], i) => { const p = shaft.clone().addScaledVector(side, u).addScaledVector(deep, v).setY(.032 + (i % 2) * .008), q = across.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), t)); box(p, [w, .026, l], q, [178, 128, 82]); if (v) for (let k = 0; k < 4; k++) { const e = rr(.03, .10); box(p.clone().add(V((k - 1.5) * w * .5, 0, -Math.sign(v) * (l + e - .01)).applyQuaternion(q)), [w * .22, .022, e], q, [214, 162, 108]); } /* the middle one has snapped */ for (const s of v ? [Math.sign(v)] : [-1, 1]) for (const x of [-.07, .07]) nail(p.clone().add(V(x, 0, s * (l - .10)).applyQuaternion(q)), .068); });
    const bar = across.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), 1.28)), p = shaft.clone().addScaledVector(deep, -.52).setY(.086); box(p, [.12, .026, .98], bar, [150, 102, 62]); for (const s of [-1, 0, 1]) for (const v of [-.05, .05]) nail(p.clone().add(V(v, 0, s * .84).applyQuaternion(bar)), .114);
    if (!OPEN) phys.addCylinder(shaft.clone().setY(.025), .04, SHAFT.w); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.2832, s = rr(.09, .15), g = new T.IcosahedronGeometry(1, 1), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const k = 1 + (noise(P.getX(j) * 1.6 + i * 7, P.getY(j) * 1.6 + P.getZ(j) * 1.9) - .5) * .8; P.setXYZ(j, P.getX(j) * k, P.getY(j) * k, P.getZ(j) * k); } g.computeVertexNormals(); glow.geo(g, shaft.clone().add(V(Math.cos(a) * (SHAFT.w + .10), .035, Math.sin(a) * (SHAFT.w + .10))), new T.Quaternion().setFromEuler(new T.Euler(R() * 3, R() * 6, R() * 3)), V(s, s * .62, s * .9), lamp([92, 88, 84], () => .75 + .45 * noise(i * 3.7, 2))); }
    if (!OPEN) { const s = sign('SOON™', '', INK.blood, 2.05); s.name = 'soon'; s.position.copy(at(SHAFT.a, 4.16, 1.42)); s.quaternion.copy(facing(SHAFT.a + 180)); lobby.add(s); for (const x of [-.72, .72]) box(at(SHAFT.a, 4.2, .62).addScaledVector(side, x), [.045, .62, .035], across, [120, 84, 56]); } }

  // --- stands for the boards
  const HALL = { help: [-32.5, 4.14, 1.06, .97], board: [-14, 4.18, .98, 1.14], report: [3.5, 4.18, 1.05, .89] }; // direction, distance, height, width
  for (const [a, r, y, w] of Object.values(HALL)) { const q = facing(a), X = V(1, 0, 0).applyQuaternion(q); for (const s of [-1, 1]) box(at(a, r + .15, .84).addScaledVector(X, s * w * .40), [.045, .84, .035], q, [128, 90, 58]); box(at(a, r + .15, y + .30), [w * .52, .05, .045], q, [128, 90, 58]); }
  const face = ([a, r, y, wide]) => ({ p: at(a, r, y), look: C.clone().setY(y - .5), wide }); // leaning over a little: apes look up at them

  const own = (b, m, o, shadow) => { const x = b.mesh(m, shadow); x.renderOrder = o; lobby.add(x); return x; }, dim = o => new T.MeshBasicMaterial({ vertexColors: true, ...o });
  own(wall, mats.bark, -1, true); own(room, dim({ map: hollowTex(), side: T.DoubleSide }), -3, false); own(planks, dim({ map: plankTex(), side: T.DoubleSide }), -2, false); own(glow, mats.glow, 0, false);
  { const name = sign('RIPMONKE', '', INK.blood, 3.3), a = 180; name.position.copy(at(a, girth(a, 3.95) + .26, 3.98)); name.quaternion.copy(facing(a)); lobby.add(name); }
  K.halos.push(...LAMPS.map(p => [p, 1.05])); K.beams.push([hole.clone().addScaledVector(sun, -3.4), 1.25, 9.6, 2.6]); K.spots.push([C.x, C.z, 11]);
  return { spawn: at(180, 1.25, 1), lamp: at(-10, 1.2, 2.3), help: face(HALL.help), board: face(HALL.board), report: face(HALL.report), desk: { p: at(26, 4.34), yaw: Math.atan2(-Math.sin(26 * DEG), Math.cos(26 * DEG)) }, gate: { p: at(60, 3.98), look: C.clone() }, soon: shaft, within: p => Math.hypot(p.x - C.x, p.z - C.z) < 5.6 && p.y < 9, gaps };
}
/** Standing in the hollow you only see outside through its openings. For an eye at p: the two edges of each of them, or null when p is not well inside. */
function gaps(p) {
  if (p.y < -1 || p.y > 4.6 || Math.hypot(p.x - C.x, p.z - C.z) > 4) return null;
  return HOLES.map(H => [-1, 1].map(s => at(H.a + s * (H.w + .22) / MID / DEG, MID).sub(p).setY(0).normalize())); // left, right
}
/** Whether anything of a circle (x, z, r) shows in one of them. */
export const shows = (G, p, x, z, r) => { x -= p.x; z -= p.z; return G.some(([a, b]) => a.x * z - a.z * x > -r && x * b.z - z * b.x > -r && (a.x + b.x) * x + (a.z + b.z) * z > -r * 2); };
