// A part of the caves that is a file of its own and comes later than the rest: the third level of the mine, and the Nerite Rift under it.
// It is fetched in the background and built a few milliseconds at a time, so that the game never stops for it.
import { CaveView } from './caveview.js';
import { bring } from './cavefile.js';

export class Level {
  /** C: the caves it belongs to, plan: what is in it, see caveview.js, file and size: what to fetch, and about how many bytes that is. */
  constructor(C, plan, file, size) { this.C = C; this.G = C.G; this.file = file; this.size = size; this.view = new CaveView(C.g, plan); this.view.g.visible = false; this.phase = 'none'; this.got = 0; this.whole = false; }
  load() {
    if (this.phase === 'fetch' || this.phase === 'build' || this.phase === 'whole' || (this.phase === 'failed' && performance.now() < this.again)) return; this.phase = 'fetch'; this.got = 0;
    bring(this.file, this.size, k => { this.got = k * .6; }).then(b => { this.phase = 'build'; this.work = this.raise(b); }).catch(e => { console.warn(e); this.phase = 'failed'; this.again = performance.now() + 2e4; });
  }
  *raise(bytes) {
    const { phys, warm } = this.G, v = this.view; for (const _ of v.raise(bytes)) { this.got = .6 + .22 * v.chunks.length / (v.head?.chunks.length || 1); yield; } const n = v.hits.length; for (let i = 0; i < n; i++) { phys.addMesh(...v.hits[i]); v.hits[i] = null; this.got = .82 + .12 * i / n; yield; } v.hits = [];
    yield* this.furnish(); const seen = new Set(), heat = { list: [] }; v.g.traverse(m => { if (m.material && !seen.has(m.material)) { seen.add(m.material); heat.list.push(m); } }); if (this.C.A.area === 'caves') for (let t = performance.now(); !warm(heat, new Set()) && performance.now() - t < 2e4;) yield 'wait'; this.got = 1; this.whole = true; this.C.changed++; this.ready();
  }
  /** ms: how long it may go on with that now. */
  build(ms) { if (!this.work) return; const end = performance.now() + ms; do { const r = this.work.next(); if (r.done) { this.work = null; this.phase = 'whole'; } else if (r.value === 'wait') return; } while (this.work && performance.now() < end); }
  /** Everything in it that moves, bit by bit. */
  *furnish() { /* nothing */ }
  /** All of it is there now. */
  ready() { /* nothing to do */ }
}
