// The shape of the third level: the way down from the gate, the big hall with the lava sea, the canyon, the crystal garden and the
// place where something crashed. What halls and islands are is in shapes.mjs.
import { RAIL, GATE } from '../../js/caveplan.js'; import { SEA, SPILL, LAKE, LAVAS, STREAMS, SAUCER, PIT } from '../../js/abyssplan.js';
import { perlin, clamp, mix, smooth } from './noise.mjs'; import { hall, tunnel, shaft, cleft, col, tower, mesa, span, far, boulders, free, world } from './shapes.mjs'; import { tube, beyond } from './tube.mjs';

/** The big hall: lava nearly everywhere, and here and there a strip of shore along the walls. */
const deep = (x, z) => { const a = (x + 8) / 60, b = (z - 22) / 42, e = Math.hypot(a, b), s = .93 + .20 * perlin(a * 1.7 + 6, b * 1.7, 20); return mix(SEA - 6, SEA + 2.4, smooth(s - .06, s + .07, e)); };
/** The place of the crash: rubble that rises to the walls, a trench from the east where it came in, and a pool of lava. */
const line = (x, z, a, b, c, d) => { const X = c - a, Z = d - b, t = clamp(((x - a) * X + (z - b) * Z) / (X * X + Z * Z)); return [Math.hypot(x - a - X * t, z - b - Z * t), t]; };
const crash = (x, z) => {
  let y = -91.2 + 1.5 * perlin(x * .06, z * .06, 3) + .5 * perlin(x * .22, z * .22, 8) + 4 * smooth(.78, 1.12, Math.hypot((x - 22) / 44, (z + 53) / 26)); const [d, t] = line(x, z, 58, -60, 26, -57), g = smooth(7.5, 3, d) * smooth(0, .15, t); y += -2.2 * g + 1.7 * smooth(3.2, 1.2, Math.abs(d - 7.4)) * smooth(.05, .25, t);
  const s = far(x, z, SAUCER.x, SAUCER.z), a = Math.atan2(z - SAUCER.z, x - SAUCER.x); y += 1.5 * smooth(4.2, 0, Math.abs(s - SAUCER.r - 2.4)) * smooth(-.2, .5, -Math.cos(a) - .5 * Math.sin(a)); y = mix(y, SAUCER.y - 2.7, smooth(SAUCER.r + .4, SAUCER.r - 3, s)); y = mix(y, SAUCER.y - 1.86, smooth(5.4, 3, far(x, z, SAUCER.x, SAUCER.z + 21.2))); return mix(y, SPILL - 3.4, smooth(6.6, 4.4, far(x, z, 48, -66.5) * (1 + .2 * perlin(x * .2, z * .2, 6))));
};
/** The garden: terraces around a lake. */
export const lake = (x, z) => { const a = (x + 52) / 12.8, b = (z + 45) / 13.2; return Math.hypot(a, b) * (1 + .17 * perlin(a * 1.6 + 8, b * 1.6, 3) + .05 * perlin(a * 5, b * 5, 1)); };
const garden = (x, z) => { const e = lake(x, z), y = mix(LAKE - 5.4, LAKE + .75, smooth(.55, 1.06, e)) + clamp(e - 1.06, 0, 2) * 2.2 + 1.5 * smooth(.1, .3, perlin(x * .09, z * .09, 14)) * smooth(1.1, 1.5, e); return mix(y, LAKE - 3.2, smooth(5, 2.2, far(x, z, -53, -56.4))); }; // the waterfall has dug a hole of its own

const way = L => tunnel(L, { ends: undefined }), rails = tunnel([[GATE.x, GATE.y, GATE.z + 4, 1.5, 2.9], ...RAIL.slice(-2).map(([x, y, z]) => [x, y - .2, z, 1.5, 2.9])], { rough: .3, bumpy: .15, k: .5 }), hot = { rough: 1.6, kind: 'column' };
export const VOIDS = [
  rails, tunnel([[27.4, -30.05, -15.5, 1.5, 2.9], [20.4, -32.4, -22.5, 1.75, 3.1], [9.6, -36.4, -26.8, 1.75, 3.1], [-2, -40.2, -27.6, 1.9, 3.3], [-11, -42.2, -26.4, 2.4, 4]], { rough: .5, bumpy: .3 }),
  shaft(-15.4, -26, [[-39.4, 2.2], [-41.6, 3.3], [-48, 3.7], [-58, 3.3], [-68, 4.1], [-74, 4.4]]), // straight down, with chains to hold on to
  tunnel([[-15.4, -73.2, -26, 3, 4.6], [-12.6, -74.8, -21.6, 2.8, 4.6], [-9.6, -76.1, -17, 3.4, 5.4]], { rough: .6, bumpy: .3 }),
  // the big hall
  hall([-8, -82, 22], [60, 25, 42], deep, hot), hall([-50, -79, 40], [19, 16, 19], deep, hot), hall([34, -77, 46], [19, 17, 19], deep, hot), hall([41, -84, 3], [15, 15, 15], deep, hot), hall([-46, -83, 0], [17, 14, 15], deep, hot), hall([-8, -71, 58], [22, 13, 13], deep, hot), hall([-26, -62, 20], [17, 9, 17], deep, hot), hall([4, -61, 26], [15, 8, 16], deep, hot),
  ...STREAMS.map(({ at: [x, y, z], to: [a, b], w }) => hall([x - a * 2.4, y + .75, z - b * 2.4], [Math.abs(b) * w * .7 + Math.abs(a) * 4.4, 1.7, Math.abs(a) * w * .7 + Math.abs(b) * 4.4], y - .15, { rough: .5, bumpy: .2 })), // where the lava comes out
  // the canyon, and the place where it crashed
  cleft([[46, 7], [52.5, -1], [57, -11], [57.5, -21], [54.5, -30], [51.5, -37]], [[-63, .3], [-66.5, 3], [-74, 5.4], [-88, 6.4], [-100, 5.6], [-107, 4.8]], SEA - 5),
  hall([22, -82, -53], [44, 21, 26], crash, { rough: 1.5, kind: 'shard' }), hall([50, -84, -50], [17, 13, 18], crash, { rough: 1.4, kind: 'shard' }), hall([-8, -82, -46], [16, 12, 14], crash, { rough: 1.4, kind: 'shard' }), hall([20, -68, -52], [18, 9, 15], crash, { rough: 1.4, kind: 'shard' }), shaft(40, -61, [[-50.5, 2.4], [-55, 3.6], [-62, 6], [-72, 9]], { kind: 'shard' }),
  // the crystal garden
  hall([-50, -82, -44], [24, 16.5, 24], garden, { rough: 1.3 }), hall([-62, -83, -30], [13, 11, 12], garden, { rough: 1.2 }), hall([-40, -80, -58], [14, 13, 13], garden, { rough: 1.2 }), hall([-52, -70, -42], [14, 9, 14], garden, { rough: 1.2 }), hall([-34, -86, -36], [9, 7, 9], garden, { rough: 1 }),
  tunnel([[-56, -91, 13, 3, 5], [-61.4, -91.2, 3, 2.2, 3.8], [-63.4, -91.4, -7, 2, 3.5], [-59.4, -91.2, -16, 2.2, 3.8], [-55.4, -90.8, -23.4, 2.8, 4.8]], { rough: .6 }), tunnel([[-29.6, -90.4, -44, 2.6, 4.6], [-23, -90, -47.6, 2, 3.6], [-14.6, -90.6, -49, 2.8, 4.8]], { rough: .6 }),
];
/** Where you can stand in the big hall and in the canyon: [x, z, top, radius along x, radius along z]. */
export const ISLES = {
  camp: [-8, -15.5, -76, 17, 8.4, { foot: -108 }], post: [-5, 2.2, -78, 3.3, 2.9], heart: [-8, 24, -90, 13.4, 11.4], step: [-12.5, 28.4, -86.8, 6, 5], west: [-32, 15, -93, 6.6, 5.6], east: [14.4, 14.6, -92, 6.2, 5.6], far: [31, 22, -91, 8, 7], south: [10, 46, -94, 7.6, 6.6], ash: [-34, 43, -92.4, 7.2, 6.6],
  shore: [-57, 15, -91, 9.6, 10.6], dock: [43.6, 7, -88.6, 8.6, 9], shelf: [-9, 63.5, -79, 11, 6.2, { foot: -108 }], nest: [-51, 47, -86, 5.6, 5.6], perch: [38, 49, -84, 6, 5.6], rest: [57.2, -15.5, -90, 2.2, 2.0], pier: [52, -33.4, -90.6, 4.6, 4.2],
};
export const SOLIDS = [
  ...Object.values(ISLES).map(([x, z, y, a, b, o]) => mesa(x, z, y, a, b, { foot: SEA - 8, ...o })),
  // ledges down along the walls, and bridges that the lava left standing
  span([[6, -76.3, -13.6, 2, 3], [16, -78.6, -13.2, 1.6, 2.6], [25.6, -81.8, -9.4, 1.6, 2.6], [34, -85.2, -4, 1.8, 2.8], [41, -88.4, 3, 2.4, 3]]), span([[-22, -76.3, -12.6, 2, 3], [-32.6, -79.8, -11, 1.6, 2.6], [-43, -84.2, -6, 1.6, 2.6], [-51, -88, 2, 1.8, 2.8], [-56, -91, 10, 2.4, 3]]),
  span([[1.4, -90.6, 20, 1.9, 2.6], [6, -88.7, 17.6, 1.25, 1.7], [10.6, -91.9, 15.8, 1.9, 2.6]]), span([[-33, -93, 45.5, 5, 9], [-27.5, -83, 48.6, 3.8, 8], [-20, -76.4, 50.8, 2.8, 5.4], [-11, -74.2, 51.6, 2.4, 4], [-2.5, -76.6, 51.2, 2.8, 5.2], [4.4, -84, 49.6, 3.6, 7.6], [9, -94, 47.4, 4.8, 9]], { rough: .8, k: .9 }),
  // pillars from the sea to the roof
  tower(-27, 31, SEA - 8, -53, 4.4), tower(24, 4, SEA - 8, -55, 3.7), tower(-47, 27, SEA - 8, -57, 3.5), tower(24, 39, SEA - 8, -56, 4.0),
  // needles
  ...[[-18, 6, -94, 1.5], [3, 34, -95.5, 1.3], [21, 30, -96, 1.5], [-41, 5, -95, 1.7], [-1, 8, -96.6, 1.0], [-22, 42, -96, 1.2], [44, 33, -93, 2.0], [-58, 36, -93, 2.0], [35, 9, -96, 1.2], [-12, 41, -97, 1.0], [17, 25.4, -97.4, .9]].map(([x, z, y, r]) => mesa(x, z, y, r * .62, r * .55, { foot: SEA - 8, flare: 1.9, crag: .34, rough: .5 })),
  // the crash site and the garden
  tower(-5, -66, -96, -62, 2.6), tower(54, -52, -98, -66, 2.5), tower(-62, -50, -98, -66, 2.3), tower(-40, -36, -98, -68, 1.8),
];
/** Nothing falls where people walk. */
const PATHS = [[52, -33, 40, -40, 5], [40, -40, 28, -36, 5], [28, -36, 4, -36, 4.5], [4, -36, -14, -47, 4.5], [-16, -49, -8, -50, 4], [-55, -24, -46, -28, 4], [-46, -28, -34, -38, 3.6], [-34, -38, -30, -44, 3.6], [-66, -34, -55, -24, 3]];
const inWay = (x, y, z, R) => far(x, z, SAUCER.x, SAUCER.z) < SAUCER.r + 1.5 + R || far(x, z, 48, -66.5) < 7 + R || far(x, z, -53, -56.4) < 4 + R || PATHS.some(([a, b, c, d, r]) => line(x, z, a, b, c, d)[0] < r + R * .9);
SOLIDS.push(...boulders(909, 90, VOIDS.filter(v => v.hi[0] - v.lo[0] > 16 && v.floor(0, 0) > -900 && v.floor !== deep && v.kind !== 'column'), inWay).filter(b => free(b, VOIDS)));
export const BOUNDS = { lo: [-82, -109, -84], hi: [80, -24, 78] }, ALL = BOUNDS;
export const { near, plain, field, onFloor } = world(VOIDS, SOLIDS);

/** What the stone looks like around a place: [x, y, z, how far that reaches, colour, basalt]. */
export const LAND = [
  [28, -28, -10, 9, [.36, .28, .23], 0], [10, -36, -26, 10, [.34, .28, .25], 0], [-15, -46, -26, 8, [.31, .28, .29], 0], [-15, -64, -26, 9, [.25, .21, .21], 0], [-9, -75, -14, 10, [.235, .195, .185], 1],
  [-8, -84, 24, 40, [.185, .16, .155], 1], [-50, -84, 30, 26, [.20, .165, .155], 1], [38, -84, 30, 26, [.20, .165, .15], 1], [-8, -60, 24, 26, [.17, .165, .19], 1], [56, -84, -14, 16, [.21, .165, .15], 1], [52, -90, -32, 8, [.24, .21, .20], 1],
  [22, -84, -53, 30, [.27, .28, .33], 0], [22, -64, -53, 16, [.23, .25, .31], 0], [48, -90, -62, 9, [.24, .19, .18], 0], [-12, -86, -48, 10, [.27, .30, .33], 0], [-26, -88, -46, 7, [.27, .33, .33], 0],
  [-50, -84, -44, 20, [.22, .33, .31], 0], [-50, -68, -44, 14, [.20, .25, .34], 0], [-60, -90, -8, 8, [.25, .26, .25], 0],
];
/** At the gate the caves above begin: see field.mjs. */
export const gone = (x, y, z) => z > GATE.z && y > -36 && x > 20;
export const ROOF = 1e3, level = (x, y, z) => (x < -28 && z < -12 && y < -80 ? LAKE : -900), arid = (x, y, z, basalt) => basalt || (x > -28 && y < -56) || (y > -40 && x > 14);
export const cracks = (x, y, z, blot) => { const top = LAVAS.reduce((m, [h, a, b, c, d]) => (x > a && x < b && z > c && z < d ? Math.max(m, h) : m), -900); return smooth(top + 3.8, top + .2, y + 1.3 * blot); };
/** Sheets of lava, for the light: [height, x from, x to, z from, z to, how fine, is it there at x, z?]. */
export const SEAS = LAVAS.map(([y, a, b, c, d]) => [y, a, b, c, d, y === SEA ? 2 : 1, () => true]);
/** Hollow places that VOIDS does not know, because they are cut into the finished rock (pit.mjs): one can look around from in there too. */
export const ROOMS = [[PIT.x - 1.4, PIT.low + .3, PIT.z - 1.4, PIT.x + 1.4, PIT.y + .4, PIT.z + 1.4]], HOLLOW = (x, y, z) => y < -92 && y > -106 && z < -56 && z > -82 && x < -6 && x > -26 && (z > -72 || beyond(x, z) < .6) && tube(x, y, z) < -.4;
export const TRIS = 230000, SIDE = 24;
