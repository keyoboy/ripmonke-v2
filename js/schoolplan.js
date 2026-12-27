// The floor plan of the secret school: its rooms and their lamps, the doors between them, and which rooms can be seen from where.
// Only numbers, so that it works without a browser. Metres; x grows to the east, z to the south.
export const W = 12, D = 10, H = 4.2, HALL = 1.7;
const line = (xs, z, y, power, c) => xs.map(x => [x, y, z, power, c]), grid = (xs, zs, y, power, c) => xs.flatMap(x => zs.map(z => [x, y, z, power, c])), TUBE = 0xe9f6e4;
/** The rooms and their light: [from x, to x, from z, to z], light from everywhere, and lamps as [x, y, z, how strong, colour]. top: how high it is, unless it is H.
 *  open: a side without a wall, as [which side of the box, from, to]. win: it has windows. long: one sees it from far away. */
export const ROOMS = {
  hall: { long: 1, box: [-W, W, -HALL, HALL], sky: 0x6f7f7b, lamps: [[-9.6, 4, 0, 2.1], [-4.8, 4, 0, 1.9], [4.8, 4, 0, .45], [9.6, 4, 0, 1.9]].map(l => [...l, TUBE]).concat([[.9, 1.9, -1, 1.15, 0xffc873], [11.4, 2.5, 0, .5, 0x4aff8a]]) },
  class: { win: 1, box: [-W, 0, -D, -HALL - .2], sky: 0x9a917e, lamps: grid([-9.6, -6, -2.4], [-7.6, -4], 4, 1.25, 0xfff0cf).concat([[-11.5, 1.6, -8, .5, 0x7dffa0], [-5.2, 1.3, -8.4, .35, 0xffd08a]]) },
  library: { win: 1, box: [0, W, -D, -HALL - .2], sky: 0x7d705f, lamps: [[1.3, 3, -4.6], [5.3, 3, -3.4], [8.9, 3, -5.6], [6.4, 3, -8.8]].map(l => [...l, 1.6, 0xffdcae]).concat([[8.6, 1, -5.6, .5, 0xffd08a], [10.9, 1.6, -8.9, .9, 0xffb060], [9.4, 1.2, -2.6, .3, 0x6dff94]]) },
  gym: { win: 1, box: [-W, 4, HALL + .2, D], sky: 0x8f9498, lamps: grid([-9.4, -4, 1.4], [4, 8], 3.7, 1.75, 0xfff6e2) },
  canteen: { win: 1, box: [4, W, HALL + .2, D], sky: 0x948672, lamps: grid([6.6, 9.4], [4.3, 6.2], 2.6, 1.15, 0xffd9a0).concat(line([7.4, 8.9, 10.4], 8.3, 1.7, .5, 0xff6a3a)).concat([[4.9, 1.4, 3.2, .5, 0xbfe8ff], [8.8, 2.6, 9.6, .6, 0xfff0d0]]) },
  // ---- the new wing
  hall2: { long: 1, box: [-34, -W - .2, -HALL, HALL], open: [3, -19.6, -W - .2], sky: 0x74807e, lamps: line([-14.4, -20.4, -26.4, -32.2], 0, 4, 1.9, TUBE).concat([[-15.9, 3.1, 4.6, 1.2, 0xffe2b0]]) },
  hall3: { long: 1, box: [-52, -34.2, -HALL, HALL], sky: 0x66706f, lamps: line([-36.8, -41.4, -50.2], 0, 4, 1.8, TUBE).concat([[-46, 4, 0, .5, 0xffb070]]) },
  lobby: { win: 1, box: [-19.6, -W - .2, HALL + .2, D], open: [2, -19.6, -W - .2], sky: 0x857d6c, lamps: grid([-17.7, -14.1], [3.7, 7.5], 3.1, 1.25, 0xffe2b0).concat([[-14.4, 4, 0, .9, TUBE], [-20.4, 4, 0, .7, TUBE], [-15.9, 1.4, 9, .7, 0x6dff8a]]) },
  lab: { win: 1, box: [-21, -W - .2, -D, -HALL - .2], sky: 0x8a9894, lamps: grid([-18.6, -14.6], [-7.6, -4], 4, 1.65, 0xeefcf4).concat([[-20.3, 1.5, -5.6, .9, 0x7dff6a], [-12.9, 1.5, -8.6, .5, 0x9fe8ff]]) },
  show: { box: [-39.6, -21.2, -15.5, -HALL - .2], top: 6.4, sky: 0x5a4640, lamps: grid([-29.8, -26, -22.6], [-13.4, -9, -4], 5.4, 1.25, 0xffc98a).concat([[-37.2, 4.6, -12.6, 2.6, 0xffb070], [-37.2, 4.6, -9.6, 3, 0xfff0d8], [-37.2, 4.6, -6.4, 2.6, 0xb08aff], [-34.9, 1.2, -9.6, .7, 0xffd9a0], [-36.6, 3.4, -2.8, .8, TUBE]]) },
  band: { win: 1, box: [-52, -39.8, -D, -HALL - .2], sky: 0x857a86, lamps: grid([-49.6, -45.9, -42.2], [-7.6, -4], 4, 1.4, 0xffeccb).concat([[-40.9, 1.6, -8.9, .6, 0xff7a4a]]) },
  office: { win: 1, box: [-26.4, -19.8, HALL + .2, D], sky: 0x6e5c48, lamps: [[-23.1, 3.1, 5.8, 1.9, 0xffd49a], [-24.1, 1.2, 7.6, .8, 0xffc070], [-21.2, 1.5, 9.2, .4, 0x9affc0], [-25.7, 1.7, 5.2, .8, 0xff8a3a], [-20.6, 1.7, 3.2, .8, 0xffd49a]] },
  boys: { box: [-30.2, -26.6, HALL + .2, D], sky: 0x8a989c, lamps: line([-28.4], 3.9, 4, 1.7, 0xeaf6ff).concat(line([-28.4], 7.6, 4, 1.1, 0xeaf6ff)) },
  girls: { box: [-34, -30.4, HALL + .2, D], sky: 0x9c8c92, lamps: line([-32.2], 3.9, 4, 1.7, 0xfff0ee).concat(line([-32.2], 7.6, 4, 1.4, 0xfff0ee)) },
  art: { win: 1, box: [-43, -34.2, HALL + .2, D], sky: 0xa49a8a, lamps: grid([-40.8, -36.4], [4.2, 7.8], 4, 1.75, 0xfff4e2).concat([[-34.9, .9, 8.9, .9, 0xff7a2a]]) },
  comp: { win: 1, box: [-52, -43.2, HALL + .2, D], sky: 0x3d4c5e, lamps: grid([-49.8, -45.4], [3.6], 4, .8, 0xc8dcff).concat(grid([-49.6, -45.6], [5.5, 7.9], 1.5, .8, 0x7ab4ff)).concat([[-51.4, 1.5, 8.8, .8, 0x58ff9a], [-43.9, 1.6, 3, .9, 0xff8a4a]]) },
  maths: { long: 1, win: 1, box: [-61, -52.2, -4.4, 4.4], sky: 0x94876c, lamps: grid([-59, -56, -53.6], [-2.2, 2.2], 4, 1.3, 0xffe9bf) },
};
for (const [n, R] of Object.entries(ROOMS)) R.name = n;
/** Where the rooms meet: along which axis the wall runs, where it is, and the middle of the way through. half: half as wide as that. */
export const DOORS = [['class', 'hall', 'x', -1.8, -6], ['library', 'hall', 'x', -1.8, 6], ['hall', 'gym', 'x', 1.8, -4], ['hall', 'canteen', 'x', 1.8, 8], ['class', 'library', 'z', 0, -7.6], ['gym', 'canteen', 'z', 4, 8],
  ['hall2', 'hall', 'z', -12.1, 0], ['hall3', 'hall2', 'z', -34.1, 0], ['maths', 'hall3', 'z', -52.1, 0], ['lab', 'hall2', 'x', -1.8, -16.6], ['show', 'hall2', 'x', -1.8, -32.9], ['band', 'hall3', 'x', -1.8, -44.4], ['band', 'show', 'z', -39.7, -2.78],
  ['hall2', 'lobby', 'x', 1.8, -15.9, 3.7], ['hall2', 'office', 'x', 1.8, -24.6], ['hall2', 'boys', 'x', 1.8, -28.35], ['hall2', 'girls', 'x', 1.8, -32.05], ['hall3', 'art', 'x', 1.8, -38.6], ['hall3', 'comp', 'x', 1.8, -47.6], ['office', 'lobby', 'z', -19.7, 7.2], ['girls', 'boys', 'z', -30.3, 8.35, .62],
].map(([a, b, along, at, mid, half = .85]) => ({ a: ROOMS[a], b: ROOMS[b], along, at, mid, half })); // a is on the smaller side of the wall
for (const d of DOORS) { (d.a.doors ||= []).push(d); (d.b.doors ||= []).push(d); }
/** The room a point belongs to. Points inside of a wall go to one of both sides. */
export function roomAt(x, z) {
  const R = ROOMS; if (x > -W - .1) return Math.abs(z) < HALL + .1 ? R.hall : z < 0 ? (x < 0 ? R.class : R.library) : x < 4 ? R.gym : R.canteen;
  if (x < -52.1) return R.maths; if (Math.abs(z) < HALL + .1) return x > -34.1 ? R.hall2 : R.hall3; if (z < 0) return x > -21.1 ? R.lab : x > -39.7 ? R.show : R.band;
  return x > -19.7 ? R.lobby : x > -26.5 ? R.office : x > -30.3 ? R.boys : x > -34.1 ? R.girls : x > -43.1 ? R.art : R.comp;
}

const SLACK = .1; // the two eyes are not quite where the camera is
/** What is left of the view a..b (two directions, anticlockwise when seen with x to the right and z up) after looking through the gap from p to q. */
function through(view, px, pz, qx, qz) {
  if (px * qz - pz * qx < 0) [px, pz, qx, qz] = [qx, qz, px, pz]; if (!view) return [px, pz, qx, qz]; const [ax, az, bx, bz] = view; let from = 0, to = 1; const dx = qx - px, dz = qz - pz;
  for (const [s, d] of [[ax * pz - az * px, ax * dz - az * dx], [px * bz - pz * bx, dx * bz - dz * bx]]) { if (s < 0 && s + d < 0) return null; if (s < 0) from = Math.max(from, -s / d); else if (s + d < 0) to = Math.min(to, -s / d); }
  return from < to ? [px + dx * from, pz + dz * from, px + dx * to, pz + dz * to] : null;
}
/** Which rooms somebody at x, z may see, and how wide the widest view into each one is (in radians, 9: they stand in it). Null if that is outside of all rooms. view: the two sides of what the eyes cover, as in `through`; without it they look everywhere. */
export function seen(x, z, view = null) {
  const out = new Map(), visit = (R, view, last, deep) => {
    out.set(R, Math.max(out.get(R) || 0, last ? Math.atan2(view[0] * view[3] - view[1] * view[2], view[0] * view[2] + view[1] * view[3]) : 9)); if (deep < 9) for (const d of R.doors) { if (d === last) continue; const w = d.half + SLACK, side = d.a === R ? -1 : 1; let v = view; // first the near edge of the wall, then the far one
      for (const e of [side * .1, side * -.1]) { v = d.along === 'x' ? through(v, d.mid - w - x, d.at + e - z, d.mid + w - x, d.at + e - z) : through(v, d.at + e - x, d.mid - w - z, d.at + e - x, d.mid + w - z); if (!v) break; } if (v) visit(d.a === R ? d.b : d.a, v, d, deep + 1); }
  }, start = new Set();
  for (const R of Object.values(ROOMS)) { const [a, b, c, d] = R.box, g = .14; if (x > a - g && x < b + g && z > c - g && z < d + g) start.add(R); }
  for (const d of DOORS) { const [u, v] = d.along === 'x' ? [x, z] : [z, x]; if (Math.abs(v - d.at) < .4 && Math.abs(u - d.mid) < d.half + .4) { start.add(d.a); start.add(d.b); } }
  if (!start.size) return null; for (const R of start) visit(R, view, null, 0); return out;
}
