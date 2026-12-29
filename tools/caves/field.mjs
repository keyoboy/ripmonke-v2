// The shape of the caves under the giant tree, and what else the builder has to know about them. What halls and tunnels are is in shapes.mjs.
import { HOLE, RAIL, GAP, LAVA, WATER, DROP, DOOR, LAB, GATE } from '../../js/caveplan.js';
import { perlin, clamp, mix, smooth } from './noise.mjs'; import { lerpList, box, hall, room, tunnel, bore, cavern, col, far, boulders, free, world } from './shapes.mjs';

/** The lake under the drop. Its shore is not a circle. */
export const lake = (x, z) => { const a = (x + 6) / 15, b = (z + 24.6) / 13.4; return Math.hypot(a, b) * (1 + .16 * perlin(a * 1.7 + 4, b * 1.7, 2.2) + .06 * perlin(a * 5, b * 5, 7)); };
const beach = (x, z) => { const e = lake(x, z); return mix(-8.6, .5, smooth(.52, 1.07, e)) + clamp(e - 1.07, 0, 2) * 1.5; };
const geode = (x, z) => { const e = far(x, z, -50, -3) * (1 + .14 * perlin(x * .22, z * .22, 5)); return 3.6 - 4.6 * smooth(9.5, 3.6, e) + .5 * smooth(-1, 12, z) + .9 * perlin(x * .16, z * .16, 9); };
export const flooded = (x, z) => { const a = (x - 58) / 15.5, b = (z - 12) / 12.6; return Math.hypot(a, b) * (1 + .14 * perlin(a * 1.8, b * 1.8, 12) + .05 * perlin(a * 6, b * 6, 3)); };
const drowned = (x, z) => { const e = flooded(x, z); return mix(-39.4, -29.95, smooth(.62, 1.06, e)) + clamp(e - 1.06, 0, 2) * .8; };
/** Where the lava stands: a lake, with a shore along the south and rocks in it. */
export const molten = (x, z) => { const a = (x - 39) / 19.5, b = (z + 48.5) / 14.6; return Math.hypot(a, b) * (1 + .15 * perlin(a * 2 + 9, b * 2, 4) + .05 * perlin(a * 6, b * 6, 8)); };
const embers = (x, z) => { const e = molten(x, z); return mix(-45.4, -39.6, smooth(.74, 1.03, e)) + clamp(e - 1.03, 0, 2) * 1.6; };

/** The canyon the railway crosses twice: middle [x, z], and how wide it is at every height. */
const RIFT = [[23, 21], [21.4, 30], [23.4, 40], [22, 52], [24.6, 62], [23.4, 71]], WIDE = [[12, .2], [9, 2.4], [2, 5.2], [-8, 6.8], [-20, 7.4], [-34, 6.2], [-40, 5.4], [-47, 4.6]];
const rift = { ...box([12, -46.5, 17], [34, 13, 76]), rough: 1.7, bumpy: .4, k: .8, kind: 'column', floor: () => -45.4, shape: (x, y, z) => { let best = 1e9; for (let i = 1; i < RIFT.length; i++) { const [a, b] = RIFT[i - 1], [c, d] = RIFT[i], X = c - a, Z = d - b, t = clamp(((x - a) * X + (z - b) * Z) / (X * X + Z * Z)); best = Math.min(best, Math.hypot(x - a - X * t, z - b - Z * t)); } return best - lerpList(WIDE, y); } };

const railway = (from, to, o) => tunnel(RAIL.slice(from, to + 1).map(([x, y, z]) => [x, y - .2, z, 1.5, 2.9]), { rough: .3, bumpy: .15, k: .5, ...o });
export const VOIDS = [
  bore(HOLE.x, HOLE.z, [[104, 1.0], [101.4, 1.04], [99, 1.5], [95, 2.7], [88, 3.7], [70, 4.3], [50, 3.8], [36, 4.7], [27, 6.4], [19, 9.5], [13, 11]]),
  ...cavern([-3, 9, -21], [23, 15.6, 19.6], beach, 5, 8, { rough: 1.25 }), hall([13, 5.5, -11.5], [11, 8, 9], beach), hall([-14, 9, -33.5], [10, 10.5, 9], beach),
  tunnel([[-19, .9, -26.5, 2.2, 3.6], [-26, 1.2, -29, 1.8, 3.2], [-32, 1.8, -33.4, 1.6, 3], [-38, 2.3, -38, 2, 3.4]]),
  ...cavern([-47, 7, -42], [11.4, 9.2, 10.4], (x, z) => 2.4 + .7 * perlin(x * .2, z * .2, 1) + .7 * smooth(-44, -52, z), 21, 6, { kind: 'shard' }),
  tunnel([[-49, 2.8, -34, 2, 3.4], [-54.6, 3.5, -29.4, 1.6, 3], [-60, 4.1, -24.4, 1.6, 3], [-58.6, 4, -17.6, 2.1, 3.6]]),
  ...cavern([-54, 11, -3.5], [18, 14.5, 17], geode, 33, 7, { kind: 'shard', rough: 1.2 }),
  tunnel([[-58, 3.9, 9, 2, 3.4], [-61.6, 4.4, 16, 1.5, 2.8], [-60.4, 4.9, 23, 1.45, 2.6], [-55, 5, 29.6, 1.6, 2.8]], { rough: .45 }),
  room([-46, 12.4, 42], [16.6, 8.6, 14.2], 5, 5, { rough: 1.3, bumpy: .35, kind: 'shard' }), hall([-40, 14, 38], [9, 9, 9], 5, { bumpy: .35, kind: 'shard' }), hall([-57, 13, 34], [7, 8, 7], 5, { bumpy: .35, kind: 'shard' }), hall([-37, 12, 51], [7, 7, 7], 5, { bumpy: .35, kind: 'shard' }),
  tunnel([[-58, 5, 35, 1.5, 2.7], [-66, 5.2, 32.4, 1.35, 2.5], [-72, 5.4, 26.6, 1.35, 2.5], [-73, 5.6, 20, 1.5, 2.6]], { rough: .4, bumpy: .3 }), hall([-73, 6.6, 17], [3.6, 3, 3.8], 5.6, { rough: .8, bumpy: .4, kind: 'shard' }),
  tunnel([[-46, 5, 54, 1.5, 2.7], [-43.4, 5, 61, 1.35, 2.5], [-37, 5, 67.4, 1.35, 2.5], [-29.4, 5.1, 70.4, 1.5, 2.6]], { rough: .4, bumpy: .3 }), hall([-26, 6.4, 71], [4, 3, 3.6], 5.2, { rough: .8, bumpy: .4, kind: 'shard' }),
  hall([-8.6, 15.3, -46.2], [2.3, 1.5, 4.2], 14.6, { rough: .4, bumpy: .3 }), hall([63.6, -27.2, -49], [4, 1.5, 1.9], -28.2, { rough: .4, bumpy: .3 }), hall([32.2, -12.9, 45], [3.6, 1.4, 1.8], -13.9, { rough: .4, bumpy: .3 }), // where water and lava come out of the rock: see FALLS
  room([3.0, -37.2, -58], [1.6, 1.9, 2.1], .15, -39.02, { rough: 0, bumpy: 0, k: .15 }), // behind this the lab begins: see lab.mjs
  railway(0, 3), railway(5, 13), railway(13, 18), railway(20, RAIL.length - 1), rift,
  hall([23.5, -26, 7], [11, 6.8, 9], -30.02, { bumpy: .3 }), hall([22.4, -26.6, 17.5], [2.6, 2.3, 4], -28.6, { rough: .5 }),
  tunnel([[31, -30, 10.4, 2, 3.4], [36.5, -29.9, 8.6, 2, 3.4], [41, -29.8, 5, 2.2, 3.6]]),
  ...cavern([54, -25.4, 9], [19, 12, 16], drowned, 47, 7, { rough: 1.15 }), hall([62.5, -26, 18], [12, 9.4, 10.5], drowned),
  tunnel([[60.5, -36.4, 16.2, 2.2, 3.2], [64.5, -37.4, 21, 2.2, 3.4], [69, -38.8, 27, 1.7, 2.8], [73, -38.2, 32.6, 1.6, 2.7], [72.4, -36, 38.4, 1.9, 3.2], [70.5, -32.6, 42.4, 2.2, 3.6]]), hall([69, -29, 44.6], [6, 4.2, 5.4], (x, z) => -29.9 - 3.6 * smooth(3.4, 1.2, far(x, z, 70.6, 42.2))),
  tunnel([[50, -29.8, -5, 2, 3.4], [47, -30.6, -13, 1.7, 3.1], [49.4, -33.6, -20, 1.7, 3.1], [46, -37.2, -26.4, 1.8, 3.2], [42.4, -39.2, -31.6, 2.2, 3.8]]),
  ...cavern([39, -33.6, -46.5], [22.5, 14.5, 19], embers, 58, 7, { rough: 1.5, kind: 'column' }), hall([21, -34.4, -55], [13, 10, 12], embers, { rough: 1.3, kind: 'column' }),
  tunnel([[15.5, -39.2, -57, 2.6, 4.6], [9, -39.05, -58, 3, 4.8]], { rough: .4, bumpy: .2 }), room([8.6, -36, -58], [5.4, 3.4, 4.4], 1, -39.02, { rough: .4, bumpy: .1, k: .4 }),
];
export const PIERS = [ // where you can walk over the lava, from the landing in the south to the far side
  [41.5, -36.6, 1.5], [40.2, -39.2, .95], [42.4, -41.6, .85], [40.4, -44, 1.0], [37.6, -45.6, .9], [36.6, -48.6, 2.4], [33.4, -46.6, .8], [30.6, -48.4, .95], [28, -50.4, .85], [25.4, -52.2, 1.1], [46, -43.4, .8], [48.8, -46, 1.6],
];
const PILLARS = [
  col(-20.5, -12.5, -1, 22, 2.1, 1.7), col(10.5, -30, -9, 20, 1.6, 1.9), col(17, -8, -1, 14, 1, 1.2), // the pool
  col(-52, -47, 0, 16, 1.2, 1.7), col(-41, -37, 0, 14, .9, 1.3), // the first crystals
  col(-62, -9, 0, 24, 2.2, 2.4), col(-45, 7, 0, 22, 1.7, 2.2), col(-42, -9, 0, 20, 1.3, 1.9), // the geode
  col(-36, 36, 3, 22, 1.7, 2.0), col(-54, 50, 3, 22, 1.8, 2.2), // the mine
  col(44, -1, -32, -12, 1.6, 2.1), col(66, 3, -40, -14, 1.5, 2.1), col(52, 21, -41, -14, 1.7, 2.1), // the flooded cave
  col(48.8, -46, -46, -20, 1.5, 2), col(29, -38, -46, -20, 1.6, 2.2), col(52, -57, -46, -20, 2.0, 2.6), col(22, -46, -46, -24, 1.3, 1.9), // the lava caves
  ...PIERS.map(([x, z, r], i) => col(x, z, -47, -41.45 + [.35, .1, 0, .15, .3, .75, .2, .1, .25, .6, .2, .7][i], r * 1.25, r, { k: .25, rough: .18, flat: true })),
];

/** Boulders that fell off the walls and lie at their feet, but never where people walk. */
const PATHS = [[10.5, -9, 18, -11.5, 4.2], [8, -14, 9, -14, 2.4], [-20, -14, -16, -14, 2], [-4, -10, 14, -9, 3], [-18, -27, -4, -9, 3.4], [-50, -46, -38, -38, 3], [-58, -17, -58, 9, 3], [-55, 30, -40, 44, 4.5], [-60, 46, -30, 45, 3.2], [14, 8, 33, 10, 4], [30, 5, 30, -4, 3], [38, 6, 50, -5, 3.4], [42, -32, 42, -37, 3.4], [42, -33, 22, -55, 3], [22, -55, 12, -57, 4]];
const inWay = (x, y, z, R) => PATHS.some(([a, b, c, d, r]) => { const X = c - a, Z = d - b, t = clamp(((x - a) * X + (z - b) * Z) / (X * X + Z * Z)); return Math.hypot(x - a - X * t, z - b - Z * t) < r + R * .9; }) || VOIDS.some(v => v.ends?.some(e => Math.abs(e[1] - y) < 5 && Math.hypot(e[0] - x, e[2] - z) < 3.2 + R));
const BOULDERS = boulders(4242, 170, VOIDS.filter(v => v.hi[0] - v.lo[0] > 16 && v.floor(0, 0) > -900 && v !== rift), inWay), SOLIDS = [...PILLARS, ...BOULDERS.filter(b => free(b, VOIDS))];
/** Where there is rock to look for, and where there is anything at all: the lab lies behind the rock. */
export const BOUNDS = { lo: [-80, -49, -76], hi: [80, 107, 80] }, ALL = { lo: [-80, -49, -91], hi: BOUNDS.hi };
export const { near, plain, field, onFloor } = world(VOIDS, SOLIDS);

/** What the stone looks like around a place: [x, y, z, how far that reaches, colour, basalt]. */
export const LAND = [
  [-3, 7, -21, 24, [.36, .41, .45], 0], [13, 6, -11, 9, [.40, .42, .42], 0], [-4.4, 30, -22, 12, [.31, .34, .38], 0], [-4.4, 62, -22, 18, [.30, .30, .34], 0], [-4.4, 86, -22, 10, [.36, .30, .25], 0], [-4.4, 101, -22, 7, [.30, .20, .12], 0],
  [-28, 3, -31, 6, [.34, .35, .40], 0], [-47, 6, -42, 13, [.31, .27, .42], 0], [-59, 5, -24, 7, [.33, .28, .42], 0], [-54, 9, -3, 19, [.35, .28, .44], 0], [-60, 6, 20, 8, [.42, .32, .28], 0], [-46, 10, 42, 18, [.50, .36, .24], 0], [-72, 7, 22, 9, [.48, .34, .23], 0], [-36, 7, 66, 11, [.48, .34, .23], 0],
  [-14, 1, 53, 9, [.44, .32, .23], 0], [6, -7, 63, 9, [.36, .27, .21], 0], [23, -14, 45, 17, [.25, .20, .19], 1], [23, -36, 45, 16, [.21, .16, .15], 1], [43, -15, 52, 10, [.34, .26, .21], 0], [2, -26, 28, 10, [.36, .28, .23], 0], [23, -26, 7, 12, [.40, .32, .26], 0],
  [38, -27, 6, 6, [.33, .34, .30], 0], [56, -27, 11, 18, [.27, .37, .33], 0], [71, -37, 32, 9, [.24, .36, .33], 0], [69, -29, 44, 7, [.32, .40, .35], 0], [48, -31, -13, 6, [.32, .29, .27], 0], [46, -36, -25, 6, [.25, .21, .20], 1], [38, -34, -47, 22, [.19, .165, .16], 1], [21, -35, -55, 12, [.20, .17, .165], 1], [9, -36, -58, 6, [.31, .31, .32], 0], [29, -28, -12, 6, [.36, .28, .23], 0],
];
/** Rock that is left out, although there is a hollow behind it: at the blast door, where rooms begin, and at the gate, where the third level goes on (abyss.mjs). */
export const gone = (x, y, z) => (x < DOOR.x - .65 && y < DOOR.y + 6 && z < DOOR.z + 6) || (z < GATE.z - .2 && z > -20 && x > 22 && x < 34 && y > -33.5 && y < -25);
/** Everything above this is open. */
export const ROOF = DROP;
/** How high water stands around a point, and whether the stone is dry there anyway. */
export const level = (x, y, z) => (x < -34 ? WATER.pond : y > -20 ? WATER.pool : x > 34 && z > -13 ? WATER.flood : -900), arid = (x, y, z, basalt) => (x < -34 && z > 10) || basalt || (y < -8 && x < 36);
/** Cracks that glow, right above the lava. blot: a little noise. */
export const cracks = (x, y, z, blot) => ((y < LAVA + 9 && z > 14) || z < -28 ? smooth(LAVA + 3.4, LAVA + .2, y + 1.1 * blot) : 0);
/** Sheets of lava, for the light: [height, x from, x to, z from, z to, how fine, is it there at x, z?]. */
export const SEAS = [[LAVA, 14, 62, -68, -29, 1.2, (x, z) => molten(x, z) < 1.08], [LAVA, 15, 32, 14, 78, 1.2, () => true]];
/** Rooms that are not hollows in the rock: [x from, floor, z from, x to, ceiling, z to]. */
export const ROOMS = Object.values(LAB);
/** How many triangles the rock may have, and how big the pieces are that all of it is cut into. */
export const TRIS = 210000, SIDE = 15;
