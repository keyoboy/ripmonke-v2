// The chains that hang from the roof of the caves, to swing on: [x, z, how low they reach, a height from which the roof can be seen, or the beam they hang from].
// How they move and how you hold on to them is in js/chains.js.
/** Logs across the rift: [height, z, an x between the walls, where the chains are fastened]. */
export const BEAMS = [[1.8, 60.8, 22.4, [22.4]], [-.2, 56.4, 22.8, [22.8]], [-2.2, 52.0, 22.2, [22.2]], [-4.2, 47.6, 22.0, [22.0]], [-6.2, 43.2, 22.6, [22.6]], [-8.4, 38.8, 22.2, [26.4, 22.2, 18.2]]];
const off = (x, z, low) => [x, z, low, BEAMS.find(b => b[1] === z)[0] - .28, true];
export const ROPES = [
  // once around the big pool. They reach into the water, so that swimmers can climb up
  [-.4, -18.6, -.1, 4], [-4.8, -17.0, -.1, 4], [-9.2, -17.8, -.1, 4], [-13.0, -20.8, -.1, 4], [-14.4, -25.4, -.1, 4], [-11.6, -29.4, -.1, 4], [-6.8, -31.2, -.1, 4], [-2.0, -30.2, -.1, 4], [1.8, -27.2, -.1, 4], [2.6, -22.8, -.1, 4],
  // down through the rift, from the upper bridge to the lower one, and across the gap where the rails are broken off
  off(22.4, 60.8, -12.0), off(22.8, 56.4, -14.0), off(22.2, 52.0, -16.2), off(22.0, 47.6, -18.4), off(22.6, 43.2, -20.6), off(26.4, 38.8, -23.4), off(22.2, 38.8, -23.6), off(18.2, 38.8, -24.2),
  // over the lava, from stone to stone and once around the lake
  [40.9, -41.4, -40.7, -36], [38.6, -45.2, -40.7, -36], [33.4, -48.2, -40.7, -36], [28.4, -48.8, -40.7, -36], [42.6, -47.6, -40.7, -36], [41.4, -52.2, -40.7, -36], [37.0, -54.4, -40.7, -36], [32.2, -54.2, -40.7, -36], [27.6, -54.6, -40.7, -36],
  // over the flooded cave
  [46.4, 10.6, -30.6, -28], [50.2, 12.6, -30.6, -28], [54.6, 13.2, -30.6, -28], [59.0, 11.8, -30.6, -28], [62.8, 9.0, -30.6, -28], [58.6, 5.8, -30.6, -28], [53.8, 5.2, -30.6, -28],
];
/** [x, top, z, bottom] of every chain. */
export const hung = (cast, L = ROPES) => L.map(([x, z, low, y, beam]) => { const h = beam ? null : cast([x, y, z], [0, 1, 0]); if (!beam && !h) throw new Error(`no roof over ${x} ${z}`); return [x, beam ? y : h.p[1], z, low].map(v => +v.toFixed(3)); });
