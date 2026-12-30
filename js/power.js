// How much the game asks of the graphics card, and what happens when that card drops out in the middle of it.
// Browsers show a white page with a small sad face then, and after a few times refuse to draw at all.
import { ask, wait } from './refusal.js';
/** half: about 30 pictures a second, which leaves the card half of the time to rest. */
export const LEVELS = [{ ratio: 1.5, smooth: true, shadow: 3072 }, { ratio: 1, smooth: false, shadow: 1024 }, { ratio: .7, smooth: false, shadow: 0 }, { ratio: .5, smooth: false, shadow: 0, half: true }];
const KEY = 'rm2-light', LOST = 'rm2-lost', CARD = 'rm2-card', RECENT = 600000, clean = n => (n > 0 ? Math.min(LEVELS.length - 1, Math.floor(n)) : 0);
/** Slow frames make the picture coarser, one step at a time. Never sharper again: that would only go back and forth. */
export class Pace {
  constructor(set, ratio, least = .6) { Object.assign(this, { set, ratio, least, t: 0, n: 0, skip: 4 }); }
  tick(dt) { // the first seconds are always slow
    if ((this.skip -= dt) > 0) return; this.t += dt; if (++this.n < 40 || this.t < 2.5) return; const mean = this.t / this.n; this.t = this.n = 0;
    if (mean > 1 / 32 && this.ratio > this.least) { this.ratio = Math.max(this.least, this.ratio * .82); this.skip = 1; this.set(this.ratio); }
  }
}
export class Power {
  constructor(store) {
    this.store = store; let n = 0; try { n = clean(+store?.getItem(KEY)); } catch { /* private mode */ } this.level = n; this.lost = []; this.card = ''; try { const l = JSON.parse(store?.getItem(LOST) || '[]'); if (Array.isArray(l)) this.lost = l.filter(x => Array.isArray(x) && x[0] > 0); this.card = store?.getItem(CARD) || ''; } catch { /* unreadable */ }
    if (this.level && !this.lost.some(x => x.length > 2)) this.keep(0); // from before losses came with how far the game was (see more). Back then the game itself brought the graphics down on Windows, so that says nothing about this card
  }
  get now() { return LEVELS[this.level]; }
  keep(n) { this.level = clean(n); try { if (this.level) this.store?.setItem(KEY, this.level); else this.store?.removeItem(KEY); } catch { /* full */ } }
  /** The picture is gone. Once makes the game one step lighter. The browser only allows it a few times, so the second time within ten minutes it asks for as little as it can. */
  gone(now = Date.now()) { this.lost = [...this.lost, [now, this.where(), this.more()]].slice(-6); try { this.store?.setItem(LOST, JSON.stringify(this.lost)); } catch { /* full */ } this.keep(this.lost.filter(([t]) => now - t < RECENT).length > 1 ? LEVELS.length - 1 : this.level + 1); }
  /** What the player is doing. */
  where() { return 'loading'; }
  /** How far the game was. Only for the details that the player can copy. */
  more() { return ''; }
  /** Set the renderer to what `now` says, and paint what was wiped. */
  apply() {}
  watch(renderer) {
    const c = renderer.domElement; let box = null, timer = 0, card = ''; try { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); card = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch { /* it does not say */ } if (card) { this.card = card; try { this.store?.setItem(CARD, card); } catch { /* full */ } }
    c.addEventListener('webglcontextlost', e => {
      e.preventDefault(); if (this.leaving) return; const { moving } = this; if (!moving && !document.hidden && !/OculusBrowser|Quest/.test(navigator.userAgent)) this.gone(); /* a computer that went to sleep is no reason, and a headset needs its smooth edges */ c.style.visibility = 'hidden'; if (document.pointerLockElement) document.exitPointerLock();
      box?.remove(); box = document.body.appendChild(document.createElement('div')); box.id = 'broken'; box.setAttribute('role', 'alert'); const add = (tag, t) => box.appendChild(Object.assign(document.createElement(tag), { textContent: t }));
      add('strong', moving ? 'Your headset is on your other graphics card.' : 'Your graphics card stopped for a moment.'); const p = add('p', moving ? 'Moving the picture there…' : 'Getting the picture back with lighter graphics…'); clearTimeout(timer); const own = box; timer = setTimeout(async () => { const said = ask(); if (said) { if (await wait(own, said, this)) location.reload(); return; } p.textContent = 'The picture did not come back by itself.'; add('button', 'Start again').onclick = () => location.reload(); if (card) add('small', 'Graphics card: ' + card); }, moving ? 12000 : 5000);
    });
    c.addEventListener('webglcontextrestored', () => { clearTimeout(timer); box?.remove(); box = null; c.style.visibility = ''; this.apply(); });
    addEventListener('pagehide', () => { this.leaving = true; }); addEventListener('pageshow', () => { this.leaving = false; });
  }
}
