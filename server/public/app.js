const $ = id => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined) e.textContent = s; return e; };
let last = null, lastAsk = null, key = '', sure = null, all = null, tab = 'reports', used = Date.now(), ticks = 0; const plain = document.title;
const say = t => { $('msg').textContent = t || ''; $('msg').hidden = !t; };
const call = async (path, body) => { const r = await fetch('/mod/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' }), o = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(o.error || 'Something went wrong'), { status: r.status }); return o; };
const when = t => (t >= all?.forever ? 'a moderator lifts it' : new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })), endless = t => !!t && t >= all?.forever;
const act = (label, path, body, cls = 'quiet', ask) => { const b = el('button', cls, label), id = path + JSON.stringify(body); b.onclick = async () => { if (ask && sure !== id) { sure = id; b.textContent = ask; return; } sure = null; try { await call(path, body); await load(); if (['smite', 'ward', 'giga', 'thragg', 'hello', 'op', 'manager', 'frost'].includes(path)) setTimeout(load, 1200); } catch (e) { say(e.message); } }; return b; };
const fill = (ul, list, none, f) => ul.replaceChildren(...(list.length ? list.map(f) : [el('li', 'none', none)]));
function report(r) {
  const li = el('li'); li.append(el('strong', '', r.name)); if (r.until) li.append(el('span', 'tag', 'Banned until ' + when(r.until))); li.append(el('p', '', `${r.reason[0] + r.reason.slice(1).toLowerCase()}. Reported by ${r.byName}, ${when(r.at)}`)); const a = el('div', 'acts');
  if (r.until) a.append(act('Lift ban', 'lift', { pid: r.target })); if (!endless(r.until)) a.append(act('Ban for 7 days', 'ban', { pid: r.target, days: 7 }, 'bad', 'Press again to ban for 7 days')); if (!r.done) a.append(act('Mark as handled', 'done', { id: r.id }));
  a.append(act("Delete this player's data", 'forget', { pid: r.target }, 'bad', 'Press again to delete')); li.append(a); return li;
}
/** Somebody who wants the mod menu, or got it, or didn't. */
function wants(m) {
  const li = el('li'), a = el('div', 'acts'), on = when(m.at); li.append(el('strong', '', m.name), el('span', m.meta ? 'tag ok' : 'tag plain', m.meta ? 'Name confirmed by Meta' : 'Browser player')); if (m.until) li.append(el('span', 'tag', 'Banned until ' + when(m.until)));
  if (m.state === 'ask') { const p = el('p', '', `Asked ${on}. Their scanner shows the code `); p.append(el('b', '', m.code), (m.again ? '. This is their second and last request' : '') + (m.meta ? '.' : '. They typed this name themselves, so ask them for the code before you allow it.')); li.append(p); a.append(act('Allow', 'allow', { aid: m.aid }, 'go'), act('Deny', 'deny', { aid: m.aid }, 'bad')); }
  else if (m.state === 'yes') { li.append(el('p', '', `Allowed ${on}`)); a.append(act('Remove access', 'deny', { aid: m.aid }, 'bad', 'Press again to remove access')); }
  else { li.append(el('p', '', `Denied ${on}. ${m.again ? "That was their last request, so they can't ask again. You can still allow them." : 'They can ask one more time.'}`)); a.append(act('Allow', 'allow', { aid: m.aid })); }
  li.append(a); return li;
}
function opened(m) {
  const li = el('li'); li.append(el('strong', '', m.name), el('span', m.mod ? 'tag ok' : 'tag', ['Not a moderator', 'Moderator', 'Allowed in Authorizer'][m.mod] || 'Moderator')); if (m.until) li.append(el('span', 'tag', 'Banned until ' + when(m.until)));
  li.append(el('p', '', m.times === 1 ? `Opened it once, ${when(m.last)}` : `Opened it ${m.times} times. Last: ${when(m.last)}. First: ${when(m.first)}`)); const a = el('div', 'acts');
  if (m.until) a.append(act('Lift ban', 'lift', { pid: m.pid })); else if (m.mod !== 1) a.append(act('Ban for 7 days', 'ban', { pid: m.pid, days: 7 }, 'bad', 'Press again to ban for 7 days')); a.append(act("Delete this player's data", 'forget', { pid: m.pid }, 'bad', 'Press again to delete')); li.append(a); return li;
}
/** Somebody who can be turned into Gigamonk (or back). want and got: see the table giga on the server. */
function giant(p) {
  const li = el('li'), a = el('div', 'acts'); li.append(el('strong', '', p.name || 'MONKE'), el('span', p.meta ? 'tag ok' : 'tag plain', p.meta ? 'Name confirmed by Meta' : 'Browser player')); const say = t => li.append(el('p', '', t));
  if (p.want) { say(p.got ? `Gigamonk since ${when(p.at)}. ${p.here ? 'Playing now.' : 'Not playing right now.'}` : p.here ? 'Turning into Gigamonk now. That can take up to 2 minutes.' : 'Turns into Gigamonk the next time they play.'); a.append(act('Change back', 'giga', { pid: p.pid, on: false })); }
  else { if (p.got) say(p.here ? 'Changing back now. That can take up to 2 minutes.' : 'Is an ape again the next time they play.'); else if (p.seen) say(`Last played ${when(p.seen)}`); a.append(act(p.got ? 'Keep Gigamonk' : 'Turn into Gigamonk', 'giga', { pid: p.pid, on: true }, p.got ? 'quiet' : 'go')); }
  li.append(a); return li;
}
/** The tabs where moderators choose something for a player, each with its own words. has, who, title, pick: where that is on the page. */
const PICKS = {
  thragg: { has: 'thragg-has', who: 'thragg-who', title: 'thragg-title', pick: 'thragg-pick', since: 'Thragg since', soon: 'Turning into Thragg now.', next: 'Turns into Thragg the next time they play.', off: 'Change back', ending: 'Changing back now.', ended: 'Is an ape again the next time they play.', on: 'Turn into Thragg', keep: 'Keep Thragg', none: 'Nobody is Thragg yet.' },
  hello: { has: 'hello-has', who: 'hello-who', title: 'hello-title', pick: 'hello-pick', since: 'Hello Hello since', soon: 'Turning into Hello Hello now.', next: 'Turns into Hello Hello the next time they play.', off: 'Change back', ending: 'Changing back now.', ended: 'Is an ape again the next time they play.', on: 'Turn into Hello Hello', keep: 'Keep Hello Hello', none: 'Nobody is Hello Hello.' },
  op: { has: 'op-has', who: 'op-who', title: 'op-title', pick: 'op-pick', since: 'Has it since', soon: 'Getting it now.', next: 'Gets it the next time they play.', off: 'Take it away', ending: 'Losing it now.', ended: 'Has it no more the next time they play.', on: 'Give OP menu', keep: 'Let them keep it', none: 'Nobody has it yet.' },
  manager: { has: 'manager-has', who: 'manager-who', title: 'manager-title', pick: 'manager-pick', since: 'Community manager since', soon: 'Getting the menu now.', next: 'Gets the menu the next time they play.', off: 'Take it away', ending: 'Losing it now.', ended: 'Has it no more the next time they play.', on: 'Make community manager', keep: 'Let them keep it', none: 'Nobody yet.' },
  frost: { has: 'frost-has', who: 'frost-who', title: 'frost-title', pick: 'frost-pick', since: 'Frozen since', soon: 'Freezing now.', next: 'Freezes the next time they play.', off: 'Thaw', ending: 'Thawing now.', ended: 'Can move again the next time they play.', on: 'Freeze', keep: 'Keep frozen', none: 'Nobody is frozen.', spare: "Moderators can't be frozen." },
  ward: { has: 'wards', who: 'who', title: 'pick-title', pick: 'pick', since: 'Invincible since', soon: 'Becoming invincible now.', next: 'Is invincible the next time they play.', off: 'Turn off', ending: 'Turning off now.', ended: 'Can be hurt again the next time they play.', on: 'Make invincible', keep: 'Keep invincible', none: 'Nobody is invincible.' },
};
/** Always a moderator, by Meta name? */
const boss = p => !!p.meta && (all.mods || []).some(m => m.toLowerCase() === (p.name || '').toLowerCase());
/** Somebody a moderator can choose that for, or chose it for. */
const given = kind => p => {
  const W = PICKS[kind], li = el('li'), a = el('div', 'acts'), slow = ' That can take up to 2 minutes.'; li.append(el('strong', '', p.name || 'MONKE'), el('span', p.meta ? 'tag ok' : 'tag plain', p.meta ? 'Name confirmed by Meta' : 'Browser player')); const say = t => li.append(el('p', '', t));
  if (W.spare && !p.want && boss(p)) { say(W.spare); return li; }
  if (p.want) { say(p.got ? `${W.since} ${when(p.at)}. ${p.here ? 'Playing now.' : 'Not playing right now.'}` : p.here ? W.soon + slow : W.next); a.append(act(W.off, kind, { pid: p.pid, on: false })); }
  else { if (p.got) say(p.here ? W.ending + slow : W.ended); else if (p.seen) say(`Last played ${when(p.seen)}`); a.append(act(p.got ? W.keep : W.on, kind, { pid: p.pid, on: true }, p.got ? 'quiet' : 'go')); }
  li.append(a); return li;
};
/** The lists of such a tab. Without a name in the box: whoever is playing now. */
function picks(kind) {
  const W = PICKS[kind], L = all[kind] || [], in_ = new Set(L.map(p => p.pid)), q = $(W.who).value.trim().toLowerCase(), hits = l => (l || []).filter(p => !in_.has(p.pid) && (p.name || 'MONKE').toLowerCase().includes(q)), now = hits(all.players), was = q ? hits(all.lately) : [];
  $(W.title).textContent = q ? 'Found' : 'Playing now'; fill($(W.pick), [...now, ...was], q ? 'Nobody with that name played in the last 7 days.' : in_.size && all.players?.length ? 'Nobody else is playing right now.' : 'Nobody is playing right now. You can still search for players from the last 7 days.', given(kind)); fill($(W.has), L, W.none, given(kind));
}
/** Somebody who is banned. by: whose ban hammer it was. */
function out(b) {
  const li = el('li'), a = el('div', 'acts'), hammer = b.reason === 'BAN HAMMER'; li.append(el('strong', '', b.name || 'Unknown player'), el('p', '', `Until ${when(b.until)}. ${hammer ? `Hit by the ban hammer of ${b.byName || 'an unknown player'}.` : b.reason === 'COMMUNITY MANAGER' ? `Banned by ${b.byName || 'an unknown player'}, a community manager.` : `Reason: ${b.reason.toLowerCase()}`}`)); a.append(act('Lift ban', 'lift', { pid: b.pid })); li.append(a); return li;
}
/** The lists of the Gigamonk tab, with only the names somebody is looking for. */
function giants() {
  const G = all.giga || [], picked = new Set(G.map(p => p.pid)), now = (all.players || []).filter(p => !picked.has(p.pid)), was = (all.lately || []).filter(p => !picked.has(p.pid)), q = $('find').value.trim().toLowerCase(), hit = l => l.filter(p => (p.name || 'MONKE').toLowerCase().includes(q));
  $('finder').hidden = !q && now.length + was.length < 8; fill($('gigas'), G, 'Nobody is Gigamonk yet.', giant); fill($('here'), hit(now), now.length ? 'No player with that name.' : picked.size ? 'Nobody else is playing right now.' : 'Nobody is playing right now.', giant); fill($('lately'), hit(was), was.length ? 'No player with that name.' : 'Nobody else.', giant); if (q && !hit(now).length && hit(was).length) $('lately').parentElement.open = true;
}
/** Somebody the lightning can hit. */
function foe(p) {
  const li = el('li'), mod = boss(p); li.append(el('strong', '', p.name || 'MONKE'), el('span', p.meta ? 'tag ok' : 'tag plain', mod ? 'Moderator' : p.meta ? 'Name confirmed by Meta' : 'Browser player'));
  li.append(el('p', '', mod ? "Moderators can't be smitten." : p.seen ? `Last played ${when(p.seen)}. The lightning hits them if they play again within a day.` : 'Playing now.')); if (mod) return li; const a = el('div', 'acts'); a.append(act('Smite', 'smite', { pid: p.pid }, 'bolt', 'Press again to smite')); li.append(a); return li;
}
/** Somebody it did hit, or will as soon as their game is running. */
function hit(p) {
  const li = el('li'), a = el('div', 'acts'), long = p.ban > p.until + 6e4; li.append(el('strong', '', p.name || 'MONKE'), el('span', p.hit ? 'tag bolt' : 'tag plain', p.hit ? 'Struck by lightning' : 'Not struck yet'));
  li.append(el('p', '', `${p.hit ? `Their game froze ${when(p.hit)}.` : 'The lightning hits them as soon as their game is running.'} ${long ? `Frozen until ${when(p.until)}, banned until ${when(p.ban)}.` : `Frozen and banned until ${when(p.until)}.`}`)); a.append(act('Lift ban', 'lift', { pid: p.pid })); li.append(a); return li;
}
/** The lists of the Smite tab. Without a name in the box: whoever is playing now. */
function foes() {
  const S = all.smites || [], out = new Set(S.map(p => p.pid)), q = $('prey').value.trim().toLowerCase(), hits = l => (l || []).filter(p => !out.has(p.pid) && (p.name || 'MONKE').toLowerCase().includes(q)), now = hits(all.players), was = q ? hits(all.lately) : [];
  $('found-title').textContent = q ? 'Found' : 'Playing now'; fill($('found'), [...now, ...was], q ? 'Nobody with that name played in the last 7 days.' : 'Nobody is playing right now. You can still search for players from the last 7 days.', foe); fill($('smitten'), S, 'Nobody is smitten.', hit);
}
/** Is a change still on its way to a player who is playing? */
const KIND = { gigamonk: 'giga', thragg: 'thragg', hello: 'hello', op: 'op', manager: 'manager', freeze: 'frost', invincible: 'ward' }, underway = () => KIND[tab] ? (all?.[KIND[tab]] || []).some(p => p.here && p.want !== p.got) : tab === 'smite' && (all?.smites || []).some(p => !p.hit && Date.now() - p.at < 15e4);
async function load() {
  try {
    const s = await call((KIND[tab] || tab === 'smite') && Date.now() - used < 3e5 ? 'watch' : 'state'), fresh = s.reports.filter(r => !r.done), may = s.access || [], asks = may.filter(a => a.state === 'ask'); all = s; key = s.push; $('login').hidden = true; $('desk').hidden = $('tools').hidden = $('tabs').hidden = false; for (const [id, n] of [['n', fresh.length], ['an', asks.length]]) { $(id).textContent = n; $(id).hidden = !n; } $('live').firstElementChild.textContent = s.playing ?? 0; $('live').lastElementChild.textContent = s.playing === 1 ? 'player right now' : 'players right now'; document.title = (fresh.length + asks.length ? `(${fresh.length + asks.length}) ` : '') + plain;
    if (sure) return; const top = s.reports[0]?.id || 0; if (last !== null && top > last) say(`New report: ${s.reports[0].name}, ${s.reports[0].reason.toLowerCase()}`); last = top; const ask = asks[0]?.at || 0; if (lastAsk !== null && ask > lastAsk) say(`${asks[0].name} asks for the mod menu. See Authorizer.`); lastAsk = Math.max(ask, lastAsk || 0);
    fill($('asks'), asks, 'Nobody is asking.', wants); fill($('yes'), may.filter(a => a.state === 'yes'), 'Nobody yet.', wants); fill($('no'), may.filter(a => a.state === 'no'), 'Nobody.', wants); giants(); foes(); for (const k in PICKS) picks(k); const M = s.mods || []; $('always').textContent = M.length ? `Always allowed, by Meta name: ${M.join(', ')}.` : '';
    fill($('new'), fresh, 'No new reports.', report); fill($('old'), s.reports.filter(r => r.done), 'Nothing here yet.', report); fill($('menu'), s.menu || [], 'Nobody has opened it yet.', opened); fill($('bans'), s.bans, 'Nobody is banned.', out); fill($('hammered'), s.bans.filter(b => b.reason === 'BAN HAMMER'), 'Nobody.', out); fill($('exiled'), s.bans.filter(b => b.reason === 'COMMUNITY MANAGER'), 'Nobody.', out);
  } catch (e) { if (e.status === 401) { $('desk').hidden = $('tools').hidden = $('tabs').hidden = true; $('login').hidden = e.message === 'setup'; if (e.message === 'setup') say('Almost ready. Add a MOD_PASSWORD secret in Cloudflare, then reload this page.'); } else say('No connection. Trying again soon.'); }
}
// ---- the tabs
const TABS = ['reports', 'authorizer', 'gigamonk', 'thragg', 'hello', 'op', 'manager', 'smite', 'freeze', 'invincible'], show = t => { t = TABS.includes(t) ? t : TABS[0]; tab = t; used = Date.now(); for (const k of TABS) { const on = k === t, b = $('t-' + k); $(k).hidden = !on; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on) b.scrollIntoView?.({ block: 'nearest' }); } sure = null; };
for (const t of TABS) $('t-' + t).onclick = () => { history.replaceState(null, '', '#' + t); show(t); if (all) load(); };
$('tabs').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const i = TABS.findIndex(t => $('t-' + t) === document.activeElement), b = $('t-' + TABS[(i + d + TABS.length) % TABS.length]); b.focus(); b.click(); };
addEventListener('hashchange', () => show(location.hash.slice(1))); show(location.hash.slice(1));
navigator.serviceWorker?.addEventListener('message', e => { if (TABS.includes(e.data)) { show(e.data); load(); } }); // a notice was clicked
$('login').onsubmit = async e => { e.preventDefault(); try { await call('login', { password: $('pw').value }); $('pw').value = ''; say(''); load(); } catch (x) { say(x.message); } };
$('out').onclick = async () => { await call('logout', {}).catch(() => {}); location.reload(); };
const bell = async () => { if (!('serviceWorker' in navigator) || !('PushManager' in window)) { $('bell').hidden = true; return; } const s = await (await navigator.serviceWorker.register('sw.js')).pushManager.getSubscription(); if (s && Notification.permission === 'granted') { $('bell').textContent = 'Notices are on'; $('bell').disabled = true; } };
$('bell').onclick = async () => {
  try { if (await Notification.requestPermission() !== 'granted') return say('Notices are blocked for this site. Allow them in your browser settings.'); const reg = await navigator.serviceWorker.ready, raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }); await call('push', { endpoint: s.endpoint }); await bell(); say('Notices are on. You get one for every report and every request for the mod menu, even when this page is closed.'); } catch (e) { say('Notices could not be turned on: ' + e.message); }
};
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { used = Date.now(); }, { passive: true }); $('find').oninput = () => { if (all) giants(); }; $('prey').oninput = () => { sure = null; if (all) foes(); }; for (const k in PICKS) $(PICKS[k].who).oninput = () => { if (all) picks(k); }; // forgotten open, the page stops asking the games to hurry
load(); setInterval(() => { if (!document.hidden && (++ticks % 3 === 0 || underway())) load(); }, 5000); addEventListener('visibilitychange', () => { if (!document.hidden) load(); }); bell().catch(() => {});
