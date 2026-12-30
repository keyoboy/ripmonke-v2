// Once the rock has fewer triangles its skin is a little lower here and there, and what lay on it hangs in the air. This puts it back.
import { build, Rays } from './rays.mjs';
const ball = n => Array.from({ length: n }, (_, i) => { const y = 1 - (i + .5) * 2 / n, r = Math.sqrt(1 - y * y), a = i * 2.3999632; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
/**
 * lots: [{ pos, idx, id }], id: which lump every point belongs to (numbers from 0 on; all of lump 0 is held, whatever it is). Two lumps hold each other when an edge of one goes through the other,
 * or when they are closer than 25 mm. Those that nothing holds are moved, together with what they do hold, to the closest thing that is held, if that is no further than far(lump).
 * free(lump): these may float. Gives { by: Map lump -> [x, y, z] how far it has to move, lost: [{ at, gap, n }] what is too far away }.
 */
export function settle(lots, { far = () => .8, free = () => false } = {}) {
  const pos = new Float32Array(lots.reduce((s, l) => s + l.pos.length, 0)), idx = new Uint32Array(lots.reduce((s, l) => s + l.idx.length, 0)), id = new Uint32Array(pos.length / 3); { let p = 0, i = 0; for (const l of lots) { pos.set(l.pos, p * 3); id.set(l.id, p); for (let k = 0; k < l.idx.length; k++) idx[i + k] = l.idx[k] + p; p += l.id.length; i += l.idx.length; } }
  const see = new Rays(build(pos, idx)), of = t => id[idx[t * 3]], P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], T = new Map(), near = new Map(), tie = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { let s = near.get(x); if (!s) near.set(x, s = new Set()); s.add(y); } }; for (let t = 0; t < idx.length / 3; t++) { const l = of(t); if (!l) continue; let s = T.get(l); if (!s) T.set(l, s = []); s.push(t); } const D = ball(14), W = ball(60);
  for (const [l, list] of T) {
    const step = Math.max(1, Math.floor(list.length / 160)); for (let q = 0; q < list.length; q += step) for (let k = 0; k < 3; k++) { const a = P(idx[list[q] * 3 + k]), b = P(idx[list[q] * 3 + (k + 1) % 3]), d = b.map((v, c) => v - a[c]), m = Math.hypot(...d); if (m < 1e-3) continue; let o = 0; for (let n = 0; n < 10 && o < m && see.cast(a[0] + d[0] / m * o, a[1] + d[1] / m * o, a[2] + d[2] / m * o, d[0] / m, d[1] / m, d[2] / m, m - o, false); n++) { const w = of(see.hit); if (w !== l) tie(l, w); o += see.t + 1e-4; } }
    const some = Math.max(1, Math.floor(list.length / 40)); for (let q = 0; q < list.length; q += some) { const a = P(idx[list[q] * 3]); for (const d of D) if (see.cast(...a, ...d, .025, false) && of(see.hit) !== l) tie(l, of(see.hit)); }
  }
  const held = new Set([0]), flood = todo => { while (todo.length) for (const w of near.get(todo.pop()) || []) if (!held.has(w)) { held.add(w); todo.push(w); } }; flood([0]); const by = new Map(), lost = [];
  for (;;) { // whatever has been put somewhere can hold the next one
    let any = false; const done = new Set(held); for (const l of T.keys()) {
      if (done.has(l)) continue; const G = [l]; done.add(l); for (let i = 0; i < G.length; i++) for (const w of near.get(G[i]) || []) if (!done.has(w)) { done.add(w); G.push(w); } if (G.some(free)) { for (const g of G) held.add(g); continue; }
      const V = [...new Set(G.flatMap(g => T.get(g).flatMap(t => [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]])))], some = Math.max(1, Math.floor(V.length / 220)); let best = 1e9, go = null; for (let q = 0; q < V.length; q += some) { const a = P(V[q]); for (const d of W) { let o = 0; const most = Math.min(best, 4); for (let n = 0; n < 6 && o < most && see.cast(a[0] + d[0] * o, a[1] + d[1] * o, a[2] + d[2] * o, ...d, most - o, false); n++) { o += see.t + 1e-4; const w = of(see.hit); if (G.includes(w)) continue; if (held.has(w)) { const m = by.get(w); best = o; go = d.map((v, k) => v * (o + .05) + (m ? m[k] : 0)); } break; } } }
      if (best > Math.max(...G.map(far))) { lost.push({ at: P(V[0]).map(v => +v.toFixed(1)), gap: best, n: V.length, lumps: G }); continue; } for (const g of G) { by.set(g, go); held.add(g); } any = true;
    } if (!any) break; lost.length = 0;
  } return { by, lost };
}
/** Moves every point whose lump has to move. */
export function shift(pos, id, by, from = 0) { for (let i = 0; i < id.length; i++) { const d = by.get(id[i]); if (d) for (let k = 0; k < 3; k++) pos[(from + i) * 3 + k] += d[k]; } }
