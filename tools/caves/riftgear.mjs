// What moves in the Nerite Rift, or stands there without being part of the map: the sea scooters with their drill arms, the racks they hang in, the machine that buys ores, and the ores themselves.
// regear.mjs puts them into the finished map; where they stand is in js/scooterplan.js.
import { mat, hex } from './kit.mjs'; import { M, buyer } from './things.mjs'; import { ores } from './oreshapes.mjs'; import { kindsIn } from '../../js/oreplan.js'; import { ARM, REACH, HANG } from '../../js/scooterplan.js';
const TAU = Math.PI * 2, paint = (r, g, b, blood = 0) => mat('panel', [r, g, b], { size: .7, shine: .55, blood }), GUM = mat('plain', [.035, .035, .04], { shine: .35 }), DARK = mat('steel', [.20, .21, .23], { size: .5, shine: .6 }), CHROME = mat('steel', [.78, .80, .84], { size: .35, shine: 1 }), LAMP = mat('plain', [.80, .95, 1], { glow: 3.2, ghost: true }), RED = mat('plain', [1, .06, .03], { glow: 2.4, ghost: true, alive: true }), GREEN = mat('plain', [.10, 1, .35], { glow: 2.0, ghost: true });
/** The profile of the hull from the tail to the nose: [how far ahead of the hands, radius]. */
const HULL = [[-.035, .052], [-.01, .078], [.06, .104], [.16, .122], [.28, .128], [.40, .124], [.50, .108], [.575, .080], [.612, .052]];
const lie = [-Math.PI / 2, 0, 0]; // what is turned on a lathe stands up: this lays it down, so that its top looks ahead (-z)

/** A scooter: its origin is right between the two grips, and it looks along -z. */
function scooter(k, coat, stripe) {
  const S = { soft: true };
  k.at([0, 0, 0], lie, q => {
    q.turn(HULL.slice(0, 4).map(([y, r]) => [r, y]), 20, coat, S); q.turn(HULL.slice(3, 6).map(([y, r]) => [r, y]), 20, coat, S); q.turn(HULL.slice(5).map(([y, r]) => [r, y]), 20, coat, S);
    for (const y of [.165, .395]) q.turn([[.119, y - .014], [.133, y - .010], [.133, y + .010], [.119, y + .014]], 20, GUM, { ...S, sharp: true }); q.turn([[.1295, .235], [.1310, .240], [.1310, .325], [.1295, .330]], 20, stripe, { ...S, sharp: true }); // rubber rings and a band of colour
    q.turn([[.052, .606], [.060, .612], [.060, .636], [.047, .640]], 16, DARK, { ...S, sharp: true }); q.turn([[.047, .634], [.040, .646], [.022, .654], [0, .656]], 14, LAMP, S); // the lamp
    q.turn([[.110, -.115], [.122, -.110], [.126, -.060], [.122, -.012], [.110, -.008]], 24, GUM, S); q.turn([[.110, -.008], [.106, -.030], [.106, -.095], [.110, -.115]], 24, DARK, { ...S, inside: true }); // the ring around the propeller
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + TAU / 8; q.at([Math.cos(a) * .086, -.018, Math.sin(a) * .086], [0, -a, 0], s => s.box(.060, .034, .008, 0, 0, 0, DARK, S)); } q.bar([0, -.045, 0], [0, -.02, 0], .020, .034, 10, DARK, S);
  });
  // the two grips, each in a loop of pipe that comes out of the hull
  for (const s of [-1, 1]) {
    k.pipe([[s * .085, .070, -.150], [s * .140, .088, -.090], [s * .168, .084, -.020], [s * .170, .060, .010]], .0105, 8, DARK, { step: .03 }); k.pipe([[s * .085, -.070, -.150], [s * .140, -.088, -.090], [s * .168, -.084, -.020], [s * .170, -.060, .010]], .0105, 8, DARK, { step: .03 });
    k.bar([s * .170, -.066, .010], [s * .170, .066, .010], .0165, .0165, 10, GUM, S); for (let i = 0; i < 5; i++) k.bar([s * .170, -.040 + i * .020, .010], [s * .170, -.032 + i * .020, .010], .0185, .0185, 10, GUM, S); for (const y of [-.066, .066]) k.ball(.0175, 8, s * .170, y, .010, CHROME, S);
    k.box(.010, .030, .012, s * .170, .034, -.014, mat('plain', [.9, .10, .04], { shine: .6 }), { r: [.25, 0, 0], soft: true, bevel: 0 }).ball(.004, 6, s * .150, .072, -.045, RED, S); // the trigger
    // where the axle of the drill arm comes out of the hull
    k.at([s * .118, ARM.y, ARM.z], [0, 0, 0], q => { q.bar([-s * .030, 0, 0], [s * .010, 0, 0], .034, .030, 12, DARK, S); q.bar([s * .010, 0, 0], [s * .016, 0, 0], .028, .026, 12, CHROME, S); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; q.ball(.004, 5, s * .013, Math.cos(a) * .021, Math.sin(a) * .021, DARK, S); } });
    k.box(.012, .050, .085, s * .128, -.058, .33 * -1 - .09, GUM, { r: [0, 0, s * .45], soft: true }); // a fin at the side
  }
  // on top: a dial with a green light, a carrying handle, and a tank underneath
  k.at([0, .118, -.13], [-.55, 0, 0], q => { q.box(.074, .030, .052, 0, 0, 0, DARK, S); q.card(.060, .038, 0, 0, .027, mat('plain', [.05, .22, .26], { glow: 1.2, ghost: true })); q.ball(.005, 6, .024, .018, .014, GREEN, S); q.ball(.005, 6, -.024, .018, .014, RED, S); });
  k.pipe([[0, .118, -.225], [0, .162, -.240], [0, .168, -.310], [0, .162, -.380], [0, .114, -.395]], .009, 8, GUM, { step: .03 }); for (const x of [-.052, .052]) { k.at([x, -.128, -.27], lie, q => q.turn([[.004, -.130], [.024, -.118], [.030, -.095], [.030, .095], [.024, .118], [.004, .130]], 10, M.brass, S)); } for (const z of [-.20, -.34]) k.pipe([[-.092, -.095, z], [-.055, -.162, z], [.055, -.162, z], [.092, -.095, z]], .005, 6, DARK, { step: .03 });
  for (const s of [-1, 1]) k.pipe([[s * .052, -.128, -.142], [s * .072, -.112, -.118], [s * .100, -.076, -.128], [s * .112, -.040, -.150]], .006, 6, GUM, { step: .025 }); // hoses to the arms
}
/** Its propeller, turning around z. */
function propeller(k) { k.at([0, 0, .062], lie, q => { q.turn([[.024, -.026], [.027, -.012], [.024, .020], [.008, .030]].reverse().map(([r, y]) => [r, y]), 10, CHROME, { soft: true }); for (let i = 0; i < 4; i++) q.at([0, 0, 0], [0, i / 4 * TAU, 0], b => b.patch((u, v) => { const r = .018 + u * .080, a = (v - .5) * (.95 - .30 * u) * 1.0, t = .62 - .30 * u; return [Math.cos(a) * r, Math.sin(a) * r * Math.sin(t) * .75, Math.sin(a) * r * Math.cos(t)]; }, 5, 4, M.brass)); }); }
/** A drill arm for the left (s: -1) or for the right (1): its origin is where it starts, and it points along -z. An axle holds it to the hull, and the rod with the drill slides out of it. */
const BIG = 1.25;
function arm(k, s) { const S = { soft: true }; k.bar([-s * .260, 0, 0], [s * .012, 0, 0], .0185, .0185, 10, CHROME, S); k.bar([-s * .030, 0, 0], [s * .030, 0, 0], .036, .036, 12, DARK, S); k.at([0, 0, 0], 0, BIG, barrel); }
function barrel(k) {
  const S = { soft: true }; k.ball(.031, 10, 0, 0, 0, DARK, S); k.at([0, 0, 0], lie, q => { q.turn([[.018, .0], [.026, .030], [.026, .075], [.031, .080], [.031, .215], [.026, .222], [.026, .262], [.030, .266], [.030, .290], [.020, .296]], 14, mat('hazard', [1, 1, 1], { size: .22, shine: .5 }), S); for (const y of [.075, .220, .286]) q.turn([[.029, y - .006], [.034, y - .004], [.034, y + .004], [.029, y + .006]], 14, DARK, { ...S, sharp: true }); });
  for (const s of [-1, 1]) { k.bar([s * .030, .018, -.050], [s * .030, .018, -.180], .0085, .0085, 8, CHROME, S); k.bar([s * .030, .018, -.180], [s * .024, .016, -.262], .0055, .0055, 6, DARK, S); k.ball(.011, 6, s * .030, .018, -.048, DARK, S); } k.pipe([[0, .030, -.020], [0, .058, -.080], [0, .052, -.170], [0, .032, -.235]], .006, 6, GUM, { step: .03 }); k.ball(.006, 6, 0, .036, -.262, RED, S);
}
/** The rod and the drill at its end: it turns around z. Its origin is that of the arm, and its tip lies REACH.tip ahead of it. */
function bit(k) {
  const S = { soft: true }, tip = REACH.tip / BIG; k.at([0, 0, 0], lie, BIG, q => {
    q.turn([[.014, .06], [.014, tip - .235]], 12, CHROME, S); q.turn([[.014, tip - .242], [.032, tip - .234], [.036, tip - .222], [.036, tip - .202], [.030, tip - .194]], 14, DARK, { ...S, sharp: true }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; q.at([Math.cos(a) * .036, tip - .212, Math.sin(a) * .036], [0, -a, 0], b => b.box(.008, .018, .012, 0, 0, 0, CHROME, S)); }
    q.turn([[.034, tip - .196], [.042, tip - .172], [.033, tip - .112], [.018, tip - .050], [.002, tip]], 14, M.steel, S); // the cone, and the thread that winds up it
    for (const p of [0, .5]) q.patch((u, v) => { const t = u, y = tip - .188 + t * .176, r = (.044 * (1 - t) ** .85 + .003), a = (p + t * 2.6) * TAU, w = r + v * (.021 * (1 - t * .75)); return [Math.cos(a) * w, y + v * .006, Math.sin(a) * w]; }, 34, 1, CHROME).patch((u, v) => { const t = u, y = tip - .188 + t * .176 - .007 * (1 - t * .5), r = (.044 * (1 - t) ** .85 + .003), a = (p + t * 2.6) * TAU, w = r + v * (.021 * (1 - t * .75)); return [Math.cos(a) * w, y + v * .010, Math.sin(a) * w]; }, 34, 1, M.steel, { back: true });
  });
}
/** A rack for two scooters. Its origin is on the ground in front of it, and they lie in it with their noses to the back (-z), see HANG in scooterplan.js. */
function rack(k) {
  const S = { soft: true }, W = .74, foot = [[-W, -.10], [W, -.10], [-W, -.62], [W, -.62]], pipe = (a, b, r = .017, m = M.iron) => k.bar(a, b, r, r, 8, m, S);
  for (const [x, z] of foot) pipe([x, -.9, z], [x, .56, z], .019); for (const z of [-.10, -.62]) { pipe([-W, .20, z], [W, .20, z]); pipe([-W, .54, z], [W, .54, z], .014); } for (const x of [-W, W]) { pipe([x, .20, -.10], [x, .20, -.62]); pipe([x, .54, -.10], [x, .54, -.62], .014); pipe([x, .20, -.10], [x, .54, -.62], .010); }
  for (const x of [-HANG.x, HANG.x]) for (const z of [-.20, -.52]) { k.pipe(Array.from({ length: 9 }, (_, i) => { const a = -Math.PI * (.08 + i / 8 * .84); return [x + Math.cos(a) * .148, HANG.y + Math.sin(a) * .148, z]; }), .013, 8, GUM, { step: .04 }); pipe([x, .255, z], [x, .20, z], .014); pipe([x - .30, .20, z], [x + .30, .20, z], .012); } // rubber cradles
  // a board above it that is lit from behind, on two posts, and a cable with a red lamp
  for (const x of [-W, W]) { pipe([x, .56, -.62], [x, 1.20, -.62], .019); pipe([x, 1.18, -.62], [x * .9, 1.18, -.55], .010); } k.box(1.30, .30, .040, 0, 1.04, -.60, M.black, S); k.box(1.34, .022, .055, 0, 1.20, -.60, M.iron, S); k.box(1.34, .022, .055, 0, .88, -.60, M.iron, S); k.pipe([[W, 1.10, -.64], [W + .05, .8, -.66], [W + .02, .3, -.66], [W + .05, -.5, -.68]], .008, 6, GUM, { step: .08 });
  for (const x of [-W, W]) k.ball(.026, 8, x, 1.235, -.62, RED, S);
}
export function movers(K) {
  K.mover('scoot0', k => scooter(k, paint(1.0, .60, .03), mat('hazard', [1, 1, 1], { size: .30, shine: .5 }))); K.mover('scoot1', k => scooter(k, paint(.78, .055, .03), paint(.92, .90, .84))); K.mover('screw', propeller); K.mover('armL', k => arm(k, -1)); K.mover('armR', k => arm(k, 1)); K.mover('bit', bit); K.mover('rack', rack); K.mover('buyer', buyer); ores(K, kindsIn(4));
}
export const show = K => movers(K);
