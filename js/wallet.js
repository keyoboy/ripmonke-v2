// Coins, gems and what you bought, kept in this browser. slot: only one thing per place on the body. left and right: it hangs on that arm, and the other hand can take it.
// Browsers remember these by their number, so new things go at the end.
import { GEMS } from './abyssplan.js';
export const ITEMS = [
  { id: 'shades', name: 'SUNGLASSES', price: 50, slot: 'eyes' }, { id: 'tophat', name: 'TOP HAT', price: 120, slot: 'head' }, { id: 'durag', name: 'DURAG', price: 300, slot: 'head' },
  { id: 'crown', name: 'CROWN', price: 700, slot: 'head' }, { id: 'cape', name: 'GOLD CAPE', price: 1500, slot: 'back' }, { id: 'skull', name: 'GOLDEN APE SKULL', price: 3000, slot: 'head' },
  { id: 'party', name: 'PARTY HAT', price: 80, slot: 'head' }, { id: 'band', name: 'HEADBAND', price: 90, slot: 'head' }, { id: 'tie', name: 'TIE', price: 100, slot: 'neck' }, { id: 'bandana', name: 'BANDANA', price: 110, slot: 'face' },
  { id: 'bunny', name: 'BUNNY EARS', price: 250, slot: 'head' }, { id: 'skimask', name: 'SKI MASK', price: 350, slot: 'face' }, { id: 'miner', name: "MINER'S HELMET", price: 500, slot: 'head' }, { id: 'gigahelm', name: 'GIGAMONK HELMET', price: 1200, slot: 'head' },
  { id: 'fork', name: 'FORK', price: 60, slot: 'left' }, { id: 'rose', name: 'ROSE', price: 75, slot: 'right' }, { id: 'wrench', name: 'WRENCH', price: 150, slot: 'left' }, { id: 'toygun', name: 'TOY GUN', price: 400, slot: 'left' },
  { id: 'monk', name: 'MINI MONK PLUSH', price: 600, slot: 'right' }, { id: 'gigaplush', name: 'MINI GIGAMONK PLUSH', price: 900, slot: 'right' },
];
export const PAY = { win: 150, every: 10, coins: 10 }; // winning Be the monster; and for every 10 seconds you last in the other modes
/** What the machine in the third level of the mine pays for each kind of gem: see abyssplan.js. */
const WORTH = GEMS.map(g => g.pay), BAG = 999;
export const GIFT = 1e6, MOST = 1e9, goodGift = n => Number.isInteger(n) && n > 0 && n <= GIFT; // most coins in one gift, and in one pocket
const ALL = (1 << ITEMS.length) - 1;
export class Wallet {
  constructor(store) { this.store = store; let d = {}; try { d = JSON.parse(store?.getItem('rm2-wallet') || '{}') || {}; } catch { /* broken save: start over */ } const n = x => (Number.isFinite(x) ? Math.max(0, Math.floor(x)) : 0); this.coins = n(d.coins); this.own = n(d.own) & ALL; this.worn = n(d.worn) & this.own; this.color = n(d.color) & 15; this.endless = d.endless === true; this.gems = WORTH.map((_, i) => Math.min(BAG, n(d.gems?.[i]))); }
  save() { try { this.store?.setItem('rm2-wallet', JSON.stringify({ coins: this.coins, own: this.own, worn: this.worn, color: this.color, endless: this.endless, gems: this.gems })); } catch { /* private mode */ } }
  has(i) { return !!(this.own >> i & 1); }
  on(i) { return !!(this.worn >> i & 1); }
  /** What others need to know: clothes, and the fur colour from bit 24 on. */
  get look() { return this.worn | this.color << 24; }
  dye(c) { this.color = c & 15; this.save(); }
  /** The amount to show. */
  get purse() { return this.endless ? '∞' : String(this.coins); }
  can(i) { return this.endless || this.coins >= ITEMS[i].price; }
  earn(n) { this.coins = Math.min(MOST, this.coins + n); this.save(); }
  /** A gem of this kind goes into your bag. */
  find(kind) { if (kind in this.gems) { this.gems[kind] = Math.min(BAG, this.gems[kind] + 1); this.save(); } }
  /** What is in the bag: [how many gems, how many coins you get for them]. */
  get bag() { return this.gems.reduce(([a, b], n, i) => [a + n, b + n * WORTH[i]], [0, 0]); }
  /** Sells all of it. Says for how much. */
  sell() { const [, c] = this.bag; this.gems.fill(0); this.earn(c); return c; }
  /** From a moderator: {n} coins, or {inf} to switch endless coins on or off. Says what happened, or '' when it makes no sense. */
  gift({ n, inf } = {}) { if (typeof inf === 'boolean') { this.endless = inf; this.save(); return inf ? 'INFINITE COINS' : 'NO MORE INFINITE COINS'; } if (!goodGift(n)) return ''; this.earn(n); return `+${n.toLocaleString('en-US')} COINS`; }
  buy(i) { if (this.has(i) || !this.can(i)) return false; if (!this.endless) this.coins -= ITEMS[i].price; this.own |= 1 << i; this.wear(i); return true; }
  wear(i) { if (!this.has(i)) return false; const on = this.on(i); ITEMS.forEach((o, k) => { if (o.slot === ITEMS[i].slot) this.worn &= ~(1 << k); }); if (!on) this.worn |= 1 << i; this.save(); return true; }
}
