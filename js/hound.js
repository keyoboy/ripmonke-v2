// The thing in the dark. Brain runs on the host, Body draws it for everyone.
import * as T from '../vendor/three.module.js';
import { flood, nearCell, sees, open, toCell, toWorld, N, Y } from './facility.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), SIGHT = 17, REACH = .95;

export class Brain {
  constructor(grid, start, rnd = Math.random) { this.grid = grid; this.rnd = rnd; this.x = toWorld(start[0]); this.z = toWorld(start[1]); this.yaw = 0; this.mode = 'roam'; this.goal = null; this.t = 0; this.think = 0; this.wait = 2; }
  /** Something loud happened there. */
  hear(x, z, loud = 26) { if (this.mode !== 'chase' && Math.hypot(x - this.x, z - this.z) < loud) { this.mode = 'hunt'; this.go(x, z); this.wait = 0; } }
  go(x, z) { const c = nearCell(this.grid, x, z); if (!c) return; this.goal = c; this.map = flood(this.grid, ...c); }
  /** alive: [{id, p}] with p the head. Returns the id of whoever got caught. */
  step(dt, alive) {
    this.t += dt; this.think -= dt; let near = null, nd = 1e9; for (const o of alive) { const d = Math.hypot(o.p.x - this.x, o.p.z - this.z); if (d < SIGHT && d < nd && sees(this.grid, this.x, this.z, o.p.x, o.p.z)) { const f = (Math.sin(this.yaw) * (o.p.x - this.x) + Math.cos(this.yaw) * (o.p.z - this.z)) / (d || 1); if (f > -.2 || d < 4 || this.mode === 'chase') { near = o; nd = d; } } }
    if (near) { if (this.mode !== 'chase') { this.roar = true; this.wait = .55; } this.mode = 'chase'; this.lost = 0; this.seen = [near.p.x, near.p.z]; if (nd < REACH) return near.id; if (this.think < 0) { this.think = .2; this.go(near.p.x, near.p.z); } }
    else if (this.mode === 'chase') { this.lost += dt; if (this.lost > 3.5) { this.mode = 'hunt'; this.go(...this.seen); } }
    this.wait -= dt; if (this.wait > 0) { this.speed = 0; return null; }
    if (!this.goal && alive.length) { const o = alive[Math.floor(this.rnd() * alive.length)], r = Math.max(3, 20 - this.t * .15) * CELLS; this.mode = 'roam'; this.go(o.p.x + (this.rnd() - .5) * 2 * r, o.p.z + (this.rnd() - .5) * 2 * r); }
    const speed = this.speed = this.mode === 'chase' ? Math.min(5.4, 3.5 + this.t * .008) : this.mode === 'hunt' ? 3 : 2.1; let tx, tz;
    if (near && nd < 5) { tx = near.p.x; tz = near.p.z; const c = nearCell(this.grid, (this.x * 2 + tx) / 3, (this.z * 2 + tz) / 3); if (c && !open(this.grid, toCell((this.x * 2 + tx) / 3), toCell((this.z * 2 + tz) / 3))) { tx = toWorld(c[0]); tz = toWorld(c[1]); } }
    else if (this.goal) {
      const c = nearCell(this.grid, this.x, this.z), d = c && this.map[c[1] * N + c[0]]; if (!c || d < 0 || (d === 0 && Math.hypot(toWorld(c[0]) - this.x, toWorld(c[1]) - this.z) < .5)) { this.goal = null; this.wait = this.mode === 'hunt' ? 2.5 : 1 + this.rnd() * 1.5; return null; }
      let best = c, bd = d; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = c[0] + a, z = c[1] + b; if (!open(this.grid, x, z) || (a && b && (!open(this.grid, x, c[1]) || !open(this.grid, c[0], z)))) continue; const k = this.map[z * N + x]; if (k >= 0 && k < bd) { bd = k; best = [x, z]; } } tx = toWorld(best[0]); tz = toWorld(best[1]);
    } else return null;
    const dx = tx - this.x, dz = tz - this.z, l = Math.hypot(dx, dz); if (l > .02) { const m = Math.min(l, speed * dt); this.x += dx / l * m; this.z += dz / l * m; const w = Math.atan2(dx, dz), e = Math.atan2(Math.sin(w - this.yaw), Math.cos(w - this.yaw)); this.yaw += e * Math.min(1, dt * 7); }
    return null;
  }
}
const CELLS = 1.4;

export async function loadHound(base = 'assets/') {
  const [m, b] = await Promise.all(['hound.json', 'hound.bin'].map(async f => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${base + f} did not load (error ${r.status})`); return f.endsWith('json') ? r.json() : r.arrayBuffer(); })), n = m.verts; let o = 0; const F = k => { const a = new Float32Array(b, o, n * k); o += n * k * 4; return a; };
  if (b.byteLength !== n * (52 + 8) + m.index * 4) throw new Error(base + 'hound.bin is damaged. Upload it again as a binary file'); const pos = F(3), nor = F(3), col = F(3), w = F(4), idx = new Uint32Array(b, o, m.index), si = new Uint16Array(b, o + m.index * 4, n * 4); return { ...m, pos, nor, col, w, idx, si };
}
export class Body {
  constructor(scene, A) {
    this.A = A; const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', A.pos, 3], ['normal', A.nor, 3], ['color', A.col, 3], ['skinWeight', A.w, 4], ['skinIndex', A.si, 4]]) g.setAttribute(k, new T.BufferAttribute(a, s)); g.setIndex(new T.BufferAttribute(A.idx, 1)); g.addGroup(0, A.glow, 0); g.addGroup(A.glow, A.index - A.glow, 1);
    this.dark = new T.MeshBasicMaterial({ color: 0, fog: false }); this.lit = new T.MeshPhongMaterial({ vertexColors: true, shininess: 34, specular: 0x556070, fog: false, color: 0xffffff }); const eyes = new T.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false });
    this.B = {}; const list = A.bones.map(b => { const o = new T.Bone(); this.B[b.name] = o; o.rest = b.parent ? b.at.map((x, i) => x - A.bones.find(p => p.name === b.parent).at[i]) : b.at; o.position.set(...o.rest); if (b.parent) this.B[b.parent].add(o); return o; });
    this.mesh = new T.SkinnedMesh(g, [this.dark, eyes]); this.mesh.frustumCulled = false; this.mesh.add(this.B.Root); this.mesh.updateMatrixWorld(true); this.mesh.bind(new T.Skeleton(list)); scene.add(this.mesh);
    { // the small lights in its eyes, with a glow so you can see them from across a hall
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.18, '#ffd9d9'); q.addColorStop(.4, '#ff303055'); q.addColorStop(1, '#ff000000'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); const m = new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: T.AdditiveBlending }), head = A.bones.find(b => b.name === 'Head').at;
      this.eyes = [-1, 1].map(s => { const e = [0, 0, 0]; let n = 0; for (let i = A.glow; i < A.index; i++) { const k = A.idx[i] * 3; if (A.pos[k] * s > 0) { n++; for (let j = 0; j < 3; j++) e[j] += A.pos[k + j]; } } const o = new T.Sprite(m); o.scale.setScalar(.17); o.position.set(...e.map((v, j) => v / n - head[j])); o.position.z += .05; this.B.Head.add(o); return o; });
    }
    this.lamp = new T.PointLight(0xffd0d0, 0, 6, 1); this.mesh.add(this.lamp); this.lamp.position.set(0, 2.1, 1.4); this.p = V(0, Y, 0); this.tp = V(0, Y, 0); this.yaw = this.tyaw = 0; this.phase = 0; this.mode = 'roam'; this.k = 0; this.on = false; this.mesh.visible = false; this.scare = 0;
  }
  show(on) { this.on = on; this.mesh.visible = on; if (!on) this.scare = 0; }
  aim(x, z, yaw, mode, jump) { this.tp.set(x, Y, z); this.tyaw = yaw; this.mode = mode; if (jump) { this.p.copy(this.tp); this.yaw = yaw; } }
  /** Lit up, right in your face. */
  attack(head, q) { this.scare = 1.7; const f = V(0, 0, -1).applyQuaternion(q).setY(0); if (f.lengthSq() < .01) f.set(0, 0, -1); f.normalize(); this.yaw = Math.atan2(-f.x, -f.z); this.p.copy(head).addScaledVector(f, 1.75); this.p.y = head.y - 1.76; }
  update(dt, footstep) {
    if (!this.on) return; const B = this.B, r = (n, x, y = 0, z = 0) => B[n].rotation.set(x, y, z), sc = this.scare > 0; this.mesh.material[0] = sc ? this.lit : this.dark; for (const e of this.eyes) e.visible = !sc; this.lamp.intensity = sc ? 7 * (.7 + .3 * Math.sin(this.scare * 60)) : 0;
    if (sc) { this.scare -= dt; this.p.addScaledVector(V(Math.sin(this.yaw), 0, Math.cos(this.yaw)), dt * .22); }
    else { const was = this.p.clone(), k = 1 - Math.exp(-dt * 10); this.p.lerp(this.tp, k); this.yaw += Math.atan2(Math.sin(this.tyaw - this.yaw), Math.cos(this.tyaw - this.yaw)) * k; const before = Math.floor(this.phase / Math.PI); this.phase += Math.min(.4, was.distanceTo(this.p)) * 2.9; if (Math.floor(this.phase / Math.PI) !== before) footstep?.(this.p, this.mode); }
    const c = sc || this.mode === 'chase' ? 1 : this.mode === 'hunt' ? .55 : .15; this.k += (c - this.k) * Math.min(1, dt * 5); const h = this.k, f = this.phase, t = this.t = (this.t || 0) + dt, sw = .55 + h * .25;
    this.mesh.position.copy(this.p); this.mesh.rotation.y = this.yaw; B.Root.position.y = -.05 - .03 * h + Math.abs(Math.sin(f)) * .05;
    ['L', 'R'].forEach((s, i) => { const a = f + i * Math.PI, S = Math.sin(a), up = Math.max(0, Math.cos(a)), z = i ? -1 : 1; r('Thigh.' + s, -S * sw - .1, 0, 0); r('Shin.' + s, up * .75); r('Hock.' + s, -up * .55 + S * .25); r('Toes.' + s, Math.max(0, -S) * .4);
      const reach = sc ? 1 : h, shake = sc ? Math.sin(t * 38 + i) * .12 : 0; r('UpperArm.' + s, S * .45 * (1 - reach) - reach * (.95 + .22 * Math.sin(t * 5 + i * 2)) + shake, 0, z * (sc ? -.1 : .12 * reach)); r('Forearm.' + s, -.35 - reach * .45 + shake, 0, z * -.15 * reach); r('Hand.' + s, reach * .5); for (const n of ['Index', 'Middle', 'Ring', 'Little']) { const e = Math.sin(t * 3 + n.length + i) * .1; r(n + '1.' + s, -.25 * reach + e); r(n + '2.' + s, .35 + e); } r('Ear.' + s, -h * .7, 0, z * -.15 + Math.sin(t * 2.3 + i) * .06); });
    r('Pelvis', .12 + h * .14, Math.sin(f) * .08); r('Spine', .16 + h * .18, -Math.sin(f) * .06); r('Chest', .12 + h * .14, -Math.sin(f) * .08); r('Neck', -.18 - h * .2); r('Head', -.14 - h * .2 + (sc ? Math.sin(t * 45) * .06 : 0), h < .3 ? Math.sin(t * .8) * .5 : 0, sc ? Math.sin(t * 31) * .1 : Math.sin(t * 1.1) * .08); r('Jaw', .1 + h * .35 + (sc ? .35 : 0));
  }
  /** Random points of the skin that face the scanner, evenly spread over its surface. */
  paint(o, dir, cos, n, add) {
    if (this.scare > 0) return; const c = this.p.clone().add(V(0, 1.1, 0)).sub(o), far = c.length(); if (far > 45 || (far > 2.5 && c.clone().normalize().dot(dir) < Math.min(cos, .9) - .25)) return; const { idx, pos, index } = this.A;
    if (!this.share) { let sum = 0; this.share = new Float32Array(index / 3); const [a, b, q] = [V(), V(), V()]; for (let k = 0; k < this.share.length; k++) { q.fromArray(pos, idx[k * 3] * 3); a.fromArray(pos, idx[k * 3 + 1] * 3).sub(q); b.fromArray(pos, idx[k * 3 + 2] * 3).sub(q); this.share[k] = sum += a.cross(b).length(); } }
    this.mesh.updateMatrixWorld(true); const p = V(), a = V(), b = V(), d = V(), get = (j, out) => this.mesh.localToWorld(this.mesh.getVertexPosition(idx[j], out)); let left = n;
    for (let i = 0; i < n * 5 && left > 0; i++) { const want = Math.random() * this.share.at(-1); let lo = 0, hi = this.share.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (this.share[m] < want) lo = m + 1; else hi = m; } const k = lo * 3; get(k, p); d.copy(p).sub(o); if (d.dot(dir) < cos * d.length()) continue; get(k + 1, a).sub(p); get(k + 2, b).sub(p); let u = Math.random(), w = Math.random(); if (u + w > 1) { u = 1 - u; w = 1 - w; } const at = p.clone().addScaledVector(a, u).addScaledVector(b, w); if (a.cross(b).dot(d) > 0) continue; left--; add(at); }
  }
}
