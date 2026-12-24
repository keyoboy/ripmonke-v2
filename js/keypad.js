// The keypad on the hollow tree. Five digits, checked as soon as the last one goes in.
import { Panel, C } from './panel.js';

export const CODE = '80085';
export class Lock {
  constructor(code = CODE) { this.code = code; this.typed = ''; }
  /** 'more' while typing, then 'open' or 'wrong'; both of those start over. */
  press(k) {
    if (k === '<') { this.typed = this.typed.slice(0, -1); return 'more'; } if (k === 'C') { this.typed = ''; return 'more'; }
    if (!/^\d$/.test(k)) return 'more'; this.typed += k; if (this.typed.length < this.code.length) return 'more';
    const r = this.typed === this.code ? 'open' : 'wrong'; this.typed = ''; return r;
  }
}
/** isOpen() says whether the door stands open, onResult gets 'more', 'open' or 'wrong'. */
export function keypad(isOpen, onResult) {
  const p = new Panel(480, 700, .36), lock = p.lock = new Lock(); p.flash = 0; p.armed = [false, false];
  p.draw = () => {
    const c = p.x, open = isOpen(), bad = p.flash > 0; p.rr(40, 40, 400, 112, 18); c.fillStyle = '#020409'; c.fill(); c.lineWidth = 4; c.strokeStyle = open ? C.good : bad ? C.bad : C.line; c.stroke();
    if (open || bad) p.text(open ? 'OPEN' : 'WRONG', 240, 99, 62, open ? C.good : C.bad, 'center'); else for (let i = 0; i < lock.code.length; i++) p.text(lock.typed[i] || '–', 88 + i * 76, 99, 66, lock.typed[i] ? C.neon : C.off, 'center');
    [...'123456789C0<'].forEach((k, i) => p.button('k' + k, k === '<' ? 'DEL' : k, 40 + (i % 3) * 137, 176 + Math.floor(i / 3) * 123, 126, 112, () => { if (isOpen()) return; p.flash = 0; const r = lock.press(k); if (r === 'wrong') p.flash = 1.2; onResult(r); }, { size: k === '<' ? 36 : 60, col: k === 'C' || k === '<' ? C.dim : C.text }));
  };
  p.tick = dt => { const open = isOpen(); if (p.flash > 0 && (p.flash -= dt) <= 0) p.refresh(); if (open !== p.wasOpen) { p.wasOpen = open; p.refresh(); } };
  p.refresh(); return p;
}
