// Ripmonke's server: who is who, reports, bans, and the Ripmonke Moderator Notifier website.
import { DurableObject } from 'cloudflare:workers';
const DAY = 864e5, CARD = 2 * 36e5, TOKEN = DAY / 2, KEEP = 90 * DAY, REPORTS_A_DAY = 5, HERE = 5 * 6e4;
const WATCHED = 45000, CROWD = 30; // while a moderator uses the Gigamonk or the Smite tab, games ask more often, as long as not too many are playing
const LINES = 3000; // so many games can keep a line open, see fetch() in Book
/** What moderators can choose for a player on the website: three bodies, of which a player has one at a time, that nothing can hurt them, the OP menu, the community manager menu, and frost: they are frozen and can't move. Every one is a table. want: what they chose, got: what the player's game was told last. */
const GIFTS = ['giga', 'thragg', 'hello', 'ward', 'op', 'manager', 'frost'], BODIES = ['giga', 'thragg', 'hello'];
const FOREVER = Date.UTC(2100, 0); // the ban hammer: until a moderator lifts it
const DAYS = [1, 7, 30, 35, 60, 90, 150, 0]; // how long a community manager can ban somebody. 0: until a moderator lifts it
const REASONS = ['BULLYING', 'HATEFUL NAME', 'CHEATING', 'OTHER'];
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const EC = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
const reply = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, GET', 'access-control-max-age': '86400' };
const text = (s, n) => String(typeof s === 'string' ? s : '').replace(/[^\p{L}\p{N} _.!?'-]/gu, '').trim().slice(0, n);
// The browser makers' own notification services. Nothing else gets called.
const PUSH = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w.-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)\//;

export default {
  async fetch(req, env) {
    const u = new URL(req.url), api = u.pathname.startsWith('/api/'); if (!api && !u.pathname.startsWith('/mod/')) return env.ASSETS.fetch(req);
    if (api && req.method === 'OPTIONS') return new Response(null, { headers: CORS }); const book = env.BOOK.get(env.BOOK.idFromName('main'));
    if (u.pathname === '/api/live') return (req.headers.get('upgrade') || '').toLowerCase() === 'websocket' ? book.fetch(req) : reply({ error: 'websocket only' }, 426, CORS);
    let body = {}; if (req.method === 'POST') {
      if (!(req.headers.get('content-type') || '').startsWith('application/json')) return reply({ error: 'json only' }, 415, api ? CORS : {});
      if (!api && req.headers.get('origin') !== u.origin) return reply({ error: 'wrong site' }, 403);
      const raw = await req.text(); if (raw.length > 8000) return reply({ error: 'too long' }, 413, api ? CORS : {}); try { body = JSON.parse(raw); } catch { return reply({ error: 'bad json' }, 400, api ? CORS : {}); } if (!body || typeof body !== 'object') body = {};
    }
    const out = await book.handle(req.method + ' ' + u.pathname, body, req.headers.get('cf-connecting-ip') || '', /(?:^|; )mod=([\w.-]+)/.exec(req.headers.get('cookie') || '')?.[1] || '', u.origin);
    return reply(out.body, out.status || 200, { ...(api ? CORS : {}), ...(out.cookie !== undefined ? { 'set-cookie': `mod=${out.cookie}; Path=/mod/; HttpOnly; Secure; SameSite=Strict; Max-Age=${out.cookie ? 2592000 : 0}` } : {}) });
  },
};

export class Book extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql; this.hits = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); ctx.blockConcurrencyWhile(() => this.open()); }
  q(s, ...a) { return this.sql.exec(s, ...a).toArray(); }
  async open() {
    this.q('CREATE TABLE IF NOT EXISTS players (pid TEXT PRIMARY KEY, name TEXT, meta INTEGER, seen INTEGER)'); this.q('CREATE TABLE IF NOT EXISTS bans (pid TEXT PRIMARY KEY, until INTEGER, reason TEXT, by TEXT)');
    this.q('CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, target TEXT, name TEXT, by TEXT, byName TEXT, reason TEXT, done INTEGER DEFAULT 0)'); this.q('CREATE TABLE IF NOT EXISTS push (endpoint TEXT PRIMARY KEY, at INTEGER)');
    this.q('CREATE TABLE IF NOT EXISTS menu (pid TEXT PRIMARY KEY, name TEXT, mod INTEGER, times INTEGER, first INTEGER, last INTEGER)'); this.q('CREATE TABLE IF NOT EXISTS here (pid TEXT PRIMARY KEY, at INTEGER)');
    this.q('CREATE TABLE IF NOT EXISTS access (aid TEXT PRIMARY KEY, pid TEXT, name TEXT, meta INTEGER, state TEXT, at INTEGER, seen INTEGER)'); // who asked for the mod menu. state: ask, yes or no
    if (!this.q('PRAGMA table_info(access)').some(c => c.name === 'again')) this.q('ALTER TABLE access ADD COLUMN again INTEGER DEFAULT 0'); // 1: they were told no and used their one more request
    for (const t of GIFTS) this.q(`CREATE TABLE IF NOT EXISTS ${t} (pid TEXT PRIMARY KEY, want INTEGER, got INTEGER, at INTEGER)`);
    this.q('CREATE TABLE IF NOT EXISTS chills (pid TEXT PRIMARY KEY, by TEXT)'); // who was frozen from the OP menu and not by a moderator, and by whom
    this.q('CREATE TABLE IF NOT EXISTS selves (pid TEXT PRIMARY KEY, was TEXT)'); // who turned themselves into HELLO HELLO with the community manager menu, and which body a moderator had chosen for them before
    this.q('CREATE TABLE IF NOT EXISTS smites (pid TEXT PRIMARY KEY, at INTEGER, until INTEGER, hit INTEGER)'); // whose game the moderators' lightning froze, next to their ban. hit: when their game heard of it
    const K = this.ctx.storage; let k = await K.get('keys');
    if (!k) { const pair = async () => { const p = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']); return { priv: await crypto.subtle.exportKey('jwk', p.privateKey), pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)) }; }; k = { card: await pair(), push: await pair(), salt: b64(crypto.getRandomValues(new Uint8Array(32))) }; await K.put('keys', k); }
    this.keys = k; const priv = j => crypto.subtle.importKey('jwk', j, EC, false, ['sign']); this.cardKey = await priv(k.card.priv); this.pushKey = await priv(k.push.priv); this.cardPub = await crypto.subtle.importKey('raw', unb64(k.card.pub), EC, false, ['verify']); this.salt = await crypto.subtle.importKey('raw', unb64(k.salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    if (!await K.getAlarm()) await K.setAlarm(Date.now() + DAY);
  }
  /** Once a day: forget what is no longer needed. */
  async alarm() { const old = Date.now() - KEEP; this.q('DELETE FROM reports WHERE at < ?', old); this.q('DELETE FROM players WHERE seen < ? AND pid NOT IN (SELECT pid FROM bans WHERE until > ?)', old, Date.now()); /* a ban that lasts keeps its name */ for (const t of GIFTS) this.q(`DELETE FROM ${t} WHERE pid NOT IN (SELECT pid FROM players)`); this.q('DELETE FROM chills WHERE pid NOT IN (SELECT pid FROM players)'); this.q('DELETE FROM selves WHERE pid NOT IN (SELECT pid FROM players)'); this.q('DELETE FROM menu WHERE last < ?', old); this.q('DELETE FROM access WHERE seen < ?', old); this.q('DELETE FROM bans WHERE until < ?', Date.now()); this.q('DELETE FROM smites WHERE until < ?', Date.now()); await this.ctx.storage.setAlarm(Date.now() + DAY); }
  async hash(s) { return b64(await crypto.subtle.sign('HMAC', this.salt, enc.encode(s))); }
  /** Signed text anyone with the public key can check. kind keeps a card from being used as a token. */
  async sign(kind, o) { const p = b64(enc.encode(JSON.stringify({ k: kind, ...o }))); return p + '.' + b64(await crypto.subtle.sign(SIG, this.cardKey, enc.encode(p))); }
  async read(kind, s, late = 0) { try { const [p, g, x] = String(s).split('.'); if (x !== undefined || !g || !await crypto.subtle.verify(SIG, this.cardPub, unb64(g), enc.encode(p))) return null; const o = JSON.parse(dec.decode(unb64(p))); return o.k === kind && o.e + late > Date.now() ? o : null; } catch { return null; } }
  many(key, n, ms) { const now = Date.now(), l = (this.hits.get(key) || []).filter(t => now - t < ms); if (l.length >= n) return true; l.push(now); this.hits.set(key, l); if (this.hits.size > 5000) this.hits.clear(); return false; }
  /** until and left: how long somebody is banned. forever: until a moderator lifts it. smite: until when their game stays frozen, 0 without lightning. */
  ban(pid) { const now = Date.now(), b = this.q('SELECT b.until, b.reason, s.until smite FROM bans b LEFT JOIN smites s ON s.pid = b.pid AND s.until > ? WHERE b.pid = ? AND b.until > ?', now, pid, now)[0]; return b ? { until: b.until, left: b.until - now, forever: b.until >= FOREVER, reason: b.reason, smite: b.smite || 0 } : null; }
  /** The same for the game of whoever it is about: once that knows, the lightning has hit. */
  verdict(pid) { const b = this.ban(pid); if (b?.smite) this.q('UPDATE smites SET hit = ? WHERE pid = ? AND hit = 0', Date.now(), pid); return b; }
  mods() { return String(this.env.MODERATORS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean); }
  /** May this player use the mod menu? 1: their Meta name is on the list, 2: let in with the Authorizer, 0: no. aid: see session(). */
  rank(pid, aid) { const p = this.q('SELECT name, meta FROM players WHERE pid = ?', pid)[0]; return p?.meta && p.name && this.mods().includes(p.name.toLowerCase()) ? 1 : aid && this.asked(aid)?.state === 'yes' ? 2 : 0; }
  asked(aid) { return this.q('SELECT state, at, again FROM access WHERE aid = ?', aid)[0]; }
  /** Were they told no, with no request left? */
  last(aid) { const a = this.asked(aid); return a?.state === 'no' && !!a.again; }
  /** Did the moderators choose this for the player? t: one of GIFTS. */
  has(t, pid) { return !!this.q(`SELECT want FROM ${t} WHERE pid = ?`, pid)[0]?.want; }
  gifts(pid) { return { ...Object.fromEntries(GIFTS.map(t => [t, this.has(t, pid)])), froze: this.froze(pid), mine: !!this.self(pid) }; }
  /** They turned themselves into HELLO HELLO: { was }, or undefined. */
  self(pid) { return this.q('SELECT was FROM selves WHERE pid = ?', pid)[0]; }
  /** Who froze them: self, touch (somebody else with the OP menu), or '' for a moderator and for nobody. */
  froze(pid) { const c = this.has('frost', pid) && this.q('SELECT by FROM chills WHERE pid = ?', pid)[0]; return !c ? '' : c.by === pid ? 'self' : 'touch'; }
  /** The game of this player starts a session: from now on it knows. */
  got(t, pid) { const on = this.has(t, pid); if (on) this.q(`UPDATE ${t} SET got = 1 WHERE pid = ? AND got = 0`, pid); else this.q(`DELETE FROM ${t} WHERE pid = ?`, pid); return on; }
  /** What a moderator chose for this player. by: the player who did it from the OP menu, only for frost. */
  choose(t, pid, on, by = '') {
    if (t === 'op' && on !== true && this.froze(pid) === 'self') this.choose('frost', pid, false); // without that menu they could never thaw
    if (t === 'manager' && on !== true && this.self(pid)) this.change(pid, false); // without that menu they could never change back
    if (BODIES.includes(t)) this.q('DELETE FROM selves WHERE pid = ?', pid); // now it is a moderator's choice
    if (t === 'frost' && on === true && by !== pid && this.rank(pid) === 1) return { status: 403, body: { error: "Moderators can't be frozen" } };
    const now = Date.now(); if (on === true && BODIES.includes(t)) for (const o of BODIES) if (o !== t && this.has(o, pid)) this.choose(o, pid, false); if (on !== true) { this.q(`DELETE FROM ${t} WHERE pid = ? AND got = 0`, pid); this.q(`UPDATE ${t} SET want = 0, at = ? WHERE pid = ? AND want = 1`, now, pid); }
    else { if (!this.q('SELECT pid FROM players WHERE pid = ?', pid).length) return { status: 404, body: { error: 'That player is not there any more' } }; this.q(`INSERT INTO ${t} VALUES (?, 1, 0, ?) ON CONFLICT(pid) DO UPDATE SET want = 1, at = excluded.at WHERE want = 0`, pid, now); }
    if (t === 'frost') { this.q('DELETE FROM chills WHERE pid = ?', pid); if (on === true && by) this.q('INSERT INTO chills VALUES (?, ?)', pid, by); }
    this.tell(pid, 'news'); return { body: { ok: true } };
  }
  /** A community manager turns into HELLO HELLO, or back into what they were. */
  change(pid, on) { const me = this.self(pid); if (!on) { const r = this.choose('hello', pid, false); return me?.was ? this.choose(me.was, pid, true) : r; } const was = BODIES.find(t => this.has(t, pid)) || '', r = this.choose('hello', pid, true); this.q('INSERT INTO selves VALUES (?, ?)', pid, was); return r; }
  chosen(t) { return this.q(`SELECT g.*, p.name, p.meta, h.at IS NOT NULL here FROM ${t} g JOIN players p ON p.pid = g.pid LEFT JOIN here h ON h.pid = g.pid ORDER BY g.at DESC LIMIT 300`); }
  /** Four digits that the scanner and the Authorizer both show, because in a browser anybody can type any name. */
  code(aid) { return String([...aid].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9000, 7) + 1000); }
  /** The Meta app's id and secret, without spaces that came along when copying. */
  app() { return { id: String(this.env.META_APP_ID || '').trim(), secret: String(this.env.META_APP_SECRET || '').trim() }; }
  /** Does Meta accept the app secret? Compares its answer with the one for a secret that is surely wrong. Says nothing about the secret itself. */
  async health() {
    const { id, secret } = this.app(); if (!id || !secret) return { body: { secret: 'missing' } }; if (this.checked && Date.now() - this.checked.at < 20000) return { body: { secret: this.checked.is } };
    const ask = async s => { const o = await (await fetch((this.env.META_URL || 'https://graph.oculus.com') + '/user_nonce_validate', { method: 'POST', body: new URLSearchParams({ access_token: `OC|${id}|${s}`, nonce: 'check', user_id: '1' }) })).json(); return o?.error ? [o.error.type, o.error.code, o.error.error_subcode].join() : 'fine'; };
    let is = 'unknown'; try { const [mine, wrong] = await Promise.all([ask(secret), ask('0'.repeat(32))]); if (wrong !== 'fine') is = mine === wrong ? 'wrong' : 'ok'; } catch { /* Meta can't be reached */ } this.checked = { at: Date.now(), is }; return { body: { secret: is } };
  }
  /** Asks Meta whether this really is the player, and what their name is. */
  async meta(m) {
    const { id, secret } = this.app(); if (!id || !secret || !/^\d{1,30}$/.test(m?.id) || typeof m.nonce !== 'string' || !m.nonce || m.nonce.length > 1000) return null;
    const base = this.env.META_URL || 'https://graph.oculus.com', token = `OC|${id}|${secret}`;
    try {
      const v = await (await fetch(base + '/user_nonce_validate', { method: 'POST', body: new URLSearchParams({ access_token: token, nonce: m.nonce, user_id: m.id }) })).json(); if (v?.is_valid !== true) return null;
      const n = await (await fetch(`${base}/${m.id}?` + new URLSearchParams({ access_token: token, fields: 'id,alias' }))).json(); let name = n?.alias;
      // the documented way to the name: with the player's own access token. It has to be the same player.
      if (!name && typeof m.key === 'string' && m.key && m.key.length < 1000) { const o = await (await fetch(base + '/me?' + new URLSearchParams({ access_token: m.key, fields: 'id,alias' }))).json(); if (String(o?.id) === m.id) name = o.alias; }
      return { id: m.id, name: text(name, 32) };
    } catch { return null; }
  }
  async handle(path, b, ip, cookie, origin) {
    const f = { 'GET /api/config': () => ({ key: this.keys.card.pub, app: this.app().id, reasons: REASONS }), 'GET /api/health': () => this.health(), 'POST /api/session': () => this.session(b, ip), 'POST /api/check': () => this.check(b), 'POST /api/report': () => this.report(b, origin), 'POST /api/hammer': () => this.hammer(b), 'POST /api/frost': () => this.chill(b), 'POST /api/ban': () => this.exile(b), 'POST /api/entity': () => this.entity(b), 'POST /api/menu': () => this.opened(b), 'POST /api/here': () => this.here(b), 'POST /api/access': () => this.access(b, ip, origin), 'POST /mod/login': () => this.login(b, ip) }[path];
    if (f) { const r = await f(); return r.body ? r : { body: r }; }
    if (path.startsWith('GET /mod/') && !this.env.MOD_PASSWORD) return { status: 401, body: { error: 'setup' } };
    const who = path.includes(' /mod/') && await this.read('mod', cookie); if (!who || who.w !== await this.hash('pw' + this.env.MOD_PASSWORD)) return { status: path.includes(' /mod/') ? 401 : 404, body: { error: 'log in' } };
    return this.moderate(path, b);
  }
  async session(b, ip) {
    const old = b.token && await this.read('token', b.token); if (old && !b.meta ? this.many('S' + old.p, 300, 36e5) : this.many('s' + ip, 60, 36e5)) return { status: 429, body: { error: 'TOO MANY TRIES. WAIT A WHILE' } }; // who is known has a limit of their own: every freeze and thaw takes a session
    let pid, name = '', meta = false;
    if (b.meta) { const m = await this.meta(b.meta); if (!m) return { status: 401, body: { error: 'META DID NOT CONFIRM YOUR ACCOUNT' } }; pid = 'm' + (await this.hash('m' + m.id)).slice(0, 22); name = m.name; meta = true; }
    else if (old) { pid = old.p; const r = this.q('SELECT name, meta FROM players WHERE pid = ?', pid)[0]; if (old.m && !r) return { status: 401, body: { error: 'START THE GAME AGAIN' } }; name = r?.name || ''; meta = !!old.m; }
    else { if (typeof b.dev !== 'string' || !/^[\w-]{8,64}$/.test(b.dev)) return { status: 400, body: { error: 'NO DEVICE' } }; pid = 'd' + (await this.hash('d' + b.dev)).slice(0, 22); }
    // what the Authorizer lets in. For a browser that is a key only this server ever hears: the device id also goes to whoever hosts a room, who could pretend to be you with it.
    const aid = meta ? pid : typeof b.key === 'string' && /^[\w-]{20,80}$/.test(b.key) ? 'k' + (await this.hash('k' + b.key)).slice(0, 22) : old?.a || '';
    const now = Date.now(), called = meta ? name : text(b.name, 12); this.q('INSERT INTO players VALUES (?, ?, ?, ?) ON CONFLICT(pid) DO UPDATE SET name = excluded.name, seen = excluded.seen', pid, called, meta ? 1 : 0, now); this.q('UPDATE access SET seen = ?, name = ?, pid = ? WHERE aid = ?', now, called, pid, aid);
    const token = await this.sign('token', { p: pid, a: aid, m: meta ? 1 : 0, e: meta && old && !b.meta ? old.e : now + TOKEN }), ban = this.verdict(pid), mod = !!this.rank(pid, aid);
    if (ban) return { pid, token, ban }; const G = Object.fromEntries(GIFTS.map(t => [t, this.got(t, pid)])); // on the card, g: 1 Gigamonk, 2 Thragg, 3 HELLO HELLO. i: invincible. o: has the OP menu. c: has the community manager menu. f: frozen
    return { pid, token, name: meta ? name : '', mod, ...G, froze: this.froze(pid), mine: !!this.self(pid), ask: this.asked(aid)?.state || '', last: this.last(aid), code: this.asked(aid)?.state === 'ask' ? this.code(aid) : '', card: await this.sign('card', { p: pid, n: meta ? name : '', m: mod ? 1 : 0, g: G.giga ? 1 : G.thragg ? 2 : G.hello ? 3 : 0, i: G.ward ? 1 : 0, o: G.op ? 1 : 0, c: G.manager ? 1 : 0, f: G.frost ? 1 : 0, pub: typeof b.pub === 'string' && /^[\w-]{87}$/.test(b.pub) ? b.pub : '', e: now + CARD }) };
  }
  // ---- the line. A game that is being played keeps it open, so that a ban, lightning or the end of either arrives at once. It costs next to nothing: Cloudflare puts this object to sleep and keeps the lines open meanwhile
  /** The first message has to be the player's token. After that only the server talks, one word at a time: free, banned or smitten, or news when a moderator changed something else. The game then asks for the details with session(). */
  async fetch(req) {
    const now = Date.now(), all = this.ctx.getWebSockets(); for (const w of all) { const o = w.deserializeAttachment(); if (!o?.p && now - (o?.at || 0) > 15000) w.close(4001, 'no token'); }
    if (all.length >= LINES || this.many('w' + (req.headers.get('cf-connecting-ip') || ''), 200, 36e5)) return reply({ error: 'TOO MANY' }, 429); const { 0: theirs, 1: mine } = new WebSocketPair(); this.ctx.acceptWebSocket(mine); mine.serializeAttachment({ at: now }); return new Response(null, { status: 101, webSocket: theirs });
  }
  async webSocketMessage(w, m) { if (w.deserializeAttachment()?.p) return; const me = typeof m === 'string' && m.length < 1500 ? await this.read('token', m) : null; if (!me) return w.close(4001, 'token'); w.serializeAttachment({ p: me.p }); w.send(this.fate(me.p)); }
  webSocketClose(w) { try { w.close(); } catch { /* closed already */ } }
  webSocketError() { /* the game calls again */ }
  fate(pid) { const b = this.ban(pid); return b?.smite ? 'smitten' : b ? 'banned' : 'free'; }
  tell(pid, word = this.fate(pid)) { for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment()?.p === pid) try { w.send(word); } catch { /* it just closed */ } }
  /** Am I banned, and is anybody in my room? struck: who of them because of lightning. off: which of `mods` may not use the menu any more. deop: which of `ops` not the OP menu. decm: which of `cms` not the community manager menu. cold: who of them is frozen. */
  async check(b) { const me = await this.read('token', b.token); if (!me) return { status: 401, body: { error: 'log in' } }; const some = a => (Array.isArray(a) ? a : []).filter(p => typeof p === 'string' && p.length < 40).slice(0, 20); return { ban: this.verdict(me.p), ...this.gifts(me.p), gone: some(b.pids).filter(p => this.ban(p)), struck: some(b.pids).filter(p => this.ban(p)?.smite), off: some(b.mods).filter(p => !this.rank(p) && !this.q("SELECT aid FROM access WHERE pid = ? AND state = 'yes'", p).length), deop: some(b.ops).filter(p => !this.has('op', p)), decm: some(b.cms).filter(p => !this.has('manager', p)), cold: some(b.pids).filter(p => this.has('frost', p)) }; }
  /** Which row of the Authorizer belongs to this login. */
  aid(me) { return me.a || (me.m ? me.p : ''); }
  /** A game that is being played says so every two minutes, and hears how many others do and what the moderators decided about it. soon: ask again in ten seconds, because a moderator is looking. */
  async here(b) { const me = await this.read('token', b.token); if (!me) return { status: 401, body: { error: 'START THE GAME AGAIN' } }; if (!this.ban(me.p) && !this.many('h' + me.p, 500, 36e5)) this.q('INSERT INTO here VALUES (?, ?) ON CONFLICT(pid) DO UPDATE SET at = excluded.at WHERE excluded.at - here.at > 60000', me.p, Date.now()); const n = this.playing(); return { n, ban: this.verdict(me.p), ...this.gifts(me.p), soon: n <= CROWD && Date.now() - (this.looked || 0) < WATCHED, mod: !this.ban(me.p) && !!this.rank(me.p, this.aid(me)), ask: this.asked(this.aid(me))?.state || '', last: this.last(this.aid(me)) }; }
  /** Whoever was not heard from for five minutes has left, and is forgotten here. */
  playing() { this.q('DELETE FROM here WHERE at < ?', Date.now() - HERE); return this.q('SELECT COUNT(*) n FROM here')[0].n; }
  /** Somebody who is no moderator put a hand on the scanner. The moderators decide on the website, under Authorizer. After a no they can ask one more time, whenever they like. A second no is final, unless a moderator changes their mind. */
  async access(b, ip, origin) {
    const me = await this.read('token', b.token), aid = me && this.aid(me), p = aid && this.q('SELECT name, meta FROM players WHERE pid = ?', me.p)[0]; if (!p) return { status: 401, body: { error: 'START THE GAME AGAIN' } };
    if (this.ban(me.p)) return { status: 403, body: { error: 'YOU ARE BANNED' } }; if (this.rank(me.p, aid)) return { state: 'yes' };
    const now = Date.now(), was = this.asked(aid), code = this.code(aid); if (was?.state === 'ask') return { state: 'ask', code }; if (was?.state === 'no' && was.again) return { state: 'no' };
    if (this.many('a' + ip, 5, 36e5) || this.q("SELECT COUNT(*) n FROM access WHERE state = 'ask'")[0].n >= 200) return { status: 429, body: { error: 'TOO MANY REQUESTS. TRY AGAIN LATER' } };
    this.q("INSERT INTO access (aid, pid, name, meta, state, at, seen, again) VALUES (?, ?, ?, ?, 'ask', ?, ?, 0) ON CONFLICT(aid) DO UPDATE SET pid = excluded.pid, name = excluded.name, state = 'ask', at = excluded.at, seen = excluded.seen, again = 1", aid, me.p, p.name || 'MONKE', p.meta, now, now); this.ctx.waitUntil(this.notify(origin)); return { state: 'ask', code };
  }
  /** Somebody opened the mod menu. Whether they are a moderator is decided here, not by the game. */
  async opened(b) {
    const me = await this.read('token', b.token); if (!me) return { status: 401, body: { error: 'START THE GAME AGAIN' } }; if (this.many('m' + me.p, 60, 36e5)) return { ok: true };
    const p = this.q('SELECT name, meta FROM players WHERE pid = ?', me.p)[0]; if (!p) return { status: 401, body: { error: 'START THE GAME AGAIN' } }; const now = Date.now(), mod = this.rank(me.p, this.aid(me));
    this.q('INSERT INTO menu VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT(pid) DO UPDATE SET name = excluded.name, mod = excluded.mod, times = times + 1, last = excluded.last', me.p, p.name || 'MONKE', mod, now, now); return { ok: true };
  }
  async report(b, origin) {
    const me = await this.read('token', b.token), t = await this.read('card', b.card, DAY); if (!me) return { status: 401, body: { error: 'START THE GAME AGAIN' } }; if (!t) return { status: 400, body: { error: 'THAT PLAYER IS UNKNOWN' } }; if (t.p === me.p) return { status: 400, body: { error: "YOU CAN'T REPORT YOURSELF" } };
    const reason = REASONS.includes(b.reason) ? b.reason : 'OTHER', now = Date.now(); if (this.ban(me.p)) return { status: 403, body: { error: 'YOU ARE BANNED' } };
    if (this.q('SELECT id FROM reports WHERE by = ? AND target = ? AND at > ?', me.p, t.p, now - DAY).length) return { status: 409, body: { error: 'YOU REPORTED THEM TODAY ALREADY' } };
    if (this.q('SELECT COUNT(*) n FROM reports WHERE by = ? AND at > ?', me.p, now - DAY)[0].n >= REPORTS_A_DAY) return { status: 429, body: { error: 'TOO MANY REPORTS TODAY' } };
    const nm = (p, d) => this.q('SELECT name FROM players WHERE pid = ?', p)[0]?.name || d, name = t.n || nm(t.p, text(b.name, 12)) || 'MONKE'; this.q('INSERT INTO reports (at, target, name, by, byName, reason) VALUES (?, ?, ?, ?, ?, ?)', now, t.p, name, me.p, nm(me.p, 'MONKE'), reason);
    const n = this.q('SELECT COUNT(DISTINCT by) n FROM reports WHERE target = ? AND done = 0 AND at > ?', t.p, now - DAY)[0].n, need = Math.max(1, +this.env.REPORTS_TO_BAN || 1), safe = this.mods().includes(String(t.n).toLowerCase()) && !!t.m;
    const banned = n >= need && !safe; if (banned && !(this.ban(t.p)?.until > now + DAY)) this.setBan(t.p, 1, reason, 'reports'); this.ctx.waitUntil(this.notify(origin)); return { ok: true, banned };
  }
  /** Somebody with the OP menu touched a player with the ban hammer. That ban has no end: a moderator has to lift it on the website. The server decides whether they may do that, not the game. */
  async hammer(b) {
    const me = await this.read('token', b.token), t = await this.read('card', b.card, DAY), no = (status, error) => ({ status, body: { error } }); if (!me) return no(401, 'START THE GAME AGAIN'); if (!t) return no(400, 'THAT PLAYER IS UNKNOWN'); if (t.p === me.p) return no(400, "YOU CAN'T BAN YOURSELF");
    if (this.ban(me.p) || !this.has('op', me.p)) return no(403, 'YOU HAVE NO OP MENU ANY MORE'); if (this.has('frost', me.p)) return no(403, 'YOU ARE FROZEN'); if (this.rank(t.p) === 1) return no(403, "MODERATORS CAN'T BE BANNED"); if (this.has('ward', t.p)) return no(403, 'THEY ARE INVINCIBLE'); if (this.many('b' + me.p, 60, 36e5)) return no(429, 'TOO MANY BANS. WAIT A WHILE');
    if (!this.q('SELECT pid FROM players WHERE pid = ?', t.p).length) this.q('INSERT INTO players VALUES (?, ?, ?, ?)', t.p, t.n || text(b.name, 12), t.n ? 1 : 0, Date.now()); this.q('DELETE FROM here WHERE pid = ?', t.p); this.setBan(t.p, Infinity, 'BAN HAMMER', me.p); return { ok: true };
  }
  /** Somebody with the OP menu freezes or thaws a player they touched, or without a card themselves. What a moderator froze on the website only thaws there. */
  async chill(b) {
    const me = await this.read('token', b.token), no = (status, error) => ({ status, body: { error } }); if (!me) return no(401, 'START THE GAME AGAIN'); const t = b.card === undefined ? me : await this.read('card', b.card, DAY); if (!t) return no(400, 'THAT PLAYER IS UNKNOWN'); const self = t.p === me.p;
    if (this.ban(me.p) || !this.has('op', me.p)) return no(403, 'YOU HAVE NO OP MENU ANY MORE'); if (!self && this.has('frost', me.p)) return no(403, 'YOU ARE FROZEN'); if (this.many('f' + me.p, 200, 36e5)) return no(429, 'TOO MUCH FREEZING. WAIT A WHILE');
    const on = b.on === true, was = this.froze(t.p); if (on === this.has('frost', t.p)) return { ok: true }; if (on && !self && this.rank(t.p) === 1) return no(403, "MODERATORS CAN'T BE FROZEN"); if (!on && (self ? was !== 'self' : !was)) return no(403, self ? 'YOU CAN ONLY THAW WHAT YOU FROZE YOURSELF' : 'ONLY A MODERATOR CAN THAW THEM');
    return this.choose('frost', t.p, on, me.p);
  }
  /** Somebody with the community manager menu, who is allowed to do something right now: { me }, or { no } with the reason. */
  async managing(b) { const me = await this.read('token', b.token), no = (status, error) => ({ no: { status, body: { error } } }); return !me ? no(401, 'START THE GAME AGAIN') : this.ban(me.p) || !this.has('manager', me.p) ? no(403, 'YOU ARE NO COMMUNITY MANAGER ANY MORE') : this.has('frost', me.p) ? no(403, 'YOU ARE FROZEN') : { me }; }
  /** A community manager bans a player from the whole game. days: one of DAYS. */
  async exile(b) {
    const { me, no } = await this.managing(b), t = await this.read('card', b.card, DAY), not = (status, error) => ({ status, body: { error } }); if (no) return no; if (!t) return not(400, 'THAT PLAYER IS UNKNOWN'); if (t.p === me.p) return not(400, "YOU CAN'T BAN YOURSELF"); if (!DAYS.includes(b.days)) return not(400, 'PICK HOW LONG');
    if (this.rank(t.p) || this.q("SELECT aid FROM access WHERE pid = ? AND state = 'yes'", t.p).length) return not(403, "MODERATORS CAN'T BE BANNED"); if (this.many('b' + me.p, 60, 36e5)) return not(429, 'TOO MANY BANS. WAIT A WHILE');
    if (!this.q('SELECT pid FROM players WHERE pid = ?', t.p).length) this.q('INSERT INTO players VALUES (?, ?, ?, ?)', t.p, t.n || text(b.name, 12), t.n ? 1 : 0, Date.now()); this.q('DELETE FROM here WHERE pid = ?', t.p); const until = b.days ? Date.now() + b.days * DAY : FOREVER; if (!(this.ban(t.p)?.until > until)) this.setBan(t.p, b.days || Infinity, 'COMMUNITY MANAGER', me.p); return { ok: true };
  }
  /** A community manager becomes HELLO HELLO (on), or stops. What a moderator chose on the website only ends there. */
  async entity(b) {
    const { me, no } = await this.managing(b); if (no) return no; const on = b.on === true; if (this.many('e' + me.p, 120, 36e5)) return { status: 429, body: { error: 'TOO MANY CHANGES. WAIT A WHILE' } }; if (on === this.has('hello', me.p)) return { ok: true };
    return !on && !this.self(me.p) ? { status: 403, body: { error: 'ONLY A MODERATOR CAN CHANGE YOU BACK' } } : this.change(me.p, on);
  }
  /** by: moderator, reports, or whoever swung the ban hammer. */
  setBan(pid, days, reason, by) { this.q('INSERT INTO bans VALUES (?, ?, ?, ?) ON CONFLICT(pid) DO UPDATE SET until = excluded.until, reason = excluded.reason, by = excluded.by', pid, Number.isFinite(days) ? Date.now() + days * DAY : FOREVER, reason, by); this.tell(pid); }
  /** Lightning: the game of this player freezes for a day, and they are banned for a day, or for longer if they already were. */
  smite(pid) {
    if (!this.q('SELECT pid FROM players WHERE pid = ?', pid).length) return { status: 404, body: { error: 'That player is not there any more' } }; if (this.rank(pid) === 1) return { status: 403, body: { error: "Moderators can't be smitten" } };
    const now = Date.now(); this.q('INSERT INTO smites VALUES (?, ?, ?, 0) ON CONFLICT(pid) DO UPDATE SET at = excluded.at, until = excluded.until, hit = 0', pid, now, now + DAY); this.q('DELETE FROM here WHERE pid = ?', pid); if (this.ban(pid)?.until > now + DAY) this.tell(pid); else this.setBan(pid, 1, 'SMITTEN', 'moderator'); return { body: { ok: true } };
  }
  // ---- the website
  async login(b, ip) { const pw = this.env.MOD_PASSWORD; if (!pw) return { status: 401, body: { error: 'setup' } }; if (this.many('l' + ip, 8, 9e5)) return { status: 429, body: { error: 'Too many tries. Wait 15 minutes.' } }; const w = await this.hash('pw' + pw); if (typeof b.password !== 'string' || await this.hash('pw' + b.password) !== w) return { status: 401, body: { error: 'Wrong password' } }; return { body: { ok: true }, cookie: await this.sign('mod', { w, e: Date.now() + 30 * DAY }) }; }
  moderate(path, b) {
    const pid = typeof b.pid === 'string' ? b.pid.slice(0, 40) : '', aid = typeof b.aid === 'string' ? b.aid.slice(0, 40) : '';
    if (path === 'GET /mod/state' || path === 'GET /mod/watch') { const now = Date.now(); if (path === 'GET /mod/watch') this.looked = now; return { body: { push: this.keys.push.pub, playing: this.playing(), players: this.q('SELECT h.pid, p.name, p.meta FROM here h JOIN players p ON p.pid = h.pid ORDER BY p.name COLLATE NOCASE LIMIT 300'), lately: this.q('SELECT pid, name, meta, seen FROM players WHERE seen > ? AND pid NOT IN (SELECT pid FROM here) ORDER BY seen DESC LIMIT 200', now - 7 * DAY), ...Object.fromEntries(GIFTS.map(t => [t, this.chosen(t)])), forever: FOREVER, reports: this.q('SELECT r.*, b.until FROM reports r LEFT JOIN bans b ON b.pid = r.target AND b.until > ? ORDER BY r.id DESC LIMIT 200', now), menu: this.q('SELECT m.*, b.until FROM menu m LEFT JOIN bans b ON b.pid = m.pid AND b.until > ? ORDER BY m.last DESC LIMIT 200', now), smites: this.q('SELECT s.*, p.name, p.meta, b.until ban FROM smites s JOIN players p ON p.pid = s.pid LEFT JOIN bans b ON b.pid = s.pid WHERE s.until > ? ORDER BY s.at DESC LIMIT 200', now), bans: this.q('SELECT b.*, p.name, w.name byName FROM bans b LEFT JOIN players p ON p.pid = b.pid LEFT JOIN players w ON w.pid = b.by WHERE b.until > ? ORDER BY b.until DESC, b.rowid DESC LIMIT 200', now),
      access: this.q('SELECT a.aid, a.pid, a.name, a.meta, a.state, a.at, a.again, b.until FROM access a LEFT JOIN bans b ON b.pid = a.pid AND b.until > ? ORDER BY a.at DESC LIMIT 400', now).map(a => ({ ...a, code: this.code(a.aid) })), mods: String(this.env.MODERATORS || '').split(',').map(s => s.trim()).filter(Boolean) } }; }
    if ((path === 'POST /mod/allow' || path === 'POST /mod/deny') && aid) { if (path === 'POST /mod/allow') this.q("UPDATE access SET state = 'yes', at = ?, again = 0 WHERE aid = ?", Date.now(), aid); else this.q("UPDATE access SET state = 'no', at = ? WHERE aid = ?", Date.now(), aid); return { body: { ok: true } }; }
    if (path.startsWith('POST /mod/') && GIFTS.includes(path.slice(10)) && pid) return this.choose(path.slice(10), pid, b.on);
    if (path === 'POST /mod/done') { this.q('UPDATE reports SET done = 1 WHERE id = ?', b.id | 0); return { body: { ok: true } }; }
    if (path === 'POST /mod/smite' && pid) return this.smite(pid);
    if (path === 'POST /mod/lift' && pid) { this.q('DELETE FROM bans WHERE pid = ?', pid); this.q('DELETE FROM smites WHERE pid = ?', pid); this.q('UPDATE reports SET done = 1 WHERE target = ?', pid); this.tell(pid); return { body: { ok: true } }; }
    if (path === 'POST /mod/ban' && pid) { this.setBan(pid, Math.max(1, Math.min(30, b.days | 0)), 'MODERATOR', 'moderator'); return { body: { ok: true } }; }
    if (path === 'POST /mod/forget' && pid) { this.q('DELETE FROM players WHERE pid = ?', pid); this.q('DELETE FROM reports WHERE target = ? OR by = ?', pid, pid); this.q('DELETE FROM bans WHERE pid = ?', pid); this.q('DELETE FROM menu WHERE pid = ?', pid); this.q('DELETE FROM access WHERE pid = ?', pid); this.q('DELETE FROM here WHERE pid = ?', pid); for (const t of GIFTS) this.q(`DELETE FROM ${t} WHERE pid = ?`, pid); this.q('DELETE FROM smites WHERE pid = ?', pid); this.q('DELETE FROM chills WHERE pid = ? OR by = ?', pid, pid); this.q('DELETE FROM selves WHERE pid = ?', pid); this.tell(pid); return { body: { ok: true } }; }
    if (path === 'POST /mod/push') { if (typeof b.endpoint !== 'string' || !PUSH.test(b.endpoint) || b.endpoint.length > 1500) return { status: 400, body: { error: 'This browser is not supported' } }; this.q('INSERT OR REPLACE INTO push VALUES (?, ?)', b.endpoint, Date.now()); return { body: { ok: true } }; }
    if (path === 'POST /mod/logout') return { body: { ok: true }, cookie: '' };
    return { status: 404, body: { error: 'unknown' } };
  }
  /** Wakes up every moderator's browser. The message has no text in it, so nothing personal goes through other companies. */
  async notify(origin) {
    const send = this.pushFetch || fetch; await Promise.allSettled(this.q('SELECT endpoint FROM push').map(async ({ endpoint }) => {
      const j = o => b64(enc.encode(JSON.stringify(o))), h = j({ typ: 'JWT', alg: 'ES256' }) + '.' + j({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: origin }), sig = b64(await crypto.subtle.sign(SIG, this.pushKey, enc.encode(h)));
      const r = await send(endpoint, { method: 'POST', headers: { ttl: '86400', urgency: 'high', authorization: `vapid t=${h}.${sig}, k=${this.keys.push.pub}` } }); if (r.status === 404 || r.status === 410) this.q('DELETE FROM push WHERE endpoint = ?', endpoint);
    }));
  }
}
