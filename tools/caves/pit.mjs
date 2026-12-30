// Digs the big pit next to the flying saucer, and the first half of the tunnel that leads from its bottom to the Nerite Rift (passage.mjs), into rock that is already
// finished: nothing further away changes by it. The floor around the pit is taken out, and a new piece of rock goes there that lies a little higher and sinks into the old
// floor at its edge. Where the pit is, is in js/abyssplan.js.
import { PIT, BOULDER, winding } from '../../js/abyssplan.js'; import { tidy, normals } from './mesh.mjs'; import { paint } from './rock.mjs'; import { perlin, fbm, facets, clamp, mix, smooth, smin, smax } from './noise.mjs'; import { lerpList } from './shapes.mjs';
import { lantern } from './things.mjs'; import { LINE, tube, beyond, skin, thin, join, paintWay, furnishWay } from './passage.mjs';
const TAU = Math.PI * 2, { path } = PIT, LEVEL = 3 /* from here on the floor is what it was */, LIFT = .045, off = (x, z) => Math.hypot(x - PIT.x, z - PIT.z);
/** The hollow at the foot of the wall that the boulder drops into: the ball it is cut with, a little bigger than the boulder. */
const BED = { x: PIT.x + BOULDER.to[0] * BOULDER.far, y: PIT.y + BOULDER.r + .16, z: PIT.z + BOULDER.to[1] * BOULDER.far, r: BOULDER.r + .16, wide: 2.35 };
const bowl = (x, z) => { const d = Math.hypot(x - BED.x, z - BED.z); return d < BED.r - .02 ? BED.y - Math.sqrt(BED.r ** 2 - d * d) - .10 * smooth(.25, .9, d) * (.5 + .5 * facets(x * 1.1, 7, z * 1.1)) - .03 * (.5 + .5 * perlin(x * 2.6, 3, z * 2.6)) : 99; };
/** How wide it is, at every height. */
const WALL = [[PIT.y + .6, PIT.r], [PIT.y - .42, PIT.r], [PIT.y - 1.5, PIT.wide], [PIT.low, PIT.wide + .15]];

/** Above zero in the rock, below zero in the open. floor(x, z): how high the ground around it is. The tunnel is in it too: far from the pit it is nothing but the tunnel, to the last digit. */
export function shape(floor) {
  const pit = hole(floor), [p, q] = [LINE[0], LINE[3]], l = Math.hypot(q[0] - p[0], q[2] - p[2]), ahead = (x, z) => ((x - PIT.x) * (q[0] - p[0]) + (z - PIT.z) * (q[2] - p[2])) / l; // the tunnel starts at the wall and not in the middle: there it would eat the ledge
  return (x, y, z) => { const a = pit(x, y, z), t = tube(x, y, z), b = off(x, z) < 4.2 ? smax(t, 1.1 - ahead(x, z), .3) : t; return Math.abs(a - b) > .5 ? Math.min(a, b) : smin(a, b, .5); }; }
function hole(floor) {
  return (x, y, z) => {
    const r = off(x, z), g = floor(x, z) - y; if (r > 4.2) return g; const down = PIT.y - y, calm = smooth(.1, 1.8, down), n = calm * (.36 * fbm(x * .55, y * .5, z * .55, 3) + .20 * facets(x * .95, y * .9, z * .95) + .05 * perlin(x * 2.4, y * 2.4, z * 2.4)) + .025 * perlin(x * 2.1, y * 2.1, z * 2.1);
    const a = Math.atan2(z - PIT.z, x - PIT.x); let d = r - lerpList(WALL, y) + n + .11 * perlin(Math.cos(a) * 1.9 + 3, y * .5, Math.sin(a) * 1.9) + .05 * perlin(Math.cos(a) * 5, y * 1.6 + 9, Math.sin(a) * 5); const low = PIT.low + .16 * perlin(x * .7, 3, z * .7) + .06 * perlin(x * 1.9, 8, z * 1.9);
    // the ledge: from the bottom it winds up the wall, and ends as a step just under the rim
    const end = .95; let u = (a - path.from) % TAU; if (u < 0) u += TAU; for (; u < path.turns * TAU + end + .4; u += TAU) {
      const k = u / (path.turns * TAU), top = winding(Math.min(1, k))[1] + .05 * perlin(x * 1.3, y * .3, z * 1.3), past = u - path.turns * TAU, rin = mix(1.70, 1.26, smooth(.66, .84, k)) + 1.0 * smooth(.30, end, past + .12 * perlin(x * 2.3, y * 2, z * 2.3)) + .07 * perlin(Math.cos(a) * 2.3 + k * 9, 4, Math.sin(a) * 2.3), thick = (k < .12 ? 3 : .72 /* thinner than this its edge gets lost, and somebody with a keyboard falls off */) + 1.0 * smooth(rin, rin + 1.1, r) + .12 * facets(x * 1.3, y * 1.2, z * 1.3), stop = (path.turns * TAU + end - u) * r * .8;
      d = smax(d, Math.min(smin(r - rin, top - y, .18), y - top + thick, stop), .16);
    }
    return smin(g, smax(d, low - y, .5), .26);
  };
}
/** Takes out of the rock what the pit is in, and puts the new piece there. cast(o, d, far): the first rock on the way. Gives the rock with the pit in it. */
export function dig(R, cast, simplifier, lap = () => {}) {
  const flat = [0, 1].map(() => new Set()), touches = (P, a, b, c) => { // does a triangle of the floor reach into one of the two circles in which it is not what it was?
    const into = (cx, cz, far, high) => { const q = [a, b, c].map(i => [P[i * 3] - cx, P[i * 3 + 1], P[i * 3 + 2] - cz]); if (Math.max(...q.map(p => p[1])) > PIT.y + high || Math.min(...q.map(p => p[1])) < PIT.y - 2.4) return false; if (q.some(p => Math.hypot(p[0], p[2]) < far)) return true; let inside = 0; for (let i = 0; i < 3; i++) { const [X, , Z] = q[i], [x, , z] = q[(i + 1) % 3], dx = x - X, dz = z - Z, t = clamp(-(X * dx + Z * dz) / (dx * dx + dz * dz || 1)); if (Math.hypot(X + dx * t, Z + dz * t) < far) return true; inside += Math.sign(X * z - Z * x); } return Math.abs(inside) === 3; };
    return into(PIT.x, PIT.z, LEVEL, 2.4) || into(BED.x, BED.z, BED.wide, 4); };
  let reach = new Float32Array(48).fill(LEVEL); const cut = (P, I) => { const keep = []; let n = 0; for (let t = 0; t < I.length; t += 3) { const T = [I[t], I[t + 1], I[t + 2]]; if (!touches(P, ...T)) { keep.push(...T); continue; } n++; for (let i = 0; i < 3; i++) for (let s = 0; s < 12; s++) { const [a, b] = [T[i] * 3, T[(i + 1) % 3] * 3], x = mix(P[a], P[b], s / 12) - PIT.x, z = mix(P[a + 2], P[b + 2], s / 12) - PIT.z, q = Math.floor((Math.atan2(z, x) / TAU + 1) * 48) % 48; reach[q] = Math.max(reach[q], Math.hypot(x, z)); } } return [Uint32Array.from(keep), n]; };
  const [seen, a] = cut(R.pos, R.idx), [held, b] = cut(R.hit.pos, R.hit.idx); reach = reach.map((v, i) => Math.max(v, reach[(i + 1) % 48], reach[(i + 47) % 48])); const edge = (x, z) => { const u = ((Math.atan2(z - PIT.z, x - PIT.x) / TAU + 1) * 48 - .5) % 48, i = Math.floor(u); return mix(reach[i], reach[(i + 1) % 48], u - i) + .15; };
  lap(`pit: ${a} triangles out (${b} for the hands), at most ${Math.max(...reach).toFixed(1)} m away`);
  // how high the ground was, every 20 cm, a little smoothed
  const G = 100, S = .2, H = new Float32Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i - G / 2) * S, z = (j - G / 2) * S, up = x * BOULDER.to[0] + z * BOULDER.to[1] > .6 * Math.hypot(x, z) ? 4.4 : 2.2, h = cast([PIT.x + x, PIT.y + up, PIT.z + z], [0, -1, 0], 10); H[j * G + i] = h ? h.p[1] : PIT.y + up; }
  const was = (x, z) => { const u = clamp((x - PIT.x) / S + G / 2, 0, G - 1.001), w = clamp((z - PIT.z) / S + G / 2, 0, G - 1.001), i = Math.floor(u), j = Math.floor(w); return mix(mix(H[j * G + i], H[j * G + i + 1], u - i), mix(H[(j + 1) * G + i], H[(j + 1) * G + i + 1], u - i), w - j); };
  const floor = (x, z) => { const r = off(x, z), e = edge(x, z); return smin(mix(PIT.y + .03 * perlin(x * 1.7, 5, z * 1.7), was(x, z), smooth(2.15, LEVEL, r)), bowl(x, z), .16) + LIFT - .5 * smooth(e, e + .8, r); }, box = [Math.cos, Math.sin].map(f => [...reach].map((v, i) => f((i + .5) / 48 * TAU) * (v + .9))), m = skin(shape(floor), [Math.min(-26.5, PIT.x + Math.min(...box[0])), -105.4, -82.6], [PIT.x + Math.max(...box[0]), PIT.y + 4.2, PIT.z + Math.max(...box[1])]);
  // what lies under the old floor is not needed, and behind the bend the other half goes on
  const ours = m.idx.length, out = []; for (let t = 0; t < ours; t += 3) { const [a, b, c] = [0, 1, 2].map(k => m.idx[t + k] * 3), P = m.pos, [x, y, z] = [0, 1, 2].map(k => (P[a + k] + P[b + k] + P[c + k]) / 3); if (y < PIT.y - 2.6 && off(x, z) > 4.2 ? tube(x, y, z) < .4 && (z > -72 || beyond(x, z) <= 0) : [a, b, c].some(v => off(P[v], P[v + 2]) < edge(P[v], P[v + 2]) + .45)) out.push(m.idx[t], m.idx[t + 1], m.idx[t + 2]); }
  const W = thin(m, normals(m.pos, m.idx), Uint32Array.from(out), simplifier, 11500, 5600), p = paint(W.pos, W.nor); for (let i = 0; i < p.wet.length; i++) p.aux[i * 2] = Math.max(p.aux[i * 2], smooth(.62, .9, W.nor[i * 3 + 1]));
  lap(`     ${out.length / 3} new ones, of which ${W.idx.length / 3} stay, error ${W.error[0].toFixed(4)}, ${W.hit.idx.length / 3} for the hands, error ${W.error[1].toFixed(4)}`);
  const o = tidy(R.hit.pos, held); const all = join({ ...R, idx: seen, hit: { pos: o.pos, idx: o.idx } }, { ...W, ...paintWay(W, p) });
  // the other half of the tunnel: only so that the light in this one is right
  const u = skin(tube, [-24, -114, -101], [-6, -98, -76]), far = []; for (let t = 0; t < u.idx.length; t += 3) { const v = u.idx[t] * 3; if (beyond(u.pos[v], u.pos[v + 2]) > 0 && u.pos[v + 2] > -96) far.push(u.idx[t], u.idx[t + 1], u.idx[t + 2]); } const T = thin(u, normals(u.pos, u.idx), Uint32Array.from(far), simplifier, 3000, 10); return join(all, { ...T, ...paintWay(T, null, 1.06) }, true);
}
/** Light in there: two lanterns at its rim, because people have stood in front of that boulder before, and what grows in the tunnel. cast has to know the new rock already. */
export function furnish(K, cast) { const H = furnishWay(K, cast, false); for (const [x, z, t] of [[2.95, 1.75, .4], [2.75, -2.05, 2]]) H.stand(PIT.x + x, PIT.z + z, PIT.y + 1.2, t, k => lantern(k, { power: 3, reach: 9 })); }
