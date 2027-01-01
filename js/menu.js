// COOLSKI MENU (hand) and the lobby board (host / join / name).
import { Panel, keys, C } from './panel.js';
import { lurker, hole } from './theme.js';
import { CODE_LEN } from './net.js';
import { DYES } from './shop.js';
import { COLORS, SHAPES } from './ape.js';
import { NAMES, SPOTS } from './areas.js';
import { GIFT, goodGift } from './wallet.js';
import { CLIPS } from './soundboard.js';
import { eaglePicture } from './eaglepic.js';
import { RANKS } from './badge.js';
import { pads } from './pads.js';
const LOOKS = ['AMETHYST', 'THE MONSTER FROM BE THE MONSTER', 'METAL ARM AND CLAWS. IT SPARKS WHEN IT BREAKS'];
const OTHER = [['plat', 'PLATFORMS', 'platforms', 'SQUEEZE GRIP IN MID-AIR'], ['fly', 'FLY', 'fly', 'HOVER IN THE AIR. LEFT STICK FLIES, TRIGGER UP, GRIP DOWN'], ['speed', 'SPEED BOOST', 'speed', 'RUN, JUMP AND FLY FASTER'], ['arms', 'LONG ARMS', 'longArms', 'REACH TWICE AS FAR'], ['punch', 'SUPER PUNCH', 'superPunch', 'SEND EVERYTHING FLYING'], ['smash', 'HEAD SMASH FIST', 'headSmash', 'BURST HEADS, TORSOS, ARMS AND HANDS'], ['bar', 'MOD CENSOR BAR', 'bar', 'OTHERS AND YOUR CAMERA SEE IT OVER YOUR EYES'],
  ['light', 'EFFORTLESS PICK UP', 'effortless', 'NOTHING WEIGHS ANYTHING IN YOUR HANDS'], ['take', 'PICK UP PLAYERS', 'takePlayers', 'SQUEEZE GRIP ON A PLAYER. LET GO TO THROW THEM']]; // id, label, what it switches in the state, what it does
const portraits = ['amethyst', 'fleshy', 'robot'].map(name =>
  typeof Image === 'undefined' ? null : Object.assign(new Image(), { src: 'assets/' + name + '-portrait.webp' }));
const PLACES = ['forest', 'hub', 'acid', 'blackout', 'hex', 'monster', 'parkour', 'caves', 'lab', 'abyss', 'saucer', 'rift', 'lounge', 'school'].map(k => [k, NAMES[k]]);

/** admin: { area(), touring(), where(player id) -> which place that player is in, visit(place), send(player id or -1 for everybody, place) -> what happened, shape() and become(shape): see SHAPES in ape.js, spawn(colour or -1), clear(), still(), setStill(on), purse(), coins(player id, {n} or {inf}) -> what happened, play(which sound, or -1 for silence), playing() -> { i: which one, k: how far, 0 to 1 } or null, arm(hand): gives that hand a gun or takes it away } */
export function coolskiMenu(state, net, round, admin) {
  const p = new Panel(760, 980, .40); let page = 'home', target = null /* whom to kick */, whom = null /* whom to move or give coins to: null is always you, -1 everybody */, room = '', called = '', reason = '', days = 1, pick = false, listing = false, typing = false, note = '', sour = '' /* a note that is bad news */, amount = '', sure = false /* you pressed once to kick the host */, out = null /* who was just thrown out, and is still on the list for a moment */, asked = null /* whom the host is throwing out for you */;
  const go = q => () => { page = q; called = ''; typing = pick = listing = sure = false; note = ''; };
  const back = () => p.button('back', '‹ BACK', 50, 868, 240, 74, go('home'), { size: 32, col: C.blood });
  const place = o => (o.id === -1 ? '' : NAMES[admin.where(o.id ?? net.me)] || '');
  /** A way to choose a player, for every page that needs one: arrows for the next one, and the name opens a list of all. now: who it is, an id of L. */
  const chooser = (y, L, now, set) => {
    const n = L.findIndex(o => o.id === now), who = L[n], few = L.length < 2, c = p.x, step = d => () => { set(L[(n + d + L.length) % L.length].id); note = ''; };
    [['prev', 50, -1], ['next', 620, 1]].forEach(([id, x, d]) => { p.button(id, '', x, y, 90, 88, step(d), { disabled: few }); c.fillStyle = few ? '#75594c' : p.hot === id ? '#fff' : C.text; c.beginPath(); c.moveTo(x + 45 + d * 17, y + 44); c.lineTo(x + 45 - d * 13, y + 22); c.lineTo(x + 45 - d * 13, y + 66); c.fill(); });
    p.button('who', '', 152, y, 456, 88, () => { listing = true; }, { disabled: !L.length || few && now === null }); p.text(who ? who.name : 'NOBODY HERE YET', 380, y + (who ? 33 : 44), 33, who ? C.text : '#75594c', 'center', 420); if (who) p.text(few && now === null ? 'NOBODY ELSE IS HERE' : [place(who), 'TAP FOR THE LIST'].filter(Boolean).join('  •  '), 380, y + 68, 19, C.dim, 'center', 420);
  };
  /** Everybody there is, one button each. */
  const lineup = (L, now, set) => {
    p.text('TAP A PLAYER', 380, 150, 28, C.dim, 'center', 660); const two = L.length > 8, rows = two ? Math.ceil(L.length / 2) : L.length, h = Math.min(80, Math.floor(676 / rows) - 8), w = two ? 324 : 660;
    L.forEach((o, i) => { const x = 50 + (two && i >= rows ? 336 : 0), y = 178 + i % rows * (h + 8), at = place(o), on = o.id === now; p.button('pl' + (o.id ?? 'me'), '', x, y, w, h, () => { set(o.id); listing = false; note = ''; }, { stroke: on ? C.good : undefined }); p.text(o.name + (on ? ' ✓' : ''), x + 22, y + h * (at ? .36 : .5), Math.min(33, h * .46), on ? C.good : C.text, 'left', w - 44); if (at) p.text(at, x + 22, y + h * .77, Math.min(20, h * .32), C.dim, 'left', w - 44); });
    p.button('back', '‹ BACK', 50, 868, 240, 74, () => { listing = false; }, { size: 32, col: C.blood });
  };
  /** You and the others. The choice falls back to you when that player is gone, and says so. */
  const people = all => {
    const o = net.others(), L = [{ id: null, name: `${net.name} (YOU)` }, ...o, ...(all && o.length ? [{ id: -1, name: 'EVERYBODY' }] : [])]; if (room !== net.code) { room = net.code; whom = null; } if (whom === -1 && !all) whom = null;
    const who = L.find(x => x.id === whom); if (who) called = who.name; else { whom = null; note = `${called} IS GONE. IT IS YOU AGAIN`; p.wait = .8; } return L;
  };
  const act = kind => {
    if (!net.others().some(o => o.id === out)) out = null; const list = net.others().filter(o => o.id !== out).sort((a, b) => (a.id === 0) - (b.id === 0)); /* whoever runs the room comes last */ if (target !== 0) sure = false; if (!list.some(o => o.id === target)) { if (target !== null && called) { note = `${called} IS GONE. CHECK WHO IT IS NOW`; p.wait = .8; } target = list[0]?.id ?? null; } const who = list.find(o => o.id === target); called = who?.name || ''; if (listing && who) return lineup(list, target, id => { target = id; });
    if (typing) { p.text('REASON', 50, 158, 28, C.dim); p.field(50, 186, 660, 84, C.blood); p.text((reason || '') + '|', 74, 230, 32, C.text, 'left', 610); keys(p, 330, k => { if (k === '\n') typing = false; else if (k === '<') reason = reason.slice(0, -1); else if (reason.length < 40) reason += k; }); return; }
    p.text('TARGET PLAYER', 50, 156, 28, C.dim); chooser(182, list, target, id => { target = id; });
    p.text('REASON', 50, 316, 28, C.dim); p.button('reason', reason || 'TAP TO TYPE', 50, 342, 660, 88, () => { typing = true; }, { align: 'left', size: 32, col: reason ? C.text : C.dim });
    let y = 478; if (kind === 'ban') { p.text('BAN LENGTH', 50, y, 28, C.dim); p.button('days', `${days} DAY${days > 1 ? 'S' : ''}  ${pick ? '▴' : '▾'}`, 50, y + 26, 660, 80, () => { pick = !pick; }, { size: 34 }); y += 126; if (pick) for (let d = 1; d <= 5; d++) p.button('d' + d, String(d), 50 + (d - 1) * 134, y, 124, 80, () => { days = d; pick = false; }, { fill: d === days ? C.pick : undefined }); }
    if (!pick) { const ban = kind === 'ban', guest = net.role === 'client', boss = guest && who?.id === 0, can = who && !asked && (net.role === 'host' || guest && !(boss && ban)); p.button('go', ban ? 'CONFIRM BAN' : boss && sure ? 'PRESS AGAIN TO CLOSE THE ROOM' : 'CONFIRM KICK', 50, 716, 660, 104, () => { const name = who.name; if (boss && !sure) { sure = true; note = ''; p.wait = .8; return; } sure = false; if (guest) { if (!net.ask(who.id, reason.trim(), ban ? days : 0)) return; const a = asked = { name, id: who.id }; note = 'ASKING THE HOST…'; setTimeout(() => { if (asked === a) p.answer({ why: 'silent' }); }, 5000); } else if (net.kick(who.id, reason.trim(), kind === 'ban' ? days : 0)) { note = `${name} ${kind === 'ban' ? `BANNED FOR ${days}D` : 'KICKED'}`; reason = ''; target = null; called = ''; } }, { size: 42, fill: C.kill, disabled: !can }); p.text(note || (boss ? (ban ? 'THE HOST CAN ONLY BE KICKED' : 'THE HOST. THE ROOM CLOSES FOR EVERYBODY') : net.role === 'solo' ? 'HOST A ROOM FIRST' : ''), 380, 676, 26, note ? (note === sour ? C.blood : C.good) : C.dim, 'center', 660); }
  };
  /** What the host says to a kick or ban you asked for: { days, why }, see oust() in net.js. */
  p.answer = m => { const a = asked; if (!a) return; asked = null; if (m.why) { note = sour = { mod: `${a.name} IS A MODERATOR TOO`, host: 'THE HOST CAN ONLY BE KICKED', gone: `${a.name} IS GONE ALREADY`, silent: 'THE HOST DID NOT ANSWER', no: 'THE ROOM COULD NOT CONFIRM YOU' }[m.why] || 'THAT DID NOT WORK'; } else { note = `${a.name} ${m.days ? `BANNED FOR ${m.days}D` : 'KICKED'}`; reason = ''; target = null; called = ''; out = a.id; } if (p.mesh.visible) p.refresh(); };
  const coins = () => {
    const list = people(false), id = whom ?? net.me, give = g => () => { note = admin.coins(id, g); }; if (listing) return lineup(list, whom, x => { whom = x; });
    if (typing) { p.text(`HOW MANY COINS? UP TO ${GIFT.toLocaleString('en-US')}`, 50, 158, 28, C.dim, 'left', 660); p.field(50, 186, 660, 100, C.blood); p.text((amount || '') + '|', 380, 238, 54, C.text, 'center', 610); keys(p, 330, k => { if (k === '\n') { typing = false; if (goodGift(+amount)) note = admin.coins(id, { n: +amount }); amount = ''; } else if (k === '<') amount = amount.slice(0, -1); else amount = String(Math.min(GIFT, +(amount + k))); }, { rows: ['12345', '67890'], h: 110, noSpace: true, done: 'GIVE' }); return; }
    p.text('PLAYER', 50, 150, 28, C.dim); chooser(174, list, whom, x => { whom = x; });
    p.text(whom === null ? `YOU HAVE ${admin.purse()} COINS` : 'GIVE COINS', 50, 306, 28, C.dim); [100, 1000, 10000].forEach((c, i) => p.button('n' + c, '+' + c.toLocaleString('en-US'), 50 + i * 224, 336, 212, 96, give({ n: c }), { size: 34, col: C.gold })); p.button('type', 'TYPE AN AMOUNT', 50, 448, 660, 88, () => { typing = true; amount = ''; }, { size: 34 });
    p.text('INFINITE COINS', 50, 582, 28, C.dim); p.button('inf', 'GIVE', 50, 610, 324, 96, give({ inf: true }), { size: 38, col: C.gold }); p.button('noinf', 'TAKE AWAY', 386, 610, 324, 96, give({ inf: false }), { size: 38 }); p.text(note, 380, 770, 28, C.good, 'center', 660);
  };
  const apes = () => {
    p.text('TAP A COLOUR TO SPAWN AN APE WHERE YOU ARE', 380, 150, 27, C.dim, 'center', 660);
    COLORS.forEach((c, i) => p.button('c' + i, DYES[i], 50 + (i % 4) * 168, 184 + Math.floor(i / 4) * 116, 156, 104, () => admin.spawn(i), { fill: c || '#8b2be2', col: [3, 6, 9].includes(i) ? '#111' : '#fff', stroke: '#0008', size: 25 }));
    p.button('any', 'RANDOM', 50 + 3 * 168, 184 + 2 * 116, 156, 104, () => admin.spawn(-1), { size: 25 });
    p.toggle('ai', 'APE AI', 556, !admin.still(), () => admin.setStill(!admin.still())); p.text(admin.still() ? 'APES STAND STILL. YOU CAN STILL HIT AND RIP THEM.' : 'APES WALK, WAVE AND RUN AWAY.', 380, 676, 24, C.dim, 'center', 660);
    p.button('clear', 'CLEAR ALL APES', 50, 712, 660, 88, admin.clear, { size: 34, fill: C.kill }); p.text('IT WORKS IN EVERY MAP. UP TO 8 AT ONCE.', 380, 832, 24, C.dim, 'center', 660);
  };
  const models = () => {
    SHAPES.slice(0, 3).forEach((s, i) => { const y = 148 + i * 222, on = admin.shape() === i; p.button('model' + i, '', 50, y, 660, 208, () => admin.become(i), { stroke: on ? C.good : undefined }); hole(p.x, 60, y + 10, 220, 188, on ? C.good : C.line); const portrait = portraits[i]; if (portrait?.naturalWidth) p.x.drawImage(portrait, 0, 6, 220, 188, 60, y + 10, 220, 188); p.text(s + (on ? ' ✓' : ''), 306, y + 84, 58, on ? C.good : C.text, 'left', 390); p.text(LOOKS[i], 306, y + 142, 23, C.dim, 'left', 390); });
    p.text('EVERYBODY SEES IT. IT STAYS WHEN YOU HEAL.', 320, 906, 23, C.dim, 'left', 390);
  };
  const sounds = () => {
    p.text('EVERYBODY ON THIS MAP HEARS IT, COMING FROM YOU', 380, 152, 26, C.dim, 'center', 660); const on = admin.playing(), n = CLIPS.length, rows = Math.ceil(n / 2), h = Math.min(152, Math.floor(652 / rows) - 12);
    CLIPS.forEach((s, i) => {
      const x = 50 + i % 2 * 336, W = i === n - 1 && n % 2 ? 660 : 324, y = 186 + (i >> 1) * (h + 12), now = on?.i === i, c = p.x, w = W - 116, m = y + h * .76; p.button('clip' + i, '', x, y, W, h, () => admin.play(i), { stroke: now ? C.good : undefined }); p.text(s.name, x + 24, y + h * .35, 32, now ? C.good : C.text, 'left', W - 48);
      hole(c, x + 24, m - h * .08, w, h * .16, now ? C.good : C.line); if (now) { c.fillStyle = C.good; c.fillRect(x + 28, m - h * .08 + 4, Math.max(2, (w - 8) * on.k), h * .16 - 8); } p.text(`${Math.round(s.secs)} S`, x + W - 22, m, 25, C.dim, 'right');
    });
    p.button('hush', 'STOP', 316, 868, 394, 74, () => admin.play(-1), { size: 40, fill: C.kill, disabled: !on });
  };
  const spawns = () => {
    p.text('DESERT EAGLE', 380, 158, 46, C.text, 'center', 660); hole(p.x, 50, 194, 660, 300, C.line); eaglePicture(p.x, 380, 344, 1.42);
    [['gunL', 'LEFT HAND'], ['gunR', 'RIGHT HAND']].forEach(([k, l], i) => { const x = 50 + i * 336, on = state[k]; p.text(l, x + 162, 530, 27, C.dim, 'center'); p.button(k, on ? 'PUT AWAY' : 'SPAWN', x, 552, 324, 112, () => admin.arm(i), { size: 44, fill: on ? C.kill : undefined, stroke: on ? C.good : undefined }); });
    p.text('PULL THE TRIGGER TO SHOOT. BULLETS GO RIGHT THROUGH APES.', 380, 706, 24, C.dim, 'center', 660); p.text('A HEADSHOT KILLS. 3 HOLES TAKE A LIMB OR HEAD OFF.', 380, 742, 24, C.dim, 'center', 660); p.text('TO HIT PLAYERS, SWITCH ON HURT PLAYERS IN BECOME MONSTER.', 380, 778, 24, C.dim, 'center', 660);
  };
  const ranks = () => {
    p.text('WHICH BADGE DO YOU WEAR?', 380, 152, 30, C.dim, 'center', 660); const now = admin.rank();
    RANKS.forEach(([l, col], i) => { const y = 184 + i * 156, c = p.x; p.button('rank' + i, '', 50, y, 660, 142, () => { admin.wearRank(i + 1); page = 'home'; }, { stroke: now === i + 1 ? C.good : undefined }); c.fillStyle = '#050507'; c.fillRect(78, y + 24, 604, 94); c.strokeStyle = col; c.lineWidth = 8; c.strokeRect(82, y + 28, 596, 86); p.text(l, 380, y + 73, 48, col, 'center', 560); });
    p.text('EVERY BADGE OPENS THE WHOLE MENU.', 380, 834, 25, C.dim, 'center', 660); p.text(now ? '' : 'YOU CAN CHANGE IT LATER.', 380, 872, 25, C.dim, 'center', 660);
  };
  const flip = k => () => { state[k] = !state[k]; };
  const swap = (k, o) => () => { state[k] = !state[k]; if (state[k]) state[o] = false; };
  const teleport = () => {
    const list = people(true), mine = whom === null; if (listing) return lineup(list, whom, x => { whom = x; });
    p.text('WHO', 50, 148, 28, C.dim); chooser(170, list, whom, x => { whom = x; });
    p.text('WHERE', 50, 286, 28, C.dim); PLACES.forEach(([k, l], i) => { const here = mine && admin.area() === k && !SPOTS[k], last = i === PLACES.length - 1 && PLACES.length % 2; p.button('to' + k, here ? l + ' ✓' : l, 50 + (i % 2) * 336, 306 + (i >> 1) * 75, last ? 660 : 324, 66, () => { if (mine) admin.visit(k); else note = admin.send(whom, k); }, { size: 27, col: here ? C.good : k === 'lounge' || k === 'school' ? C.gold : C.text }); });
    p.text(note || 'JUST THE MAP: NO ROUND STARTS', 380, 845, 25, note ? C.good : C.dim, 'center', 660);
  };
  p.draw = () => {
    if (page === 'home') { p.title('COOLSKI MENU'); [['kick', 'KICK'], ['ban', 'BAN'], ['teleport', 'TELEPORT'], ['apes', 'APES'], ['coins', 'COINS'], ['other', 'OTHER'], ['monster', 'BECOME MONSTER'], ['models', 'PLAYER MODELS'], ['sounds', 'SOUNDBOARD'], ['spawns', 'SPAWNS']].forEach(([k, l], i) => p.button(k, l, 50 + (i % 2) * 336, 148 + (i >> 1) * 126, 324, 112, go(k), { size: 38 })); p.text(net.role === 'host' ? `HOST  •  CODE ${net.code}` : net.role === 'client' ? `IN ROOM ${net.code}` : 'PLAYING SOLO', 380, 806, 30, C.dim, 'center'); const on = round.playing(); if (on) p.button('leave', admin.touring() ? 'LEAVE MAP' : 'LEAVE ROUND', 50, 850, 270, 80, round.leave, { size: 34, fill: C.kill }); p.button('rank', 'BADGE', on ? 332 : 50, 850, on ? 180 : 324, 80, go('rank'), { size: 34 }); p.button('close', 'CLOSE', on ? 524 : 386, 850, on ? 186 : 324, 80, () => { p.mesh.visible = false; }, { size: 34, col: C.blood }); }
    if (page === 'rank') { p.title(admin.rank() ? 'YOUR BADGE' : 'WHO ARE YOU?'); ranks(); if (admin.rank()) back(); }
    if (page === 'kick') { p.title('KICK'); act('kick'); }
    if (page === 'ban') { p.title('BAN'); act('ban'); }
    if (page === 'teleport') { p.title('TELEPORT'); teleport(); }
    if (page === 'apes') { p.title('APES'); apes(); back(); }
    if (page === 'coins') { p.title('COINS'); coins(); }
    if (!listing && ['kick', 'ban', 'teleport', 'coins'].includes(page)) back();
    if (page === 'models') { p.title('PLAYER MODELS'); models(); back(); }
    if (page === 'sounds') { p.title('SOUNDBOARD'); sounds(); back(); }
    if (page === 'spawns') { p.title('SPAWNS'); spawns(); back(); }
    if (page === 'other') { p.title('OTHER'); OTHER.forEach(([id, l, k, note], i) => p.toggle(id, l, 132 + i * 80, state[k], flip(k), { h: 74, size: 31, note: note.replace('LEFT STICK', pads.name('left').slice(4)) })); back(); }
    if (page === 'monster') { lurker(p.x, 540, 850, 62); p.title('BECOME MONSTER'); [['blades', 'BECOME BLADES', 'SWING TO SLICE. HOLD TRIGGER TO CUT YOURSELF', swap('blades', 'spear')], ['spear', 'SPEAR', 'STAB TO SKEWER. PULL BACK FAST TO DROP', swap('spear', 'blades')], ['hurt', 'HURT PLAYERS', 'WHAT WORKS ON APES WORKS ON PLAYERS TOO', flip('hurt')], ['slam', 'SLAM', 'THROW THEM INTO WALLS, FLOORS OR PLAYERS', flip('slam')]].forEach(([k, l, note, f], i) => p.toggle(k, l, 142 + i * 164, state[k], f, { h: 146, size: 46, note })); back(); }
  };
  /** Where everybody is changes while you look at it. */
  p.stale = () => { if (!['kick', 'ban', 'teleport', 'coins'].includes(page)) return false; const now = [null, ...net.others().map(o => o.id)].map(id => place({ id })).join(), was = p.seen; p.seen = now; return was !== undefined && was !== now; };
  for (const pic of portraits) if (pic) pic.onload = () => p.refresh();
  p.home = () => { whom = target = null; go(admin.rank() ? 'home' : 'rank')(); }; return p;
}

export function lobbyBoard(net, prefs) {
  const p = new Panel(1000, 800, .95); let mode = 'main', entry = '';
  p.reset = () => { mode = 'main'; entry = ''; };
  p.draw = () => {
    if (mode === 'join') { p.title('ENTER FRIEND CODE'); for (let i = 0; i < CODE_LEN; i++) { p.field(230 + i * 112, 142, 98, 104, i === entry.length ? C.blood : C.line); p.text(entry[i] || '', 279 + i * 112, 197, 64, C.text, 'center'); }
      keys(p, 276, k => { if (k === '\n') { if (entry.length === CODE_LEN) { net.join(entry); mode = 'main'; } } else if (k === '<') entry = entry.slice(0, -1); else if (entry.length < CODE_LEN) entry += k; }, { done: 'JOIN', noSpace: true, h: 72 }); p.button('back', '‹ BACK', 45, 698, 230, 66, () => { mode = 'main'; }, { size: 28, col: C.blood }); return; }
    if (mode === 'name') { p.title('YOUR NAME'); p.text((entry || '') + '|', 500, 196, 60, C.text, 'center', 800); keys(p, 276, k => { if (k === '\n') { if (entry.trim()) prefs.setName(entry.trim()); mode = 'main'; } else if (k === '<') entry = entry.slice(0, -1); else if (entry.length < 12) entry += k; }, { done: 'SAVE', h: 72 }); return; }
    p.title('RIPMONKE');
    const busy = net.role === 'busy';
    if (net.role === 'host') { p.text(net.room ? 'ANYONE CAN JOIN THIS LOBBY' : 'TELL A FRIEND THIS CODE', 500, 168, 32, C.dim, 'center'); p.x.save(); p.x.shadowColor = C.blood; p.x.shadowBlur = 30; p.text(net.room ? `PUBLIC ${net.room}` : net.code.split('').join(' '), 500, 262, net.room ? 96 : 120, '#fff6df', 'center'); p.x.restore(); p.button('leave', 'CLOSE ROOM', 330, 350, 340, 84, () => net.leave(), { size: 34 }); }
    else if (net.role === 'client') { p.text(net.room ? `PUBLIC LOBBY ${net.room}` : `IN ROOM ${net.code}`, 500, 230, 64, C.text, 'center'); p.button('leave', 'LEAVE ROOM', 330, 350, 340, 84, () => net.leave(), { size: 34 }); }
    else { p.button('host', busy ? 'CONNECTING…' : 'HOST A ROOM', 60, 160, 425, 150, () => net.host(), { size: 40, disabled: busy, fill: C.main }); p.button('join', 'JOIN A FRIEND', 515, 160, 425, 150, () => { mode = 'join'; entry = ''; }, { size: 40, disabled: busy }); p.button('name', prefs.locked ? `META NAME: ${net.name}` : `NAME: ${net.name}`, 60, 340, 880, 88, () => { mode = 'name'; entry = prefs.name; }, { size: 34, disabled: prefs.locked }); }
    p.text(net.message || '', 500, 478, 30, net.bad ? C.bad : C.good, 'center', 880); const all = net.everyone(); p.text(`PLAYERS ${all.length}/${net.limit}`, 60, 528, 28, C.dim); const big = all.length > 6, w = big ? 225 : 300, n = big ? 4 : 3; all.forEach((o, i) => p.text((o.host ? '★ ' : '') + o.name, 60 + (i % n) * w, (big ? 566 : 588) + Math.floor(i / n) * (big ? 34 : 52), big ? 24 : 32, C.text, 'left', w - 20)); p.text('RED BUTTON SPAWNS APES  •  BLUE CLEARS THEM', 500, 738, 26, C.dim, 'center');
  };
  return p;
}
