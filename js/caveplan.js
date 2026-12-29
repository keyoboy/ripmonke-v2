// The caves under the giant tree: where everything is. The game reads this, and so does the tool that builds the rock (tools/caves).
// x and z are the same as in the forest, so the hole in the tree and the top of the drop are one place. y counts from the water of the big pool.
/** Is the hole in the floor of the giant tree open? false nails it shut again, under a sign that says SOON. */
export const OPEN = true;
/** The hole itself. */
export const HOLE = { x: -4.384, z: -22.268, r: .98 };
/** How high the big pool stands in the world, and how far below the tree it is: that is five seconds. */
export const BASE = -284, DROP = 104, TREE = BASE + DROP;
/** The caves begin where the maps above them end. */
export const LID = -175;
export const WATER = { pool: 0, pond: 1.4, flood: -30.4 }, LAVA = -42;

/** Points [x, y, z] of the railway, from the tunnel it comes out of at the top to the tunnel it leaves through at the bottom. */
export const RAIL = [
  [-76, 5.15, 50.5], [-68, 5.15, 48.6], [-59, 5.15, 46.6], [-50, 5.15, 45.6], [-42, 5.15, 45.2], [-34, 5.12, 45], [-27.5, 4.7, 45.8], [-21, 2.9, 48.6], [-14, -.4, 53.4], [-6.5, -4.2, 58.8],
  [2, -7.4, 62.8], [11, -9.2, 64.4], [22, -10.2, 64], [34, -11.6, 62], [42.5, -13.8, 57], [46.6, -16.4, 48.4], [43, -19, 40], [34.5, -21, 36.6], [28.6, -20.9, 36.1], [22.5, -20.9, 35.9], [15.4, -22.9, 35.6],
  [4.5, -25.1, 33], [-2.6, -26.8, 26], [-1.8, -28.3, 17], [5.4, -29.4, 10], [13, -29.85, 7.6], [20, -29.85, 7.3], [26.4, -29.85, 6], [30, -29.85, .6], [30, -29.85, -7], [27.4, -29.85, -15.5],
];
/** Between these points the rails are broken off, and the train flies. */
export const GAP = [18, 20];
/** Where water and lava come down the walls. at: the edge they leave the rock at, to: which way (x, z), v: how fast, w: how wide, y: what they fall into. */
export const FALLS = [
  { at: [-8.9, 14.97, -43.4], to: [0, 1], v: 4.6, w: 2.7, y: WATER.pool },
  { at: [61.2, -27.82, -48.9], to: [-1, 0], v: 3, w: 2.1, y: LAVA, hot: true },
  { at: [30.7, -13.55, 45.1], to: [-1, 0], v: 1.6, w: 2.2, y: LAVA, hot: true },
];
/** Seconds something takes to fall down there, and the place [x, z] where it lands. */
export const drops = f => Math.sqrt((f.at[1] - f.y) / 4.9), lands = f => [f.at[0] + f.to[0] * f.v * drops(f), f.at[2] + f.to[1] * f.v * drops(f)];
/** The two keycards where they wait to be found (blue in the water, red in the hat on the lava) and the key to the third level (in the broken tank in the lab), the readers and the padlock they belong in, and the bells of the train. The file with the caves says the same (see its spots). */
export const CARDS = [[72.272, -38, 31.681], [33.4, -41.95, -56.2], [-32, -37.74, -52.3]], READERS = [[4.241, -38.48, -55.48], [4.239, -38.48, -60.52], [30, -29.31, -5.87]], BELLS = [[-43.95, 6.3, 44.57], [20.297, -28.75, 8.789]];
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
/** The line that the wheels follow: RAIL with its corners rounded, and an arc through the air over the gap. Points [x, y, z, which point of RAIL that is, with decimals]. */
export const LINE = (() => {
  const P = RAIL, end = P.length - 1, out = [], put = q => { if (!out.length || far(q, out.at(-1)) > .02) out.push(q); };
  for (let i = 0; i <= end; i++) {
    if (!i || i === end || i === GAP[0] || i === GAP[1]) { put([...P[i], i]); continue; }
    if (i > GAP[0] && i < GAP[1]) { const a = P[GAP[0]], b = P[GAP[1]], c = P[i].map((v, k) => 2 * v - (a[k] + b[k]) / 2); for (let k = 1; k < 12; k++) { const t = k / 12; put([...mix(mix(a, c, t), mix(c, b, t), t), GAP[0] + (GAP[1] - GAP[0]) * t]); } continue; }
    const A = Math.min(.5, 3.2 / far(P[i - 1], P[i])), B = Math.min(.5, 3.2 / far(P[i], P[i + 1])), a = mix(P[i], P[i - 1], A), b = mix(P[i], P[i + 1], B); for (let k = 0; k <= 8; k++) { const t = k / 8; put([...mix(mix(a, P[i], t), mix(P[i], b, t), t), i - A + (A + B) * t]); }
  }
  return out;
})();
/** A stretch of it. */
export const rails = (from, to) => LINE.filter(p => p[3] >= from - 1e-6 && p[3] <= to + 1e-6);
/** The blast door: the middle of its foot, looking along +x. Behind it (to -x) is the lab, as deep as its floor. */
export const DOOR = { x: 3.4, y: -39, z: -58, w: 3.6, h: 3.3 };
/** The gate in the tunnel that the rails leave the last station through: the middle of its foot. Behind it (to -z) the third level begins, see abyssplan.js. */
export const GATE = { x: 30, y: -30.05, z: -6.4, w: 2.7, h: 2.5 };
/** Its wings hang this far in front of its middle and above its foot, and they swing back this far (radians). */
export const WING = { z: .42, y: .24, open: 1.52 };
/** The rooms of the lab: [x from, floor, z from, x to, ceiling, z to]. */
export const LAB = { lock: [-4, -39, -61, 2.8, -35.6, -55], hall: [-50, -39, -60, -4.3, -35.8, -56], desk: [-19.7, -39, -55.7, -6, -35.8, -45.5], flesh: [-50, -39, -55.7, -20, -32, -38], robots: [-30, -39, -77, -7, -33, -60.3], cell: [-43, -39, -76, -30.3, -34, -62], cold: [-62, -39, -64, -50.3, -35.4, -52] };
