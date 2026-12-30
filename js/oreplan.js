// Which ores grow where. Every room draws them anew: one number that belongs to the room (its seed) says which of the places in orespots.js have an ore and which kind it is. So everybody in the
// room sees the same without being told, and an ore that was mined comes back as another one, somewhere else.
import { Vector3 } from '../vendor/three.module.js';
import { SPOTS } from './orespots.js';
import { BASE } from './caveplan.js';

/** The kinds, by their number in GEMS (see abyssplan.js). */
export const [AMETHYST, TOPAZ, EMERALD, SAPPHIRE, RUBY, DIAMOND, VOLCANO, OPAL, BLOOD, BLACK, STARDUST] = Array(11).keys();
/**
 * The zones: which level they are in, how many ores grow in them at the same time, and how likely each kind is there, in percent. Level three: near is what you get to easily, far is what you
 * have to climb or swing to. The Rift: the caves around the lake, the outer caves, the deep faults, the volcanoes, and the four hollows with air in them.
 */
export const ZONES = [
  { name: 'near', level: 3, slots: 56, odds: { [AMETHYST]: 32, [TOPAZ]: 26, [EMERALD]: 22, [SAPPHIRE]: 13, [RUBY]: 5, [DIAMOND]: 2 } },
  { name: 'far', level: 3, slots: 32, odds: { [AMETHYST]: 5, [TOPAZ]: 9, [EMERALD]: 14, [SAPPHIRE]: 24, [RUBY]: 24, [DIAMOND]: 24 } },
  { name: 'lake', level: 4, slots: 26, odds: { [AMETHYST]: 24, [TOPAZ]: 18, [EMERALD]: 26, [SAPPHIRE]: 22, [RUBY]: 6, [DIAMOND]: 4 } },
  { name: 'outer', level: 4, slots: 44, odds: { [BLACK]: 34, [BLOOD]: 16, [OPAL]: 7, [AMETHYST]: 13, [EMERALD]: 13, [SAPPHIRE]: 11, [DIAMOND]: 6 } },
  { name: 'deep', level: 4, slots: 26, odds: { [STARDUST]: 1.5, [AMETHYST]: 22.5, [SAPPHIRE]: 32, [EMERALD]: 20, [RUBY]: 12, [DIAMOND]: 12 } },
  { name: 'fire', level: 4, slots: 26, odds: { [VOLCANO]: 4, [TOPAZ]: 34, [RUBY]: 34, [AMETHYST]: 14, [DIAMOND]: 14 } },
  { name: 'air', level: 4, slots: 10, odds: { [EMERALD]: 20, [SAPPHIRE]: 26, [RUBY]: 26, [DIAMOND]: 28 } },
];
/** How many ores there are at the same time, all zones together, and which zone each of them (its slot) belongs to. */
export const PLACES = ZONES.flatMap(z => Array(z.slots).fill(z));

/** The kinds that grow in a level. */
export const kindsIn = level => [...new Set(ZONES.filter(z => z.level === level).flatMap(z => Object.keys(z.odds).map(Number)))].sort((a, b) => a - b);

/** Numbers that look random but are always the same for the same a, b and c: from 0 to 1. */
export function dice(a, b = 0, c = 0) { let h = (a ^ Math.imul(b + 1, 0x9e3779b1) ^ Math.imul(c + 1, 0x85ebca77)) >>> 0; h = Math.imul(h ^ h >>> 16, 0x21f0aaad); h = Math.imul(h ^ h >>> 15, 0x735a2d97); return ((h ^ h >>> 15) >>> 0) / 4294967296; }
/** A new number for a room. */
export const draw = () => Math.floor(Math.random() * 0x7fffffff);

/** Everything that grows in the room with this number. */
export class Lode {
  constructor(seed) {
    this.seed = seed; this.mine = []; this.known = new Map();
    ZONES.forEach((z, k) => { const n = SPOTS[z.name].length / 7, L = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(dice(seed, i, 1000 + k) * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } for (let i = 0; i < z.slots; i++) this.mine.push(L.filter((_, j) => j % z.slots === i)); }); // every slot has a few places of its own, so two ores never want the same one
  }
  /** What grows in this slot the g-th time: { p, n: where and which way, kind, s: how big, zone, level, slot, g }. Never twice in a row at the same place. */
  ore(slot, g = 0) {
    const key = slot + ':' + g; let o = this.known.get(key); if (o) return o; const z = PLACES[slot], L = this.mine[slot]; let at = Math.floor(dice(this.seed, slot, 0) * L.length); for (let i = 1; i <= g; i++) at = (at + 1 + Math.floor(dice(this.seed, slot, i) * (L.length - 1))) % L.length;
    let r = dice(this.seed, slot, 5000 + g) * 100, kind = 0; for (const [k, w] of Object.entries(z.odds)) { kind = +k; if ((r -= w) < 0) break; } const S = SPOTS[z.name], i = L[at] * 7, [x, y, w, a, b, c, s] = [0, 1, 2, 3, 4, 5, 6].map(q => S[i + q] / 100);
    o = { p: new Vector3(x, y + BASE, w), n: new Vector3(a, b, c).normalize(), kind, s, zone: z.name, level: z.level, slot, g, turn: dice(this.seed, slot, 9000 + g) * 6.283 }; this.known.set(key, o); return o;
  }
}
