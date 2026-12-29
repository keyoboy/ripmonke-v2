// Noise and small maths for the cave builder. The same numbers every time.
const P = new Uint8Array(512); { let s = 90210; const a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { s = Math.imul(s ^ (s >>> 15), 2246822519) + 7919 | 0; const j = (s >>> 0) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const G = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 1, 1, 0, 0, -1, 1, -1, 1, 0, 0, -1, -1], gx = new Float64Array(16), gy = new Float64Array(16), gz = new Float64Array(16); for (let i = 0; i < 16; i++) { gx[i] = G[i * 3]; gy[i] = G[i * 3 + 1]; gz[i] = G[i * 3 + 2]; }
/** Perlin noise, about -1 to 1. */
export function perlin(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = X & 255, b = Y & 255, c = Z & 255; x -= X; y -= Y; z -= Z;
  const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
  const A = P[a] + b, B = P[a + 1] + b, AA = P[A] + c, AB = P[A + 1] + c, BA = P[B] + c, BB = P[B + 1] + c;
  const g = (h, x, y, z) => { h &= 15; return gx[h] * x + gy[h] * y + gz[h] * z; };
  const x1 = x - 1, y1 = y - 1, z1 = z - 1, l = (t, p, q) => p + t * (q - p);
  return l(w, l(v, l(u, g(P[AA], x, y, z), g(P[BA], x1, y, z)), l(u, g(P[AB], x, y1, z), g(P[BB], x1, y1, z))), l(v, l(u, g(P[AA + 1], x, y, z1), g(P[BA + 1], x1, y, z1)), l(u, g(P[AB + 1], x, y1, z1), g(P[BB + 1], x1, y1, z1))));
}
export const fbm = (x, y, z, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * perlin(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; z = z * 2.03 + 3.1; a *= .5; } return s; };
/** Sharp crests, 0 to 1. */
export const ridged = (x, y, z, n = 3) => { let s = 0, a = .55; for (let i = 0; i < n; i++) { const r = 1 - Math.abs(perlin(x, y, z)); s += a * r * r; x = x * 2.1 + 7.7; y = y * 2.1 + 1.9; z = z * 2.1 + 4.3; a *= .45; } return s; };
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
/** The same random numbers for the same seed. */
export const random = seed => { let s = seed >>> 0 || 1; const r = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917); s ^= s >>> 16; return (s >>> 0) / 4294967296; }; const f = (a = 0, b = 1) => a + r() * (b - a); f.pick = l => l[Math.floor(r() * l.length)]; f.int = (a, b) => a + Math.floor(r() * (b - a + 1)); f.state = v => (v === undefined ? s : (s = v)); return f; };
const hash = (x, y, z, k) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1440662683) + Math.imul(k, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/** Broken stone: every piece has a flat face that looks its own way. About -1 to 1. */
export function facets(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let best = 9, a = 0, b = 0, c = 0, px = 0, py = 0, pz = 0;
  for (let k = Z - 1; k <= Z + 1; k++) for (let j = Y - 1; j <= Y + 1; j++) for (let i = X - 1; i <= X + 1; i++) { const u = i + .15 + .7 * hash(i, j, k, 1) - x, v = j + .15 + .7 * hash(i, j, k, 2) - y, w = k + .15 + .7 * hash(i, j, k, 3) - z, d = u * u + v * v + w * w; if (d < best) { best = d; a = i; b = j; c = k; px = u; py = v; pz = w; } }
  const t = hash(a, b, c, 4) * 6.2832, u = hash(a, b, c, 5) * 2 - 1, r = Math.sqrt(1 - u * u); return -(px * Math.cos(t) * r + py * u + pz * Math.sin(t) * r) * 1.1 + (hash(a, b, c, 6) - .5) * .7;
}
/** Basalt: six-sided columns that stand next to each other and end at different depths. About -.5 to .5. */
export function columns(x, y, z) { const X = Math.floor(x), Z = Math.floor(z); let best = 9, a = 0, c = 0; for (let k = Z - 1; k <= Z + 1; k++) for (let i = X - 1; i <= X + 1; i++) { const u = i + .2 + .6 * hash(i, 0, k, 7) + (k & 1) * .3 - x, w = k + .2 + .6 * hash(i, 0, k, 8) - z, d = u * u + w * w; if (d < best) { best = d; a = i; c = k; } } const n = Math.floor(y * (.6 + .5 * hash(a, 1, c, 9)) + hash(a, 2, c, 9)); return hash(a, n, c, 10) * .6 + hash(a, 3, c, 11) * .4 - .5 + best * .22; }
