// Be the monster: endless yellow rooms, 150 m from side to side, with a closed waiting room in the middle.
import * as T from '../vendor/three.module.js';
import { AREA, Solid, flat, portal, sign } from './areas.js';
import { Panel, C } from './panel.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const CELL = 3, N = 50, ROOF = 3, Y = AREA.monster, ROOM = { x0: 23, x1: 26, z0: 23, z1: 25 };
const mid = c => (c + .5 - N / 2) * CELL, cell = x => Math.floor(x / CELL + N / 2), inRoom = (x, z) => x >= ROOM.x0 && x <= ROOM.x1 && z >= ROOM.z0 && z <= ROOM.z1;

/** The same maze for everyone. ew[z*N+x]: wall on the +x side of that cell, ns: on its +z side. */
export function maze(seed = 11) {
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, ew = new Uint8Array(N * N), ns = new Uint8Array(N * N), at = (x, z) => z * N + x, dense = Array.from({ length: 49 }, () => .16 + rnd() * .42), up = Array.from({ length: N * N }, (_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, shut = [];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const d = dense[((z / 8) | 0) * 7 + ((x / 8) | 0)], me = inRoom(x, z);
    for (const [W, a, b] of [[ew, x + 1, z], [ns, x, z + 1]]) { const i = at(x, z); if (a >= N || b >= N) { W[i] = 1; continue; } const o = inRoom(a, b); if (me || o) { W[i] = me === o ? 0 : 1; continue; } if (rnd() < d) { W[i] = 1; shut.push([W, i, at(a, b), rnd()]); } else up[top(i)] = top(at(a, b)); }
  }
  for (const [W, i, j] of shut.sort((a, b) => a[3] - b[3])) if (top(i) !== top(j)) { W[i] = 0; up[top(i)] = top(j); } // every corner can be reached
  /** Is there a wall between two places? */
  const wall = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .1); let x = cell(ax), z = cell(az); for (let i = 1; i <= n; i++) { const X = cell(ax + (bx - ax) * i / n), Z = cell(az + (bz - az) * i / n); if (X !== x && ew[at(Math.min(x, X), z)]) return true; if (Z !== z && ns[at(X, Math.min(z, Z))]) return true; x = X; z = Z; } return false; };
  const spawns = []; for (let k = 0; k < 4000 && spawns.length < 24; k++) { const x = 1 + Math.floor(rnd() * (N - 2)), z = 1 + Math.floor(rnd() * (N - 2)); if (Math.hypot(x - 24.5, z - 24) < 5 || spawns.some(s => Math.hypot(s[0] - x, s[1] - z) < 6)) continue; spawns.push([x, z]); }
  return { ew, ns, wall, spawns, at };
}
const canvas = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const speck = (x, n, k, a, r = 2) => { for (let i = 0; i < k; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '60,45,10' : '255,240,170'},${Math.random() * a})`; x.fillRect(Math.random() * n, Math.random() * n, r, r); } };
const paper = () => canvas(512, (x, n) => { x.fillStyle = '#d2bd5e'; x.fillRect(0, 0, n, n); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#c8b150' : '#d8c56c'; x.fillRect(i * 64, 0, 64, n); x.strokeStyle = '#b39c3f'; x.lineWidth = 3; for (let y = -20; y < n; y += 42) { x.beginPath(); x.moveTo(i * 64 + 12, y + 20); x.lineTo(i * 64 + 32, y); x.lineTo(i * 64 + 52, y + 20); x.stroke(); } } speck(x, n, 5000, .09); const g = x.createLinearGradient(0, n * .72, 0, n); g.addColorStop(0, '#6a541000'); g.addColorStop(1, '#6a541088'); x.fillStyle = g; x.fillRect(0, n * .72, n, n); x.fillStyle = '#8c7634'; x.fillRect(0, n - 22, n, 22); x.fillStyle = '#5d4d1f'; x.fillRect(0, n - 24, n, 3); });
const carpet = () => canvas(256, (x, n) => { x.fillStyle = '#9a8544'; x.fillRect(0, 0, n, n); speck(x, n, 9000, .22); });
const ceiling = () => canvas(256, (x, n) => { x.fillStyle = '#cfc48e'; x.fillRect(0, 0, n, n); speck(x, n, 2500, .16); x.strokeStyle = '#8d8353'; x.lineWidth = 3; for (let i = 0; i < 4; i++) { x.strokeRect(i * 64, -4, 64, n + 8); x.strokeRect(-4, i * 64, n + 8, 64); } x.fillStyle = '#fffbe2'; x.fillRect(66, 66, 124, 60); });

/** A desk with an old computer that finds public lobbies. at: the floor behind it; it looks along +z turned by yaw. */
export function computer(parent, phys, net, at, yaw = 0, tip = '') {
  const q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), s = new Solid(), put = (x, y, z, h, k) => s.box(V(x, y, z).applyQuaternion(q).add(at), h, new T.Color(k), q);
  put(0, .5, .42, [.85, .03, .38], 0x7a5a38); for (const x of [-.75, .75]) put(x, .24, .42, [.04, .24, .34], 0x54402a); // desk
  put(0, .95, .26, [.52, .40, .15], 0xcfc7ae); put(0, .55, .28, [.2, .03, .14], 0xb9b196); put(0, .545, .62, [.3, .014, .1], 0xd9d2bb); for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) put(-.25 + i * .0455, .563, .555 + j * .043, [.018, .005, .016], 0xf2eee0); put(.42, .545, .62, [.03, .014, .045], 0xd9d2bb);
  phys.addBox(V(0, .27, .42).applyQuaternion(q).add(at), [.85, .27, .38], q); const m = s.mesh(flat()); m.castShadow = m.receiveShadow = true; parent.add(m);
  const pc = new Panel(900, 660, .9); pc.mesh.position.copy(at).add(V(0, .96, .425).applyQuaternion(q)); pc.mesh.quaternion.copy(q); parent.add(pc.mesh);
  pc.draw = p => {
    p.title('MONKE-NET 95', 54); const all = net.everyone(), busy = net.role === 'busy';
    if (net.role === 'solo' || busy) { p.button('public', busy ? 'CONNECTING…' : 'JOIN PUBLIC LOBBY', 70, 170, 760, 150, () => net.joinPublic(), { size: 50, disabled: busy, fill: C.main }); p.text('UP TO 20 PLAYERS. ANYONE CAN BE IN THERE AND TALK.', 450, 372, 30, C.text, 'center', 780); p.text("PLAYERS' DEVICES CONNECT TO EACH OTHER DIRECTLY,", 450, 424, 25, C.dim, 'center', 780); p.text('SO THEY CAN SEE YOUR INTERNET ADDRESS.', 450, 458, 25, C.dim, 'center', 780); }
    else { p.text(net.room ? `PUBLIC LOBBY ${net.room}` : `ROOM ${net.code}`, 450, 168, 46, C.text, 'center'); p.text(`${all.length}/${net.limit} PLAYERS`, 450, 216, 28, C.dim, 'center'); all.forEach((o, i) => p.text((o.host ? '★ ' : '') + o.name, 60 + (i % 4) * 200, 268 + Math.floor(i / 4) * 42, 24, C.text, 'left', 190)); p.button('leave', 'LEAVE', 300, 480, 300, 76, () => net.leave(), { size: 34 }); }
    p.text(net.message || tip, 450, 606, 28, net.bad ? C.bad : C.good, 'center', 800);
  }; pc.refresh();
  return pc;
}

/** net: for the computer. press(): the red button. */
export function buildBackrooms(scene, phys, net, press, plan = maze()) {
  const g = new T.Group(), half = N * CELL / 2; scene.add(g); const pos = [], uv = [], col = [], idx = [];
  const quad = (a, b, c, d, w, h, k) => { const o = pos.length / 3; for (const [p, u, v] of [[a, 0, 0], [b, w, 0], [c, w, h], [d, 0, h]]) { pos.push(p.x, p.y, p.z); uv.push(u, v); const s = k * (v ? 1 : .82); col.push(s, s, s); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const block = (x0, x1, z0, z1) => { const p = (x, y, z) => V(x, Y + y * ROOF, z), a = (x1 - x0) / 2, b = (z1 - z0) / 2; quad(p(x0, 0, z1), p(x1, 0, z1), p(x1, 1, z1), p(x0, 1, z1), a, 1, 1); quad(p(x1, 0, z0), p(x0, 0, z0), p(x0, 1, z0), p(x1, 1, z0), a, 1, .94); quad(p(x1, 0, z1), p(x1, 0, z0), p(x1, 1, z0), p(x1, 1, z1), b, 1, .84); quad(p(x0, 0, z0), p(x0, 0, z1), p(x0, 1, z1), p(x0, 1, z0), b, 1, .78); phys.addBox(V((x0 + x1) / 2, Y + ROOF / 2, (z0 + z1) / 2), [(x1 - x0) / 2, ROOF / 2, (z1 - z0) / 2]); };
  const e = .075, edge = i => (i - N / 2) * CELL; block(-half - e, -half + e, -half, half); block(-half, half, -half - e, -half + e);
  for (let l = 0; l < N; l++) for (const [W, along] of [[plan.ew, false], [plan.ns, true]]) for (let i = 0; i < N; i++) { const on = k => k < N && W[along ? plan.at(k, l) : plan.at(l, k)]; if (!on(i)) continue; const s = i; while (on(i + 1)) i++; const a = edge(s) - e, b = edge(i + 1) + e, c = edge(l + 1); if (along) block(a, b, c - e, c + e); else block(c - e, c + e, a, b); }
  { // pillars where it is wide open
    let k = 0; for (let z = 1; z < N; z++) for (let x = 1; x < N; x++) { const free = !plan.ew[plan.at(x - 1, z)] && !plan.ew[plan.at(x - 1, z - 1)] && !plan.ns[plan.at(x, z - 1)] && !plan.ns[plan.at(x - 1, z - 1)]; if (free && !inRoom(x, z) && !inRoom(x - 1, z - 1) && !inRoom(x - 1, z) && !inRoom(x, z - 1) && (x * 7 + z * 13 + k++) % 3) block(edge(x) - .22, edge(x) + .22, edge(z) - .22, edge(z) + .22); } }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(idx); g.add(new T.Mesh(geo, new T.MeshBasicMaterial({ map: paper(), vertexColors: true })));
  for (const [t, y, r] of [[carpet(), 0, -1], [ceiling(), ROOF, 1]]) { t.repeat.set(r < 0 ? N * 2 : N, r < 0 ? N * 2 : N); const m = new T.Mesh(new T.PlaneGeometry(half * 2, half * 2).rotateX(r * Math.PI / 2), new T.MeshBasicMaterial({ map: t })); m.position.y = Y + y; g.add(m); phys.addBox(V(0, Y + y + r * .5, 0), [half, .5, half]); }
  g.add(new T.HemisphereLight(0xfff6d2, 0x8f7c3f, 3.4)); const sun = new T.DirectionalLight(0xfff4c8, .9); sun.position.set(1, Y + 9, 2); sun.target.position.set(0, Y, 0); g.add(sun, sun.target);

  // the waiting room: a computer, a red button and the way out
  const O = V((mid(ROOM.x0) + mid(ROOM.x1)) / 2, Y, mid(24)), zN = O.z - 4.5 + e, s = new Solid(), c = x => new T.Color(x), put = (x, y, z, h, k) => s.box(O.clone().add(V(x, y, z)), h, c(k)), back = zN - O.z;
  put(1.5, .3, back + .55, [.24, .3, .24], 0x3a3a40); put(1.5, .61, back + .55, [.28, .02, .28], 0xe0b020); phys.addBox(O.clone().add(V(1.5, .315, back + .55)), [.28, .315, .28]); g.add(s.mesh(flat()));
  const pc = computer(g, phys, net, O.clone().add(V(-1.7, 0, back)), 0, 'PRESS THE RED BUTTON TO START A ROUND');
  const btn = { g: new T.Group(), r: .15, down: 0, was: false }; btn.g.position.copy(O).add(V(1.5, .62, back + .55)); const rim = new T.Mesh(new T.CylinderGeometry(.19, .21, .05, 28), new T.MeshLambertMaterial({ color: 0x26262a })); rim.position.y = .02; btn.top = new T.Mesh(new T.CylinderGeometry(.15, .156, .08, 28), new T.MeshPhongMaterial({ color: 0xe02420, emissive: 0x500806, shininess: 60 })); btn.top.position.y = .065; btn.g.add(rim, btn.top); g.add(btn.g); btn.p = btn.g.position.clone().add(V(0, .1, 0)); btn.fire = press;
  const lab = sign('START ROUND', '', C.blood, 1.2); lab.position.copy(O).add(V(1.5, 1.35, back + .03)); g.add(lab); const big = sign('BE THE MONSTER', 'ONE HUNTS. THE REST HIDE.', C.gold, 2.6); big.position.copy(O).add(V(0, 2.3, back + .03)); g.add(big);
  const gate = portal(g, 'hub', O.clone().add(V(0, 0, 3.6)), O);
  const cellAt = i => { const [x, z] = plan.spawns[i % plan.spawns.length]; return V(mid(x), Y + 1, mid(z)); };
  return { g, pc, btn, gate, plan, floor: Y, bg: 0x9d8c49, fog: .042, spots: plan.spawns.map((_, i) => cellAt(i)), room: p => inRoom(cell(p.x), cell(p.z)), spawn: i => (i >= 1000 ? { p: cellAt(i - 1000), yaw: i } : { p: O.clone().add(V((Math.random() - .5) * 2.4, 1, 1.2 + Math.random() * .8)), yaw: 0 }) };
}
