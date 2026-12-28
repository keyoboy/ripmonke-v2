// Trees, rocks, stumps, treehouses and bridges. K: the kit they are built with (grow.js).
import * as T from '../vendor/three.module.js';
import { V, R, rr, hash, noise, fbm, smooth, axisQ, mossy } from './grow.js';

const UP = V(0, 1, 0), turn = a => new T.Quaternion().setFromAxisAngle(UP, a), flatQ = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);

/** o: flare, branches, first (where the branches start, 0..1), base (colour), ghost: only to look at. */
export function tree(K, x, z, r, h, o = {}) {
  K.go(x, z); const y0 = K.height(x, z) - .3, lean = V(rr(-.06, .06), 1, rr(-.06, .06)), pts = [], n = Math.ceil(h / .9), ph = R() * 7;
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(V(x + lean.x * h * t + Math.sin(t * 4 + ph) * .16 * h * .07, y0 + h * t, z + lean.z * h * t + Math.cos(t * 3.4 + ph) * .16 * h * .07)); }
  const flare = o.flare ?? .75, lobes = 3 + Math.floor(R() * 3), rad = (t, a, y) => { const g = Math.max(0, y - y0); return r * (1 - t * .62) * (1 + flare * Math.exp(-g / (r * .9)) * (.55 + .5 * Math.sin(a * lobes + ph)) + .07 * Math.sin(a * 7 + t * 9 + ph) + .05 * Math.sin(a * 3 - t * 14)); };
  const base = o.base || [128, 96, 68], big = r > .5, step = big ? 1 : 2;
  const skin = mossy(base, big ? 2.4 : 1.4), wrap = [Math.max(2, Math.round(r * 6)), .5], coarse = Array.from({ length: big ? 6 : 5 }, (_, i, { length } = pts) => pts[Math.round(i / (big ? 5 : 4) * (length - 1))]);
  if (!o.ghost) K.near.limb(pts, rad, skin, big ? 18 : 9, wrap); K[o.ghost ? 'bark' : 'far'].limb(coarse, rad, skin, big ? 9 : 6, wrap);
  if (!o.ghost) for (let i = 0; i < n; i += step) { // tight hull per section, so climbing matches what you see
    const q = []; for (let k = i; k <= Math.min(n, i + step); k++) for (let a = 0; a < 10; a++) { const g = a / 10 * Math.PI * 2, R1 = rad(k / n, g, pts[k].y); q.push(pts[k].x + Math.cos(g) * R1, pts[k].y, pts[k].z - Math.sin(g) * R1); }
    K.hull(q);
  }
  if (big) for (let k = 0; k < 5; k++) { // roots
    const a = k / 5 * 6.28 + rr(-.3, .3), L = rr(1.2, 2.3) * r * 1.7, q = []; for (let i = 0; i <= 5; i++) { const t = i / 5, d = r * .8 + L * t, b = a + Math.sin(t * 3 + k) * .22, px = x + Math.cos(b) * d, pz = z + Math.sin(b) * d; q.push(V(px, K.height(px, pz) + .16 * r * (1 - t) + .05 - t * .16, pz)); }
    K.near.limb(q, t => r * .3 * (1 - t * .8) + .015, mossy(base, 2.6), 7, [2, .8]); K.hold(q.slice(0, 5), t => r * .3 * (1 - t * .64));
  }
  const nb = o.branches ?? (big ? 9 : 6), first = o.first ?? (big ? .2 : .32);
  for (let k = 0; k < nb; k++) {
    const t = first + (1 - first) * (k + R() * .6) / nb, i = Math.min(n - 1, Math.floor(t * n)), a = k * 2.4 + ph, L = (big ? rr(2.2, 4.2) : rr(1, 1.9)) * (1.15 - t * .55), br = r * (1 - t * .62) * (big ? .3 : .38), s = pts[i], q = [];
    for (let m = 0; m <= 6; m++) { const u = m / 6; q.push(V(s.x + Math.cos(a + u * .4) * L * u, s.y + .1 + L * (.16 * u + .34 * u * u) + Math.sin(u * 5 + k) * .08, s.z + Math.sin(a + u * .4) * L * u)); }
    const thin = u => br * (1 - u * .8) + .012, bark = mossy(base, 1.8); if (!o.ghost) K.near.limb(q, thin, bark, big ? 8 : 6, [2, .8]); K[o.ghost ? 'bark' : 'far'].limb([q[0], q[3], q[6]], thin, bark, big ? 4 : 3, [2, .8]); if (!o.ghost) K.hold(q.slice(0, big ? 6 : 5), u => br * (1 - u * .7) + .012, step);
    K.clump(q[6], rr(.9, 1.35) * (big ? 1.35 : .95)); if (big) { K.clump(q[4].clone().add(V(rr(-.5, .5), .5, rr(-.5, .5))), rr(.9, 1.2)); K.clump(q[5].clone().add(V(rr(-.6, .6), .2, rr(-.6, .6))), rr(.9, 1.2)); }
  }
  const top = pts[n]; for (let k = 0; k < (big ? 7 : 4); k++) K.clump(top.clone().add(V(rr(-1, 1) * (big ? 1.9 : .8), rr(-.6, .9), rr(-1, 1) * (big ? 1.9 : .8))), rr(1.1, 1.7) * (big ? 1.3 : .9));
  K.spots.push([x, z, r * 2.4]); return { pts, rad, y0 };
}

/** Returns how high the top is. */
export function stump(K, x, z, r, h) {
  K.go(x, z); const y = K.height(x, z) - .15, p = [V(x, y, z), V(x, y + h * .4 + .06, z), V(x, y + h + .15, z)]; K.bark.limb(p, (t, a) => r * (1 + .45 * Math.exp(-t * 4) * (.6 + .4 * Math.sin(a * 5)) + .03 * Math.sin(a * 9)), mossy([124, 90, 62], 2.6), 18, [4, .8]);
  K.wood.geo(new T.CircleGeometry(r * 1.01, 22), V(x, y + h + .15, z), flatQ, 1, [196, 152, 100]); for (let k = 1; k < 5; k++) K.wood.geo(new T.RingGeometry(r * k / 5.2, r * k / 5.2 + .008, 22), V(x, y + h + .152, z), flatQ, 1, [140, 98, 58]);
  K.phys.addCylinder(V(x, y + (h + .15) / 2, z), (h + .15) / 2, r * 1.03); return y + h + .15;
}

const BALLS = [3, 2, 1].map(n => new T.IcosahedronGeometry(1, n));
/** o.y: its middle, when it does not lie on the ground. o.wide: how much its three sides are stretched. o.wet: darker, without moss. o.square: below 1 it gets corners. Returns where a ray meets its surface. */
export function rock(K, x, z, s, sink = .3, o = {}) {
  K.go(x, z); const g = BALLS[s > .9 ? 0 : s > .25 ? 1 : 2].clone(), into = s > .25 || o.y !== undefined ? K.stone : K.tiny, P = g.attributes.position, k = R() * 99, v = V(), sq = V(rr(.8, 1.25), rr(.55, .85), rr(.8, 1.25)), hull = [], y = o.y ?? K.height(x, z) - s * sink * .4; if (o.wide) sq.set(...o.wide);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (o.square) v.set(...v.toArray().map(c => Math.sign(c) * Math.abs(c) ** o.square)); const f = 1 + (fbm(v.x * 1.7 + k, v.y * 1.7 + v.z * 1.9 + k) - .5) * .75; v.multiplyScalar(f * s).multiply(sq); if (o.q) v.applyQuaternion(o.q); P.setXYZ(i, v.x, v.y, v.z); hull.push(v.x + x, v.y + y, v.z + z); } g.computeVertexNormals();
  const dark = o.wet ? .62 : 1; into.geo(g, V(x, y, z), null, 1, (p, n) => { const m = smooth(.45, .9, n.y) * (.35 + .65 * noise(p.x * 3, p.z * 3)) * (o.wet ? .5 : 1), c = (74 + 46 * noise(p.x * 5, p.y * 5 + p.z * 4)) * dark; return [c * (1 - m) + 58 * m, c * (1 - m) + 88 * m, c * .95 * (1 - m) + 26 * m]; });
  if (s > .16) K.hull(hull); if (o.y === undefined) K.spots.push([x, z, s]);
  return ray => { const a = V(), b = V(), c = V(), h = V(); for (let i = 0; i + 2 < P.count; i += 3) { [a, b, c].forEach((q, k) => q.fromArray(hull, (i + k) * 3)); if (ray.intersectTriangle(a, b, c, true, h)) return h.clone(); } return null; };
}

export const plank = (K, p, h, q) => K.wood.box(p, h, q, () => { const c = .8 + .35 * hash(Math.round(p.x * 50), Math.round(p.z * 50)); return [168 * c, 122 * c, 80 * c]; });
/** Planks round a trunk, s metres to every side. a0: where the pegs come up (0: +x, PI / 2: +z and so on); there is a hatch above them, wide enough for head and shoulders. */
export function deck(K, cx, cz, y, s, a0) {
  K.go(cx, cz); const hx = Math.round(Math.cos(a0)), hz = Math.round(Math.sin(a0)), w = s / 5.5, end = s * 1.01;
  for (let i = -5; i <= 5; i++) {
    const x = i * w, trunk = Math.abs(i) <= 2 ? .70 : 0, hole = [-trunk, trunk]; if (hx * i >= 1 && Math.abs(i) <= 4) { hole[0] = Math.min(hole[0], -.40); hole[1] = Math.max(hole[1], .40); } if (hz && Math.abs(i) <= 1) hole[hz > 0 ? 1 : 0] = hz * 1.56;
    for (const [z0, z1] of hole[1] > hole[0] ? [[-end, hole[0]], [hole[1], end]] : [[-end, end]]) { const p = V(cx + x, y + (i % 2) * .006, cz + (z0 + z1) / 2), l = (z1 - z0) / 2; plank(K, p, [w * .474, .035, l]); K.phys.addBox(p.setY(y), [w * .52, .04, l]); }
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const a = V(cx + dx * s * .95, y - .1, cz + dz * s * .95), b = a.clone().setY(y + .62); K.bark.limb([a, b], () => .045, () => [120, 84, 56], 7); K.capsule(a, b, .045); }
}
/** Ropes at hand height along one side of a deck. along: 'x' or 'z', side: -1 or 1. */
export function rail(K, cx, cz, y, s, along, side) {
  K.go(cx, cz); const at = t => (along === 'x' ? V(cx + t * s * .95, 0, cz + side * s * .95) : V(cx + side * s * .95, 0, cz + t * s * .95)), a = at(-1).setY(y + .55), b = at(1).setY(y + .55);
  K.bark.limb([a, at(0).setY(y + .5), b], () => .02, () => [170, 140, 92], 5); K.capsule(a.clone().setY(y + .53), b.clone().setY(y + .53), .025);
}
/** A rope bridge that sags in the middle. */
export function bridge(K, a, b, sag = .45) {
  const d = b.clone().sub(a), n = Math.max(4, Math.round(d.length() / .29)), yaw = Math.atan2(-d.z, d.x), flat = turn(yaw), side = V(0, 0, 1).applyQuaternion(flat); let last = null;
  for (let i = 0; i <= n; i++) {
    const p = a.clone().lerp(b, i / n); p.y -= Math.sin(i / n * Math.PI) * sag; K.go(p.x, p.z); plank(K, p, [.115, .025, .42], new T.Quaternion().setFromEuler(new T.Euler(rr(-.05, .05), yaw + rr(-.05, .05), 0))); K.phys.addBox(p, [.15, .03, .42], flat);
    if (last) for (const s of [-.45, .45]) { const o = side.clone().multiplyScalar(s), hi = V(0, .5, 0); K.bark.limb([last.clone().add(o).add(hi), p.clone().add(o).add(hi)], () => .014, () => [176, 146, 98], 5); if (i % 3 === 0) K.bark.limb([p.clone().add(o), p.clone().add(o).add(hi)], () => .009, () => [176, 146, 98], 4); } last = p;
  }
}
/** Pegs to climb a trunk of radius r, up to H above the ground. a0: on which side. */
export function pegs(K, x, z, r, a0, H) {
  const holds = []; K.climbs.push({ name: `pegs at ${x}, ${z}`, holds }); K.go(x, z); for (let i = 0; i < H / .34; i++) { const a = a0 + (i % 2 ? .16 : -.16), up = .45 + i * .34, y = K.height(x, z) + up, d = V(Math.cos(a), 0, Math.sin(a)), p = V(x, y, z).addScaledVector(d, r * (1 + .5 * Math.exp(-up / .8)) * .85), e = p.clone().addScaledVector(d, .24); K.bark.limb([p, e], () => .045, () => [176, 128, 80], 7); K.capsule(p, e, .045); holds.push([e.clone().addScaledVector(d, -.05), d]); }
}
