// What the ores look like: a bunch of each kind the way it grows out of the rock (vein0 to vein10, standing up, with the stone it sits in), and one by itself, the way it flies into your bag
// (gem0 to gem10). The numbers are those of GEMS in js/abyssplan.js. Both levels that have ores use these.
import { mat, hex } from './kit.mjs'; import { GEMS } from '../../js/abyssplan.js';
const TAU = Math.PI * 2, color = i => GEMS[i].color, m = (i, g = .9) => mat('gem', hex(color(i)), { glow: i === 5 ? .55 : g, shine: 1 });
const STONE = mat('basalt', [.34, .32, .33], { size: .8, shine: .25 }), GORE = mat('basalt', [.30, .20, .20], { size: .7, shine: .5, blood: .62 }), CRUST = mat('basalt', [.12, .10, .10], { size: .6, shine: .35 }), PALE = mat('rock', [.62, .56, .50], { size: .7, shine: .3 }), DEEP = mat('basalt', [.13, .15, .24], { size: .7, shine: .5 });
const EMBER = mat('gem', [1, .115, .006], { glow: 1.7, shine: 1, alive: true }), HEAT = mat('gem', [1, .30, .02], { glow: 2.6, shine: 1, alive: true }), GLASS = mat('gem', [.030, .022, .026], { glow: 0, shine: 1 }), MILK = mat('opal', [.90, .86, .92], { glow: .5, shine: 1 }), RED = mat('gem', [.62, .004, .014], { glow: .85, shine: 1 }), WET = mat('gem', [.42, .002, .008], { glow: .45, shine: 1, blood: .35 }), NIGHT = mat('gem', [.060, .001, .004], { glow: 1.1, shine: 1 }), CLOT = mat('gem', [.045, .001, .004], { glow: .6, shine: 1, blood: .60 }), STAR = mat('stardust', [.022, .045, .34], { glow: 1.0, shine: 1 }), GOLD = mat('gem', [1, .52, .09], { glow: 1.7, shine: 1 });

/** The first six are cut stones: every kind in its own way. */
function cut(k, i, s) {
  const turn = (L, n, a = 0) => k.at([0, 0, 0], a, s, q => q.turn(L, n, m(i), { sharp: true })); if (i === 0) k.at([0, -.05 * s, 0], 0, q => q.gem(.17 * s, .042 * s, m(i), { soft: true, sides: 6, tip: .42 })); else if (i === 1) turn([[0, -.055], [.040, -.030], [.056, 0], [.040, .032], [.022, .040], [0, .041]], 6); else if (i === 2) turn([[0, -.075], [.030, -.070], [.042, -.055], [.042, .055], [.030, .070], [0, .075]], 6);
  else if (i === 3) turn([[0, -.075], [.050, -.012], [.050, .010], [.016, .060], [0, .064]], 8); else if (i === 4) turn([[0, -.070], [.034, -.042], [.060, .004], [.044, .032], [0, .042]], 9); else turn([[0, -.070], [.066, .012], [.044, .040], [0, .041]], 8, .2);
}
/** The stone everything sits in: a low heap that goes on under the ground, so that it fits where the rock is not quite even. */
const bed = (k, stone, n = 7, r = 1) => { const R = k.R; for (let j = 0; j < n; j++) { const a = j / n * TAU + R(-.3, .3), d = r * R(.15, .25); k.lump(R(.075, .125) * r, Math.cos(a) * d, -.035, Math.sin(a) * d, stone, { s: [1, .7, 1] }); } k.lump(.19 * r, 0, -.055, 0, stone, { s: [1, .55, 1] }); };
/** Points that lie evenly on the upper half of a ball, the steepest first. n: how many, low: how far down it goes (0 straight up, 1 level). */
const fan = (n, low) => Array.from({ length: n }, (_, j) => { const y = 1 - (j + .35) / n * low, a = j * 2.39996; return [a, Math.acos(y)]; });
const lean = (a, t, turn = 0) => [Math.sin(a) * t, turn, -Math.cos(a) * t];

const VEINS = {
  // black crust that has burst open, and what glows in it: claws of volcanic glass around a crystal that is still hot
  6(k) {
    const R = k.R; bed(k, CRUST, 8, 1.1); k.at([0, -.02, 0], lean(1, .06), q => q.gem(.44, .070, EMBER, { soft: true, sides: 5, tip: .5 })); for (let j = 0; j < 7; j++) { const a = j * TAU / 7 + R(-.25, .25); k.at([Math.cos(a) * .085, -.02, Math.sin(a) * .085], lean(a, R(.28, .60), R(0, 6)), q => q.gem(R(.21, .33), R(.028, .044), j % 3 ? EMBER : HEAT, { soft: true, sides: 4, tip: .55 })); }
    for (let j = 0; j < 5; j++) { const a = j * TAU / 5 + .5 + R(-.15, .15), h = R(.26, .38), c = Math.cos(a), s = Math.sin(a); k.pipe([[c * .13, -.06, s * .13], [c * .205, h * .30, s * .205], [c * .195, h * .72, s * .195], [c * .105, h, s * .105]], t => .034 * (1 - t) ** .7 + .002, 5, GLASS, { step: .07 }); }
    for (let j = 0; j < 9; j++) { const a = R(0, TAU), d = R(.17, .30); k.lump(R(.012, .024), Math.cos(a) * d, R(.03, .07), Math.sin(a) * d, HEAT, { n: 4 }); }
  },
  // an egg of pale stone, broken open: smooth milky balls in it that shine in every colour
  7(k) {
    const R = k.R; for (let j = 0; j < 10; j++) { const a = j / 10 * TAU + R(-.12, .12), d = R(.215, .25); k.at([Math.cos(a) * d, R(.0, .045), Math.sin(a) * d], lean(a, .45), q => q.lump(R(.085, .125), 0, 0, 0, PALE, { s: [.75, 1.15, .95] })); } k.lump(.24, 0, -.10, 0, PALE, { s: [1, .7, 1] });
    k.ball(.098, 14, .012, .085, -.01, MILK, { s: [1, .92, 1.06] }); for (const [j, [a, t]] of fan(9, 1).entries()) { if (!j) continue; const d = .098 + .035 * Math.sin(t), r = R(.040, .062); k.ball(r, 10, Math.cos(a) * d * 1.05, .055 + .045 * Math.cos(t) + R(-.01, .02), Math.sin(a) * d * 1.05, MILK, { s: [1, R(.8, 1), 1.1], r: [R(-.5, .5), R(0, 6), 0] }); }
  },
  // long red needles, all bent the same way like grass in the wind, out of bloody stone
  8(k) { const R = k.R; bed(k, GORE, 7, .95); for (const [j, [a, t]] of fan(19, .62).entries()) { const d = .035 + .10 * Math.sin(t), l = (.47 - .18 * t) * R(.78, 1.1); k.at([Math.cos(a) * d, -.04, Math.sin(a) * d], lean(a, t * .92, R(0, 6)), q => q.at([0, 0, 0], [.10, 0, .16], z => z.gem(l, R(.015, .025), j % 4 === 3 ? WET : RED, { soft: true, sides: 5, tip: .55 }))); } },
  // broad black blades that only let a little red through, with blood that has dried on them
  9(k) { const R = k.R; bed(k, GORE, 7, 1); for (let j = 0; j < 9; j++) { const a = j * 2.39996, d = j ? .050 + .024 * Math.sqrt(j) : 0, t = j ? R(.18, .58) : .05, l = j ? R(.27, .41) : .50; k.at([Math.cos(a) * d, -.05, Math.sin(a) * d], lean(a, t, R(0, 6)), q => q.at([0, 0, 0], 0, [1.5, 1, .62], z => z.gem(l, R(.042, .058), j % 2 ? CLOT : NIGHT, { soft: true, sides: 5, tip: .5 }))); } },
  // a piece of the night sky: crystals with a point at both ends, full of gold dust, and little golden stars around them
  10(k) {
    const R = k.R; bed(k, DEEP, 7, 1); const star = (q, l, r) => q.turn([[0, -l * .5], [r * .92, -l * .24], [r, 0], [r * .92, l * .24], [0, l * .5]], 6, STAR, { sharp: true }); k.at([0, .20, 0], lean(.6, .10), q => star(q, .50, .078)); for (let j = 0; j < 6; j++) { const a = j * TAU / 6 + R(-.2, .2), t = R(.42, .80), l = R(.24, .34); k.at([Math.cos(a) * (.05 + Math.sin(t) * l * .32), .02 + Math.cos(t) * l * .28, Math.sin(a) * (.05 + Math.sin(t) * l * .32)], lean(a, t, R(0, 6)), q => star(q, l, R(.038, .052))); }
    for (let j = 0; j < 14; j++) { const a = R(0, TAU), h = R(.05, .46), d = R(.15, .27) * (1.15 - h), r = R(.007, .014); k.at([Math.cos(a) * d, h, Math.sin(a) * d], [R(0, 1), R(0, 6), 0], q => { q.turn([[0, -r * 2.2], [r, 0], [0, r * 2.2]], 4, GOLD, { sharp: true }); q.at([0, 0, 0], [Math.PI / 2, 0, 0], z => z.turn([[0, -r * 2.2], [r, 0], [0, r * 2.2]], 4, GOLD, { sharp: true })); }); }
  },
};
const ONES = {
  6: k => { k.at([0, -.07, 0], 0, q => q.gem(.17, .040, EMBER, { soft: true, sides: 5, tip: .5 })); for (const a of [0, 2.1, 4.2]) k.pipe([[Math.cos(a) * .02, -.085, Math.sin(a) * .02], [Math.cos(a) * .058, -.045, Math.sin(a) * .058], [Math.cos(a) * .046, .03, Math.sin(a) * .046]], t => .016 * (1 - t) + .002, 5, GLASS, { step: .04 }); },
  7: k => k.ball(.058, 16, 0, 0, 0, MILK, { s: [1, .78, 1.28] }),
  8: k => { for (const [x, l, a] of [[0, .20, 0], [.022, .14, 1.4], [-.018, .15, 3.6]]) k.at([x, -.09, x * .4], lean(a, l === .20 ? 0 : .22), q => q.gem(l, .017, RED, { soft: true, sides: 5, tip: .5 })); },
  9: k => k.at([0, -.075, 0], 0, [1.5, 1, .7], q => q.gem(.165, .040, NIGHT, { soft: true, sides: 5, tip: .5 })),
  10: k => k.turn([[0, -.10], [.040, -.045], [.044, 0], [.040, .045], [0, .10]], 6, STAR, { sharp: true }),
};
/** Puts all of them into K as things that move. kinds: which ones. */
export function ores(K, kinds = GEMS.keys()) {
  for (const i of kinds) {
    if (i > 5) { K.mover('gem' + i, ONES[i]); K.mover('vein' + i, VEINS[i]); continue; } K.mover('gem' + i, k => cut(k, i, 1));
    K.mover('vein' + i, k => { const R = k.R; bed(k, STONE); for (let j = 0; j < 8; j++) { const a = j * 2.4, d = j ? .07 + .035 * Math.sqrt(j) : 0, t = j ? R(.25, .75) : 0, l = j ? R(.55, .95) : 1.25; k.at([Math.cos(a) * d, j && (i === 0 || i === 2 || i === 3) ? -.045 : -.01, Math.sin(a) * d], lean(a, t, R(0, 6)), q => { if (i === 0) q.gem(.38 * l, .062 * l, m(i), { soft: true, sides: 6, tip: .32 }); else if (i === 2) q.gem(.31 * l, .060 * l, m(i), { soft: true, sides: 6, tip: .06 }); else if (i === 3) q.gem(.36 * l, .074 * l, m(i), { soft: true, sides: 6, tip: .85 }); else q.at([0, .07 * l + .055, 0], [R(-.4, .4), 0, R(-.4, .4)], z => cut(z, i, 1.7 * l)); }); } });
  }
}
