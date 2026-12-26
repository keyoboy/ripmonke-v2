// The hand scanner on the hollow tree. It only opens for moderators.
import { Panel, C } from './panel.js';
import { paw, claws, hacked } from './theme.js';
export const HOLD = 1.3;
/** isOpen(): the door stands open. who(): { ok, text } decides. onResult(ok, text). */
export function scanner(isOpen, who, onResult, beep = () => {}) {
  const p = new Panel(480, 700, .36); Object.assign(p, { t: 0, flash: 0, said: '', good: false, auto: false, line: 0 });
  const hand = paw();
  p.draw = () => {
    const c = p.x, open = isOpen(), on = p.t > 0, col = open || (p.flash > 0 && p.good) ? C.good : p.flash > 0 ? C.bad : C.blood; p.field(40, 40, 400, 470, col);
    c.save(); hacked(c, 40, 40, 400, 470, 3); c.clip(); c.shadowColor = col; c.shadowBlur = on ? 46 : 20; c.globalAlpha = on ? 1 : .82; c.fillStyle = open || p.flash > 0 ? col : on ? '#ff5a3c' : '#c21a10'; c.translate(252, 268); c.scale(1.62, 1.62); c.fill(hand); c.restore(); claws(c, 74, 150, 330, .5, { deep: .55, wide: 26, seed: 9 });
    if (on) { const y = 60 + 430 * (.5 - .5 * Math.cos(p.t / HOLD * Math.PI * 3)); c.fillStyle = '#ffe9d0'; c.fillRect(52, y, 376, 5); c.fillStyle = '#ff6a4a2e'; c.fillRect(52, y - 30, 376, 30); c.fillStyle = '#2a0806'; c.fillRect(60, 474, 360, 14); c.fillStyle = C.blood; c.fillRect(60, 474, 360 * Math.min(1, p.t / HOLD), 14); }
    const a = open ? 'OPEN' : on ? 'HOLD STILL' : p.flash > 0 ? (p.good ? 'WELCOME' : 'ACCESS DENIED') : 'MODERATORS ONLY'; p.text(a, 240, 556, 46, col, 'center', 392); const L = []; for (const w of (open || on ? '' : p.flash > 0 ? p.said : 'PLACE YOUR HAND HERE').split(' ')) if (L.length && (L.at(-1) + w).length < 27) L[L.length - 1] += ' ' + w; else L.push(w); L.slice(0, 4).forEach((l, i) => p.text(l, 240, 602 + i * 27, 26, p.flash > 0 ? C.text : C.dim, 'center', 420));
  };
  p.item = { id: 'scan', x: 40, y: 40, w: 400, h: 470, fn: () => { if (!isOpen() && !p.t) { p.auto = true; } } }; const draw = p.refresh.bind(p); p.refresh = () => { draw(); p.items = p.byHand ? [] : [p.item]; };
  /** palms: hands in world space, or null for the mouse. */
  p.tick = (dt, palms) => {
    const open = isOpen(); if (p.byHand !== !!palms) { p.byHand = !!palms; p.refresh(); } if (open !== p.wasOpen) { p.wasOpen = open; p.t = 0; p.refresh(); } if (p.flash > 0 && (p.flash -= dt) <= 0) p.refresh(); if (open) return -1;
    p.mesh.updateWorldMatrix(true, false); const inv = p.mesh.matrixWorld.clone().invert(), at = palms ? palms.findIndex(h => { const l = h.clone().applyMatrix4(inv); return Math.abs(l.x) < .15 && l.y > -.12 && l.y < .19 && l.z > -.09 && l.z < .1; }) : p.auto ? 0 : -1;
    if (at < 0) { p.clear = true; if (p.t) { p.t = 0; p.refresh(); } return -1; } if (!p.clear || p.flash > 0) return -1;
    p.t += dt; p.line += dt; if (p.line > .33) { p.line = 0; beep(p.t / HOLD); } if (p.t >= HOLD) { const r = who(); p.t = 0; p.auto = p.clear = false; p.good = r.ok; p.said = r.text; p.flash = r.ok ? 2.6 : 6; onResult(r.ok, r.text); } p.refresh(); return at;
  };
  p.refresh(); return p;
}
