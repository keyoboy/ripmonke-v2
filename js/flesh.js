// The flesh between two parts that are coming apart. It starts as a closed sleeve of skin around a
// few cords of muscle and sinew, thins into strings as the gap grows, and snaps one string at a time.
import * as T from '../vendor/three.module.js';
import { clipGeometry } from './slice.js';
import { COLORS, FLESHY, ROBOT, GIGA } from './ape.js';
import { melted } from './cheese.js';
import { goreMaterial } from './gore.js';
import { MADE, WIRES } from './meat.js';

const SKIN = 14, CORDS = 6, N = SKIN + CORDS, HALF = 6, ROWS = HALF * 2, MAX = 10, LIFE = 14;
const R = (a = 0, b = 1) => a + Math.random() * (b - a), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Where the two stumps of a joint will be: matching points around each rim, in rest space. */
export function rims(meshes, j) {
  const ax = V(...j.axis), u = V(0, 0, 1); if (Math.abs(ax.z) > .8) u.set(1, 0, 0);
  const side = (part, n, off) => {
    const nn = V(...n), c = V(...j.anchor).addScaledVector(nn, off), e1 = u.clone().addScaledVector(nn, -u.dot(nn)).normalize(), e2 = nn.clone().cross(e1), d = nn.dot(c), segs = [];
    for (const m of Object.values(meshes)) if (m.part === part && (m.kind === 'skin' || m.kind === 'flap')) {
      const cut = clipGeometry(m.geo, n, d); if (cut?.cap) for (const [a, b] of cut.cap.flat()) segs.push([a, b].map(p => { const q = V(...p).sub(c); return [q.dot(e1), q.dot(e2)]; }));
    }
    const hits = Array.from({ length: SKIN }, (_, i) => {
      const t = i / SKIN * Math.PI * 2, x = Math.cos(t), y = Math.sin(t); let far = 0;
      for (const [a, b] of segs) { const dx = b[0] - a[0], dy = b[1] - a[1], q = x * dy - y * dx; if (Math.abs(q) < 1e-9) continue; const r = (a[0] * dy - a[1] * dx) / q, s = (a[0] * y - a[1] * x) / q; if (r > 0 && s >= -.001 && s <= 1.001) far = Math.max(far, r); }
      return far;
    });
    const good = hits.filter(r => r > .004).sort((a, b) => a - b), mid = good.length ? good[good.length >> 1] : .05;
    const at = (r, t) => c.clone().addScaledVector(e1, Math.cos(t) * r).addScaledVector(e2, Math.sin(t) * r);
    const pts = hits.map((r, i) => at(r > .004 ? clamp(r, mid * .5, mid * 1.6) : mid, i / SKIN * Math.PI * 2));
    for (let i = 0; i < CORDS; i++) pts.push(at(mid * (i % 2 ? .28 : .56), i / CORDS * Math.PI * 2 + .4));
    return { c, r: mid, pts };
  };
  const A = side(j.a, j.na, j.oa), B = side(j.b, j.nb, j.ob);
  return { A, B, na: V(...j.na), nb: V(...j.nb).negate(), len: A.pts.map((p, i) => Math.max(.02, p.distanceTo(B.pts[i]))) };
}

const smooth = t => t * t * (3 - 2 * t);
const a0 = V(), b0 = V(), ca = V(), cb = V(), tan = V(), out = V(), sid = V(), p = V(), ax = V(), ctl = V(), nrm = V();

class Tear {
  constructor(mat) {
    const verts = N * ROWS * 4, idx = []; this.pos = new Float32Array(verts * 3); this.nor = new Float32Array(verts * 3); this.col = new Float32Array(verts * 3); this.home = new Float32Array(verts * 3); this.hole = new Float32Array(verts); const uv = this.uv = new Float32Array(verts * 2); for (let i = 0; i < verts; i++) { uv[i * 2] = .02; uv[i * 2 + 1] = MADE.strand; }
    for (let s = 0; s < N; s++) for (let r = 0; r < ROWS - 1; r++) for (let k = 0; k < 4; k++) { const o = (s * ROWS + r) * 4, a = o + k, b = o + (k + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); }
    const g = this.geo = new T.BufferGeometry(); for (const [n, a] of [['position', this.pos], ['normal', this.nor], ['color', this.col]]) g.setAttribute(n, new T.BufferAttribute(a, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('rest', new T.BufferAttribute(this.home, 3)); g.setAttribute('hole', new T.BufferAttribute(this.hole, 1).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.on = false;
  }
  /** look: { color, shape } of the body. tin: both ends are metal, so only cables hold them together. */
  start(key, rim, { color = 0, shape = 0 } = {}, tin = false) {
    const fur = shape === FLESHY ? [.34, .05, .045] : shape === ROBOT ? [.055, .055, .06] : COLORS[color] ? new T.Color(COLORS[color]).multiplyScalar(.6).toArray() : [.20, .012, .30];
    if (this.tin !== tin) { this.tin = tin; for (let i = 1; i < this.uv.length; i += 2) this.uv[i] = tin ? MADE.wire : MADE.strand; this.geo.attributes.uv.needsUpdate = true; }
    this.key = key; this.rim = rim; this.on = true; this.torn = false; this.age = 0; this.wait = 0; this.reach = 0; this.fade = 1;
    this.s = Array.from({ length: N }, (_, i) => ({
      skin: i < SKIN && !tin, cut: R(.36, .64), snapped: false, wob: R(0, 6.28), w: tin ? R(.0018, .0036) : i < SKIN ? rim.A.r * Math.PI / SKIN * 1.12 : R(.005, .010), hue: tin ? WIRES[i % WIRES.length].map(x => (x / 255) ** 1.5) : null,
      max: rim.len[i] + (i < SKIN ? R(.07, .30) : R(.18, .44)), ends: null,
    }));
    this.s.forEach((s, i) => { // colours never change: torn fur outside, wet meat inside, pale sinew in some cords
      const k = R(.7, 1.15), pale = !s.skin && i % 3 === 0; for (let r = 0; r < ROWS; r++) { const m = Math.sin(r / (ROWS - 1) * Math.PI); for (let q = 0; q < 4; q++) {
        const c = s.hue ? s.hue : s.skin && q === 1 ? fur.map((x, n) => x * (1 - m * .8) + [.42, .012, .02][n] * m * .8) : pale ? [.78, .52, .38] : s.skin ? [.42, .024, .026] : [.30, .009, .013], v = ((i * ROWS + r) * 4 + q) * 3; this.col.set(c.map(x => x * k), v);
        this.home.set([i * .037 + (q === 0 ? .5 : q === 2 ? -.5 : 0) * s.w * 2, r / (ROWS - 1) * rim.len[i], key.length * .11 + (s.skin ? 0 : .3)], v); } } // where the noise sticks to the strip, so that it stretches with it
    }); this.geo.attributes.color.needsUpdate = this.geo.attributes.rest.needsUpdate = true;
  }
  stop() { this.on = this.mesh.visible = false; }
  get left() { return this.s.reduce((n, s) => n + !s.snapped, 0); }
  row(s, r, at, t, o, w, th, hole = 0) {
    this.hole.fill(hole, (s * ROWS + r) * 4, (s * ROWS + r) * 4 + 4);
    sid.crossVectors(t, o); if (sid.lengthSq() < 1e-10) sid.set(1, 0, 0); sid.normalize(); nrm.crossVectors(sid, t).normalize(); const base = (s * ROWS + r) * 12, P = this.pos, M = this.nor;
    for (let k = 0; k < 4; k++) { const d = k % 2 ? nrm : sid, m = (k < 2 ? 1 : -1), h = m * (k % 2 ? th : w), j = base + k * 3; P[j] = at.x + d.x * h; P[j + 1] = at.y + d.y * h; P[j + 2] = at.z + d.z * h; M[j] = d.x * m; M[j + 1] = d.y * m; M[j + 2] = d.z * m; }
  }
  snap(i, where, onsnap) {
    const s = this.s[i]; s.snapped = true;
    s.ends = [0, 1].map(() => ({ p: where.clone(), v: V(R(-.5, .5), R(-.1, .6), R(-.5, .5)), len: 0, rest: s.skin ? R(.012, .045) : R(.03, .085), t: 0 })); onsnap?.(where, s);
  }
  /** a and b turn a rest-space point of either side into a world point, or are null when that side is gone. */
  update(dt, a, b, floor, onsnap) {
    if (!a && !b) return this.stop();
    this.age = this.torn ? this.age + dt : 0; this.wait -= dt; if (this.age > LIFE) return this.stop(); this.fade = clamp((LIFE - this.age) / 2, 0, 1);
    const { A, B, na, nb, len } = this.rim, both = a && b; if (a) ca.copy(a(A.c)); if (b) cb.copy(b(B.c)); if (!a) ca.copy(cb); if (!b) cb.copy(ca);
    const gap = both ? ca.distanceTo(cb) : 9; this.speed = (gap - this.reach) / dt; this.reach = gap;
    // The weakest overstretched string goes first. Never all in one frame, so you can watch them go.
    if (this.wait <= 0 && both) {
      let worst = -1, over = 1; const tired = this.torn && this.age > 5 ? 3 : 1;
      this.s.forEach((s, i) => { if (s.snapped) return; const d = a(A.pts[i]).distanceTo(b(B.pts[i])) * tired / s.max; if (d > over) { over = d; worst = i; } });
      if (worst >= 0) { this.snap(worst, a(A.pts[worst]).clone().lerp(b(B.pts[worst]), this.s[worst].cut), onsnap); this.wait = over > 3 ? .008 : R(.02, .05); }
    }
    if (!both) this.s.forEach((s, i) => { if (!s.snapped) this.snap(i, a ? a(A.pts[i]) : b(B.pts[i])); });
    this.s.forEach((s, i) => {
      if (a) a0.copy(a(A.pts[i])); if (b) b0.copy(b(B.pts[i]));
      if (!s.snapped) {
        const d = a0.distanceTo(b0), k = d / len[i], thin = clamp((k - 1) / 3.5, 0, 1), slack = Math.max(0, len[i] - d) * .5, pinch = (s.skin ? .5 : .25) * smooth(clamp((k - 1) / 4, 0, 1)), near = clamp(d / s.max, 0, 1) ** 6; tan.subVectors(b0, a0); if (tan.lengthSq() < 1e-9) tan.set(0, 1, 0); tan.normalize();
        for (let r = 0; r < ROWS; r++) {
          const h = r < HALF, t = h ? r / (HALF - 1) * s.cut : s.cut + (r - HALF) / (HALF - 1) * (1 - s.cut), arc = Math.sin(t * Math.PI);
          p.lerpVectors(a0, b0, t); ax.lerpVectors(ca, cb, t); out.subVectors(p, ax); if (out.lengthSq() < 1e-8) out.set(0, 1, 0);
          p.addScaledVector(out, -pinch * arc); p.addScaledVector(out.normalize(), slack * arc + (s.skin ? .003 - (this.torn ? .011 : .026) * (1 - arc) ** 6 : 0)); const root = (1 - arc) ** 8; p.addScaledVector(tan, (t < .5 ? -.013 : .013) * root); // the ends go in under the fur p.x += Math.sin(t * 9 + s.wob) * .004 * arc * thin; p.y += Math.cos(t * 8 + s.wob) * .004 * arc * thin;
          const neck = 1 - .9 * near * Math.exp(-(((t - s.cut) / .16) ** 2)); // goes thread-thin at the weak spot just before it breaks
          this.row(i, r, p, tan, out, s.w * (1 - thin * (.35 + .5 * arc)) * neck * (1 - .4 * root), (s.skin ? .004 : s.w) * (1 - .45 * thin) * neck, s.skin ? thin * .66 * Math.exp(-(((t - s.cut) / .26) ** 2)) : 0);
        }
        return;
      }
      s.ends.forEach((e, z) => { // a loose end whips back and dangles
        const root = z ? b0 : a0, live = z ? b : a, n = z ? nb : na;
        if (!live) { for (let r = 0; r < HALF; r++) this.row(i, z * HALF + r, z ? cb : ca, tan.set(0, 1, 0), out.set(1, 0, 0), 0, 0); return; }
        out.copy(live(ctl.copy((z ? B : A).pts[i]).add(n))).sub(root).normalize();
        if (!e.t) e.len = Math.max(e.rest, root.distanceTo(e.p)); e.t += dt; const st = Math.min(dt, .03);
        e.len += (e.rest - e.len) * (1 - Math.exp(-st * 13)); e.v.y -= 7 * st; e.v.addScaledVector(ctl.copy(root).addScaledVector(out, e.len).sub(e.p), st * 60); e.v.multiplyScalar(Math.exp(-st * 5)); e.p.addScaledVector(e.v, st);
        tan.subVectors(e.p, root); const L = tan.length(); if (L > e.len) { e.p.copy(root).addScaledVector(tan, e.len / L); } e.p.y = Math.max(e.p.y, floor(e.p.x, e.p.z, e.p.y) + .004);
        ctl.copy(root).addScaledVector(out, e.len * .5); const w = s.w * .62 * this.fade;
        for (let r = 0; r < HALF; r++) {
          const q = r / (HALF - 1), t = z ? 1 - q : q; // both halves are laid out from side A to side B
          p.copy(root).multiplyScalar((1 - t) ** 2).addScaledVector(ctl, 2 * t * (1 - t)).addScaledVector(e.p, t * t); tan.copy(ctl).sub(root).multiplyScalar(1 - t).addScaledVector(sid.subVectors(e.p, ctl), t); if (tan.lengthSq() < 1e-10) tan.copy(out); tan.normalize();
          ax.subVectors(root, z ? cb : ca); if (ax.lengthSq() < 1e-8) ax.set(1, 0, 0); const taper = t >= .999 ? 0 : 1 - t * .75;
          this.row(i, z * HALF + r, p, tan, ax.normalize(), w * taper, (s.skin ? .0035 : w * .8) * taper, s.skin ? t * .42 : 0);
        }
      });
    });
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = this.geo.attributes.hole.needsUpdate = true; this.mesh.visible = true;
  }
}

export class Flesh {
  constructor(scene, asset) {
    this.attachments = new Attachments(scene);
    this.asset = asset; this.scene = scene; this.rim = new Map(); this.list = [];
    this.mat = goreMaterial({ rest: true, seeds: true });
  }
  find(key) { return this.list.find(t => t.on && t.key === key); }
  open(id, j, look) {
    const key = id + ':' + j.i, had = this.find(key); if (had) return had;
    const big = look?.shape === GIGA, classic = look?.shape && !big, k = j.i + (big ? 8 : classic ? 16 : 0); if (!this.rim.has(k)) this.rim.set(k, rims(big ? this.asset.shapes[GIGA] : classic ? this.asset.classic : this.asset.meshes, { ...j, a: j.partA, b: j.partB })); // the other bodies are as thick as the ape
    let t = this.list.find(x => !x.on); if (!t) { if (this.list.length < MAX) { t = new Tear(this.mat); this.list.push(t); this.scene.add(t.mesh); } else t = this.list.filter(x => x.torn).sort((x, y) => y.age - x.age)[0]; }
    if (!t) return null; t.start(key, this.rim.get(k), look, look?.shape === ROBOT && !!this.asset.shapes?.[ROBOT]?.[j.partA + '_skin']?.hull); t.id = id; t.j = j; t.a = j.a; t.b = j.b; return t;
  }
  /** Something was torn off just now: from here on the strings have to give. */
  tear(id, j, look) { const t = this.open(id, j, look); if (t) { t.torn = true; t.a = j.a; t.b = j.b; } }
  /** A blade went through that body, so nothing is left hanging between the halves. */
  cut(id, body) { for (const t of this.list) if (t.on && t.torn && t.id === id && (t.a === body || t.b === body)) t.stop(); }
  /** Sewn back on. */
  mend(id, j) { for (const t of this.list) if (t.on && t.id === id && t.j === j) t.stop(); }
  /** Body `from` became part of `to`. */
  moved(id, from, to) { for (const t of this.list) if (t.on && t.id === id) { if (t.a === from) t.a = to; if (t.b === from) t.b = to; } }
  forget(id) { for (const t of this.list) if (t.id === id) t.stop(); }
  clear() { this.attachments.mesh.count = 0; for (const t of this.list) t.stop(); }
  /** views: id -> {model}. point(id, body, rest) gives a world point or null. */
  update(dt, views, point, floor, onsnap) {
    this.attachments.update(views, point);
    for (const [id, v] of views) for (const j of v.model.joints) if (j.state === 1) this.open(id, j, v.model);
    for (const t of this.list) {
      if (!t.on) continue; const v = views.get(t.id); if (!v) { t.stop(); continue; }
      if (!t.torn) { if (t.j.state !== 1) { t.stop(); continue; } t.a = t.j.a; t.b = t.j.b; }
      const side = b => (point(t.id, b, t.rim.A.c) ? r => point(t.id, b, r) : null);
      t.update(dt, side(t.a), side(t.b), floor, onsnap && ((p, s) => onsnap(p, s, t)));
    }
  }
}

// Organ attachments share one instanced draw. Each bundle has a main cord
// and two finer fibres. Slack hangs down, taut strands narrow as they extend.
const LENGTHS = 8, BUNDLES = 24;
class Attachments {
  constructor(scene) {
    const mat = melted(new T.MeshPhongMaterial({ shininess: 84, specular: 0x884433 }),0xffdf77);
    const mesh = this.mesh = new T.InstancedMesh(new T.CylinderGeometry(.92, 1, 1, 6, 1, true), mat, BUNDLES*3*LENGTHS);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.up = V(0,1,0);
    this.segment = new T.Object3D();
    for (let i=0; i<mesh.count; i++) mesh.setColorAt(i, new T.Color([0x8a1521,0xe78e70,0xc44f46][Math.floor(i/LENGTHS)%3]));
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
  }

  update(views, point) {
    const { mesh, segment, up } = this;
    mesh.count = 0;
    for (const [id, v] of views) for (const B of v.model.bodies.values()) {
      const t = B.tether;
      if (!t || B.from == null || mesh.count >= BUNDLES*3*LENGTHS) continue;
      const a = point(id, B.from, t.anchor), b = point(id, B.id, B.center);
      if (!a || !b) continue;
      const span = a.distanceTo(b);
      if (span < .02 || span > t.limit*1.35) continue;
      const tension = clamp((span - t.slack)/(t.limit - t.slack), 0, 1);
      const sag = .42 * Math.sqrt(Math.max(0, t.slack**2 - span**2)) + .015*(1-tension);
      const axis = b.clone().sub(a).normalize();
      const side = V().crossVectors(axis, Math.abs(axis.y) < .95 ? up : V(1)).normalize();
      const prev = V(), next = V(), delta = V();
      for (const index of [0,1,-1]) {
        prev.copy(a);
        for (let i=1; i<=LENGTHS; i++) {
          const u = i/LENGTHS, arch = 4*u*(1-u);
          next.lerpVectors(a,b,u).addScaledVector(side, index*arch*(.013-.009*tension));
          next.y -= arch*sag*(1+.2*index);
          delta.subVectors(next,prev);
          const width = (index ? .0018 : .0048)*(1-.63*tension*arch)*(1.25-.25*arch);
          segment.position.lerpVectors(prev,next,.5);
          segment.scale.set(width,delta.length()+.0006,width);
          segment.quaternion.setFromUnitVectors(up,delta.normalize());
          segment.updateMatrix();
          mesh.setMatrixAt(mesh.count++,segment.matrix);
          prev.copy(next);
        }
      }
    }
    if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
  }
}
