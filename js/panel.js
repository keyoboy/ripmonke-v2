// Flat touch panels drawn on a canvas. Pressed with a finger in VR or the crosshair on desktop.
import * as T from '../vendor/three.module.js';

export const C = { bg: '#05070c', panel: '#0a1220', line: '#0b5cff', neon: '#19b8ff', text: '#e9f6ff', dim: '#7fa6c4', off: '#1a2433', bad: '#ff3b4e', good: '#1ee08f' };
const FONT = '"Arial Black", "Roboto", system-ui, sans-serif';

export class Panel {
  constructor(w, h, metres) {
    this.w = w; this.h = h; this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h; this.x = this.canvas.getContext('2d');
    this.tex = new T.CanvasTexture(this.canvas); this.tex.colorSpace = T.SRGBColorSpace; this.tex.anisotropy = 4; this.tex.generateMipmaps = false; this.tex.minFilter = T.LinearFilter;
    this.sx = metres; this.sy = metres * h / w;
    this.mesh = new T.Mesh(new T.PlaneGeometry(this.sx, this.sy), new T.MeshBasicMaterial({ map: this.tex, transparent: true, fog: false, toneMapped: false }));
    const back = new T.Mesh(new T.BoxGeometry(this.sx * .985, this.sy * .985, .014), new T.MeshBasicMaterial({ color: 0x03050a, fog: false })); back.position.z = -.0085; this.mesh.add(back);
    this.items = []; this.hot = null; this.armed = [true, true]; this.wait = 0; this.draw = () => {};
  }
  refresh() { this.items = []; const x = this.x; x.clearRect(0, 0, this.w, this.h); this.frame(); this.draw(this); this.tex.needsUpdate = true; }
  frame() { const x = this.x; this.rr(6, 6, this.w - 12, this.h - 12, 34); const g = x.createLinearGradient(0, 0, 0, this.h); g.addColorStop(0, '#0a1424'); g.addColorStop(1, C.bg); x.fillStyle = g; x.fill(); x.save(); x.shadowColor = C.neon; x.shadowBlur = 22; x.strokeStyle = C.neon; x.lineWidth = 5; x.stroke(); x.stroke(); x.restore(); }
  rr(x, y, w, h, r) { this.x.beginPath(); this.x.roundRect(x, y, w, h, r); }
  text(s, x, y, size, col = C.text, align = 'left', max) { const c = this.x; c.font = `900 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y, max); }
  title(s, size = 62) { const c = this.x; c.save(); c.shadowColor = C.neon; c.shadowBlur = 26; this.text(s, this.w / 2, 66, size, C.neon, 'center', this.w - 80); c.restore(); this.text(s, this.w / 2, 66, size, '#d9f4ff', 'center', this.w - 80); c.fillStyle = C.line; c.fillRect(50, 114, this.w - 100, 3); }
  button(id, label, x, y, w, h, fn, o = {}) {
    const c = this.x, hot = this.hot === id; this.rr(x, y, w, h, Math.min(20, h / 3)); c.fillStyle = o.disabled ? '#0b0f16' : hot ? '#0f4f9c' : o.fill || C.panel; c.fill(); c.strokeStyle = o.disabled ? '#223' : o.stroke || (hot ? '#fff' : C.line); c.lineWidth = 4; c.stroke();
    this.text(label, o.align === 'left' ? x + 24 : x + w / 2, y + h / 2 + 2, o.size || 38, o.disabled ? '#44566a' : o.col || C.text, o.align || 'center', w - 24 - (o.pad || 0));
    if (!o.disabled) this.items.push({ id, x, y, w, h, fn });
  }
  toggle(id, label, y, on, fn) {
    this.button(id, label, 50, y, this.w - 100, 92, fn, { align: 'left', size: 38, pad: 190 }); const c = this.x, X = this.w - 230;
    this.rr(X, y + 20, 156, 52, 26); c.save(); if (on) { c.shadowColor = C.neon; c.shadowBlur = 20; } c.fillStyle = on ? C.neon : C.off; c.fill(); c.restore(); c.fillStyle = on ? '#fff' : '#5c7186'; c.beginPath(); c.arc(on ? X + 130 : X + 26, y + 46, 20, 0, 7); c.fill(); this.text(on ? 'ON' : 'OFF', on ? X + 58 : X + 98, y + 48, 26, on ? '#001a2c' : C.dim, 'center');
  }
  at(lx, ly) { const px = (lx / this.sx + .5) * this.w, py = (.5 - ly / this.sy) * this.h; return this.items.find(i => px >= i.x && px <= i.x + i.w && py >= i.y && py <= i.y + i.h) || null; }
  press(it) { if (!it || this.wait > 0) return false; this.wait = .16; it.fn(); this.refresh(); return true; }
  /** Finger tips in world space. Fires once when a tip goes through the front of the panel. */
  poke(tips, dt) {
    this.wait = Math.max(0, this.wait - dt); if (!this.shown()) return -1; let hot = null, fired = -1; this.mesh.updateWorldMatrix(true, false); const inv = this.mesh.matrixWorld.clone().invert();
    tips.forEach((t, i) => { if (!t) { this.armed[i] = true; return; } const p = t.clone().applyMatrix4(inv); if (Math.abs(p.x) > this.sx / 2 + .03 || Math.abs(p.y) > this.sy / 2 + .03 || Math.abs(p.z) > .12) { this.armed[i] = p.z > 0; return; } const it = this.at(p.x, p.y); if (it) hot = it.id; if (p.z > .016) this.armed[i] = true; else if (this.armed[i] && p.z > -.09) { this.armed[i] = false; if (this.press(it)) fired = i; } });
    if (hot !== this.hot) { this.hot = hot; this.refresh(); } return fired;
  }
  shown() { let o = this.mesh; while (o) { if (!o.visible) return false; if (!o.parent) return o.isScene === true; o = o.parent; } return false; }
}

export function keys(p, y, onKey, o = {}) {
  const rows = o.rows || ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']; const h = o.h || 74, g = 8, W = p.w - 90, kw = W / 10 - g;
  rows.forEach((r, j) => { const x0 = 45 + (W - r.length * (kw + g)) / 2; [...r].forEach((k, i) => p.button('k' + k, k, x0 + i * (kw + g), y + j * (h + g), kw, h, () => onKey(k), { size: 34 })); });
  const yy = y + rows.length * (h + g), w3 = (W - g * 2) / 3; p.button('kdel', 'DELETE', 45, yy, w3, h, () => onKey('<'), { size: 28 }); if (!o.noSpace) p.button('kspc', 'SPACE', 45 + w3 + g, yy, w3, h, () => onKey(' '), { size: 28 }); p.button('kok', o.done || 'DONE', 45 + (w3 + g) * 2, yy, w3, h, () => onKey('\n'), { size: 28, fill: '#0b3f7a' });
}
