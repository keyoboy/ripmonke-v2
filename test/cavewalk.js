// The rock of the caves, as the game builds it, and somebody who walks through it. For the tests.
import assert from 'node:assert'; import { gunzipSync } from 'node:zlib'; import { readFileSync } from 'node:fs';
import { Vector3 } from '../vendor/three.module.js'; import { makeWorld } from '../js/physics.js'; import { Locomotion } from '../js/locomotion.js'; import { BASE } from '../js/caveplan.js'; import { unpack, walls, LAYOUT } from '../js/cavefile.js'; import { seaAt } from '../js/caves.js'; import { Rope } from '../js/chains.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), dt = 1 / 72, H = V(0, 1.5, 0), REST = [V(-.2, 1.2, -.2), V(.2, 1.2, -.2)], near = n => [n.x, n.y - BASE, n.z].map(v => v.toFixed(1));

/** names: files in assets/. Gives { ph: a world with all of their rock, files: [{ head, lists, all: triangles in every piece, where: which place each cell is, 0: rock }] }. */
export async function rock(...names) {
  const ph = await makeWorld(), files = names.map(name => {
    let F; for (const r of unpack(new Uint8Array(gunzipSync(readFileSync(new URL('../assets/' + name, import.meta.url)))))) F = r; const { head, lists } = F, all = []; let i = 0;
    for (const c of head.chunks) { if (c.touch) for (const [p, I] of walls([c.rock[0], c.rock[1] + BASE, c.rock[2]], lists[i], lists[i + LAYOUT.length])) { ph.addMesh(p, I); all.push(I.length / 3); } for (const k of ['rock', 'prop', 'pane']) if (c[k]) i += LAYOUT.length + (k === 'rock' ? 0 : 1) + 1; if (c.hit) { const q = lists[i++], I = lists[i++], p = new Float32Array(q.length); for (let k = 0; k < q.length; k++) p[k] = q[k] / 512 + c.hit[k % 3] + (k % 3 === 1 ? BASE : 0); ph.addMesh(p, Uint32Array.from(I)); all.push(I.length / 3); } } return { head, lists, all, where: lists[i + Object.keys(head.movers || {}).length * (LAYOUT.length + 2)] };
  }); ph.step(dt); return { ph, files };
}
/** All points are [x, y, z] in plan heights. low: nobody ever gets this deep. fire: how high the lava stands. */
export function walker(ph, { low, fire }) {
  const ground = (x, y, z, d = 4) => { const h = ph.look(V(x, y + BASE, z), V(0, -1, 0), d); return h && y - h.d; };
  /** Walks like somebody with a keyboard, who jumps when they get stuck. Says how often they had to. off: they may never be further than this above or below the next point, or they have fallen off. */
  function walk(P, off = 1e9) {
    const l = new Locomotion(ph.cast, () => -1e9); l.handsSolid = false; l.maxJump = 6.5; l.teleport(V(P[0][0], P[0][1] + BASE, P[0][2]), H); let still = 0, jumps = 0, was = null, n;
    for (let i = 1, t = 0; i < P.length; i++) for (;;) { n = H.clone().add(l.offset); const d = V(P[i][0] - n.x, 0, P[i][2] - n.z); if (d.length() < .35) break; assert.ok(i < 2 || Math.abs(n.y - BASE - P[i][1]) < off, `fell off at ${near(n)} on the way to ${P[i]}`); assert.ok(t < 150 && jumps < 14 && n.y > BASE + low, `stuck at ${near(n)} on the way to ${P[i]}`); d.setLength(2.6); l.vel.x = d.x; l.vel.z = d.z; if (still > .35 && l.grounded) { l.vel.y = 4.6; jumps++; still = 0; } l.swim(seaAt(n)); l.update(dt, H, REST); t += dt; const m = H.clone().add(l.offset); still = was && Math.hypot(m.x - n.x, m.z - n.z) < .5 * dt ? still + dt : Math.max(0, still - 2 * dt); was = m; }
    return jumps;
  }
  /** Like walk(), but for the stones in the lava: jumps where the ground ends. */
  function hop(P) {
    const l = new Locomotion(ph.cast, () => -1e9); l.handsSolid = false; l.maxJump = 6.5; l.teleport(V(P[0][0], P[0][1] + BASE, P[0][2]), H); let t = 0, still = 0, was = null; const deep = (n, d) => { const h = ph.look(V(n.x + d.x * .5, n.y, n.z + d.z * .5), V(0, -1, 0), 3); return !h || h.n.y < .4; };
    for (let i = 1; i < P.length; i++) for (;;) { const n = H.clone().add(l.offset), d = V(P[i][0] - n.x, 0, P[i][2] - n.z), far = d.length(); if (far < .55 && l.grounded) break; assert.ok(t < 200 && n.y > BASE + fire + .5, `${t < 200 ? 'in the lava' : 'stuck'} at ${near(n)} on the way to ${P[i]}`); d.normalize(); const v = Math.min(2.6, far * 6); l.vel.x = d.x * v; l.vel.z = d.z * v; if (l.grounded && ((far > .7 && deep(n, d)) || still > .35)) { l.vel.x = d.x * 2.6; l.vel.z = d.z * 2.6; l.vel.y = 4.6; still = 0; } l.update(dt, H, REST); t += dt; const m = H.clone().add(l.offset); still = was && Math.hypot(m.x - n.x, m.z - n.z) < .5 * dt ? still + dt : 0; was = m; }
  }
  /** Lets somebody fall. Gives the place they come to lie at. */
  function fall([x, y, z], secs = 6) { const l = new Locomotion(ph.cast, () => -1e9); l.fall = 30; l.teleport(V(x, y + BASE, z), H); for (let t = 0; t < secs; t += dt) l.update(dt, H, REST); const p = H.clone().add(l.offset); return [p.x, p.y - BASE, p.z]; }
  /**
   * Swings from chain to chain and jumps off at the end, like somebody with a keyboard: hangs on, swings itself on towards the next one, lets go on the way up and takes the next one as it comes past.
   * from: where they stand, ropes: the chains [x, top, z, low], to: where they want to land. reach: how far from a chain their head may be to get hold of it. Gives how many swings each chain took.
   */
  function swing(from, ropes, to, reach) {
    const l = new Locomotion(ph.cast, () => -1e9), hold = V(.1, 1.8, -.25), hs = [REST[0], hold], head = () => H.clone().add(l.offset), L = ropes.map(([x, a, z, b], n) => new Rope([x, a + BASE, z, b + BASE], n)); l.handsSolid = false; l.maxJump = 6.5; l.fall = 30; l.teleport(V(from[0], from[1] + BASE, from[2]), H); let t = 0; const swings = [];
    const goal = i => (i < L.length ? V(L[i].a.x, 0, L[i].a.z) : V(to[0], 0, to[2])), way = i => { const p = head(), d = goal(i).sub(p).setY(0); return [d.length(), d.normalize()]; }, step = () => { l.update(dt, H, hs); t += dt; const p = head(); assert.ok(p.y > BASE + low && t < 400, `${t < 400 ? 'fell down' : 'got nowhere'} at ${near(p)}`); return p; };
    const grab = i => { const r = L[i], p = head(), s = Math.min(r.l - .3, r.a.y - p.y - .3); if (s < 1 || Math.hypot(p.x - r.a.x, p.z - r.a.z) > reach) return false; const q = V(r.a.x, r.a.y - s, r.a.z); l.shift(q.clone().sub(hold.clone().add(l.offset))); l.grasp(1, r.a, q, s); return true; };
    { let fast = false; for (;;) { const [far, d] = way(0), p = head(); if (grab(0)) break; assert.ok(t < 30, 'never got to the first chain: ' + near(p)); l.vel.x = d.x * 3; l.vel.z = d.z * 3; if (l.grounded && far < reach + 2.6) { l.vel.y = 4.6; fast = true; } if (fast && l.grounded && l.vel.y <= 0) fast = false; step(); } }
    for (let i = 0; i < L.length; i++) {
      let n = 0, was = 0; for (;;) { const [far, d] = way(i + 1); l.pump(dt, d); const p = step(), v = l.vel.dot(d), up = l.vel.y; if (was <= 0 && v > 0) n++; was = v; assert.ok(n < 14, `chain ${i} never gets far enough: ${near(p)}, ${far.toFixed(1)} m to go`);
        if (v < 1 || up < .4) continue; let ok = false; { const a = 9.8, w = l.vel.clone(), q = p.clone(); if (i + 1 < L.length) { const r = L[i + 1]; for (let k = 0; k < 160; k++) { w.y -= a * dt; q.addScaledVector(w, dt); if (Math.hypot(q.x - r.a.x, q.z - r.a.z) < reach * .8) { ok = q.y - .3 > r.a.y - r.l + .35 && q.y < r.a.y - 1; break; } } } else for (let k = 0; k < 300; k++) { w.y -= a * dt; q.addScaledVector(w, dt); if (q.y < to[1] + BASE + .5) { ok = Math.hypot(q.x - to[0], q.z - to[2]) < (to[3] || 1.6); break; } } } if (ok) break; }
      swings.push(n); l.letGo(1); if (i + 1 < L.length) { const t0 = t; while (!grab(i + 1)) { step(); assert.ok(t - t0 < 3, `missed chain ${i + 1}: ${near(head())}`); } } else { const t0 = t; while (!(l.grounded && t - t0 > .3)) { step(); assert.ok(t - t0 < 6, 'never landed: ' + near(head())); } const p = head(); assert.ok(Math.hypot(p.x - to[0], p.z - to[2]) < (to[3] || 1.6) + 2 && Math.abs(p.y - BASE - to[1]) < 2.4, 'landed at ' + near(p)); }
    }
    return swings;
  }
  return { ground, walk, hop, fall, swing };
}
