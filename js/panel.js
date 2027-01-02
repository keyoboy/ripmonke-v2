// Flat touch panels drawn on a canvas. Pressed with a finger in VR or the crosshair on desktop.
import * as T from '../vendor/three.module.js';
import { C, backdrop, slab, hole, hacked, smear, skull, words, wet, ink } from './theme.js';
export { C };

const WET = [C.main, C.pick, C.kill];
export class Panel {
  constructor(w, h, metres) {
    this.w = w; this.h = h; this.canvas = document.createElement('canvas'); this.canvas.width = w; this.canvas.height = h; this.x = this.canvas.getContext('2d');
    this.tex = new T.CanvasTexture(this.canvas); this.tex.colorSpace = T.SRGBColorSpace; this.tex.anisotropy = 4; this.tex.repaint = () => this.refresh();
    this.sx = metres; this.sy = metres * h / w;
    this.mesh = new T.Mesh(new T.PlaneGeometry(this.sx, this.sy), new T.MeshBasicMaterial({ map: this.tex, transparent: true, fog: false, toneMapped: false }));
    const back = new T.Mesh(new T.BoxGeometry(this.sx * .975, this.sy * .975, .014), new T.MeshBasicMaterial({ color: 0x080302, fog: false })); back.position.z = -.0085; this.mesh.add(back);
    this.old = false; this.spots = []; this.mesh.onBeforeRender = () => { if (this.old || this.inkColor!==C.blood) this.refresh(); }; this.hot = null; this.armed = [true, true]; this.wait = 0; this.draw = () => {}; let first = true; ink(() => { if (!first) this.refresh(); first = false; });
  }
  /** What can be pressed on it right now. */
  get items() { if (this.old) this.refresh(); return this.spots; }
  set items(L) { this.spots = L; }
  /** Something it shows is different now. Painting a big board takes a while, so it waits until somebody looks at it, however often that happens until then. */
  later() { this.old = true; }
  refresh() { this.inkColor=C.blood; this.old = false; this.spots = []; const x = this.x; x.clearRect(0, 0, this.w, this.h); x.drawImage(backdrop(this.w, this.h), 0, 0); this.draw(this); this.tex.needsUpdate = true; }
  text(s, x, y, size, col = C.text, align = 'left', max) { words(this.x, s, x, y, size * 1.08, col, { align, max }); }
  title(s, size = 62) { const c = this.x; wet(c, s, this.w / 2, 61, size * 1.02, C.blood, { max: this.w - 110 }); smear(c, 46, this.w - 46, 118, 6); }
  /** A dark hole to show or type something in. */
  field(x, y, w, h, stroke) { hole(this.x, x, y, w, h, stroke); }
  button(id, label, x, y, w, h, fn, o = {}) {
    const hot = this.hot === id && !o.disabled, runs = !o.disabled && (hot || WET.includes(o.fill)) && !(hot && o.fill && !WET.includes(o.fill)); slab(this.x, x, y, w, h, o.disabled ? { fill: '#100807', stroke: '#34201b' } : { fill: hot && (!o.fill || WET.includes(o.fill)) ? (o.fill === C.kill ? '#e0251a' : C.pick) : o.fill || C.panel, stroke: hot ? '#ffd9c4' : o.stroke || (WET.includes(o.fill) ? '#e0382a' : C.line), wet: runs, glow: hot });
    if (label) this.text(label, o.align === 'left' ? x + 24 : x + w / 2, y + h / 2, o.size || 38, o.disabled ? '#75594c' : hot && !o.fill ? '#fff' : o.col || C.text, o.align || 'center', w - 24 - (o.pad || 0));
    if (!o.disabled) this.spots.push({ id, x, y, w, h, fn });
  }
  /** note: what it does, in small letters below. */
  toggle(id, label, y, on, fn, { h = 92, size = 38, note } = {}) {
    this.button(id, note ? '' : label, 50, y, this.w - 100, h, fn, { align: 'left', size, pad: 190 }); const c = this.x, X = this.w - 230, max = this.w - 314;
    if (note) { this.text(label, 74, y + h * .34, size, this.hot === id ? '#fff' : C.text, 'left', max); this.text(note, 74, y + h * .74, 19, C.dim, 'left', max); } y += h / 2 - 46;
    if (id==='cheese') {
      const Y=y+46, cx=on ? X+127 : X+29;
      c.save();
      hacked(c,X,Y-26,156,52,3);
      c.fillStyle=on ? '#f5b221' : C.hole; c.fill();
      c.lineWidth=3; c.strokeStyle=on ? '#ffe39a' : '#875726'; c.stroke();
      c.fillStyle=on ? '#ffde6c' : C.gold;
      c.beginPath(); c.moveTo(cx-21,Y-3); c.lineTo(cx+8,Y-18); c.lineTo(cx+21,Y-6);
      c.lineTo(cx+21,Y+12); c.lineTo(cx-21,Y+15); c.closePath(); c.fill();
      c.fillStyle='#964406';
      for (const [dx,dy,r] of [[-11,6,4],[2,-5,3],[5,8,3],[14,0,4]]) {
        c.beginPath(); c.arc(cx+dx,Y+dy,r,0,7); c.fill();
      }
      c.restore();
      this.text(on ? 'ON' : 'OFF',on ? X+54 : X+100,Y,28,on ? C.bg : C.gold,'center');
      return;
    }
    c.save(); if (on) { c.shadowColor = '#ff2a12'; c.shadowBlur = 22; } hacked(c, X, y + 20, 156, 52, 3); c.fillStyle = on ? '#c21a10' : C.hole; c.fill(); c.restore(); c.lineWidth = 3; c.strokeStyle = on ? '#ff8a70' : '#5a2a22'; c.stroke(); skull(c, on ? X + 128 : X + 28, y + 46, 23, on ? '#fff3d6' : '#8d7a68', on ? '#ff2a12' : undefined); this.text(on ? 'ON' : 'OFF', on ? X + 54 : X + 100, y + 46, 27, on ? '#fff3d6' : C.dim, 'center');
  }
  at(lx, ly) { const px = (lx / this.sx + .5) * this.w, py = (.5 - ly / this.sy) * this.h; return this.items.find(i => px >= i.x && px <= i.x + i.w && py >= i.y && py <= i.y + i.h) || null; }
  press(it) { if (!it || this.wait > 0) return false; this.wait = .16; it.fn(); this.refresh(); return true; }
  /** Finger tips in world space. Fires once when a tip goes through the front of the panel. Nobody's hand is perfectly still, so it has to come back a little further than it went before it can press again. */
  poke(tips, dt) {
    this.wait = Math.max(0, this.wait - dt); if (!this.shown()) return -1; let hot = null, fired = -1; this.mesh.updateWorldMatrix(true, false); const inv = this.mesh.matrixWorld.clone().invert();
    tips.forEach((t, i) => { if (!t) { this.armed[i] = true; return; } const p = t.clone().applyMatrix4(inv); if (Math.abs(p.x) > this.sx / 2 + .03 || Math.abs(p.y) > this.sy / 2 + .03 || Math.abs(p.z) > .12) { this.armed[i] = p.z > 0; return; } const it = this.at(p.x, p.y); if (it) hot = it.id; if (p.z > .027) this.armed[i] = true; else if (p.z < .016 && this.armed[i] && p.z > -.09) { this.armed[i] = false; if (this.press(it)) fired = i; } });
    if (hot !== this.hot) { this.hot = hot; this.refresh(); } return fired;
  }
  shown() { let o = this.mesh; while (o) { if (!o.visible) return false; if (!o.parent) return o.isScene === true; o = o.parent; } return false; }
}

export function keys(p, y, onKey, o = {}) {
  const rows = o.rows || ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']; const h = o.h || 74, g = 8, W = p.w - 90, kw = W / 10 - g;
  rows.forEach((r, j) => { const x0 = 45 + (W - r.length * (kw + g)) / 2; [...r].forEach((k, i) => p.button('k' + k, k, x0 + i * (kw + g), y + j * (h + g), kw, h, () => onKey(k), { size: 34 })); });
  const yy = y + rows.length * (h + g), w3 = (W - g * 2) / 3; p.button('kdel', 'DELETE', 45, yy, w3, h, () => onKey('<'), { size: 28 }); if (!o.noSpace) p.button('kspc', 'SPACE', 45 + w3 + g, yy, w3, h, () => onKey(' '), { size: 28 }); p.button('kok', o.done || 'DONE', 45 + (w3 + g) * 2, yy, w3, h, () => onKey('\n'), { size: 28, fill: C.main });
}
