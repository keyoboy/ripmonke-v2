// Coins and what you bought, kept in this browser. slot: only one thing per place on the body.
export const ITEMS = [
  { id: 'shades', name: 'SUNGLASSES', price: 50, slot: 'eyes' }, { id: 'tophat', name: 'TOP HAT', price: 120, slot: 'head' }, { id: 'durag', name: 'DURAG', price: 300, slot: 'head' },
  { id: 'crown', name: 'CROWN', price: 700, slot: 'head' }, { id: 'cape', name: 'GOLD CAPE', price: 1500, slot: 'back' }, { id: 'skull', name: 'GOLDEN APE SKULL', price: 3000, slot: 'head' },
];
export const PAY = { win: 150, every: 10, coins: 10 }; // winning Be the monster; and for every 10 seconds you last in the other modes
const ALL = (1 << ITEMS.length) - 1;
export class Wallet {
  constructor(store) { this.store = store; let d = {}; try { d = JSON.parse(store?.getItem('rm2-wallet') || '{}') || {}; } catch { /* broken save: start over */ } const n = x => (Number.isFinite(x) ? Math.max(0, Math.floor(x)) : 0); this.coins = n(d.coins); this.own = n(d.own) & ALL; this.worn = n(d.worn) & this.own; }
  save() { try { this.store?.setItem('rm2-wallet', JSON.stringify({ coins: this.coins, own: this.own, worn: this.worn })); } catch { /* private mode */ } }
  has(i) { return !!(this.own >> i & 1); }
  on(i) { return !!(this.worn >> i & 1); }
  earn(n) { this.coins += n; this.save(); }
  buy(i) { if (this.has(i) || this.coins < ITEMS[i].price) return false; this.coins -= ITEMS[i].price; this.own |= 1 << i; this.wear(i); return true; }
  wear(i) { if (!this.has(i)) return false; const on = this.on(i); ITEMS.forEach((o, k) => { if (o.slot === ITEMS[i].slot) this.worn &= ~(1 << k); }); if (!on) this.worn |= 1 << i; this.save(); return true; }
}
