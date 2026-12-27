// Hexagon fall: four floors of six-sided tiles. Touch one and it drops away.
import * as T from '../vendor/three.module.js';
import { AREA } from './areas.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = .85, W = R * Math.sqrt(3), RINGS = 8, THICK = .3;
export const LAYERS = [124, 118, 112, 106], OUT = 97, FALL = .5; // tops of the floors, where you are out, seconds until a tile goes
export const TILES = []; const find = new Map(); // flat list: every floor in turn
LAYERS.forEach((y, l) => { for (let q = -RINGS; q <= RINGS; q++) for (let s = -RINGS; s <= RINGS; s++) if (Math.abs(q + s) <= RINGS) { find.set(l + ':' + q + ':' + s, TILES.length); TILES.push({ l, q, s, x: W * (q + s / 2), y, z: R * 1.5 * s }); } });
/** Which tile is under x, z on floor l, or -1. */
export function tileAt(l, x, z) { const s = z / (R * 1.5), q = x / W - s / 2, h = -q - s; let a = Math.round(q), b = Math.round(s), c = Math.round(h); const da = Math.abs(a - q), db = Math.abs(b - s), dc = Math.abs(c - h); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return find.get(l + ':' + (a | 0) + ':' + (b | 0)) ?? -1; }
/** Tiles somebody is standing or leaning on. */
export function touched(pose) { const out = []; LAYERS.forEach((y, l) => { const h = pose.head.p.y - y; if (h > 0 && h < .72) out.push(tileAt(l, pose.head.p.x, pose.head.p.z)); for (const k of pose.hands) if (k.p.y - y > -.05 && k.p.y - y < .1 && h > 0 && h < 1.4) out.push(tileAt(l, k.p.x, k.p.z)); }); return out.filter(i => i >= 0); }
export const hexSpawn = i => { const a = i * 1.0472; return { p: V(Math.cos(a) * 7, LAYERS[0] + 1, Math.sin(a) * 7), yaw: Math.atan2(Math.cos(a), Math.sin(a)) }; };
export function buildHex(scene, phys) {
  const g = new T.Group(); scene.add(g); const per = TILES.length / 4, cols = [0xff5f7e, 0xffb13d, 0x4fd66b, 0x4aa8ff].map(c => new T.Color(c)), geo = new T.CylinderGeometry(R * .97, R * .93, THICK, 6), M = new T.Matrix4(), hot = new T.Color(0xffffff);
  const mesh = LAYERS.map((y, l) => { const m = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ flatShading: true }), per); m.frustumCulled = false; g.add(m); return m; }), tint = (i, c) => { const m = mesh[TILES[i].l]; m.setColorAt(i % per, c); m.instanceColor.needsUpdate = true; }, base = i => cols[TILES[i].l].clone().multiplyScalar(.86 + ((i * 7) % 5) * .05), put = (i, d) => { const t = TILES[i], m = mesh[t.l]; m.setMatrixAt(i % per, d > 6 ? M.makeScale(0, 0, 0) : M.makeTranslation(t.x, t.y - THICK / 2 - d, t.z)); m.instanceMatrix.needsUpdate = true; };
  const solid = TILES.map(t => { const p = []; for (let k = 0; k < 6; k++) for (const y of [0, -THICK]) p.push(t.x + Math.sin(k * 1.0472) * R, t.y + y, t.z + Math.cos(k * 1.0472) * R); return phys.addHull(new Float32Array(p)); }), going = new Map();
  g.add(new T.HemisphereLight(0xffffff, 0x8060c0, 2)); const sun = new T.DirectionalLight(0xffffff, 1.8); sun.position.set(12, 160, 9); sun.target.position.set(0, 115, 0); g.add(sun, sun.target);
  const clouds = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 90); for (let i = 0; i < 90; i++) { const a = i * 2.4, d = 24 + (i * 13 % 17) * 1.9, k = 1.5 + (i % 5) * .7; clouds.setMatrixAt(i, M.compose(V(Math.cos(a) * d, 92 + (i * 29 % 40), Math.sin(a) * d), new T.Quaternion(), V(k * 1.7, k * .7, k))); } clouds.frustumCulled = false; g.add(clouds);
  const reset = () => { going.clear(); TILES.forEach((t, i) => { put(i, 0); tint(i, base(i)); solid[i]?.setEnabled(true); }); P.changed++; };
  const P = { g, spawn: hexSpawn, floor: -1e9, rough: true, changed: 0 /* how often the ground did */, bg: 0x8ec9ff, fog: .011, reset, solid, going, drop(i) { if (TILES[i] && !going.has(i)) going.set(i, 0); },
    tick(dt) { for (const [i, t] of going) { if (t > 9) continue; const n = t + dt; going.set(i, n); if (n < FALL) tint(i, base(i).lerp(hot, .35 + .35 * Math.sin(n * 40))); else { if (t < FALL && solid[i]) { phys.drop(solid[i]); P.changed++; } const d = n - FALL; put(i, 5 * d * d); if (d > 1.3) { put(i, 9); going.set(i, 10); } } } } }; reset(); return P;
}
