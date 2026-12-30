// The third level of the mine, far below the caves: where everything is. The game reads this, and so does the tool that builds the rock
// (tools/caves, LEVEL=3). x and z are the same as everywhere, y counts from the water of the big pool, like in caveplan.js.
/** How high the lava sea stands, the pool of lava next to the flying saucer, and the lake in the crystal garden. */
export const SEA = -100, SPILL = -92.7, LAKE = -92;
/** Everything deeper than this belongs to the third level, and the tunnel behind the gate does too. */
export const EDGE = -50;
/** Sheets of lava: [height, x from, x to, z from, z to]. */
export const LAVAS = [[SEA, -74, 58, -26, 72], [SEA, 42, 70, -40, 16], [SPILL, 38, 58, -76, -57]];
/** Sheets of water. */
export const WATERS = [[LAKE, -70, -34, -62, -28]];
/** Where lava and water come out of the walls. at: the edge they leave the rock at, to: which way (x, z), v: how fast, w: how wide, y: what they fall into. */
export const STREAMS = [
  { at: [-38, -68, 57], to: [.35, -.94], v: 3.4, w: 5.2, y: SEA, hot: true },
  { at: [26, -70, 55], to: [-.42, -.91], v: 3.0, w: 4.0, y: SEA, hot: true },
  { at: [-63, -74, 30], to: [.98, -.2], v: 2.8, w: 3.6, y: SEA, hot: true },
  { at: [21, -69, -16.5], to: [.1, .995], v: 5.6, w: 4.4, y: SEA, hot: true },
  { at: [-53, -75.5, -64.2], to: [.05, .999], v: 4.4, w: 3.0, y: LAKE },
];
/** The flying saucer: its middle on the ground, how it is turned and tilted, and how big it is. */
export const SAUCER = { x: 15, y: -89.9, z: -57, r: 17, turn: 0, tilt: [.05, .08] };
/** Its door, seen from the middle of its deck: it looks along +z, and w and h say how big the hole is. The hatch folds down and is the ramp. */
export const HATCH = { z: 18.06, w: 2.3, h: 2.2, open: 2.0 };
/** The levers that open it, one outside next to the door and one inside: [x, y, z, which way they look]. */
export const LEVERS = [[1.41, .08, 18.02, 0], [1.13, .74, 16.5, -1.5708]];
/**
 * The big pit next to the saucer, the way down to the Nerite Rift: at its bottom the tunnel starts that riftplan.js knows. x, z: its middle, y: its rim, r: how wide its mouth is (half),
 * wide: and further down, low: its bottom. path: the ledge in its wall that leads up again: from: at which angle it starts (right next to the tunnel), turns: how far around it goes, up: how far
 * under the rim it ends.
 */
export const PIT = { x: -10.7, z: -61, y: -90.25, r: 1.95, wide: 3.1, low: -95.7, path: { from: .75 - .53 * Math.PI * 2, turns: .53, up: .7 } };
/** Where that path is, k from 0 at the bottom to 1 under the rim, r metres from the middle of the pit. */
export const winding = (k, r = 2.5) => { const { from, turns, up } = PIT.path, a = from + k * turns * Math.PI * 2; return [PIT.x + Math.cos(a) * r, PIT.low + (PIT.y - up - PIT.low) * k, PIT.z + Math.sin(a) * r]; };
/**
 * The boulder on top of it: how big it is (half), which way it rolls when it is pushed (x, z), how far, until it drops into a hollow at the foot of the wall, how high its middle lies over
 * the rim as long as it sits in the mouth of the pit, how many seconds it rolls, and how high its middle is over the rim on the way, every 20 cm (measured on the finished rock).
 */
export const BOULDER = { r: 2.3, to: [-.985, .174], far: 4.2, up: 1.159, secs: 4.6, way: [1.159, 1.321, 1.551, 1.718, 1.861, 1.977, 2.076, 2.171, 2.241, 2.311, 2.399, 2.462, 2.509, 2.539, 2.567, 2.564, 2.545, 2.509, 2.457, 2.383, 2.333, 2.302, 2.47] };
/** What keeps everybody out of the pit as long as the boulder lies on it: a disc nobody sees, right under the rim. */
export const LID = { y: PIT.y - .32, r: PIT.r + .3 };
/** The hand prints on it, seen from its middle: two pairs for two players, side by side, left hand first. n: which way a print looks. */
export const PRINTS = [-.4, .4].map(side => [1, -1].map(hand => { const h = .48 - BOULDER.up, a = Math.atan2(-BOULDER.to[1], -BOULDER.to[0]) + side + hand * .074, r = Math.sqrt(BOULDER.r ** 2 - h * h), p = [Math.cos(a) * r, h, Math.sin(a) * r]; return { p, n: p.map(v => v / BOULDER.r) }; }));
/** The gems that grow down there, and how many coins one of them is worth. */
export const GEMS = [{ name: 'AMETHYST', pay: 10, color: 0x9a4bff }, { name: 'TOPAZ', pay: 15, color: 0xffa01c }, { name: 'EMERALD', pay: 20, color: 0x1fe068 }, { name: 'SAPPHIRE', pay: 25, color: 0x1f5cff }, { name: 'RUBY', pay: 35, color: 0xff1430 }, { name: 'DIAMOND', pay: 60, color: 0xd6f2ff },
  { name: 'VOLCANO CRYSTAL', pay: 109, color: 0xff5a1a }, { name: 'OPAL', pay: 70, color: 0xffd9ec }, { name: 'BLOOD CRYSTAL', pay: 40, color: 0xc40a1e }, { name: 'BLACK BLOOD CRYSTAL', pay: 20, color: 0x5a0c1a }, { name: 'STARDUST', pay: 250, color: 0xffe9a8 }];
/** The tunnel from the gate to the top of the shaft, along its floor, and the middle of the shaft. */
const WAY = [[30, -30, -6.6], [27.4, -30.05, -15.5], [20.4, -32.4, -22.5], [9.6, -36.4, -26.8], [-2, -40.2, -27.6], [-11, -42.2, -26.4]], SHAFT = [-15.4, -26];
/** Does this point belong to the third level? Everything far down does, and so does the way there, right behind the gate. */
export function deepIn(x, y, z) {
  if (y < EDGE) return true; if (y > -22 || z > -6.6) return false; if (y < -34 && Math.hypot(x - SHAFT[0], z - SHAFT[1]) < 7) return true;
  for (let i = 1; i < WAY.length; i++) { const a = WAY[i - 1], b = WAY[i], d = b.map((v, k) => v - a[k]), t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - 1.2 - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); if (Math.hypot(x - a[0] - d[0] * t, y - 1.2 - a[1] - d[1] * t, z - a[2] - d[2] * t) < 5) return true; } return false;
}
/** Which part of it a point is in. */
export function partOf(x, y, z) {
  if (y > -50 || (y > -70 && Math.hypot(x - SHAFT[0], z - SHAFT[1]) < 7)) return 'shaft'; if (Math.hypot(x - SAUCER.x, z - SAUCER.z) < SAUCER.r && y > SAUCER.y - 1.6 && y < SAUCER.y + 4.4) return 'ship';
  return x < -28 && z < -14 ? 'garden' : z < -27 && x > -26 ? 'crash' : 'hall';
}
