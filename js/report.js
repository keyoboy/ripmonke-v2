// The reporting board in the forest.
import { Panel, C } from './panel.js';
export const WHY = ['BULLYING', 'HATEFUL NAME', 'CHEATING', 'OTHER'];
export function reportBoard(acct, sound) {
  const p = new Panel(760, 900, .74); let who = null, why = '', page = 0, note = '', bad = false, wait = false; const back = () => { who = null; why = ''; };
  p.draw = () => {
    p.title('REPORT A PLAYER', 52); const all = acct.people(), n = Math.max(1, Math.ceil(all.length / 6)); page = Math.min(page, n - 1);
    if (!acct.on) { p.text('REPORTS ARE NOT SWITCHED ON YET', 380, 420, 32, C.dim, 'center', 660); return; }
    if (who) {
      p.text(who.name, 380, 168, 48, '#fff', 'center', 660); p.text('WHAT DID THEY DO?', 380, 226, 28, C.dim, 'center'); WHY.forEach((w, i) => p.button('w' + i, w, 50 + (i % 2) * 340, 262 + Math.floor(i / 2) * 112, 320, 94, () => { why = w; }, { size: 30, fill: why === w ? '#0f4f9c' : undefined }));
      p.text('THEY WILL BE BANNED FOR A DAY', 380, 528, 28, C.text, 'center', 660); p.text('AND A MODERATOR WILL LOOK AT IT.', 380, 566, 28, C.text, 'center', 660); p.text('ONLY REPORT PEOPLE WHO REALLY BROKE THE RULES.', 380, 612, 24, C.dim, 'center', 660);
      p.button('send', wait ? 'SENDING…' : 'SEND REPORT', 50, 654, 660, 104, async () => { wait = true; const o = who; try { const r = await acct.report(o, why); note = r.banned ? `${o.name} IS BANNED FOR A DAY` : `THANK YOU. MODERATORS WILL LOOK AT ${o.name}`; bad = false; sound.play('unlock'); } catch (e) { note = e.told ? e.message : "CAN'T REACH THE SERVER"; bad = true; sound.play('deny'); } wait = false; back(); p.refresh(); }, { size: 42, fill: '#4a0b16', stroke: C.bad, disabled: !why || wait }); p.button('back', '‹ BACK', 50, 786, 240, 74, back, { size: 32, col: C.neon, disabled: wait }); return;
    }
    p.text(note || 'PEOPLE YOU PLAYED WITH IN THE LAST HOUR', 380, 158, 26, note ? (bad ? C.bad : C.good) : C.dim, 'center', 680); if (!all.length) p.text('NOBODY YET', 380, 420, 40, C.dim, 'center');
    all.slice(page * 6, page * 6 + 6).forEach((o, i) => p.button('p' + i, o.name, 50, 192 + i * 98, 660, 84, () => { who = o; why = ''; note = ''; }, { size: 34 })); if (n > 1) { p.button('prev', '‹', 50, 796, 120, 74, () => { page = (page + n - 1) % n; }, { size: 44 }); p.text(`${page + 1}/${n}`, 380, 834, 32, C.dim, 'center'); p.button('next', '›', 590, 796, 120, 74, () => { page = (page + 1) % n; }, { size: 44 }); }
  };
  p.refresh(); return p;
}
