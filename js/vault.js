// The vault behind the fitting room mirror. Part of the glass is no glass at all: whoever walks into its right side comes out in here.
// On the pedestals stand things that no coins buy. What you have to do for them is in wallet.js (feat).
import * as T from '../vendor/three.module.js';
import { Panel, C } from './panel.js';
import { ITEMS } from './wallet.js';
import { model } from './cosmetics.js';
import { Solid, flat } from './areas.js';
import { fascia } from './mall.js';
import { TO, END, VAULT } from './mallplan.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), PLACES = 4, rock = 0x6a5488, edge = 0x8c70b4, gold = 0xe0a63e;
export const FEATS = ITEMS.map((_, i) => i).filter(i => ITEMS[i].feat);

/** hall: everything in here is in its space. changed(i): you put something on or took it off. Gives { g, panels, refresh(), tick(dt) }. */
export function buildVault(hall, asset, wallet, changed) {
  const g = new T.Group(), S = new Solid(), L = new Solid(), x0 = END - TO + .16, x1 = x0 + VAULT.long, mid = (x0 + x1) / 2, w = VAULT.half, h = VAULT.high, box = (x, y, z, a, b, c, col, q, k = S) => k.box(V(x, y, z), [a / 2, b / 2, c / 2], new T.Color(col), q), panels = [], turning = []; g.name = 'Vault'; hall.add(g);
  const cz = (VAULT.door[0] + VAULT.door[1]) / 2, dw = VAULT.door[1] - VAULT.door[0], dh = VAULT.top; // the way in
  for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) box(x0 + (i + .5) * VAULT.long / 6, -.05, -w + (j + .5) * 2 * w / 7, VAULT.long / 6 - .02, .1, 2 * w / 7 - .02, (i + j) % 2 ? 0x7a6399 : 0x665283); box(mid, -.12, 0, VAULT.long, .1, 2 * w, 0x120c1a); box(mid, h + .1, 0, VAULT.long + .3, .2, 2 * w + .3, 0x3c2f52);
  const wall = (along, at, a0, a1, skip) => { const n = Math.round((a1 - a0) / .62), s = (a1 - a0) / n; for (let r = 0; r < 7; r++) for (let i = 0; i < n + r % 2; i++) { const u0 = Math.max(a0, a0 + (i - (r % 2) / 2) * s), u1 = Math.min(a1, a0 + (i + 1 - (r % 2) / 2) * s), y0 = r * h / 7, y1 = y0 + h / 7; if (u1 - u0 < .03) continue; const c = new T.Color(rock).offsetHSL(0, 0, ((i * 7 + r * 13) % 5 - 2) * .012), put = (a, b, lo, hi) => { if (b - a > .02 && hi - lo > .02) { const m = (a + b) / 2, l = b - a - .014, d = .16 + ((i * 5 + r * 3) % 4) * .012; along === 'x' ? S.box(V(m, (lo + hi) / 2, at), [l / 2, (hi - lo - .014) / 2, d / 2], c) : S.box(V(at, (lo + hi) / 2, m), [d / 2, (hi - lo - .014) / 2, l / 2], c); } };
    if (!skip || u1 <= skip[0] || u0 >= skip[1] || y0 >= dh) put(u0, u1, y0, y1); else { put(u0, skip[0], y0, y1); put(skip[1], u1, y0, y1); put(Math.max(u0, skip[0]), Math.min(u1, skip[1]), Math.max(y0, dh), y1); } } };
  wall('z', x1 + .08, -w, w); wall('z', x0 - .01, -w, w, [cz - dw / 2, cz + dw / 2]); wall('x', -w - .08, x0, x1); wall('x', w + .08, x0, x1); for (const z of [-w - .17, w + .17]) box(mid, h / 2, z, VAULT.long, h, .04, 0x0e0914); box(x1 + .17, h / 2, 0, .04, h, 2 * w, 0x0e0914);
  // the passage, from the back of the glass to here
  const p0 = VAULT.glass - TO + .10; /* its walls start .05 before that, and must not stick out of the glass */ for (const s of [-1, 1]) box((p0 + x0) / 2, dh / 2, cz + s * (dw / 2 + .03), x0 - p0 + .1, dh, .06, edge); box((p0 + x0) / 2, dh + .03, cz, x0 - p0 + .1, .06, dw + .12, edge); box((p0 + x0) / 2, -.03, cz, x0 - p0 + .1, .06, dw, 0x3a2d4c); for (const s of [-1, 1]) box(x0 + .10, dh / 2, cz + s * (dw / 2 + .06), .08, dh + .12, .12, gold); box(x0 + .10, dh + .06, cz, .08, .12, dw + .24, gold);
  // crystals in the corners, and strips of light
  const gem = (x, y, z, s, a, b, c) => L.geo(new T.OctahedronGeometry(.1), V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(a, b, .2)).multiply(new T.Quaternion()), new T.Color(c), s); for (const [x, z] of [[x0 + .35, -w + .3], [x1 - .35, -w + .3], [x1 - .35, w - .3], [x0 + .35, w - .3]]) for (let i = 0; i < 7; i++) gem(x + Math.sin(i * 2.4) * .2, .08 + .09 * (i % 4), z + Math.cos(i * 2.4) * .2, 1 + .5 * (i % 3), i * .7, i * 1.3, [0xa24dff, 0x7a2be0, 0xd08bff][i % 3]);
  for (const s of [-1, 1]) { box(mid, h - .12, s * (w - .06), VAULT.long - .3, .05, .05, 0xc79bff, null, L); box(mid, .05, s * (w - .02), VAULT.long - .3, .03, .03, 0x8a3df0, null, L); } box(x1 - .05, h - .12, 0, .05, .05, 2 * w - .2, 0xc79bff, null, L);
  fascia(g, V(x1 - .06, 2.55, 0), -Math.PI / 2, 3.3, .55, 'SECRET VAULT', 'EARNED, NOT BOUGHT', '#1a1026');
  for (let k = 0; k < PLACES; k++) {
    const i = FEATS[k], z = (k - (PLACES - 1) / 2) * 2 * w / PLACES, x = x1 - .62; for (const [r, y, b, c] of [[.34, .05, .10, edge], [.25, .42, .66, rock], [.33, .78, .08, edge]]) S.geo(new T.CylinderGeometry(r, r, b, 8), V(x, y, z), null, new T.Color(c)); L.geo(new T.TorusGeometry(.28, .012, 6, 32), V(x, .825, z), new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), new T.Color(i === undefined ? 0x54406e : 0xffc24a));
    const p = new Panel(640, 360, .92); p.mesh.position.set(x - .42, .42, z); p.mesh.rotation.y = -Math.PI / 2; p.mesh.rotation.order = 'YXZ'; p.mesh.rotation.x = -.18; g.add(p.mesh);
    if (i === undefined) { p.draw = () => { p.text('?', 320, 150, 170, C.dim, 'center'); p.text('COMING SOON', 320, 292, 50, C.dim, 'center'); }; p.refresh(); continue; }
    const it = ITEMS[i], o = new T.Group(), m = model(i, asset), b = new T.Box3().setFromObject(m), c = b.getCenter(V()), s = b.getSize(V()), f = Math.min(2.2, .72 / s.y, .62 / Math.hypot(s.x, s.z)); m.scale.multiplyScalar(f); m.position.copy(c).multiplyScalar(-f); o.add(m); o.position.set(x, 1.28, z); g.add(o); turning.push(o);
    p.draw = () => {
      const n = wallet.feats[it.feat.id], own = wallet.has(i), on = wallet.on(i); p.text(it.name, 320, 52, 50, own ? C.good : C.text, 'center', 590); p.text(it.feat.text, 320, 112, 32, C.dim, 'center', 590);
      if (own) p.button('wear', on ? 'TAKE OFF' : 'PUT ON', 60, 186, 520, 130, () => { if (wallet.wear(i)) changed(i); p.refresh(); }, { size: 56, stroke: on ? C.good : undefined });
      else { const x = p.x; x.fillStyle = '#150d20'; x.fillRect(60, 200, 520, 62); x.fillStyle = '#a24dff'; x.fillRect(60, 200, 520 * n / it.feat.n, 62); x.strokeStyle = '#ffc24a'; x.lineWidth = 5; x.strokeRect(60, 200, 520, 62); p.text(`${n} / ${it.feat.n}`, 320, 306, 44, C.text, 'center'); }
    }; p.refresh(); panels.push(p);
  }
  g.add(S.mesh(flat()), L.mesh(new T.MeshBasicMaterial({ vertexColors: true }))); let t = 0;
  return { g, panels, refresh: () => panels.forEach(p => p.refresh()), tick: dt => { t += dt; for (const o of turning) { o.rotation.y = t * .6; o.position.y = 1.28 + .03 * Math.sin(t * 1.7); } } };
}
