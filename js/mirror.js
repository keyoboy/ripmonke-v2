// The window on a computer while its headset is on: it shows what the player sees, so that others can watch and a recording has something in it.
// Nobody could see it on a Quest, so there it is never drawn.
import * as T from '../vendor/three.module.js';

const RATES = [30, 12, 0], SOFT = [38, 12], CALM = 3; // pictures a second, how closely it follows the head (place, direction), seconds between two looks at how it is going
/** How often it may draw. The headset comes first: when its frames take longer than they did, this one gives way. */
export class Share {
  constructor() { Object.assign(this, { n: 0, best: Infinity, skip: 3, rest: CALM, t: 0, k: 0, due: 0, calm: 0, tries: 3 }); }
  /** dt: how long the last frame took. Says whether to draw now. */
  tick(dt) {
    let rate = RATES[this.n]; if (this.skip > 0) { this.skip -= dt; rate = 2; } else { // the first seconds are always slow. After them it looks how fast things go without it
      if (this.rest > 0) { this.rest -= dt; rate = 2; } this.t += dt; if (++this.k > 10 && this.t >= CALM) {
        const mean = this.t / this.k, slow = mean > this.best * 1.3 && mean > .0115; this.best = Math.min(this.best, mean); this.t = this.k = 0;
        if (slow) { this.n = Math.min(this.n + 1, RATES.length - 1); this.calm = 0; } else if (this.n && this.tries && (this.calm += CALM) >= 30) { this.n--; this.tries--; this.calm = 0; }
      }
    }
    if (!rate) return false; this.due -= dt; if (this.due > .001) return false; this.due = Math.max(this.due + 1 / rate, 0); return true;
  }
}

export class Mirror {
  constructor(renderer, scene, ua = navigator.userAgent) { this.r = renderer; this.scene = scene; this.pc = !/OculusBrowser|Quest|Android|Mobile/i.test(ua); this.cam = new T.PerspectiveCamera(72, 16 / 9, .04, 200); this.share = null; this.was = new T.Vector4(); }
  /** VR has started. */
  open() { if (!this.pc) return; this.share = new Share(); this.p = null; this.fit(); }
  close() { this.share = null; }
  /** three.js makes the window's own picture as big as both eyes together, which is far too much. It gets the size of the window, or less. */
  fit() {
    const c = this.r.domElement, w = this.w = innerWidth || 1280, h = this.h = innerHeight || 720, k = Math.min(1, 1280 / w, 800 / h); c.width = Math.max(16, Math.round(w * k)); c.height = Math.max(16, Math.round(h * k));
    c.style.width = w + 'px'; c.style.height = h + 'px'; this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  /** eye: where the player's head is: { p, q }. Call it after the picture for the headset. */
  tick(dt, eye) {
    if (!this.share || !this.r.xr.isPresenting) return; if (!this.p || this.p.distanceTo(eye.p) > 1) { this.p = eye.p.clone(); this.q = eye.q.clone(); } else { this.p.lerp(eye.p, 1 - Math.exp(-dt * SOFT[0])); this.q.slerp(eye.q, 1 - Math.exp(-dt * SOFT[1])); }
    if (!this.share.tick(dt) || document.hidden) return; if (this.w !== innerWidth || this.h !== innerHeight) this.fit(); const r = this.r, c = r.domElement, target = r.getRenderTarget(); r.getViewport(this.was); this.cam.position.copy(this.p); this.cam.quaternion.copy(this.q); r.xr.enabled = false;
    try { r.setRenderTarget(null); r.setViewport(0, 0, c.width, c.height); r.render(this.scene, this.cam); } finally { r.setViewport(this.was); r.setRenderTarget(target); r.xr.enabled = true; }
  }
}
