// The mouth follows the 72 cm forest grid. The tunnel continues below the
// stream, well above the threshold for falling into another map.
export const START = 3.04, COVER = 7.36, Z = -.12, HALF = 1.44;
export const STEPS = 36, RUN = .27, RISE = .15, TO = START + STEPS * RUN, FLOOR = -STEPS * RISE;
export const W = 7.8, LENGTH = 18.4, END = TO + LENGTH, MIRROR = END - .55;
export const cutMall = (x, z, size) => x < COVER - .001 && x + size > START + .001 && z < Z + HALF - .001 && z + size > Z - HALF + .001;
export const onStairs = (x, z) => x >= START && x <= TO && Math.abs(z - Z) <= HALF;
export const inHall = (x, z) => x >= TO && x <= END && Math.abs(z - Z) <= W;
export const slope = x => Math.max(FLOOR, Math.min(0, -(x - START) * RISE / RUN));
/** The creek and the arcade occupy the same map coordinates at different heights. */
export function mallGround(x, z, y) {
  if (onStairs(x, z) && (x < COVER || y < -1)) return slope(x);
  if (inHall(x, z) && y < -1.2) return FLOOR;
  return null;
}
export const BAYS = 4, BAYSIZE = 4.3, SLOTS = 5;
export const bayX = k => TO + LENGTH / 2 + (k - 1.5) * BAYSIZE;
