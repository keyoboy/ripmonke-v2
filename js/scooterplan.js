// The sea scooters of the Rift and the racks they hang in: what the game, its rules and the tool that makes the models have to agree on. All lengths in metres.
// The origin of a scooter is right between its two grips, and it looks along -z.
import { STILL } from './riftplan.js';

/** Where its two drill arms start: at x to the right and at -x to the left. Folded, they lie close to the hull. */
export const ARM = { x: .192, y: -.018, z: -.165 };
/** A drill arm. tip: from where it starts to the tip of the drill as long as it is pulled in. When it unfolds, wide: how far it moves away from the hull, side and up: how far it points outwards and upwards (radians; side less than 0: inwards; that way whoever holds the grips sees both drills and not only their backs), out: how much further the drill slides out. */
export const REACH = { tip: .506, wide: .180, side: -.10, up: .26, out: .235 };
/** The two grips, the same way. */
export const GRIP = { x: .170, y: 0, z: .010 };
/** The racks: [x, height of their origin, z, which way their front looks (radians, 0: along +z)]. They stand in the shallow water where the shore ends, and two scooters hang in each. Heights as in the plan. */
export const RACKS = [[-17.75, STILL - .36, -104.3, 1.15], [-17.0, STILL - .36, -106.0, .5]];
/** Where they hang in it: to the left and to the right, how high, and how far back. */
export const HANG = { x: .36, y: .40, z: -.35 };
export const COUNT = RACKS.length * 2;
/** The machine on the shore that buys ores: [x, height of its foot, z, which way it looks]. */
export const BUYER = [-18.8, STILL + .90, -98.0, 1.45];
