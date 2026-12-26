const $ = id => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined) e.textContent = s; return e; };
let last = null, key = '', sure = null; const plain = document.title;
const say = t => { $('msg').textContent = t || ''; $('msg').hidden = !t; };
const call = async (path, body) => { const r = await fetch('/mod/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' }), o = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(o.error || 'Something went wrong'), { status: r.status }); return o; };
const when = t => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const act = (label, path, body, cls = 'quiet', ask) => { const b = el('button', cls, label), id = path + JSON.stringify(body); b.onclick = async () => { if (ask && sure !== id) { sure = id; b.textContent = ask; return; } sure = null; try { await call(path, body); await load(); } catch (e) { say(e.message); } }; return b; };
const fill = (ul, list, none, f) => ul.replaceChildren(...(list.length ? list.map(f) : [el('li', 'none', none)]));
function report(r) {
  const li = el('li'); li.append(el('strong', '', r.name)); if (r.until) li.append(el('span', 'tag', 'Banned until ' + when(r.until))); li.append(el('p', '', `${r.reason[0] + r.reason.slice(1).toLowerCase()}. Reported by ${r.byName}, ${when(r.at)}`)); const a = el('div', 'acts');
  if (r.until) a.append(act('Lift ban', 'lift', { pid: r.target })); a.append(act('Ban for 7 days', 'ban', { pid: r.target, days: 7 }, 'bad', 'Press again to ban for 7 days')); if (!r.done) a.append(act('Mark as handled', 'done', { id: r.id }));
  a.append(act("Delete this player's data", 'forget', { pid: r.target }, 'bad', 'Press again to delete')); li.append(a); return li;
}
function opened(m) {
  const li = el('li'); li.append(el('strong', '', m.name), el('span', m.mod ? 'tag ok' : 'tag', m.mod ? 'Moderator' : 'Not a moderator')); if (m.until) li.append(el('span', 'tag', 'Banned until ' + when(m.until)));
  li.append(el('p', '', m.times === 1 ? `Opened it once, ${when(m.last)}` : `Opened it ${m.times} times. Last: ${when(m.last)}. First: ${when(m.first)}`)); const a = el('div', 'acts');
  if (m.until) a.append(act('Lift ban', 'lift', { pid: m.pid })); else if (!m.mod) a.append(act('Ban for 7 days', 'ban', { pid: m.pid, days: 7 }, 'bad', 'Press again to ban for 7 days')); a.append(act("Delete this player's data", 'forget', { pid: m.pid }, 'bad', 'Press again to delete')); li.append(a); return li;
}
async function load() {
  try {
    const s = await call('state'), fresh = s.reports.filter(r => !r.done); key = s.push; $('login').hidden = true; $('desk').hidden = $('tools').hidden = false; $('n').textContent = fresh.length; $('live').firstElementChild.textContent = s.playing ?? 0; $('live').lastElementChild.textContent = s.playing === 1 ? 'player right now' : 'players right now'; document.title = (fresh.length ? `(${fresh.length}) ` : '') + plain;
    if (sure) return; const top = s.reports[0]?.id || 0; if (last !== null && top > last) say(`New report: ${s.reports[0].name}, ${s.reports[0].reason.toLowerCase()}`); last = top;
    fill($('new'), fresh, 'No new reports.', report); fill($('old'), s.reports.filter(r => r.done), 'Nothing here yet.', report); fill($('menu'), s.menu || [], 'Nobody has opened it yet.', opened); fill($('bans'), s.bans, 'Nobody is banned.', b => { const li = el('li'); li.append(el('strong', '', b.name || 'Unknown player'), el('p', '', `Until ${when(b.until)}. Reason: ${b.reason.toLowerCase()}`)); const a = el('div', 'acts'); a.append(act('Lift ban', 'lift', { pid: b.pid })); li.append(a); return li; });
  } catch (e) { if (e.status === 401) { $('desk').hidden = $('tools').hidden = true; $('login').hidden = e.message === 'setup'; if (e.message === 'setup') say('Almost ready. Add a MOD_PASSWORD secret in Cloudflare, then reload this page.'); } else say('No connection. Trying again soon.'); }
}
$('login').onsubmit = async e => { e.preventDefault(); try { await call('login', { password: $('pw').value }); $('pw').value = ''; say(''); load(); } catch (x) { say(x.message); } };
$('out').onclick = async () => { await call('logout', {}).catch(() => {}); location.reload(); };
const bell = async () => { if (!('serviceWorker' in navigator) || !('PushManager' in window)) { $('bell').hidden = true; return; } const s = await (await navigator.serviceWorker.register('sw.js')).pushManager.getSubscription(); if (s && Notification.permission === 'granted') { $('bell').textContent = 'Notices are on'; $('bell').disabled = true; } };
$('bell').onclick = async () => {
  try { if (await Notification.requestPermission() !== 'granted') return say('Notices are blocked for this site. Allow them in your browser settings.'); const reg = await navigator.serviceWorker.ready, raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }); await call('push', { endpoint: s.endpoint }); await bell(); say('Notices are on. You get one for every report, even when this page is closed.'); } catch (e) { say('Notices could not be turned on: ' + e.message); }
};
load(); setInterval(() => { if (!document.hidden) load(); }, 15000); addEventListener('visibilitychange', () => { if (!document.hidden) load(); }); bell().catch(() => {});
