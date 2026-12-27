// Blackout: a huge pitch-black facility. You only see what your lidar has painted.
import * as T from '../vendor/three.module.js';
import { AREA, Solid } from './areas.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const CELL = 1.4, N = 92, ROOF = 3.4, Y = AREA.blackout; // 129 m from side to side
export const toWorld = c => (c + .5 - N / 2) * CELL, toCell = x => Math.floor(x / CELL + N / 2);
const at = (x, z) => z * N + x;

/** The same building for everyone. grid: 0 open, 1 wall, 2 tall furniture, 3 low furniture. */
export function plan(seed = 7) {
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1)), grid = new Uint8Array(N * N).fill(1), rooms = [], props = [], doors = [];
  const carve = (x0, z0, x1, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) grid[at(x, z)] = 0; };
  carve(1, 1, N - 2, 2); carve(1, N - 3, N - 2, N - 2); carve(1, 1, 2, N - 2); carve(N - 3, 1, N - 2, N - 2);
  const furnish = (x0, z0, x1, z1) => {
    const kind = ['racks', 'pillars', 'tanks', 'desks', 'crates'][ri(0, 4)], put = (x, z, w, d, h, round) => { if (x < x0 + 1 || z < z0 + 1 || x + w - 1 > x1 - 1 || z + d - 1 > z1 - 1) return; for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) grid[at(i, j)] = h > 1.3 ? 2 : 3; props.push({ x, z, w, d, h, round }); };
    if (kind === 'racks') { const along = x1 - x0 > z1 - z0; if (along) for (let z = z0 + 1; z <= z1 - 1; z += 3) put(x0 + 1, z, x1 - x0 - 1, 1, 2.3); else for (let x = x0 + 1; x <= x1 - 1; x += 3) put(x, z0 + 1, 1, z1 - z0 - 1, 2.3); }
    if (kind === 'pillars') for (let z = z0 + 1; z < z1; z += 3) for (let x = x0 + 1; x < x1; x += 3) put(x, z, 1, 1, ROOF);
    if (kind === 'tanks') for (let z = z0 + 1; z < z1; z += 4) for (let x = x0 + 1; x < x1; x += 4) put(x, z, 2, 2, 2.6, true);
    if (kind === 'desks') for (let z = z0 + 1; z < z1; z += 3) for (let x = x0 + 1; x < x1; x += 4) put(x, z, 2, 1, .75);
    if (kind === 'crates') for (let k = 0; k < 7; k++) { const x = ri(x0 + 1, x1 - 1), z = ri(z0 + 1, z1 - 1); let free = true; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (grid[at(x + i, z + j)]) free = false; if (free) put(x, z, 1, 1, rnd() < .5 ? .7 : 1.4); }
  };
  const split = (x0, z0, x1, z1) => { // the outside of every region is always corridor
    const w = x1 - x0 + 1, d = z1 - z0 + 1;
    if (w > 15 || d > 15 || (w > 13 && d > 13)) { if (w >= d) { const c = ri(x0 + 6, x1 - 7); carve(c, z0, c + 1, z1); split(x0, z0, c - 1, z1); split(c + 2, z0, x1, z1); } else { const c = ri(z0 + 6, z1 - 7); carve(x0, c, x1, c + 1); split(x0, z0, x1, c - 1); split(x0, c + 2, x1, z1); } return; }
    carve(x0 + 1, z0 + 1, x1 - 1, z1 - 1); rooms.push({ x0: x0 + 1, z0: z0 + 1, x1: x1 - 1, z1: z1 - 1 }); furnish(x0 + 1, z0 + 1, x1 - 1, z1 - 1);
    const sides = [0, 1, 2, 3].sort(() => rnd() - .5).slice(0, ri(2, 3)); for (const s of sides) { const v = s < 2, c = v ? ri(x0 + 2, x1 - 3) : ri(z0 + 2, z1 - 3), e = s === 0 ? z0 : s === 1 ? z1 : s === 2 ? x0 : x1; if (v) carve(c, e, c + 1, e); else carve(e, c, e, c + 1); doors.push({ v, c, e }); }
  };
  split(3, 3, N - 4, N - 4); return { grid, rooms, props, doors };
}
export const open = (grid, x, z) => x >= 0 && z >= 0 && x < N && z < N && grid[at(x, z)] === 0;
/** Distance in cells from (x, z) to everywhere it can walk. */
export function flood(grid, x, z) { const D = new Int16Array(N * N).fill(-1), q = [at(x, z)]; if (!open(grid, x, z)) return D; D[q[0]] = 0; for (let i = 0; i < q.length; i++) { const c = q[i], cx = c % N, cz = (c / N) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = at(cx + a, cz + b); if (D[n] < 0 && open(grid, cx + a, cz + b)) { D[n] = D[c] + 1; q.push(n); } } } return D; }
/** The nearest open cell to a world position. */
export function nearCell(grid, x, z) { const cx = Math.max(0, Math.min(N - 1, toCell(x))), cz = Math.max(0, Math.min(N - 1, toCell(z))); for (let r = 0; r < 6; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && open(grid, cx + i, cz + j)) return [cx + i, cz + j]; return null; }
/** Nothing tall between two world positions. */
export function sees(grid, ax, az, bx, bz) { const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .35); for (let i = 1; i < n; i++) { const x = toCell(ax + (bx - ax) * i / n), z = toCell(az + (bz - az) * i / n); if (x < 0 || z < 0 || x >= N || z >= N) return false; const g = grid[at(x, z)]; if (g === 1 || g === 2) return false; } return true; }
export function spawnCells(P) { const mid = P.rooms.map(r => [(r.x0 + r.x1) >> 1, (r.z0 + r.z1) >> 1, r]).sort((a, b) => Math.hypot(a[0] - N / 2, a[1] - N / 2) - Math.hypot(b[0] - N / 2, b[1] - N / 2))[0][2], L = []; for (let z = mid.z0; z <= mid.z1; z++) for (let x = mid.x0; x <= mid.x1; x++) if (open(P.grid, x, z)) L.push([x, z]); return L; }

/** Dots stay where they were painted; the oldest make room for new ones. */
export class Dots {
  static px = { value: 1 }; // dot size: headsets have finer pixels
  constructor(parent, n, life) {
    this.n = n; this.i = 0; const g = this.g = new T.BufferGeometry(); this.p = new T.BufferAttribute(new Float32Array(n * 3), 3); this.c = new T.BufferAttribute(new Float32Array(n * 4), 4); for (const a of [this.p, this.c]) a.setUsage(T.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('tint', this.c); g.setDrawRange(0, 0);
    this.c.onUpload(() => { this.all = false; }); // ranges wait for the next drawn frame; when too many pile up, send everything once
    this.now = { value: 0 }; this.m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { now: this.now, px: Dots.px }, vertexShader: `attribute vec4 tint; uniform float now,px; varying vec4 k; void main(){ float a=now-tint.w; k=vec4(tint.rgb*(1.+1.6*exp(-a*5.)),${life ? `clamp(1.-a/${life.toFixed(1)},0.,1.)` : '1.'}); vec4 e=modelViewMatrix*vec4(position,1.);${life ? ' e.xyz*=max(.5,1.-.16/length(e.xyz));' : ''} gl_Position=projectionMatrix*e; gl_PointSize=k.a<=0.?0.:clamp(px*8./-e.z,px*1.3,px*4.5); }`, fragmentShader: 'varying vec4 k; void main(){ if(length(gl_PointCoord-.5)>.5) discard; gl_FragColor=k;\n#include <colorspace_fragment>\n}' })); this.m.frustumCulled = false; parent.add(this.m); this.count = 0;
  }
  add(p, c) { const i = this.i; this.p.setXYZ(i, p.x, p.y, p.z); this.c.setXYZW(i, c.r, c.g, c.b, this.now.value); this.i = (i + 1) % this.n; this.count = Math.min(this.n, this.count + 1); (this.dirty ||= []).push(i); }
  flush() { if (!this.dirty) return; const lo = Math.min(...this.dirty), hi = Math.max(...this.dirty); for (const a of [this.p, this.c]) { if (this.all || a.updateRanges.length > 24) { this.all = true; a.clearUpdateRanges(); } else a.addUpdateRange(lo * a.itemSize, (hi - lo + 1) * a.itemSize); a.needsUpdate = true; } this.g.setDrawRange(0, this.count); this.dirty = null; }
  clear() { this.i = this.count = 0; this.dirty = null; this.g.setDrawRange(0, 0); }
}
export function buildFacility(scene, phys) {
  const g = new T.Group(), P = plan(), s = new Solid(), black = new T.Color(0); scene.add(g); const box = (p, h) => { s.box(p, h, black); phys.addBox(p, h); }, half = N * CELL / 2;
  box(V(0, Y - .1, 0), [half, .1, half]); box(V(0, Y + ROOF + .1, 0), [half, .1, half]);
  { const done = new Uint8Array(N * N); for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { if (done[at(x, z)] || P.grid[at(x, z)] !== 1) continue; let w = 1, d = 1; const ok = (i, j) => P.grid[at(i, j)] === 1 && !done[at(i, j)]; while (x + w < N && ok(x + w, z)) w++; if (w === 1) while (z + d < N && ok(x, z + d)) d++; for (let j = z; j < z + d; j++) for (let i = x; i < x + w; i++) done[at(i, j)] = 1; box(V(toWorld(x) + (w - 1) * CELL / 2, Y + ROOF / 2, toWorld(z) + (d - 1) * CELL / 2), [w * CELL / 2, ROOF / 2, d * CELL / 2]); } }
  for (const r of P.props) { const p = V(toWorld(r.x) + (r.w - 1) * CELL / 2, Y + r.h / 2, toWorld(r.z) + (r.d - 1) * CELL / 2); if (r.round) { s.geo(new T.CylinderGeometry(CELL * .85, CELL * .85, r.h, 14), p, null, black); phys.addCylinder(p, r.h / 2, CELL * .85); } else if (r.h === 2.3) { for (const y of [.12, .85, 1.6, 2.3]) box(p.clone().setY(Y + y), [r.w * CELL / 2 - .05, .04, r.d * CELL / 2 - .25]); const L = Math.max(r.w, r.d); for (let k = 0; k <= L; k += 2) box(p.clone().add(r.w > r.d ? V((k - L / 2) * CELL, 0, 0) : V(0, 0, (k - L / 2) * CELL)), r.w > r.d ? [.05, 1.15, CELL / 2 - .25] : [CELL / 2 - .25, 1.15, .05]); for (let k = 0; k < L; k++) if ((k * 7 + r.x) % 3) { const q = p.clone().add(r.w > r.d ? V((k + .5 - L / 2) * CELL, 0, 0) : V(0, 0, (k + .5 - L / 2) * CELL)); box(q.setY(Y + [.38, 1.13, 1.88][k % 3]), [.4, .24, .4]); } } else box(p, [r.w * CELL / 2 - (r.h > 3 ? .3 : .2), r.h / 2, r.d * CELL / 2 - (r.h > 3 ? .3 : .2)]); }
  for (const d of P.doors) box(V(d.v ? toWorld(d.c) + CELL / 2 : toWorld(d.e), Y + 3.05, d.v ? toWorld(d.e) : toWorld(d.c) + CELL / 2), d.v ? [CELL, .35, CELL / 2] : [CELL / 2, .35, CELL]);
  g.add(s.mesh(new T.MeshBasicMaterial({ color: 0 })));
  const dots = new Dots(g, 60000, 0), heat = new Dots(g, 7000, 3.2), cells = spawnCells(P), col = new T.Color(), red = new T.Color(1, .06, .1), cyan = new T.Color(.2, 1, .9), n0 = V(), ray = V(), STRAIGHT = new T.Quaternion();
  return { g, plan: P, dots, heat, floor: Y, bg: 0, fog: 0, spawn: i => { const c = cells[(i * 5 + 3) % cells.length]; return { p: V(toWorld(c[0]), Y + 1, toWorld(c[1])), yaw: i }; }, reset() { dots.clear(); heat.clear(); },
    /** Paints `n` rays inside a cone. heads: of other players. parts: what the apes here are made of, { p, q, h: half its size } each. */
    scan(o, dir, spread, n, heads = [], parts = []) {
      const blobs = [...heads.flatMap(q => [[0, .16], [-.3, .2]].map(([y, r]) => ({ p: V(q.x, q.y + y, q.z), q: STRAIGHT, h: V(r, r, r) }))), ...parts].map(b => { const m = new T.Matrix4().compose(b.p, b.q, b.h).invert(); return [new T.Matrix3().setFromMatrix4(m), o.clone().applyMatrix4(m)]; }); // each one a ball of size 1, seen from its own point of view
      const side = Math.abs(dir.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), u = dir.clone().cross(side).normalize(), w = u.clone().cross(dir); let hit = 0;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.2832, k = Math.tan(spread * Math.sqrt(Math.random())), d = dir.clone().addScaledVector(u, Math.cos(a) * k).addScaledVector(w, Math.sin(a) * k).normalize(), h = phys.look(o, d, 45); let far = h ? h.d : 45, mate = null;
        for (const [m, c] of blobs) { ray.copy(d).applyMatrix3(m); const A = ray.lengthSq(), B = c.dot(ray), D = B * B - A * (c.lengthSq() - 1); if (D < 0) continue; const t = (-B - Math.sqrt(D)) / A; if (t > .05 && t < far) { far = t; mate = true; } }
        if (mate) { heat.add(o.clone().addScaledVector(d, far), cyan); continue; } if (!h) continue; hit++; const p = o.clone().addScaledVector(d, h.d).addScaledVector(h.n, .012), y = (p.y - Y) / ROOF; if (h.n.y > .7) col.setHSL(.62, .75, y < .05 ? .22 : .5); else if (h.n.y < -.7) col.setHSL(.75, .5, .2); else col.setHSL(.55 - y * .12 + Math.abs(h.n.x) * .04, .9, .34 + .22 * Math.abs(h.n.z)); dots.add(p, col.multiplyScalar(1.15));
      }
      if (this.hound?.on) this.hound.paint(o, dir, Math.cos(spread), Math.ceil(n * .8), p => { n0.copy(p).sub(o); const l = n0.length(), b = phys.look(o, n0.divideScalar(l), l); if (!b || b.d > l - .05) heat.add(p, red); });
      return hit;
    },
    tick(dt) { dots.now.value += dt; heat.now.value += dt; dots.flush(); heat.flush(); } };
}
