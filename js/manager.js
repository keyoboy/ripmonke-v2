// The COMMUNITY MANAGER MENU. Moderators give it to a player on their website, like the OP menu. Green, with its own letters, after a picture.
// On the left what there is, on the right what belongs to it.
import * as T from '../vendor/three.module.js';
import { Panel } from './panel.js';
import { words, CURL } from './theme.js';
export const G = { bg: '#007538', line: '#00ff84', edge: '#00a848', text: '#00ff84', dark: '#00552a', deep: '#003f1f', pale: '#c9ffe2', bad: '#ffd34d' };
/** How long a ban can last: what the button says, and the days. 0: until a moderator lifts it. */
export const TERMS = [['1 DAY', 1], ['1 WEEK', 7], ['5 WEEKS', 35], ['1 MONTH', 30], ['2 MONTHS', 60], ['3 MONTHS', 90], ['5 MONTHS', 150], ['PERMANENT', 0]];
export const LONG = 80; // letters in an announcement
const PAGES = [['kick', 'KICK'], ['ban', 'BAN'], ['announce', 'ANNOUNCE'], ['entities', 'ENTITIES']], KEYS = ['1234567890', 'QWERTYUIOP', "ASDFGHJKL'", 'ZXCVBNM.!?'], X = 500, W = 742;
const write = (c, s, x, y, size, col, o = {}) => words(c, s, x, y, size, col, { face: CURL, weight: 400, ...o });
const round = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
/** Breaks a text into lines of at most n letters. A longer word is cut. */
export function lines(s, n) { const L = ['']; for (let w of s.split(' ')) { while (w.length > n) { if (L[L.length - 1]) L.push(''); L[L.length - 1] = w.slice(0, n); w = w.slice(n); L.push(''); } const l = L[L.length - 1]; if (!l) L[L.length - 1] = w; else if (l.length + 1 + w.length <= n) L[L.length - 1] = l + ' ' + w; else L.push(w); } return L.filter((l, i) => l || !i); }

class Green extends Panel {
  refresh() { this.old = false; this.spots = []; const c = this.x; c.clearRect(0, 0, this.w, this.h); round(c, 0, 0, this.w, this.h, 14); c.fillStyle = G.line; c.fill(); c.fillStyle = G.bg; c.fillRect(18, 18, this.w - 36, this.h - 36); this.draw(this); this.tex.needsUpdate = true; }
  text(s, x, y, size, col = G.text, align = 'left', max) { write(this.x, s, x, y, size, col, { align, max }); }
  button(id, label, x, y, w, h, fn, o = {}) {
    const c = this.x, hot = this.hot === id && !o.disabled, on = o.on || o.fill; round(c, x, y, w, h, 10); c.fillStyle = on ? G.line : hot ? '#00944a' : G.dark; if (!o.bare || hot || on) c.fill(); if (!o.bare) { c.lineWidth = 4; c.strokeStyle = o.disabled ? '#006b34' : hot ? G.pale : G.line; c.stroke(); }
    if (label) this.text(label, o.align === 'left' ? x + 16 : x + w / 2, y + h / 2, o.size || 34, o.disabled ? '#009a4f' : on ? G.deep : hot ? G.pale : G.text, o.align || 'center', w - 20); if (!o.disabled) this.spots.push({ id, x, y, w, h, fn });
  }
}
/**
 * admin: { ban(player, days) -> '' or why not, say(text, to: player id or -1) -> '' or why not, entity(on) -> '' or why not, suit(): 3 when you are HELLO HELLO, mine(): you made yourself him, vr(), alone(): there is no other menu, playing(), leave() }
 */
export function managerMenu(net, admin) {
  const p = new Green(1280, 760, .5), face = typeof Image === 'undefined' ? null : Object.assign(new Image(), { src: 'assets/hello-portrait.webp' }); let page = '', target = null, to = -1, term = null, text = '', note = '', sour = false, sure = '', busy = false, asked = null, out = null;
  if (face) face.onload = () => p.later(); const tell = (s, bad = false) => { note = s; sour = bad; if (p.mesh.visible) p.refresh(); };
  const go = q => () => { page = page === q ? '' : q; note = sure = ''; term = null; }, others = () => { const L = net.others(); if (!L.some(o => o.id === out)) out = null; return L.filter(o => o.id !== out).sort((a, b) => (a.id === 0) - (b.id === 0)); }; // whoever runs the room comes last
  /** Everybody else, to tap on. */
  const who = () => {
    const L = others(); if (!L.some(o => o.id === target)) { target = null; sure = ''; } if (!L.length) p.text('NOBODY ELSE IS HERE', X + W / 2, 270, 36, G.pale, 'center', W); else p.text('WHO?', X, 166, 30, G.pale);
    const rows = Math.ceil(L.length / 3), h = Math.min(66, Math.floor(252 / Math.max(1, rows)) - 8); L.forEach((o, i) => p.button('pl' + o.id, o.name, X + i % 3 * 250, 192 + Math.floor(i / 3) * (h + 8), 242, h, () => { target = o.id; note = sure = ''; }, { on: o.id === target, size: Math.min(28, h * .6) })); return L.find(o => o.id === target);
  };
  const word = y => { if (note) p.text(note, X + W / 2, y, 28, sour ? G.bad : G.pale, 'center', W); };
  const gone = (name, what) => { target = null; sure = ''; tell(`${name} ${what}`); };
  const draw = {
    kick() {
      const o = who(), boss = o?.id === 0 && net.role === 'client'; if (o && !note) p.text(boss ? 'THE HOST. THE ROOM CLOSES FOR EVERYBODY' : 'THEY CAN JOIN AGAIN', X + W / 2, 560, 28, G.pale, 'center', W); word(560);
      p.button('go', boss && sure ? 'PRESS AGAIN TO CLOSE THE ROOM' : o ? `KICK ${o.name}` : 'KICK', X, 604, W, 96, () => {
        if (boss && !sure) { sure = 'kick'; note = ''; p.wait = .8; return; } sure = ''; if (net.role !== 'client') { if (net.kick(o.id, '', 0)) gone(o.name, 'KICKED'); return; }
        if (!net.ask(o.id, '', 0)) return; const a = asked = { name: o.name, id: o.id }; note = 'ASKING THE HOST…'; sour = false; setTimeout(() => { if (asked === a) p.answer({ why: 'silent' }); }, 5000);
      }, { disabled: !o || !!asked, size: 42 });
    },
    ban() {
      const o = who(); TERMS.forEach(([l, d], i) => p.button('d' + d, l, X + i % 4 * 187, 456 + Math.floor(i / 4) * 64, 181, 56, () => { term = d; note = sure = ''; }, { on: term === d, size: 26 })); word(590); const key = `${target} ${term}`, name = o?.name, long = TERMS.find(t => t[1] === term)?.[0];
      p.button('go', !o ? 'PICK A PLAYER' : term === null ? 'PICK HOW LONG' : sure === key ? `PRESS AGAIN TO BAN ${name}` : `BAN ${name}: ${long}`, X, 616, W, 88, async () => {
        if (sure !== key) { sure = key; note = ''; p.wait = .6; return; } sure = ''; busy = true; note = 'ASKING THE SERVER…'; sour = false; const why = await admin.ban(o, term); busy = false; if (why) tell(why, true); else gone(name, term ? `IS BANNED FOR ${long}` : 'IS BANNED FOR GOOD');
      }, { disabled: !o || term === null || busy, size: 38 });
    },
    announce() {
      const L = [{ id: -1, name: 'EVERYBODY' }, ...net.others()], n = Math.max(0, L.findIndex(o => o.id === to)), step = d => () => { to = L[(n + d + L.length) % L.length].id; note = ''; }, c = p.x; to = L[n].id;
      p.text('TO', X, 172, 30, G.pale); p.button('prev', '‹', X + 60, 142, 70, 60, step(-1), { disabled: L.length < 2, size: 44 }); p.text(L[n].name, X + 60 + 341, 172, 34, G.text, 'center', 500); p.button('next', '›', X + W - 70, 142, 70, 60, step(1), { disabled: L.length < 2, size: 44 });
      round(c, X, 216, W, 100, 10); c.fillStyle = G.deep; c.fill(); c.lineWidth = 4; c.strokeStyle = G.line; c.stroke(); const T = lines(text, 36); T[T.length - 1] += text.endsWith(' ') ? ' |' : '|'; if (text) T.slice(-2).forEach((l, i, a) => p.text(l, X + 18, a.length > 1 ? 244 + i * 44 : 266, 31, G.pale, 'left', W - 36)); else p.text(admin.vr() ? 'TYPE YOUR MESSAGE' : 'TYPE WITH YOUR KEYBOARD. ENTER SENDS', X + 18, 266, 29, '#00b860', 'left', W - 36);
      if (note) word(339); else p.text(`${text.length} / ${LONG}`, X + W, 339, 22, G.pale, 'right'); KEYS.forEach((r, j) => [...r].forEach((k, i) => p.button('k' + k, k, X + i * 74.4, 362 + j * 68, 68, 61, () => p.type(k), { size: 32 })));
      p.button('kdel', 'DELETE', X, 634, 180, 70, () => p.type('<'), { size: 28 }); p.button('kspc', 'SPACE', X + 188, 634, 250, 70, () => p.type(' '), { size: 28 }); p.button('send', 'SEND', X + 446, 634, W - 446, 70, () => p.type('\n'), { size: 36, fill: true, disabled: !text.trim() });
    },
    entities() {
      const him = admin.suit() === 3, mine = admin.mine(); if (face?.complete && face.naturalWidth) p.x.drawImage(face, X + 20, 176, 264, 336); p.text('HELLO HELLO', X + 524, 220, 44, G.text, 'center', 430);
      ['HIS MUSIC NEVER STOPS.', 'WHOEVER YOU TOUCH:', 'THEIR GAME FREEZES,', 'WHISPERS AND CRASHES.', 'NOTHING CAN HURT YOU.'].forEach((l, i) => p.text(l, X + 524, 290 + i * 44, 27, G.pale, 'center', 420)); if (him && !mine && !note) p.text('A MODERATOR TURNED YOU INTO HIM', X + W / 2, 556, 28, G.pale, 'center', W); word(556);
      p.button('go', him ? 'CHANGE BACK' : 'BECOME HELLO HELLO', X, 604, W, 96, async () => { busy = true; note = 'ONE MOMENT…'; sour = false; const why = await admin.entity(!him); busy = false; tell(why, !!why); }, { disabled: busy || him && !mine, size: 42, on: him && mine });
    },
  };
  /** One letter, < to delete, a line break to send. */
  p.type = k => { if (k === '<') text = text.slice(0, -1); else if (k !== '\n') { if (text.length < LONG && (k !== ' ' || text && !text.endsWith(' '))) text += k; } else if (text.trim()) { const why = admin.say(text.trim(), to); if (!why) text = ''; tell(why || 'SENT', !!why); return; } note = ''; if (p.mesh.visible) p.refresh(); };
  /** A key of a real keyboard. Says whether it was for the message. */
  p.key = k => { if (page !== 'announce' || !p.mesh.visible) return false; const u = k.length === 1 ? k.toUpperCase() : ''; if (k === 'Enter') p.type('\n'); else if (k === 'Backspace') p.type('<'); else if (k === ' ' || u && KEYS.some(r => r.includes(u)) || u === '-') p.type(u || ' '); else if (!u) return false; return true; };
  /** What the host says to a kick, see oust() in net.js. */
  p.answer = m => { const a = asked; if (!a) return; asked = null; if (m.why) tell({ mod: `${a.name} CAN'T BE KICKED BY YOU`, gone: `${a.name} IS GONE ALREADY`, silent: 'THE HOST DID NOT ANSWER', no: 'THE ROOM COULD NOT CONFIRM YOU' }[m.why] || 'THAT DID NOT WORK', true); else { out = a.id; gone(a.name, 'KICKED'); } };
  p.draw = () => {
    const c = p.x; write(c, 'COMMUNITY MANAGER MENU', 596, 78, 66, G.text, { max: 1060, edge: G.edge, thick: 7 }); p.button('close', '×', 1176, 40, 68, 68, () => { p.mesh.visible = false; }, { size: 54 });
    PAGES.forEach(([k, l], i) => { const y = 140 + i * 142, on = page === k; p.button(k, '', 36, y, 436, 112, go(k), { bare: true }); if (on) { round(c, 36, y, 436, 112, 10); c.fillStyle = G.dark; c.fill(); c.fillStyle = G.line; c.fillRect(36, y + 18, 8, 76); } write(c, l, 60, y + 56, 68, p.hot === k ? G.pale : G.text, { align: 'left', max: 400, edge: G.edge, thick: 7 }); });
    if (page) draw[page](); else if (admin.alone() && admin.playing()) p.button('leave', 'LEAVE ROUND', X + W - 320, 620, 320, 84, admin.leave, { size: 36 });
  }; return p;
}

/** An announcement at the top of your screen. Above everything, and gone by itself. */
export class Banner {
  constructor(scene) {
    const c = this.canvas = document.createElement('canvas'); c.width = 1400; c.height = 330; this.tex = new T.CanvasTexture(c); this.tex.colorSpace = T.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new T.Mesh(new T.PlaneGeometry(1.05, 1.05 * 330 / 1400), new T.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.mesh.renderOrder = 51; this.mesh.visible = false; this.mesh.raycast = () => {}; scene.add(this.mesh); this.t = 0; this.said = '';
  }
  show(text, name) {
    this.said = text; this.t = 6 + text.length / 12; const x = this.canvas.getContext('2d'), L = lines(text, 30).slice(0, 4), many = L.length > 2, size = many ? 52 : 76, step = size * 1.14, h = 96 + L.length * step + 24; x.clearRect(0, 0, 1400, 330); round(x, 0, 0, 1400, h, 18); x.fillStyle = G.line; x.fill(); x.fillStyle = G.bg; x.fillRect(14, 14, 1372, h - 28);
    write(x, `ANNOUNCEMENT FROM ${name}`, 700, 52, 34, G.pale, { max: 1300 }); L.forEach((l, i) => write(x, l, 700, 92 + step * (i + .5), size, G.text, { max: 1320, edge: G.edge, thick: 6 })); this.tex.needsUpdate = true;
  }
  /** head: where you look. turn(v): v from where you face, without looking up or down. camera: only on a computer, where the top of the screen is a fixed place. ok: may it be seen now? */
  tick(dt, head, turn, camera, ok) {
    const m = this.mesh; m.visible = this.t > 0 && ok; if (this.t <= 0) return; this.t -= dt; m.material.opacity = Math.min(1, Math.max(0, this.t) * 2);
    if (camera) { const top = Math.tan(camera.fov * Math.PI / 360) * .9, s = Math.min(1, top * camera.aspect * 2 * .94 / 1.05); m.scale.setScalar(s); m.position.set(0, top * .97 - .124 * s, -.9).applyQuaternion(head.q).add(head.p); m.quaternion.copy(head.q); }
    else { m.scale.setScalar(.8); m.position.copy(head.p).add(turn(new T.Vector3(0, .34, -.95))); m.lookAt(head.p); }
  }
}
