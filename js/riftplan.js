// The Nerite Rift: the flooded caves at the end of the tunnel under the boulder. The map was made in Blender; tools/caves (LEVEL=4) turns it into
// assets/rift.bin. The game reads this, and so does that tool: where the tunnel runs, where there is water, lava, light and smoke. x, z as everywhere, y counts from
// the water of the big pool, like in caveplan.js.
/** Where the map sits in the caves. put() turns the map's own numbers (east, north, height over its lake) into a place here. */
export const MOVE = [-12, -112, -116], put = (x, y, z) => [x + MOVE[0], z + MOVE[1], MOVE[2] - y];
/** How high the lake stands. Everything below is full of water, but for four hollows in the rock that have air in them: each has a surface of its own. */
export const STILL = MOVE[1];
export const POCKETS = [['HUSH', -99, 53, -30], ['HONEYCOMB', 96, -5, -15], ['STILLBELL', -30, -73, -24], ['KILN', 90, 119, -51]].map(([name, ...q]) => { const [x, y, z] = put(...q); return { name, x, y, z, r: 13.4, up: 11, down: 6 }; });
/** The surface that belongs to a place, whether that is above or under it. */
export function surface(x, y, z) { if (y < STILL - 8) for (const p of POCKETS) if (y < p.y + p.up && y > p.y - p.down && (x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r) return p.y; return STILL; }
/** How deep a place is under water, 0 in the air. */
export const under = (x, y, z) => Math.max(0, surface(x, y, z) - y);

/** The tunnel from the bottom of the pit to the shore of the lake: [x, floor, z, half as wide as it is, how high]. */
export const WAY = [
  [-10.7, -95.7, -61, 2.3, 3.1], [-14.4, -95.95, -59.3, 1.75, 2.9], [-18.9, -97.0, -60.6, 1.65, 2.9], [-22.3, -98.7, -65.2, 1.8, 3.1], [-22.9, -100.3, -71.2, 1.65, 2.9], [-19.6, -101.8, -76.6, 1.7, 2.9],
  [-13.8, -103.3, -79.8, 1.75, 3.0], [-9.6, -104.7, -83.8, 2.7, 4.3], [-13.4, -106.8, -88.6, 1.75, 3.1], [-19.0, -109.0, -91.6, 1.8, 3.2], [-18.6, -110.4, -95.0, 2.2, 3.6], [-17.0, -110.95, -98.0, 2.7, 4.6],
];
/** Here, in the bend, one file ends and the next one begins: from there neither the pit nor the lake can be seen. to: which way the lake is. */
export const SEAM = { x: -16.7, y: -102.55, z: -78.2, to: [.8756, -.4831] };
/** Does this place belong to the Rift? Everything behind the bend does. */
export const riftIn = (x, y, z) => y < -109.5 || z < -84.2 || (y < -96.5 && z < -70 && x < 0 && (x - SEAM.x) * SEAM.to[0] + (z - SEAM.z) * SEAM.to[1] > 0);
/** Is this in the tunnel, or right next to it? */
export function inWay(x, y, z, wide = 1.6) { for (let i = 1; i < WAY.length; i++) { const a = WAY[i - 1], b = WAY[i], X = b[0] - a[0], Z = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * X + (z - a[2]) * Z) / (X * X + Z * Z))), f = a[1] + (b[1] - a[1]) * t; if (y > f - 1.2 && y < f + a[4] + 1 && Math.hypot(x - a[0] - X * t, z - a[2] - Z * t) < a[3] + (b[3] - a[3]) * t + wide) return true; } return false; }

/** The three waterfalls of the lake. at: the edge they leave the rock at, to: which way (x, z), v: how fast, w: how wide, y: what they fall into, run: how far they flow over the rock before that. */
export const FALLS = [[-8.62, 12.95, 8.98, 1.3, 1.75, 3.3], [-5.02, 15.0, 6.93, 1.17, 1.05, 3.0], [-.82, 16.15, 5.22, 1.33, 1.2, 3.1]].map(([x, y, z, v, w, run]) => ({ at: put(x, y, z), to: [0, 1], v, w, run, y: STILL }));
/** Light that falls in from above: [low end, high end, half as wide as it is]. */
export const SHAFTS = [[[-11.6, 9.3, -.6], [-6.6, 12.1, 15.4], 2.44], [[-9.7, 9.0, -.4], [-5.3, 11.4, 15.1], .91], [[-3.9, 9.4, -.8], [1.5, 12.4, 16.3], 3.27], [[-4.9, 9.9, -.4], [-.4, 12.5, 14.4], .98], [[6.0, 4.8, -.4], [10.6, 7.3, 15.2], 2.08], [[-5.0, 26.1, -19.2], [.9, 29.4, -2.2], 3.63], [[21.1, 11.9, -14.4], [25.1, 14.1, -2.9], 2.86], [[-26.6, 10.2, -15.6], [-22.1, 12.7, -2.5], 3.19]].map(([a, b, r]) => ({ a: put(...a), b: put(...b), r }));
/** The four volcanoes: the middle of the vent, how wide it is (half). */
export const VENTS = [['PELORUS', -1, 187, -114.9, 3.3], ['RIFTLET', -17, 184, -119.9, 2.2], ['BEACON', 21.75, 186.3, -117.8, 2.5], ['LAST CALDERA', -31.45, 236, -141.7, 3.8]].map(([name, x, y, z, r]) => ({ name, at: put(x, y, z), r }));
/** Black smoke that comes out of them and out of the chimneys: where, how high it goes, how wide it gets, how hot its foot glows. */
export const SMOKE = [...[[-1, 187, -114.4, 21, 5.2], [-17, 184, -119.5, 14, 3.4], [21.7, 186.3, -117.3, 15.5, 3.8], [-31.4, 236, -141.2, 23.5, 5.8]].map(l => [...l, 1]), ...[[-57, 161, -106.9], [-65, 158, -104.5], [-50, 164, -108.3], [-58, 170, -105.4], [17, 165, -119.4], [-12, 168, -121.2], [-22, 220, -148.5], [-40, 223, -150.2]].map(l => [...l, 14, 3.9, .35])].map(([x, y, z, high, wide, hot]) => ({ at: put(x, y, z), high, wide, hot }));
/** Sheets of lava on the ground: [height, x from, x to, z from, z to] of the oval they fill. */
export const POOLS = [[-129.63, -8.04, 8.02, 166.28, 181.85], [-129.71, -17.65, -2.36, 170.58, 187.56], [-129.5, 3.96, 20.02, 170.65, 189.51], [-129.58, -2.93, 14.91, 184.87, 199.25], [-154.73, -49.5, -12.54, 216.05, 232.09], [-154.61, -48.63, -35.38, 218.97, 247.27], [-154.76, -28.93, -11.09, 220.97, 249.27], [-112.36, 53.41, 62.58, 152.32, 161.76], [-112.36, 56.41, 65.58, 155.41, 164.85], [-112.36, 59.41, 68.58, 158.5, 167.94], [-112.36, 62.41, 71.58, 161.59, 171.03]].map(([h, x0, x1, y0, y1]) => [h + MOVE[1], x0 + MOVE[0], x1 + MOVE[0], MOVE[2] - y1, MOVE[2] - y0]);
/** How high the lava stands under a point, or null. */
export function melt(x, y, z) { for (const [h, a, b, c, d] of POOLS) if (y < h + 3 && y > h - 4 && ((x - (a + b) / 2) / (b - a) * 2) ** 2 + ((z - (c + d) / 2) / (d - c) * 2) ** 2 < 1) return h; for (const { at: [a, h, c], r } of VENTS) if (y < h + 3 && y > h - 4 && (x - a) ** 2 + (z - c) ** 2 < r * r * .8) return h; return null; }

/**
 * The rooms, as the map names them: where, how far each reaches, the colour of the haze in the distance and how thick it is, and which way to look for the best view of it (from, to).
 */
export const ROOMS = [
  ['STILLWATER', [0, -14, .9], [-3, 12, 3.4], 24, [.010, .062, .092], .020], ['THREE DOORS', [.9, -8.1, -5.3], [2, 6, -9], 12, [.008, .070, .092], .024], ['PRISM CHOIR', [-16.4, 9.6, -8.6], [-26, 14, -10.4], 13, [.012, .058, .125], .021], ['BELL VAULT', [1, 18.5, -11.9], [-3, 32, -11], 14, [.010, .058, .120], .020],
  ['FAN GARDEN', [19.2, 6.5, -8.5], [27, 16, -11.6], 14, [.012, .068, .078], .021], ['THE HALO', [4.6, 41.8, -16.7], [2, 55, -19], 13, [.010, .066, .092], .021], ['BLUE ORGAN', [-64, 4, -25], [-76, 10, -29], 15, [.008, .055, .092], .021], ['SUNKEN STEPS', [-42, -38, -31], [-50, -48, -34.5], 15, [.008, .064, .072], .021],
  ['BLIND WELL', [8, -58, -39], [15, -68, -43], 15, [.026, .034, .135], .021], ['MIRROR REEF', [49, -37, -30], [58, -46, -33.5], 15, [.010, .062, .056], .021], ['SALT CROWN', [65, 9, -24], [77, 14, -27.5], 15, [.012, .072, .108], .020], ['NEEDLE HALL', [-67, 49, -42], [-79, 57, -44], 16, [.010, .050, .102], .021],
  ['GREEN FAULT', [66, 49, -45], [78, 58, -49], 16, [.007, .082, .040], .021], ['STARFALL', [7, 78, -40], [1, 92, -43], 17, [.010, .062, .118], .019], ['AMETHYST GATE', [-51, 99, -63], [-61, 110, -65], 16, [.042, .024, .125], .021], ['CHALK CHANNEL', [54, 95, -62], [64, 106, -65], 16, [.009, .066, .068], .021],
  ['THE DROP', [2, 122, -69], [6, 134, -76], 16, [.018, .030, .085], .018], ['BLACK SMOKERS', [-57, 148, -99], [-57, 164, -107], 20, [.034, .022, .040], .021], ['PILLOW FIELDS', [63, 149, -96], [63, 162, -110], 20, [.014, .022, .052], .020], ['THREE FIRES', [9, 160, -102], [1, 184, -117], 32, [.020, .026, .070], .015],
  ['LAST CALDERA', [-22, 219, -127], [-31, 236, -143], 30, [.024, .022, .058], .016], ['HUSH', [-92, 49, -28.4], [-104, 56, -29], 12, [.008, .040, .060], .012], ['HONEYCOMB', [90, -9, -13.4], [101, -2, -14], 12, [.034, .024, .012], .012], ['STILLBELL', [-24, -69, -22.4], [-36, -77, -23], 12, [.008, .046, .030], .012], ['KILN', [84, 123, -49.4], [96, 115, -50], 12, [.036, .016, .008], .012],
].map(([name, from, to, r, haze, thick]) => ({ name, from: put(...from), to: put(...to), r, haze, thick }));
/** Which room a place is in: the one whose middle is closest for its size. */
export function roomAt(x, y, z) { let best = null, d = 1e9; for (const m of ROOMS) { const [a, b, c] = m.to, [e, f, g] = m.from, q = Math.min(Math.hypot(x - a, y - b, z - c), Math.hypot(x - e, y - f, z - g)) / m.r; if (q < d) { d = q; best = m; } } return best; }
/** Where somebody arrives who did not come through the tunnel: on the shore, with the waterfalls ahead. */
export const SHORE = { x: -17.6, y: -110.4, z: -96.6, yaw: .12 };
/** The portal back to the forest, beside the way to the water: [x, y, z, which way it looks]. */
export const HOME = [-14.9, -111.15, -98.5, -1.1];

/**
 * What lives in the water. long: metres from nose to tail, need: how much room there has to be around the way they swim, apart: how far from that way the outer ones keep, pace: metres a second, train: how many metres long the school is.
 */
export const FISH = {
  neon: { long: .12, need: .55, apart: .5, pace: .62, train: 2.8 }, silver: { long: .28, need: 1.0, apart: 1.1, pace: 1.15, train: 6.5 }, reef: { long: .3, need: .7, apart: .9, pace: .42, train: 9 }, clown: { long: .19, need: .5, apart: .6, pace: .34, train: 5 },
  angel: { long: .34, need: .8, apart: .8, pace: .38, train: 6 }, ghost: { long: .36, need: .7, apart: .8, pace: .30, train: 8 }, lantern: { long: .22, need: .8, apart: 1.2, pace: .45, train: 7 }, ember: { long: .3, need: .8, apart: .9, pace: .60, train: 8 },
  ray: { long: 1.7, need: 1.45, apart: .5, pace: .85, train: 11 }, jelly: { long: .62, need: .85, apart: .9, pace: .16, train: 20 }, giant: { long: 1.6, need: 1.4, apart: .4, pace: .48, train: 14 },
};
/** The schools: [kind, the room they live in, how many, how far they get from the middle of it, a place to start from if that middle is no good]. The ways they swim are worked out by tools/caves/shoals.mjs and come with the map. */
export const SCHOOLS = [
  ['silver', 'STILLWATER', 90, 9, [-12.4, -117.4, -108]], ['neon', 'STILLWATER', 88, 8, [-12, -115, -103]], ['giant', 'STILLWATER', 1, 9, [-13, -119, -111]], ['neon', 'THREE DOORS', 88, 8], ['angel', 'PRISM CHOIR', 12, 9], ['neon', 'PRISM CHOIR', 72, 8], ['jelly', 'BELL VAULT', 8, 9], ['silver', 'BELL VAULT', 60, 10],
  ['reef', 'FAN GARDEN', 34, 10], ['clown', 'FAN GARDEN', 25, 7], ['jelly', 'THE HALO', 7, 8], ['lantern', 'THE HALO', 42, 9], ['ghost', 'BLUE ORGAN', 18, 10], ['ray', 'BLUE ORGAN', 2, 12], ['reef', 'SUNKEN STEPS', 31, 10], ['giant', 'SUNKEN STEPS', 2, 11],
  ['ghost', 'BLIND WELL', 20, 10], ['jelly', 'BLIND WELL', 7, 9], ['clown', 'MIRROR REEF', 28, 8], ['reef', 'MIRROR REEF', 36, 11], ['angel', 'SALT CROWN', 15, 10], ['neon', 'SALT CROWN', 80, 9], ['ghost', 'NEEDLE HALL', 16, 11], ['lantern', 'NEEDLE HALL', 38, 11],
  ['reef', 'GREEN FAULT', 25, 11], ['neon', 'GREEN FAULT', 88, 10], ['ray', 'STARFALL', 3, 14], ['lantern', 'STARFALL', 64, 12], ['jelly', 'STARFALL', 8, 12], ['angel', 'AMETHYST GATE', 16, 11], ['ghost', 'AMETHYST GATE', 15, 11], ['silver', 'CHALK CHANNEL', 90, 13],
  ['giant', 'CHALK CHANNEL', 2, 12], ['ray', 'THE DROP', 3, 14], ['silver', 'THE DROP', 120, 14], ['jelly', 'THE DROP', 9, 13], ['ember', 'BLACK SMOKERS', 28, 15], ['ghost', 'BLACK SMOKERS', 15, 14], ['ember', 'PILLOW FIELDS', 30, 14], ['ember', 'THREE FIRES', 38, 22],
  ['lantern', 'THREE FIRES', 54, 20], ['ember', 'LAST CALDERA', 35, 20], ['giant', 'LAST CALDERA', 2, 18], ['neon', 'HUSH', 40, 6], ['ghost', 'STILLBELL', 10, 6], ['ember', 'KILN', 15, 6], ['clown', 'HONEYCOMB', 17, 6],
];
