// COOLSKI MENU (hand) and the lobby board (host / join / name).
import { Panel, keys, C } from './panel.js';
import { CODE_LEN } from './net.js';
import { DYES } from './shop.js';
import { COLORS } from './ape.js';
import { TITLE } from './areas.js';
import { GIFT, goodGift } from './wallet.js';
const PLACES = [['forest', 'FOREST'], ['hub', 'GAME MODES ROOM'], ...['acid', 'blackout', 'hex', 'monster'].map(k => [k, TITLE[k]])];

/** admin: { area(), touring(), visit(place), spawn(colour or -1), clear(), still(), setStill(on), purse(), coins(player id, {n} or {inf}) -> what happened } */
export function coolskiMenu(state, net, round, admin) {
  const p = new Panel(760, 980, .40); let page = 'home', target = null, reason = '', days = 1, pick = false, typing = false, note = '', amount = '';
  const go = q => () => { page = q; typing = pick = false; note = ''; };
  const back = () => p.button('back', '‹ BACK', 50, 868, 240, 74, go('home'), { size: 32, col: C.neon });
  const act = kind => {
    const list = net.others(); if (!list.some(o => o.id === target)) target = list[0]?.id ?? null; const who = list.find(o => o.id === target);
    if (typing) { p.text('REASON', 50, 158, 28, C.dim); p.rr(50, 186, 660, 84, 18); p.x.fillStyle = '#02060d'; p.x.fill(); p.x.strokeStyle = C.neon; p.x.stroke(); p.text((reason || '') + '|', 74, 230, 32, C.text, 'left', 610); keys(p, 330, k => { if (k === '\n') typing = false; else if (k === '<') reason = reason.slice(0, -1); else if (reason.length < 40) reason += k; }); return; }
    p.text('TARGET PLAYER', 50, 156, 28, C.dim); const n = list.findIndex(o => o.id === target);
    p.button('prev', '‹', 50, 182, 90, 88, () => { if (list.length) target = list[(n - 1 + list.length) % list.length].id; }, { size: 50 }); p.button('who', who ? who.name : 'NOBODY HERE YET', 152, 182, 456, 88, () => {}, { size: 34, disabled: !who }); p.button('next', '›', 620, 182, 90, 88, () => { if (list.length) target = list[(n + 1) % list.length].id; }, { size: 50 });
    p.text('REASON', 50, 316, 28, C.dim); p.button('reason', reason || 'TAP TO TYPE', 50, 342, 660, 88, () => { typing = true; }, { align: 'left', size: 32, col: reason ? C.text : C.dim });
    let y = 478; if (kind === 'ban') { p.text('BAN LENGTH', 50, y, 28, C.dim); p.button('days', `${days} DAY${days > 1 ? 'S' : ''}  ${pick ? '▴' : '▾'}`, 50, y + 26, 660, 80, () => { pick = !pick; }, { size: 34 }); y += 126; if (pick) for (let d = 1; d <= 5; d++) p.button('d' + d, String(d), 50 + (d - 1) * 134, y, 124, 80, () => { days = d; pick = false; }, { fill: d === days ? '#0f4f9c' : undefined }); }
    if (!pick) { const can = net.role === 'host' && who; p.button('go', kind === 'ban' ? 'CONFIRM BAN' : 'CONFIRM KICK', 50, 716, 660, 104, () => { const name = who.name; if (net.kick(who.id, reason.trim(), kind === 'ban' ? days : 0)) { note = `${name} ${kind === 'ban' ? `BANNED FOR ${days}D` : 'KICKED'}`; reason = ''; target = null; } }, { size: 42, fill: '#4a0b16', stroke: C.bad, disabled: !can }); p.text(note || (net.role === 'client' ? 'ONLY THE HOST CAN DO THIS' : net.role === 'solo' ? 'HOST A ROOM FIRST' : ''), 380, 676, 26, note ? C.good : C.dim, 'center', 660); }
  };
  const coins = () => {
    const list = [{ id: net.me, name: `${net.name} (YOU)` }, ...net.others()]; if (!list.some(o => o.id === target)) target = net.me; const n = list.findIndex(o => o.id === target), who = list[n], step = d => () => { target = list[(n + d + list.length) % list.length].id; note = ''; }, give = g => () => { note = admin.coins(who.id, g); };
    if (typing) { p.text(`HOW MANY COINS? UP TO ${GIFT.toLocaleString('en-US')}`, 50, 158, 28, C.dim, 'left', 660); p.rr(50, 186, 660, 100, 18); p.x.fillStyle = '#02060d'; p.x.fill(); p.x.strokeStyle = C.neon; p.x.stroke(); p.text((amount || '') + '|', 380, 238, 54, C.text, 'center', 610); keys(p, 330, k => { if (k === '\n') { typing = false; if (goodGift(+amount)) note = admin.coins(who.id, { n: +amount }); amount = ''; } else if (k === '<') amount = amount.slice(0, -1); else amount = String(Math.min(GIFT, +(amount + k))); }, { rows: ['12345', '67890'], h: 110, noSpace: true, done: 'GIVE' }); return; }
    p.text('PLAYER', 50, 150, 28, C.dim); p.button('prev', '‹', 50, 174, 90, 88, step(-1), { size: 50 }); p.button('who', who.name, 152, 174, 456, 88, () => {}, { size: 32 }); p.button('next', '›', 620, 174, 90, 88, step(1), { size: 50 });
    p.text(who.id === net.me ? `YOU HAVE ${admin.purse()} COINS` : 'GIVE COINS', 50, 306, 28, C.dim); [100, 1000, 10000].forEach((c, i) => p.button('n' + c, '+' + c.toLocaleString('en-US'), 50 + i * 224, 336, 212, 96, give({ n: c }), { size: 34, col: '#ffd21c' })); p.button('type', 'TYPE AN AMOUNT', 50, 448, 660, 88, () => { typing = true; amount = ''; }, { size: 34 });
    p.text('INFINITE COINS', 50, 582, 28, C.dim); p.button('inf', 'GIVE', 50, 610, 324, 96, give({ inf: true }), { size: 38, col: '#ffd21c' }); p.button('noinf', 'TAKE AWAY', 386, 610, 324, 96, give({ inf: false }), { size: 38 }); p.text(note, 380, 770, 28, C.good, 'center', 660);
  };
  const apes = () => {
    const can = admin.area() === 'forest'; p.text(can ? 'TAP A COLOUR TO SPAWN AN APE' : 'APES ONLY LIVE IN THE FOREST. TELEPORT THERE FIRST', 380, 150, 27, can ? C.dim : C.bad, 'center', 660);
    COLORS.forEach((c, i) => p.button('c' + i, DYES[i], 50 + (i % 4) * 168, 184 + Math.floor(i / 4) * 116, 156, 104, () => admin.spawn(i), { fill: c || '#8b2be2', col: [3, 6, 9].includes(i) ? '#111' : '#fff', stroke: '#0008', size: 25, disabled: !can }));
    p.button('any', 'RANDOM', 50 + 3 * 168, 184 + 2 * 116, 156, 104, () => admin.spawn(-1), { size: 25, disabled: !can });
    p.toggle('ai', 'APE AI', 556, !admin.still(), () => admin.setStill(!admin.still())); p.text(admin.still() ? 'APES STAND STILL. YOU CAN STILL HIT AND RIP THEM.' : 'APES WALK, WAVE AND RUN AWAY.', 380, 676, 24, C.dim, 'center', 660);
    p.button('clear', 'CLEAR ALL APES', 50, 712, 660, 88, admin.clear, { size: 34, fill: '#4a0b16', stroke: C.bad }); p.text('UP TO 8 AT ONCE', 380, 832, 24, C.dim, 'center');
  };
  const flip = k => () => { state[k] = !state[k]; };
  p.draw = () => {
    if (page === 'home') { p.title('COOLSKI MENU'); [['kick', 'KICK'], ['ban', 'BAN'], ['teleport', 'TELEPORT'], ['apes', 'APES'], ['coins', 'COINS'], ['other', 'OTHER'], ['monster', 'BECOME MONSTER']].forEach(([k, l], i) => p.button(k, l, 50 + (i % 2) * 336, 160 + (i >> 1) * 150, i === 6 ? 660 : 324, 124, go(k), { size: i === 6 ? 46 : 38 })); p.text(net.role === 'host' ? `HOST  •  CODE ${net.code}` : net.role === 'client' ? `IN ROOM ${net.code}` : 'PLAYING SOLO', 380, 806, 30, C.dim, 'center'); const on = round.playing(); if (on) p.button('leave', admin.touring() ? 'LEAVE MAP' : 'LEAVE ROUND', 50, 850, 380, 80, round.leave, { size: 34, fill: '#4a0b16', stroke: C.bad }); p.button('close', 'CLOSE', on ? 450 : 250, 850, 260, 80, () => { p.mesh.visible = false; }, { size: 34, col: C.neon }); }
    if (page === 'kick') { p.title('KICK'); act('kick'); back(); }
    if (page === 'ban') { p.title('BAN'); act('ban'); back(); }
    if (page === 'teleport') { p.title('TELEPORT'); PLACES.forEach(([k, l], i) => { const here = admin.area() === k; p.button('to' + k, here ? l + '  ✓' : l, 50, 150 + i * 104, 660, 90, () => admin.visit(k), { size: 34, col: here ? C.good : C.text }); }); p.text('JUST THE MAP: NO ROUND STARTS', 380, 806, 25, C.dim, 'center'); back(); }
    if (page === 'apes') { p.title('APES'); apes(); back(); }
    if (page === 'coins') { p.title('COINS'); coins(); back(); }
    if (page === 'other') { p.title('OTHER'); p.toggle('plat', 'PLATFORMS', 160, state.platforms, flip('platforms')); p.toggle('speed', 'SPEED BOOST', 274, state.speed, flip('speed')); p.toggle('arms', 'LONG ARMS', 388, state.longArms, flip('longArms')); p.toggle('punch', 'SUPER PUNCH', 502, state.superPunch, flip('superPunch')); p.text('PLATFORMS: SQUEEZE GRIP IN MID-AIR', 380, 650, 25, C.dim, 'center'); back(); }
    if (page === 'monster') { p.title('BECOME MONSTER'); p.toggle('blades', 'BECOME BLADES', 160, state.blades, flip('blades')); p.text('SWING TO SLICE APES. HURTS PLAYERS IN ROUNDS.', 380, 316, 26, C.dim, 'center'); p.text('YOU CAN STILL GRAB WITH GRIP.', 380, 356, 26, C.dim, 'center'); p.text('HOLD TRIGGER TO CUT YOURSELF TOO.', 380, 396, 26, C.dim, 'center'); back(); }
  };
  p.home = go('home'); return p;
}

export function lobbyBoard(net, prefs) {
  const p = new Panel(1000, 800, .95); let mode = 'main', entry = '';
  p.reset = () => { mode = 'main'; entry = ''; };
  p.draw = () => {
    if (mode === 'join') { p.title('ENTER FRIEND CODE'); for (let i = 0; i < CODE_LEN; i++) { p.rr(230 + i * 112, 142, 98, 104, 16); p.x.fillStyle = '#02060d'; p.x.fill(); p.x.strokeStyle = C.neon; p.x.lineWidth = 4; p.x.stroke(); p.text(entry[i] || '', 279 + i * 112, 197, 64, C.text, 'center'); }
      keys(p, 276, k => { if (k === '\n') { if (entry.length === CODE_LEN) { net.join(entry); mode = 'main'; } } else if (k === '<') entry = entry.slice(0, -1); else if (entry.length < CODE_LEN) entry += k; }, { done: 'JOIN', noSpace: true, h: 72 }); p.button('back', '‹ BACK', 45, 698, 230, 66, () => { mode = 'main'; }, { size: 28, col: C.neon }); return; }
    if (mode === 'name') { p.title('YOUR NAME'); p.text((entry || '') + '|', 500, 196, 60, C.text, 'center', 800); keys(p, 276, k => { if (k === '\n') { if (entry.trim()) prefs.setName(entry.trim()); mode = 'main'; } else if (k === '<') entry = entry.slice(0, -1); else if (entry.length < 12) entry += k; }, { done: 'SAVE', h: 72 }); return; }
    p.title('RIPMONKE');
    const busy = net.role === 'busy';
    if (net.role === 'host') { p.text(net.room ? 'ANYONE CAN JOIN THIS LOBBY' : 'TELL A FRIEND THIS CODE', 500, 168, 32, C.dim, 'center'); p.x.save(); p.x.shadowColor = C.neon; p.x.shadowBlur = 30; p.text(net.room ? `PUBLIC ${net.room}` : net.code.split('').join(' '), 500, 262, net.room ? 96 : 120, '#fff', 'center'); p.x.restore(); p.button('leave', 'CLOSE ROOM', 330, 350, 340, 84, () => net.leave(), { size: 34 }); }
    else if (net.role === 'client') { p.text(net.room ? `PUBLIC LOBBY ${net.room}` : `IN ROOM ${net.code}`, 500, 230, 64, C.text, 'center'); p.button('leave', 'LEAVE ROOM', 330, 350, 340, 84, () => net.leave(), { size: 34 }); }
    else { p.button('host', busy ? 'CONNECTING…' : 'HOST A ROOM', 60, 160, 425, 150, () => net.host(), { size: 40, disabled: busy, fill: '#0b3f7a' }); p.button('join', 'JOIN A FRIEND', 515, 160, 425, 150, () => { mode = 'join'; entry = ''; }, { size: 40, disabled: busy }); p.button('name', prefs.locked ? `META NAME: ${net.name}` : `NAME: ${net.name}`, 60, 340, 880, 88, () => { mode = 'name'; entry = prefs.name; }, { size: 34, disabled: prefs.locked }); }
    p.text(net.message || '', 500, 478, 30, net.bad ? C.bad : C.good, 'center', 880); const all = net.everyone(); p.text(`PLAYERS ${all.length}/${net.limit}`, 60, 528, 28, C.dim); const big = all.length > 6, w = big ? 225 : 300, n = big ? 4 : 3; all.forEach((o, i) => p.text((o.host ? '★ ' : '') + o.name, 60 + (i % n) * w, (big ? 566 : 588) + Math.floor(i / n) * (big ? 34 : 52), big ? 24 : 32, C.text, 'left', w - 20)); p.text('RED BUTTON SPAWNS APES  •  BLUE CLEARS THEM', 500, 738, 26, C.dim, 'center');
  };
  return p;
}
