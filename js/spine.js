// A backbone hanging out of a torn-off head: a chain of points that swings, bends and lies down,
// with the bone mesh skinned onto it.
import * as T from '../vendor/three.module.js';
const K = 11, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), a = V(), b = V(), dq = new T.Quaternion(), M = new T.Matrix4(), ONE = V(1, 1, 1);

export class Spine {
  constructor(geo, buffer, mat, centre, old) {
    const P = geo.pos, n = P.length / 3; let lo = 1e9, hi = -1e9; for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
    // rest line through the middle of the vertebrae, from the neck down
    const sum = Array.from({ length: K }, () => [0, 0, 0]), at = y => (hi - y) / Math.max(1e-6, hi - lo) * (K - 1);
    for (let i = 0; i < n; i++) { const s = sum[Math.round(at(P[i * 3 + 1]))]; s[0] += P[i * 3]; s[1] += P[i * 3 + 2]; s[2]++; }
    this.rest = sum.map((s, i) => V(s[2] ? s[0] / s[2] : 0, hi - (hi - lo) * i / (K - 1), s[2] ? s[1] / s[2] : centre[2])); this.centre = V(...centre); this.len = this.rest.slice(1).map((p, i) => p.distanceTo(this.rest[i]));
    const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const t = Math.min(K - 1.001, Math.max(0, at(P[i * 3 + 1]))), k = Math.floor(t); si[i * 4] = k; si[i * 4 + 1] = k + 1; sw[i * 4] = 1 - (t - k); sw[i * 4 + 1] = t - k; }
    buffer.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); buffer.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); this.geo = buffer;
    this.bones = this.rest.map(() => { const o = new T.Bone(); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; return o; });
    this.mesh = new T.SkinnedMesh(buffer, mat); this.mesh.bindMode = T.DetachedBindMode; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.mesh.bind(new T.Skeleton(this.bones, this.rest.map(p => new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z))), new T.Matrix4());
    this.p = old?.p || null; this.was = old?.was || null;
  }
  /** g is where the head is; floor(x, z, y) is the height of the ground below that point. */
  update(dt, g, floor) {
    const world = p => p.clone().sub(this.centre).applyQuaternion(g.quaternion).add(g.position);
    if (!this.p || this.p[0].distanceTo(world(this.rest[0])) > 1.5) { this.p = this.rest.map(world); this.was = this.p.map(p => p.clone()); }
    const n = Math.max(1, Math.min(4, Math.round(dt / .008))), h = Math.min(dt, .04) / n, r0 = this.p[0].clone(), r1 = world(this.rest[0]), first = a.copy(this.rest[1]).sub(this.rest[0]).applyQuaternion(g.quaternion).clone();
    for (let s = 1; s <= n; s++) {
      for (let i = 1; i < K; i++) { const p = this.p[i], w = this.was[i], low = p.y < floor(p.x, p.z, p.y) + .022; a.copy(p).sub(w).multiplyScalar(low ? .70 : .986); w.copy(p); p.add(a); p.y -= 9.8 * h * h; }
      this.p[0].lerpVectors(r0, r1, s / n);
      for (let it = 0; it < 9; it++) {
        a.copy(this.p[0]).add(first); this.p[1].lerp(a, .22); // stiff where it leaves the skull
        for (let i = 2; i < K; i++) { b.subVectors(this.p[i], this.p[i - 2]); const d = b.length() || 1e-6, m = (this.len[i - 1] + this.len[i - 2]) * .94; if (d < m) { const c = (m - d) / d * .2; this.p[i].addScaledVector(b, c); this.p[i - 2].addScaledVector(b, -c); } } // vertebrae resist folding
        for (let i = 1; i < K; i++) { b.subVectors(this.p[i], this.p[i - 1]); const d = b.length() || 1e-6, c = (d - this.len[i - 1]) / d; if (i === 1) this.p[1].addScaledVector(b, -c); else { this.p[i].addScaledVector(b, -c * .5); this.p[i - 1].addScaledVector(b, c * .5); } this.p[0].copy(a.lerpVectors(r0, r1, s / n)); }
        for (let i = 1; i < K; i++) { const y = floor(this.p[i].x, this.p[i].z, this.p[i].y) + .018; if (this.p[i].y < y) { this.p[i].y = y; this.was[i].y = y; } }
      }
    }
    const q = g.quaternion.clone();
    for (let i = 0; i < K; i++) { // carry the head's orientation down the chain so it never spins
      const u = Math.max(0, i - 1), w = Math.min(K - 1, i + 1); a.subVectors(this.rest[w], this.rest[u]).normalize().applyQuaternion(q); b.subVectors(this.p[w], this.p[u]).normalize(); if (b.lengthSq() > .5) q.premultiply(dq.setFromUnitVectors(a, b));
      this.bones[i].matrixWorld.compose(this.p[i], q, ONE);
    }
    this.mesh.visible = g.visible;
  }
  dispose() { this.geo.dispose(); this.mesh.skeleton.dispose(); }
}
