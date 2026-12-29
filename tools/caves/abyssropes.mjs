// The chains of the third level, like in ropes.mjs: [x, z, how low they reach, a height from which the roof can be seen, or the beam they hang from].
/** Logs across the canyon: [x, z, height, which way it runs there (x, z)]. A chain hangs from the middle of each. */
export const LOGS = [[52.3, -1.6, -76.6, [.66, -.75]], [55.2, -6.2, -76.2, [.42, -.91]], [56.9, -11.0, -76.8, [.15, -.99]], [57.6, -20.6, -76.4, [-.15, -.99]], [56.3, -25.2, -77.0, [-.35, -.94]], [54.0, -29.4, -76.6, [-.40, -.92]]];
const off = (i, low) => [LOGS[i][0], LOGS[i][1], low, LOGS[i][2] - .28, true];
export const CHAINS = [
  // down the shaft
  [-14.2, -25.2, -72.4, -50], [-16.8, -27.2, -72.4, -50], [-16.4, -24.2, -72.4, -50],
  // from the camp to the island in the middle, and on to all the others
  [-6.5, -4.0, -77.4, -74], [-6.6, 8.9, -88.9, -78], [-23.4, 19.6, -92, -84], [1.4, 37.4, -92.8, -84], [-43.3, 45.2, -92.6, -84], [20.4, 47.2, -93.4, -84], [24.9, 48.4, -90.6, -84], [29.2, 48.9, -87.6, -80],
  // under the big arch
  [-24.0, 49.4, -96, -91], [-19.2, 50.7, -96, -91], [-14.4, 51.3, -96, -91], [-9.6, 51.5, -96, -91], [-4.8, 51.2, -96, -91], [-.2, 50.6, -96, -91],
  // up to the ledge behind it, and around the island
  [-9.4, 55.6, -80.2, -70], [-20.2, 32.6, -92, -80], [6.6, 25.6, -91.6, -80], [25.0, 18.4, -92.6, -80], [22.4, 27.2, -93, -80], [-33.2, 28.8, -94, -84], [-38.6, 34.4, -94, -84],
  // through the canyon
  off(0, -90.4), off(1, -90.8), off(2, -91.2), off(3, -91.2), off(4, -91.4), off(5, -91.8),
  // where the ship came down: from here you get onto its back
  [35.6, -47.2, -90.6, -80], [30.6, -44.4, -89, -80], [38.8, -61.4, -89.8, -62], [-1.2, -47.4, -90, -80],
  // over the lake in the garden
  [-45.4, -38.6, -92.1, -85], [-49.6, -42.0, -92.1, -85], [-54.4, -43.6, -92.1, -85], [-58.4, -47.4, -92.1, -85], [-50.6, -47.8, -92.1, -85],
];
