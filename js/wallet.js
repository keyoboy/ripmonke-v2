// Coins and what you bought, kept in this browser. slot: only one thing per place on the body.
export const ITEMS = [
  { id: 'shades', name: 'SUNGLASSES', price: 50, slot: 'eyes' }, { id: 'tophat', name: 'TOP HAT', price: 120, slot: 'head' }, { id: 'durag', name: 'DURAG', price: 300, slot: 'head' },
  { id: 'crown', name: 'CROWN', price: 700, slot: 'head' }, { id: 'cape', name: 'GOLD CAPE', price: 1500, slot: 'back' }, { id: 'skull', name: 'GOLDEN APE SKULL', price: 3000, slot: 'head' },
];
export const PAY = { win: 150, every: 10, coins: 10 }; // winning Be the monster; and for every 10 seconds you last in the other modes
export const GIFT = 1e6, MOST = 1e9, goodGift = n => Number.isInteger(n) && n > 0 && n <= GIFT; // most coins in one gift, and in one pocket
const ALL = (1 << ITEMS.length) - 1;
export class Wallet {
  constructor(store) { this.store = store; let d = {}; try { d = JSON.parse(store?.getItem('rm2-wallet') || '{}') || {}; } catch { /* broken save: start over */ } const n = x => (Number.isFinite(x) ? Math.max(0, Math.floor(x)) : 0); this.coins = n(d.coins); this.own = n(d.own) & ALL; this.worn = n(d.worn) & this.own; this.color = n(d.color) & 15; this.endless = d.endless === true; }
  save() { try { this.store?.setItem('rm2-wallet', JSON.stringify({ coins: this.coins, own: this.own, worn: this.worn, color: this.color, endless: this.endless })); } catch { /* private mode */ } }
  has(i) { return !!(this.own >> i & 1); }
  on(i) { return !!(this.worn >> i & 1); }
  /** What others need to know: clothes, and the fur colour from bit 8 on. */
  get look() { return this.worn | this.color << 8; }
  dye(c) { this.color = c & 15; this.save(); }
  /** The amount to show. */
  get purse() { return this.endless ? '∞' : String(this.coins); }
  can(i) { return this.endless || this.coins >= ITEMS[i].price; }
  earn(n) { this.coins = Math.min(MOST, this.coins + n); this.save(); }
  /** From a moderator: {n} coins, or {inf} to switch endless coins on or off. Says what happened, or '' when it makes no sense. */
  gift({ n, inf } = {}) { if (typeof inf === 'boolean') { this.endless = inf; this.save(); return inf ? 'INFINITE COINS' : 'NO MORE INFINITE COINS'; } if (!goodGift(n)) return ''; this.earn(n); return `+${n.toLocaleString('en-US')} COINS`; }
  buy(i) { if (this.has(i) || !this.can(i)) return false; if (!this.endless) this.coins -= ITEMS[i].price; this.own |= 1 << i; this.wear(i); return true; }
  wear(i) { if (!this.has(i)) return false; const on = this.on(i); ITEMS.forEach((o, k) => { if (o.slot === ITEMS[i].slot) this.worn &= ~(1 << k); }); if (!on) this.worn |= 1 << i; this.save(); return true; }
}
