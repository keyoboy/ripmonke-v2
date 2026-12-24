// The hand scanner on the hollow tree. It only opens for moderators.
import { Panel, C } from './panel.js';
export const HOLD = 1.3;
/** isOpen(): the door stands open. who(): { ok, text } decides. onResult(ok, text). */
export function scanner(isOpen, who, onResult, beep = () => {}) {
  const p = new Panel(480, 700, .36); Object.assign(p, { t: 0, flash: 0, said: '', good: false, auto: false, line: 0 });
  const hand = (x, y, k, fill) => { const c = p.x; c.save(); c.translate(x, y); c.scale(k, k); c.beginPath(); c.roundRect(-52, -30, 104, 110, 34); for (const [a, b, w, l, r] of [[-42, -20, 24, 92, -.12], [-14, -28, 25, 108, -.03], [14, -27, 25, 102, .05], [41, -16, 23, 80, .15], [-56, 38, 26, 78, -.95]]) { const m = new DOMMatrix().translate(a, b).rotate(r * 57.3), f = new Path2D(); f.roundRect(-w / 2, -l, w, l + 20, w / 2); const q = new Path2D(); q.addPath(f, m); c.fillStyle = fill; c.fill(q); } c.fillStyle = fill; c.fill(); c.restore(); };
  p.draw = () => {
    const c = p.x, open = isOpen(), on = p.t > 0, col = open || (p.flash > 0 && p.good) ? C.good : p.flash > 0 ? C.bad : C.neon; p.rr(40, 40, 400, 470, 26); c.fillStyle = '#020409'; c.fill(); c.lineWidth = 5; c.strokeStyle = col; c.stroke();
    c.save(); c.shadowColor = col; c.shadowBlur = on ? 34 : 14; c.globalAlpha = on ? 1 : .75; hand(240, 300, 1.45, col); c.restore();
    if (on) { const y = 60 + 430 * (.5 - .5 * Math.cos(p.t / HOLD * Math.PI * 3)); c.fillStyle = '#fff'; c.fillRect(52, y, 376, 5); c.fillStyle = '#ffffff22'; c.fillRect(52, y - 26, 376, 26); p.rr(60, 474, 360 * Math.min(1, p.t / HOLD), 14, 7); c.fillStyle = C.neon; c.fill(); }
    const a = open ? 'OPEN' : on ? 'HOLD STILL' : p.flash > 0 ? (p.good ? 'WELCOME' : 'ACCESS DENIED') : 'MODERATORS ONLY'; p.text(a, 240, 564, 42, col, 'center', 420); const L = []; for (const w of (open || on ? '' : p.flash > 0 ? p.said : 'PLACE YOUR HAND HERE').split(' ')) if (L.length && (L.at(-1) + w).length < 27) L[L.length - 1] += ' ' + w; else L.push(w); L.slice(0, 4).forEach((l, i) => p.text(l, 240, 604 + i * 26, 24, p.flash > 0 ? C.text : C.dim, 'center', 420));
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
