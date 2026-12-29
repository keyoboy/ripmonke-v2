// How much the game asks of the graphics card, and what happens when that card drops out in the middle of it.
// Browsers show a white page with a small sad face then, and after a few times refuse to draw at all.
export const LEVELS = [{ ratio: 1.5, smooth: true, shadow: 3072 }, { ratio: 1, smooth: false, shadow: 1024 }, { ratio: .7, smooth: false, shadow: 0 }];
const KEY = 'rm2-light', clean = n => (n > 0 ? Math.min(LEVELS.length - 1, Math.floor(n)) : 0);
/** Slow frames make the picture coarser, one step at a time. Never sharper again: that would only go back and forth. */
export class Pace {
  constructor(set, ratio, least = .6) { Object.assign(this, { set, ratio, least, t: 0, n: 0, skip: 4 }); }
  tick(dt) { // the first seconds are always slow
    if ((this.skip -= dt) > 0) return; this.t += dt; if (++this.n < 40 || this.t < 2.5) return; const mean = this.t / this.n; this.t = this.n = 0;
    if (mean > 1 / 32 && this.ratio > this.least) { this.ratio = Math.max(this.least, this.ratio * .82); this.skip = 1; this.set(this.ratio); }
  }
}
export class Power {
  constructor(store) { this.store = store; let n = 0; try { n = clean(+store?.getItem(KEY)); } catch { /* private mode */ } this.level = n; }
  get now() { return LEVELS[this.level]; }
  keep(n) { this.level = clean(n); try { if (this.level) this.store?.setItem(KEY, this.level); else this.store?.removeItem(KEY); } catch { /* full */ } }
  /** apply(): set the renderer to what `now` says. */
  watch(renderer, apply) {
    const c = renderer.domElement; let box = null, timer = 0, card = ''; try { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); card = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch { /* it does not say */ } this.card = card;
    c.addEventListener('webglcontextlost', e => {
      e.preventDefault(); if (this.leaving) return; const { moving } = this; if (!moving && !document.hidden && !/OculusBrowser|Quest/.test(navigator.userAgent)) this.keep(this.level + 1); /* a computer that went to sleep is no reason, and a headset needs its smooth edges */ c.style.visibility = 'hidden'; if (document.pointerLockElement) document.exitPointerLock();
      box?.remove(); box = document.body.appendChild(document.createElement('div')); box.id = 'broken'; box.setAttribute('role', 'alert'); const add = (tag, t) => box.appendChild(Object.assign(document.createElement(tag), { textContent: t }));
      add('strong', moving ? 'Your headset is on your other graphics card.' : 'Your graphics card stopped for a moment.'); const p = add('p', moving ? 'Moving the picture there…' : 'Getting the picture back with lighter graphics…'); clearTimeout(timer); timer = setTimeout(() => { p.textContent = 'The picture did not come back by itself.'; add('button', 'Start again').onclick = () => location.reload(); if (card) add('small', 'Graphics card: ' + card); }, 5000);
    });
    c.addEventListener('webglcontextrestored', () => { clearTimeout(timer); box?.remove(); box = null; c.style.visibility = ''; apply(); });
    addEventListener('pagehide', () => { this.leaving = true; }); addEventListener('pageshow', () => { this.leaving = false; });
  }
}
