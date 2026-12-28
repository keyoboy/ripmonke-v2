// The cosmetics hut in the forest.
import * as T from '../vendor/three.module.js';
import { Solid, flat, sign } from './areas.js';
import { Panel, C } from './panel.js';
import { hacked } from './theme.js';
import { ITEMS, PAY } from './wallet.js';
import { model, dress } from './cosmetics.js';
import { Avatar } from './apeview.js';
import { COLORS } from './ape.js';
export const DYES = ['PURPLE', 'RED', 'ORANGE', 'YELLOW', 'GREEN', 'BLUE', 'CYAN', 'PINK', 'BLACK', 'WHITE', 'BROWN'];
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
/** changed(): the player bought or put on something. The door looks towards -x. */
export function buildShop(lobby, phys, height, asset, wallet, changed, sound) {
  const W = 1.75, D = 1.55, H = 1.95, X = 4.75, Z = -.35; let top = -9, low = 9; for (const x of [-D, 0, D]) for (const z of [-W, 0, W]) { const y = height(X + x, Z + z); top = Math.max(top, y); low = Math.min(low, y); }
  const inner = new T.Group(); lobby.add(inner); // what you only see from close by
  const O = V(X, top + .06, Z), s = new Solid(), c = (x, k = 1) => new T.Color(x).multiplyScalar(k), put = (p, h, k, q) => s.box(V(...p).add(O), h, k, q), solid = (p, h) => phys.addBox(V(...p).add(O), h);
  for (let i = 0; i < 9; i++) put([-D + (i + .5) * D * 2 / 9, -.03, 0], [D / 9 - .006, .03, W], c(0x9a6b40, .85 + (i % 3) * .1)); const deep = (top - low + .3) / 2; put([0, -.06 - deep, 0], [D - .05, deep, W - .05], c(0x5b4630)); solid([0, -.5, 0], [D, .5, W]);
  const plank = (x, z, len, along, y0 = 0, y1 = H) => { const n = Math.max(1, Math.round((y1 - y0) / .2)); for (let i = 0; i < n; i++) { const y = y0 + (i + .5) * (y1 - y0) / n; put([x, y, z], along === 'x' ? [len, (y1 - y0) / n / 2 - .005, .04] : [.04, (y1 - y0) / n / 2 - .005, len], c(0x8a5a34, .8 + ((i * 7 + Math.round((x + z) * 5) + 90) % 5) * .08)); } solid([x, (y0 + y1) / 2, z], along === 'x' ? [len, (y1 - y0) / 2, .05] : [.05, (y1 - y0) / 2, len]); };
  plank(D, 0, W, 'z'); plank(0, -W, D, 'x'); plank(0, W, D, 'x'); const door = .72; for (const z of [-1, 1]) plank(-D, z * (W + door) / 2, (W - door) / 2, 'z'); plank(-D, 0, door, 'z', 1.55, H);
  for (const x of [-D, D]) for (const z of [-W, W]) put([x, H / 2, z], [.075, H / 2 + .02, .075], c(0x54361f)); for (const z of [-door, door]) put([-D - .02, .78, z], [.06, .78, .045], c(0x54361f));
  const a = .5, len = (W + .35) / Math.cos(a) / 2; for (const k of [-1, 1]) { const q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), k * a), at = V(0, H + Math.tan(a) * (W + .05) / 2 + .05, k * (W + .35) / 2); for (let i = 0; i < 5; i++) put(at.clone().add(V(0, (i - 2) * len * .4 * -Math.sin(a) * 1, (i - 2) * k * len * .4 * Math.cos(a))).toArray(), [D + .3, .03, len / 5 + .02], c(0x9c2f26, .85 + (i % 2) * .22), q); phys.addBox(at.add(O), [D + .3, .05, len], q); }
  for (const x of [-D, D]) for (let i = 0; i < 5; i++) { const w = W * (1 - i / 5) - .05; put([x, H + (i + .5) * W * Math.tan(a) / 5 * .96, 0], [.035, W * Math.tan(a) / 10, w], c(0x8a5a34, .85 + (i % 2) * .1)); }
  const lab = sign('COSMETICS', 'SPEND YOUR COINS', C.gold, 1.9); lab.position.copy(O).add(V(-D - .1, 1.92, 0)); lab.rotation.y = -Math.PI / 2; lobby.add(lab);
  // shelves on both sides, with everything there is to buy
  const shown = []; ITEMS.forEach((it, i) => {
    const z = i < 3 ? -1 : 1, x = -.72 + (i % 3) * .62, p = V(x, .62, z * (W - .28)); put([p.x, .3, p.z], [.17, .3, .17], c(0x6b4526)); put([p.x, .61, p.z], [.21, .02, .21], c(0xe8d9a8)); solid([p.x, .315, p.z], [.21, .315, .21]);
    const g = new T.Group(), m = model(i, asset), b = new T.Box3().setFromObject(m), mid = b.getCenter(V()); m.position.set(-mid.x, -b.min.y, -mid.z); g.add(m); g.position.copy(O).add(V(p.x, .65, p.z)); const k = it.id === 'cape' ? .72 : 1; g.scale.setScalar(k); inner.add(g); shown.push(g);
    const tag = sign(it.name, `${it.price} COINS`, C.gold, .5); tag.position.copy(O).add(V(p.x, 1.24, z * (W - .06))); tag.rotation.y = z < 0 ? 0 : Math.PI; inner.add(tag);
  });
  const mesh = s.mesh(flat()); mesh.castShadow = mesh.receiveShadow = true; lobby.add(mesh);
  // a dummy that wears what you wear, because you cannot see your own head
  const dummy = new Avatar(inner, asset, {}), stand = V(D - .42, 0, .98); { const q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI * .36), at = O.clone().add(stand), h = at.clone().add(V(0, .92, 0)), hand = x => ({ p: h.clone().add(V(x, -.56, -.13).applyQuaternion(q)), q: q.clone().multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -.7)) }); for (let i = 0; i < 3; i++) dummy.pose({ p: h, q }, [hand(-.25), hand(.25)], {}, 1); }
  phys.addCylinder(O.clone().add(stand).add(V(0, .4, 0)), .4, .2);
  const p = new Panel(900, 960, .92); p.mesh.position.copy(O).add(V(D - .09, 1.04, -.42)); p.mesh.rotation.y = -Math.PI / 2; inner.add(p.mesh);
  p.draw = () => {
    p.title('COSMETICS', 58); p.text(`${wallet.purse} COINS`, 450, 158, 50, C.gold, 'center');
    ITEMS.forEach((it, i) => { const y = 206 + i * 104, own = wallet.has(i), on = wallet.on(i), can = wallet.can(i); p.text(it.name, 50, y + 32, 34, C.text, 'left', 520); p.text(own ? 'YOURS' : `${it.price} COINS`, 50, y + 70, 24, own ? C.good : can ? C.gold : C.dim);
      p.button(it.id, on ? 'TAKE OFF' : own ? 'PUT ON' : 'BUY', 600, y + 8, 250, 80, () => { const ok = own ? wallet.wear(i) : wallet.buy(i); if (ok) { sound.play(own ? 'click' : 'coin'); update(); changed(); } }, { size: 32, disabled: !own && !can, fill: on ? C.main : own ? undefined : '#6b4a08', stroke: !own && can ? C.gold : undefined }); });
    p.text(`WIN BE THE MONSTER: +${PAY.win}`, 450, 858, 27, C.dim, 'center', 800); p.text(`LAST IN THE OTHER MODES: +${PAY.coins} EVERY ${PAY.every} SECONDS`, 450, 902, 27, C.dim, 'center', 800);
  };
  const dye = new Panel(900, 330, .92); dye.mesh.position.copy(O).add(V(D - .09, .33, -.42)); dye.mesh.rotation.y = -Math.PI / 2; inner.add(dye.mesh);
  dye.draw = () => { dye.text(`YOUR COLOUR: ${DYES[wallet.color] || DYES[0]}`, 450, 48, 38, C.text, 'center', 800); COLORS.forEach((c, i) => { const x = 48 + (i % 6) * 137, y = 86 + Math.floor(i / 6) * 112; dye.button('c' + i, '', x, y, 119, 98, () => { wallet.dye(i); sound.play('squelch', null, .4); update(); changed(); }, { fill: c || '#8b2be2', stroke: wallet.color === i ? C.text : '#050201' }); if (wallet.color === i) { dye.x.strokeStyle = C.text; dye.x.lineWidth = 9; hacked(dye.x, x, y, 119, 98, 3); dye.x.stroke(); } }); };
  const update = () => { dress(dummy, wallet.worn, asset); dummy.dye(wallet.color); }; update(); p.refresh(); dye.refresh();
  return { inner, panel: p, dye, dummy, at: O, front: V(X - D - 1.1, top + 1, Z), /** p: where the player's head is. */
    tick(dt, p) { inner.visible = Math.hypot(p.x - O.x, p.z - O.z) < 18; for (const g of shown) g.rotation.y += dt * .6; if (dummy.cape) dummy.cape.tick(dt); } };
}
