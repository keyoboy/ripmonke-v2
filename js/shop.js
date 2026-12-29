// The cosmetics hut in the forest.
import * as T from '../vendor/three.module.js';
import { Solid, flat, sign } from './areas.js';
import { Panel, C } from './panel.js';
import { ITEMS, PAY } from './wallet.js';
import { model, dress } from './cosmetics.js';
import { Avatar } from './apeview.js';
import { COLORS } from './ape.js';
import { words, slab, ink, hacked } from './theme.js';
export const DYES = ['PURPLE', 'RED', 'ORANGE', 'YELLOW', 'GREEN', 'BLUE', 'CYAN', 'PINK', 'BLACK', 'WHITE', 'BROWN'];
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
/** The pages of the shop, and on which shelf things stand: [left or right wall, lower or upper]. Cheapest first. */
const sorted = (...slots) => ITEMS.map((it, i) => i).filter(i => slots.includes(ITEMS[i].slot)).sort((a, b) => ITEMS[a].price - ITEMS[b].price);
export const PAGES = [['HATS', sorted('head')], ['FACE & BODY', sorted('eyes', 'face', 'neck', 'back')], ['TO HOLD', sorted('left', 'right')]];
/** One picture with the name and the price of everything, and a flat piece for each thing in it. */
function tags() {
  const c = document.createElement('canvas'), x = c.getContext('2d'), t = new T.CanvasTexture(c), n = ITEMS.length, cols = 4, w = 256, h = 100; c.width = cols * w; c.height = Math.ceil(n / cols) * h; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  ink(() => { x.clearRect(0, 0, c.width, c.height); ITEMS.forEach((it, i) => { const X = i % cols * w, Y = Math.floor(i / cols) * h; slab(x, X + 6, Y + 6, w - 12, h - 12, { fill: '#1a0b08', stroke: C.line }); words(x, it.name, X + w / 2, Y + 36, 30, C.text, { max: w - 34 }); words(x, `${it.price} COINS`, X + w / 2, Y + 70, 26, C.gold, { max: w - 34 }); }); t.needsUpdate = true; });
  const pos = [], uv = [], idx = [], o = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ map: t, transparent: true, fog: false, toneMapped: false }));
  return { add(i, p, turn, W) { const k = pos.length / 3, H = W * h / w, u = i % cols / cols, v = 1 - Math.floor(i / cols) * h / c.height, q = new T.Euler(-.3, turn, 0, 'YXZ'); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...V(a * W / 2, b * H / 2, 0).applyEuler(q).add(p).toArray()); uv.push(u + (a + 1) / 2 / cols, v - (1 - b) / 2 * h / c.height); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }, done() { o.geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); o.geometry.setIndex(idx); return o; } };
}
/** changed(i): the player bought or put on that thing. The door looks towards -x. */
export function buildShop(lobby, phys, height, asset, wallet, changed, sound) {
  const W = 1.75, D = 1.85, H = 1.95, X = 5.05, Z = -.35; let top = -9, low = 9; for (const x of [-D, 0, D]) for (const z of [-W, 0, W]) { const y = height(X + x, Z + z); top = Math.max(top, y); low = Math.min(low, y); }
  const inner = new T.Group(); lobby.add(inner); // what you only see from close by
  const O = V(X, top + .06, Z), s = new Solid(), c = (x, k = 1) => new T.Color(x).multiplyScalar(k), put = (p, h, k, q) => s.box(V(...p).add(O), h, k, q), solid = (p, h) => phys.addBox(V(...p).add(O), h);
  for (let i = 0; i < 11; i++) put([-D + (i + .5) * D * 2 / 11, -.03, 0], [D / 11 - .006, .03, W], c(0x9a6b40, .85 + (i % 3) * .1)); const deep = (top - low + .3) / 2; put([0, -.06 - deep, 0], [D - .05, deep, W - .05], c(0x5b4630)); solid([0, -.5, 0], [D, .5, W]);
  const plank = (x, z, len, along, y0 = 0, y1 = H) => { const n = Math.max(1, Math.round((y1 - y0) / .2)); for (let i = 0; i < n; i++) { const y = y0 + (i + .5) * (y1 - y0) / n; put([x, y, z], along === 'x' ? [len, (y1 - y0) / n / 2 - .005, .04] : [.04, (y1 - y0) / n / 2 - .005, len], c(0x8a5a34, .8 + ((i * 7 + Math.round((x + z) * 5) + 90) % 5) * .08)); } solid([x, (y0 + y1) / 2, z], along === 'x' ? [len, (y1 - y0) / 2, .05] : [.05, (y1 - y0) / 2, len]); };
  plank(D, 0, W, 'z'); plank(0, -W, D, 'x'); plank(0, W, D, 'x'); const door = .72; for (const z of [-1, 1]) plank(-D, z * (W + door) / 2, (W - door) / 2, 'z'); plank(-D, 0, door, 'z', 1.55, H);
  for (const x of [-D, D]) for (const z of [-W, W]) put([x, H / 2, z], [.075, H / 2 + .02, .075], c(0x54361f)); for (const z of [-door, door]) put([-D - .02, .78, z], [.06, .78, .045], c(0x54361f));
  const a = .5, len = (W + .35) / Math.cos(a) / 2; for (const k of [-1, 1]) { const q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), k * a), at = V(0, H + Math.tan(a) * (W + .05) / 2 + .05, k * (W + .35) / 2); for (let i = 0; i < 5; i++) put(at.clone().add(V(0, (i - 2) * len * .4 * -Math.sin(a) * 1, (i - 2) * k * len * .4 * Math.cos(a))).toArray(), [D + .3, .03, len / 5 + .02], c(0x9c2f26, .85 + (i % 2) * .22), q); phys.addBox(at.add(O), [D + .3, .05, len], q); }
  for (const x of [-D, D]) for (let i = 0; i < 5; i++) { const w = W * (1 - i / 5) - .05; put([x, H + (i + .5) * W * Math.tan(a) / 5 * .96, 0], [.035, W * Math.tan(a) / 10, w], c(0x8a5a34, .85 + (i % 2) * .1)); }
  const lab = sign('COSMETICS', 'SPEND YOUR COINS', C.gold, 1.9); lab.position.copy(O).add(V(-D - .1, 1.92, 0)); lab.rotation.y = -Math.PI / 2; lobby.add(lab);
  // two steps along each side wall, with everything there is to buy
  const shown = [], tag = tags(), [hats, body, hold] = PAGES.map(p => p[1]), LOW = .17, HIGH = .56, OUT = .70, IN = .29; // how high the two steps are, and how far their middle is from the wall
  for (const [side, high, L, x0, gap] of [[-1, 0, hats.slice(0, 5), -1.42, .54], [-1, 1, hats.slice(5), -1.28, .62], [1, 0, hold, -1.52, .45], [1, 1, body, -1.46, .54]]) {
    const y = high ? HIGH : LOW, z = side * (W - (high ? IN : OUT)), end = side < 0 ? .98 : 1.02; { const m = (end - D + .06) / 2, l = (end + D - .06) / 2; put([m, y / 2, z], [l, y / 2, high ? IN - .05 : .19], c(0x6b4526, high ? .92 : 1)); put([m, y - .012, z - side * .01], [l + .02, .016, high ? IN - .03 : .215], c(0xd9c390)); solid([m, y / 2, z], [l, y / 2, high ? IN - .05 : .20]); }
    L.forEach((i, k) => {
      const it = ITEMS[i], p = V(x0 + k * gap, y, z), g = new T.Group(), m = model(i, asset); if (it.id === 'tie') { const o = new T.Mesh(new T.LatheGeometry([[0, .0], [.070, .0], [.074, .02], [.092, .14], [.112, .27], [.116, .31], [.110, .335], [.100, .36], [.094, .40], [.088, .43], [.070, .445], [0, .45]].map(q => new T.Vector2(...q)), 28), new T.MeshLambertMaterial({ color: 0x4a2c18 })); o.scale.z = .80; o.position.z = .010; m.add(o); } /* on a bust, not in the air */ const b = new T.Box3().setFromObject(m), mid = b.getCenter(V()), size = b.getSize(V()), f = Math.min(1, .40 / size.y, .42 / Math.hypot(size.x, size.z), side > 0 && !high ? .30 / size.y : 1); m.position.set(-mid.x, -b.min.y, -mid.z).multiplyScalar(f); m.scale.multiplyScalar(f); g.add(m); g.position.copy(O).add(p).add(V(0, .012, 0)); g.rotation.y = k * .7; inner.add(g); shown.push(g);
      tag.add(i, O.clone().add(V(p.x, y - (high ? .062 : .072), z - side * (high ? IN + .012 : .268))), side < 0 ? 0 : Math.PI, gap * .86);
    });
  }
  inner.add(tag.done());
  const mesh = s.mesh(flat()); mesh.castShadow = mesh.receiveShadow = true; lobby.add(mesh);
  // a dummy that wears what you wear, because you cannot see your own head
  const dummy = new Avatar(inner, asset, {}), stand = V(D - .42, 0, 1.12); { const q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI * .36), at = O.clone().add(stand), h = at.clone().add(V(0, .92, 0)), hand = x => ({ p: h.clone().add(V(x, -.56, -.13).applyQuaternion(q)), q: q.clone().multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -.7)) }); for (let i = 0; i < 3; i++) dummy.pose({ p: h, q }, [hand(-.25), hand(.25)], {}, 1); }
  phys.addCylinder(O.clone().add(stand).add(V(0, .4, 0)), .4, .2);
  const p = new Panel(900, 1016, .92); let page = 0; p.mesh.position.copy(O).add(V(D - .09, .80, -.30)); p.mesh.rotation.y = -Math.PI / 2; inner.add(p.mesh);
  p.draw = () => {
    p.title('COSMETICS', 58); p.text(`${wallet.purse} COINS`, 450, 156, 48, C.gold, 'center'); PAGES.forEach(([name], k) => p.button('page' + k, name, 40 + k * 276, 194, 268, 74, () => { page = k; sound.play('click', null, .6); }, { size: 29, fill: page === k ? C.pick : undefined, stroke: page === k ? C.text : undefined }));
    PAGES[page][1].forEach((i, k) => { const it = ITEMS[i], y = 286 + k * 70, own = wallet.has(i), on = wallet.on(i), can = wallet.can(i); p.text(it.name, 50, y + 22, 31, C.text, 'left', 520); p.text(own ? 'YOURS' : `${it.price} COINS`, 50, y + 50, 21, own ? C.good : can ? C.gold : C.dim);
      p.button(it.id, on ? 'TAKE OFF' : own ? 'PUT ON' : 'BUY', 600, y + 2, 250, 63, () => { const ok = own ? wallet.wear(i) : wallet.buy(i); if (ok) { sound.play(own ? 'click' : 'coin'); update(); changed(i); } }, { size: 30, disabled: !own && !can, fill: on ? C.main : own ? undefined : '#6b4a08', stroke: !own && can ? C.gold : undefined }); });
    if (page === 2) { p.text('IT HANGS ON YOUR ARM. TAKE IT WITH YOUR OTHER HAND', 450, 776, 28, C.text, 'center', 810); p.text('ON A COMPUTER PRESS G. TRIGGER OR CLICK: USE IT', 450, 820, 28, C.text, 'center', 810); }
    p.text(`WIN BE THE MONSTER: +${PAY.win}`, 450, 942, 26, C.dim, 'center', 800); p.text(`LAST IN THE OTHER MODES: +${PAY.coins} EVERY ${PAY.every} SECONDS`, 450, 980, 26, C.dim, 'center', 800);
  };
  const dye = new Panel(900, 330, .92); dye.mesh.position.copy(O).add(V(D - .09, .62, -1.25)); dye.mesh.rotation.y = -Math.PI / 2; inner.add(dye.mesh);
  dye.draw = () => { dye.text(`YOUR COLOUR: ${DYES[wallet.color] || DYES[0]}`, 450, 48, 38, C.text, 'center', 800); COLORS.forEach((c, i) => { const x = 48 + (i % 6) * 137, y = 86 + Math.floor(i / 6) * 112; dye.button('c' + i, '', x, y, 119, 98, () => { wallet.dye(i); sound.play('squelch', null, .4); update(); changed(); }, { fill: c || '#8b2be2', stroke: wallet.color === i ? C.text : '#050201' }); if (wallet.color === i) { dye.x.strokeStyle = C.text; dye.x.lineWidth = 9; hacked(dye.x, x, y, 119, 98, 3); dye.x.stroke(); } }); };
  const update = () => { dress(dummy, wallet.worn, asset); dummy.dye(wallet.color); }; update(); p.refresh(); dye.refresh();
  return { inner, panel: p, dye, dummy, at: O, /** Shows the page with that thing. */ turn(id) { page = PAGES.findIndex(q => q[1].some(i => ITEMS[i].id === id)); p.refresh(); }, front: V(X - D - 1.1, top + 1, Z), /** p: where the player's head is. */
    tick(dt, p) { const x = p.x - O.x, d = Math.hypot(x, p.z - O.z); inner.visible = d < 14 && (x < .2 - D || (x < D && Math.abs(p.z - O.z) < W)); /* you only see it through the door */ if (!inner.visible) return; for (const g of shown) g.rotation.y += dt * .6; if (dummy.cape) dummy.cape.tick(dt); } };
}
