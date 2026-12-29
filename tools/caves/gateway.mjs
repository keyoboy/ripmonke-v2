// The gate to the third level: a heavy frame in the tunnel that the rails leave the last station through, two wings of iron bars,
// a padlock and the key to it. Behind the frame the other file goes on (abyssfill.mjs), so nothing of this one may be left there.
import { mat, hex } from './kit.mjs'; import { GATE } from '../../js/caveplan.js'; import { M, lit, bracket, skull, bones } from './things.mjs';
const TAU = Math.PI * 2, stone = mat('concrete', [.30, .27, .25], { size: 1.5, shine: .12 }), beam = mat('timber', [.34, .40, .46], { size: 1.2 }), bar = mat('rust', [.46, .40, .37], { size: .7, shine: .45 }), brass = mat('steel', [.95, .58, .15], { size: .3, shine: 1, glow: .10 });
export function gateway(K) {
  const R = K.R, { w, h } = GATE; K.at([GATE.x, GATE.y, GATE.z], 0, k => { // +z: towards the station
    for (const s of [-1, 1]) {
      k.box(.90, 4.3, 1.9, s * (w / 2 + .70), 1.75, -.35, stone, { cut: .9 }); k.box(.26, h + .1, 1.28, s * (w / 2 + .13), h / 2, 0, beam, { wob: .015, cut: 1 }); for (const y of [.30, 1.25, 2.2]) { k.box(.30, .10, 1.32, s * (w / 2 + .13), y, 0, M.black, { soft: true }); for (const z of [-.5, 0, .5]) k.ball(.024, 6, s * (w / 2 - .02), y, z, M.dull); k.ball(.024, 6, s * (w / 2 + .13), y, .665, M.dull); }
      k.box(.05, h, .05, s * (w / 2 - .01), h / 2, .36, bar, { soft: true }); k.at([s * (w / 2 + .13), 1.72, .66], 0, q => bracket(q, { power: 3.4, reach: 12 })); k.chain([s * (w / 2 - .35), h, .55], [s * (w / 2 - .05), 1.95, .62], M.black, { link: .10, sag: .08 });
    }
    k.box(w + 1.8, 1.45, 1.9, 0, h + .72, -.35, stone, { cut: .9 }); k.box(w + .9, .30, 1.30, 0, h + .15, 0, beam, { wob: .015, cut: 1 }); for (const x of [-1.25, 0, 1.25]) k.box(.12, .33, 1.33, x, h + .15, 0, M.black, { soft: true }); k.box(w + 1.8, .40, 1.9, 0, -.15, -.35, stone, { cut: .9 }); /* a sill, over the edge where one file ends and the other one begins */ k.at([-.98, h + .30, .50], [.1, .35, .06], 1.25, q => skull(q)); k.at([1.02, h + .30, .50], [.1, -.4, -.05], 1.15, q => skull(q));
    k.at([1.0, .06, .95], 1.9, q => { bones(q, 6); q.at([.25, .02, .1], 2.0, t => skull(t)); });
    k.lamp(0, 1.9, 1.5, hex(0xffb070), 2.6, { size: .4, reach: 9, from: .1 }); // so that the lock and the sign can be seen
  });
  // a wing, from its hinge to the middle and from its foot up
  for (const [name, s] of [['gateL', 1], ['gateR', -1]]) K.mover(name, k => {
    const W = w / 2 - .02, H = 2.20, b = (l, x, y, up, m = bar, t = .05) => k.box(up ? t : l, up ? l : t + .01, t, s * x, y, 0, m, { soft: true, cut: .7 }); b(H, .035, H / 2, true, bar, .06); b(H, W - .03, H / 2, true, bar, .05); for (const y of [.03, .94, H - .10]) b(W, W / 2, y); for (let i = 1; i < 8; i++) { const x = .035 + i / 8 * (W - .065); k.bar([s * x, .03, 0], [s * x, H + .02, 0], .0135, .0135, 6, bar, { soft: true, caps: false }); k.bar([s * x, H + .02, 0], [s * x, H + .16, 0], .024, .001, 5, bar, { soft: true, caps: false }); }
    k.bar([s * .06, .98, .03], [s * (W - .06), H - .14, .03], .016, .016, 5, bar, { soft: true }); k.box(.24, .40, .064, s * (W - .13), .50, 0, M.black, { soft: true }); for (const x of [.04, .22]) for (const y of [.34, .66]) k.ball(.014, 5, s * (W - x), y, .034, M.dull); for (const y of [.30, 1.86]) { k.turn([[.036, y - .07], [.040, y - .06], [.040, y + .06], [.036, y + .07]], 8, M.dull, { sharp: true }); k.box(.34, .06, .066, s * .19, y, 0, M.black, { soft: true }); }
  });
  // the padlock hangs in a chain around both wings
  K.mover('lock', k => {
    k.box(.21, .20, .085, 0, -.05, 0, mat('steel', [.52, .34, .12], { size: .4, shine: .8 }), { bevel: .01, soft: true }); k.box(.225, .035, .095, 0, .045, 0, M.dull, { soft: true }); k.box(.225, .035, .095, 0, -.145, 0, M.dull, { soft: true }); k.pipe([[-.062, .05, 0], [-.064, .12, 0], [-.036, .172, 0], [0, .186, 0], [.036, .172, 0], [.064, .12, 0], [.062, .05, 0]], .0165, 8, M.steel, { step: .03 });
    k.at([0, -.045, .044], [1.571, 0, 0], q => { q.turn([[.034, 0], [.030, .006], [.017, .007], [.016, .001], [0, .001]], 12, M.dull, { sharp: true }); }); k.box(.012, .036, .004, 0, -.068, .046, mat('plain', [.01, .01, .01]), { soft: true }); for (const x of [-.085, .085]) for (const y of [.045, -.145]) k.ball(.010, 5, x, y, .048, M.black);
    for (const [a, b] of [[[-.19, .15, -.05], [0, .175, .01]], [[.19, .15, -.05], [0, .175, .01]], [[-.19, .15, -.05], [-.16, .02, -.13]], [[.19, .15, -.05], [.17, .0, -.13]]]) k.chain(a, b, M.black, { link: .062, r: .0085, sag: .012 });
  });
  // the key: an old one, as long as a hand, with a tag
  K.mover('key', k => {
    const n = 14, r = .032, ring = (x, y, q) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * TAU) * q, y + Math.sin(i / n * TAU) * q * 1.12, 0]); k.pipe(ring(0, .078, r), .0082, 7, brass, { step: .014, ends: false }); for (const s of [-1, 1]) k.pipe(ring(s * .026, .060, .015), .0052, 5, brass, { step: .012, ends: false }); k.turn([[.006, -.105], [.0085, -.100], [.0085, .018], [.013, .024], [.0085, .030], [.0135, .037], [.0085, .044], [0, .046]], 9, brass);
    k.box(.036, .046, .0085, .022, -.076, 0, brass, { soft: true }); k.box(.011, .010, .0125, .030, -.080, 0, M.black, { soft: true }); k.box(.010, .014, .0088, .046, -.062, 0, brass, { soft: true }); k.box(.010, .014, .0088, .046, -.090, 0, brass, { soft: true });
    k.pipe([[.010, .108, 0], [.022, .120, .006], [.030, .104, .009]], .0022, 4, M.rope, { step: .01 }); k.at([.037, .078, .010], [0, 0, .25], q => { q.box(.034, .050, .004, 0, 0, 0, mat('plain', [.62, .05, .03], { shine: .4 }), { soft: true }); for (const x of [-.009, 0, .009]) q.box(.0035, .026, .0050, x, -.003, 0, mat('plain', [.95, .90, .80], { glow: .3 }), { soft: true }); });
  });
  // nothing of the caves goes on behind it
  const past = (x, y, z) => z < GATE.z - .1 && z > -20 && x > 22 && x < 34 && y > GATE.y - 3.5 && y < GATE.y + 5; for (const [P, I] of [['pos', 'idx'], ['cpos', 'cidx']]) { const p = K[P], q = K[I], out = [], is = v => past(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); for (let i = 0; i < q.length; i += 3) if (!(is(q[i]) && is(q[i + 1]) && is(q[i + 2]))) out.push(q[i], q[i + 1], q[i + 2]); K[I] = out; } K.lamps = K.lamps.filter(l => !past(l[0], l[1], l[2]));
}
