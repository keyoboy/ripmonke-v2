// Who you are, according to the Ripmonke server. The server signs a card for every player; everybody else can check it.
const raw = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), bytes = s => new TextEncoder().encode(s), CURVE = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' };
const BEAT = 12e4; // a game that is being played says so this often
const RUSH = 1e4, RUSHED = 6e5; // but every ten seconds in the ten minutes after you asked for the mod menu, and while the server wants it that way
const TRIES = [2, 5, 15, 30, 60]; // seconds between attempts to reach the server
const PING = 45000, REDIAL = [2, 5, 15, 60, 300]; // the line to the server: how often it says it is still there, and seconds between attempts to get it back
/** The Store app starts the game with #app=1 and either &meta=<user id>.<one-time code>&key=<access token> or &why=<what went wrong>. Taken out of the address at once. */
export function launchInfo(loc = location, hist = history, pwa = typeof window !== 'undefined' && window.getDigitalGoodsService !== undefined) {
  const h = String(loc.hash || ''), get = k => { try { return decodeURIComponent(new RegExp(`[#&]${k}=([^&]*)`).exec(h)?.[1] || ''); } catch { return ''; } }; if (h) hist.replaceState(null, '', loc.pathname + loc.search);
  const m = /^(\d{1,30})\.(.+)$/.exec(get('meta')), app = get('app') === '1' || !!m, why = get('why'); if (m && !/^0+$/.test(m[1])) return { app, login: { id: m[1], nonce: m[2], key: get('key') }, why: '' };
  return { app: app || pwa, login: null, why: m || why === 'id' ? 'META GAVE NO USER ID. ALLOW USER ID IN DATA USE CHECKUP' : why === 'slow' ? 'META LOGIN TOOK TOO LONG. CLOSE THE APP AND OPEN IT AGAIN' : why ? 'META LOGIN FAILED: ' + why.slice(0, 70).toUpperCase() : app ? 'THE APP GOT NO META LOGIN. UPDATE THE APP' : pwa ? 'THE META LOGIN GOT LOST. CLOSE THE APP AND OPEN IT AGAIN' : 'THIS IS THE BROWSER VERSION. OPEN RIPMONKE FROM YOUR LIBRARY' };
}
/** What the moderators chose for you on their website. suit: 1 Gigamonk, 2 Thragg, 3 HELLO HELLO. ward: invincible. op: you have the OP menu. manager: you have the community manager menu. turned: you made yourself HELLO HELLO with it. ice: you are frozen. froze: by whom, self, touch or '' for a moderator. */
const gifts = o => ({ suit: o.giga ? 1 : o.thragg ? 2 : o.hello ? 3 : 0, ward: !!o.ward, op: !!o.op, manager: !!o.manager, turned: !!o.mine, ice: !!o.frost, froze: (o.frost && o.froze) || '' });
export class Account {
  /** changed(): something about you is different now. secret: a key that only the server ever gets to see, see session() in server/worker.js. */
  constructor({ url, store, device, secret = '', name = '', login = null, why = '', changed = () => {}, fetch: f = (...a) => fetch(...a), Socket = globalThis.WebSocket }) { Object.assign(this, { url, store, device, secret, login, why, changed, f, Socket, line: null, drops: 0, typed: name, asked: '', last: false, /* they said no, and you can't ask again */ code: '', askedAt: 0, state: url ? 'busy' : 'off', name: '', mod: false, suit: 0, ward: false, op: false, manager: false, turned: false, ice: false, froze: '', card: '', pid: '', token: '', until: 0, forever: false, smite: 0, reason: '', recent: new Map(), tries: 0, timer: 0 }); try { this.token = store?.getItem('rm2-token') || ''; } catch { /* private mode */ } }
  get on() { return !!this.url; }
  async call(path, body) { const r = await this.f(this.url + '/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined), o = await r.json(); if (!r.ok) throw Object.assign(new Error(o.error || 'SERVER PROBLEM'), { told: true, status: r.status }); return o; }
  async start() {
    if (!this.on) return; clearTimeout(this.timer);
    try {
      this.key ||= await crypto.subtle.importKey('raw', raw((await this.call('config')).key), CURVE, false, ['verify']); let o;
      this.mine ||= await crypto.subtle.generateKey(CURVE, false, ['sign', 'verify']); this.pub ||= b64(await crypto.subtle.exportKey('raw', this.mine.publicKey));
      const as = x => this.call('session', { dev: this.device, key: this.secret, pub: this.pub, name: this.typed, ...x });
      if (this.login) { const meta = this.login; this.login = null; try { o = await as({ meta }); } catch (e) { if (!e.told) { this.login = meta; throw e; } this.why = e.message; } if (o && !o.name && !o.ban) this.why = 'META GAVE NO NAME. ALLOW USER PROFILE IN DATA USE CHECKUP'; }
      if (!o && this.token) { try { o = await as({ token: this.token }); } catch (e) { if (!e.told || e.status === 429) throw e; } }
      this.take(o || await as({})); this.tries = 0;
    } catch (e) { if (!this.card && !(this.smite > Date.now())) { /* pulling the plug does not end a smite */ this.state = 'fail'; this.smite = 0; this.reason = e.told ? e.message : "CAN'T REACH THE RIPMONKE SERVER"; this.changed(); } this.timer = setTimeout(() => this.start(), TRIES[Math.min(this.tries++, TRIES.length - 1)] * 1000); }
  }
  take(o) {
    this.pid = o.pid; this.token = o.token; try { this.store?.setItem('rm2-token', o.token); } catch { /* private mode */ }
    if (o.ban) this.banned(o.ban); else { Object.assign(this, { state: 'ok', name: o.name || '', mod: !!o.mod, ...gifts(o), asked: o.ask || '', last: !!o.last, code: o.code || '', card: o.card, until: 0, forever: false, smite: 0, reason: '' }); this.timer = setTimeout(() => this.start(), 36e5); this.changed(); if (this.owed) this.opened(); } // cards last two hours
  }
  /** smite: until when the moderators' lightning keeps the game frozen, or 0. forever: until a moderator lifts the ban. All times by the clock of this device, which may be wrong. */
  banned(b) {
    const now = Date.now(), off = b.left ? now + b.left - b.until : 0, until = b.until + off, smite = b.smite ? b.smite + off : 0; Object.assign(this, { state: 'banned', until, smite, forever: !!b.forever, reason: b.reason || '', mod: false, op: false, manager: false, asked: '', card: '' });
    clearTimeout(this.timer); this.timer = setTimeout(() => this.start(), Math.min(6e5, Math.max(5000, Math.min(until, smite || Infinity) - now + 2000))); this.changed();
  }
  /** How the server calls the state you are in. */
  get fate() { return this.state !== 'banned' ? 'free' : this.smite ? 'smitten' : 'banned'; }
  /** Keeps a line to the server open while you play (on), so that lightning, a ban or the end of either gets here at once. Without it, here() and check() bring the news a little later. Call it often. */
  listen(on) {
    const now = Date.now(), w = this.line; if (!on || !this.on || !this.Socket) { if (w) { this.line = null; w.close(); } return; }
    if (w) { if (now - w.heard > PING * 2.5) { this.line = null; w.close(); } else if (now - w.said > PING) { w.said = now; try { w.send('ping'); } catch { /* still opening */ } } return; } if (!['ok', 'banned'].includes(this.state) || !this.token || now < (this.redial || 0)) return;
    this.redial = now + REDIAL[Math.min(this.drops++, REDIAL.length - 1)] * 1000; let n; try { n = new this.Socket(this.url.replace(/^http/, 'ws') + '/api/live'); } catch { return; } this.line = n; n.heard = n.said = now;
    n.onopen = () => n.send(this.token); n.onclose = n.onerror = () => { if (this.line === n) this.line = null; }; n.onmessage = e => { if (this.line !== n) return; n.heard = Date.now(); this.drops = 0; if (['free', 'banned', 'smitten'].includes(e.data)) this.news(e.data); else if (e.data === 'news' && this.state === 'ok') this.start(); /* what the moderators chose for you comes with a session */ };
  }
  /** The server said over the line how you stand. Bad news is fetched with here(), because that is never refused for asking too often. */
  async news(fate) { if (fate !== this.fate && fate !== 'free' && this.state === 'ok') { this.beat = 0; await this.here(); } if (fate !== this.fate) this.start(); }
  /** Why you can't play online right now, or ''. */
  get stop() { return { off: '', ok: '', busy: 'CHECKING YOUR ACCOUNT. TRY AGAIN', fail: this.reason, banned: this.forever ? `BANNED UNTIL A MODERATOR LIFTS IT: ${this.reason}` : `BANNED UNTIL ${new Date(this.until).toLocaleString([], this.until - Date.now() > 6 * 864e5 ? { year: 'numeric', month: 'short', day: 'numeric' } : { weekday: 'short', hour: '2-digit', minute: '2-digit' }).toUpperCase()}: ${this.reason}` }[this.state]; }
  /** What a card says, or null when the server never signed it. */
  async read(card) { try { const [p, g, x] = String(card).split('.'); if (x !== undefined || !await crypto.subtle.verify(SIGN, this.key, raw(g), bytes(p))) return null; const o = JSON.parse(new TextDecoder().decode(raw(p))); return o.k === 'card' && o.e > Date.now() ? o : null; } catch { return null; } }
  /** Everybody in a room gets to see your card and could copy it. So the server writes a key on it whose other half never leaves this page, and rooms ask for a signature made with that. */
  async sign(text) { return b64(await crypto.subtle.sign(SIGN, this.mine.privateKey, bytes(text))); }
  /** Is card `o` really theirs? ask(n) has them sign n for this room. */
  async owns(o, ask, room) { try { const n = b64(crypto.getRandomValues(new Uint8Array(18))), s = await ask(n); return await crypto.subtle.verify(SIGN, await crypto.subtle.importKey('raw', raw(o.pub), CURVE, false, ['verify']), raw(s), bytes(`${n} ${room}`)); } catch { return false; } }
  /** Remembers who you played with, so you can still report them after they left. */
  met(list) { const now = Date.now(); for (const o of list) if (o.card && o.card !== this.card) { this.recent.delete(o.key); this.recent.set(o.key, { key: o.key, name: o.name, card: o.card, at: now }); } while (this.recent.size > 40) this.recent.delete(this.recent.keys().next().value); }
  /** The last hour's players, newest first. */
  people() { return [...this.recent.values()].filter(o => Date.now() - o.at < 36e5).reverse(); }
  /** You touched them with the ban hammer: the server bans them until a moderator lifts it, if it says that you may. */
  hammer(o) { return this.call('hammer', { token: this.token, card: o.card, name: o.name }); }
  /** Freezes or thaws a player you touched, or you yourself without o. The server says whether you may. */
  frost(o, on) { return this.call('frost', { token: this.token, on, ...(o && { card: o.card }) }); }
  /** From the community manager menu: bans a player from the whole game for so many days, 0 for good. */
  exile(o, days) { return this.call('ban', { token: this.token, card: o.card, name: o.name, days }); }
  /** And this turns you into HELLO HELLO, or back. */
  entity(on) { return this.call('entity', { token: this.token, on }); }
  report(o, reason) { return this.call('report', { token: this.token, card: o.card, name: o.name, reason }); }
  /** Did the moderators choose something else for you by now? */
  differs(o) { return Object.entries(gifts(o)).some(([k, x]) => x !== this[k]); }
  /** Call it often while playing. Says 'still here' every two minutes, and keeps `playing`: how many people play right now, left out when the server did not say. */
  async here() {
    const now = Date.now(), wait = this.soon || this.asked === 'ask' && now - this.askedAt < RUSHED ? RUSH : BEAT; if (!this.on || this.state !== 'ok' || now - (this.beat || 0) < wait) return; this.beat = now; let n = null, o = null;
    try { o = await this.call('here', { token: this.token }); n = o.n; } catch (e) { if (e.status === 401) this.start(); } if (o?.ban) return this.banned(o.ban); this.soon = o?.soon === true; n = Number.isInteger(n) && n > 0 ? n : null; const other = o && typeof o.mod === 'boolean' && (o.mod !== this.mod || this.differs(o)), news = other || o && typeof o.mod === 'boolean' && (o.ask || '') !== this.asked; if (news) { if (other) await this.start(); else { this.asked = o.ask || ''; this.last = !!o.last; } }
    if (n !== this.playing || news) { this.playing = n; this.changed(); }
  }
  /** Asks the moderators to let you use the mod menu. Resolves to yes, ask (they have to decide, `code` tells them it is you) or no. */
  async ask() {
    let o; try { o = await this.call('access', { token: this.token }); } catch (e) { if (e.status !== 401) throw e; await this.start(); if (this.state !== 'ok') throw e; o = await this.call('access', { token: this.token }); }
    if (o.state === 'yes' && !this.mod) await this.start(); this.asked = o.state; this.last = o.state === 'no'; this.code = o.code || ''; if (o.state === 'ask') this.askedAt = Date.now(); this.changed(); return o.state;
  }
  /** Tells the server that you opened the mod menu; the moderator website lists who did. Without an account yet, it is told as soon as there is one. */
  async opened() { if (!this.on) return; const again = this.owed; this.owed = false; if (this.state !== 'ok') { this.owed = true; return; } try { await this.call('menu', { token: this.token }); } catch (e) { if (e.status === 401 && !again) { this.owed = true; this.start(); } } }
  /** Asks about yourself and the people in your room. gone: who is banned. struck: who of them because of lightning. off: who of `mods` may not use the menu any more, and who of `ops` not the OP menu, and of `cms` not the community manager menu. cold: who of them is frozen, left out when the server did not say. */
  async check(pids, mods = [], ops = [], cms = []) { const none = { gone: [], struck: [], off: [], deop: [], decm: [] }; if (this.state !== 'ok') return none; try { const o = await this.call('check', { token: this.token, pids, mods, ops, cms }); if (o.ban) this.banned(o.ban); else if (typeof o.giga === 'boolean' && this.differs(o)) this.start(); return { gone: o.gone || [], struck: o.struck || [], off: o.off || [], deop: o.deop || [], decm: o.decm || [], ...(o.cold && { cold: o.cold }) }; } catch (e) { if (e.status === 401) this.start(); return none; } }
}
