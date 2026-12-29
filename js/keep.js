// When a computer restarts its graphics, every canvas in the page is wiped. That happens after a crash, and on a laptop that moves to its other
// graphics card because the headset is plugged in there. All signs, boards and painted surfaces would come back blank.
// So on a computer every painted texture gets a copy that survives, a while after it was painted.
import * as T from '../vendor/three.module.js';
import { forget } from './theme.js';

const CALM = 1200, ATONCE = 3, nap = ms => new Promise(r => setTimeout(r, ms)); // ms without a change before a texture is copied
export class Keep {
  constructor() { this.all = new Set(); this.of = new WeakMap(); this.busy = 0; this.lost = false; }
  /** From now on it hears about every canvas texture that is made or painted again. */
  start() {
    const set = this.up = Object.getOwnPropertyDescriptor(T.Texture.prototype, 'needsUpdate').set, keep = this;
    Object.defineProperty(T.CanvasTexture.prototype, 'needsUpdate', { configurable: true, set(v) { set.call(this, v); if (v === true) keep.touch(this); } }); this.timer = setInterval(() => this.copy(performance.now()), 250); return this;
  }
  touch(t) { let o = this.of.get(t); if (!o) { const own = o = { n: 0, saved: 0, png: null, blank: false }; this.of.set(t, o); this.all.add(new WeakRef(t)); t.image?.addEventListener?.('contextlost', () => { own.blank = true; }); } o.n++; o.at = performance.now(); }
  /** One more picture, while the browser packs up to three. What can paint itself again (texture.repaint) needs no copy. */
  copy(now) {
    if (this.busy >= ATONCE || this.lost) return; for (const r of this.all) {
      const t = r.deref(), o = t && this.of.get(t), c = t?.image; if (!t) { this.all.delete(r); continue; } if (t.repaint || o.saved === o.n || o.packing || now - o.at < CALM || !c?.toBlob || !(c.width * c.height > 0)) continue;
      const n = o.n; this.busy++; o.packing = true; c.toBlob(b => { this.busy--; o.packing = false; o.saved = n; if (b && !this.lost) o.png = b; }); return;
    }
  }
  gone() { this.lost = performance.now() || 1; }
  /** The graphics are back: paint everything again that went blank, which is nothing at all when only the game lost them. Says how many pictures there were no copies of. */
  async back() {
    const since = this.lost || performance.now(); await nap(150); forget(); let without = 0; await Promise.all([...this.all].map(async r => {
      const t = r.deref(), o = t && this.of.get(t), c = t?.image, x = c?.getContext?.('2d'); if (!x) return; while (x.isContextLost?.() && performance.now() - since < 9000) await nap(40); if (!o.blank) return; o.blank = false; // each comes back in its own time
      if (t.repaint) { t.repaint(); return; } if (o.at > since) return; if (!o.png) { without++; return; } const b = await createImageBitmap(o.png); if (o.at > since) return;
      x.save(); x.resetTransform(); x.globalCompositeOperation = 'copy'; x.globalAlpha = 1; x.shadowColor = 'transparent'; x.filter = 'none'; x.drawImage(b, 0, 0); x.restore(); b.close(); this.up.call(t, true);
    })); this.lost = false; return without;
  }
}
