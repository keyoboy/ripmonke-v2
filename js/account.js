// Who you are, according to the Ripmonke server. The server signs a card for every player; everybody else can check it.
const raw = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const BEAT = 12e4; // a game that is being played says so this often
const TRIES = [2, 5, 15, 30, 60]; // seconds between attempts to reach the server
/** The Store app starts the game with #app=1 and either &meta=<user id>.<one-time code>&key=<access token> or &why=<what went wrong>. Taken out of the address at once. */
export function launchInfo(loc = location, hist = history, pwa = typeof window !== 'undefined' && window.getDigitalGoodsService !== undefined) {
  const h = String(loc.hash || ''), get = k => { try { return decodeURIComponent(new RegExp(`[#&]${k}=([^&]*)`).exec(h)?.[1] || ''); } catch { return ''; } }; if (h) hist.replaceState(null, '', loc.pathname + loc.search);
  const m = /^(\d{1,30})\.(.+)$/.exec(get('meta')), app = get('app') === '1' || !!m, why = get('why'); if (m && !/^0+$/.test(m[1])) return { app, login: { id: m[1], nonce: m[2], key: get('key') }, why: '' };
  return { app: app || pwa, login: null, why: m || why === 'id' ? 'META GAVE NO USER ID. ALLOW USER ID IN DATA USE CHECKUP' : why === 'slow' ? 'META LOGIN TOOK TOO LONG. CLOSE THE APP AND OPEN IT AGAIN' : why ? 'META LOGIN FAILED: ' + why.slice(0, 70).toUpperCase() : app ? 'THE APP GOT NO META LOGIN. UPDATE THE APP' : pwa ? 'THE META LOGIN GOT LOST. CLOSE THE APP AND OPEN IT AGAIN' : 'THIS IS THE BROWSER VERSION. OPEN RIPMONKE FROM YOUR LIBRARY' };
}
export class Account {
  /** changed(): something about you is different now. */
  constructor({ url, store, device, name = '', login = null, why = '', changed = () => {}, fetch: f = (...a) => fetch(...a) }) { Object.assign(this, { url, store, device, login, why, changed, f, typed: name, state: url ? 'busy' : 'off', name: '', mod: false, card: '', pid: '', token: '', until: 0, reason: '', recent: new Map(), tries: 0, timer: 0 }); try { this.token = store?.getItem('rm2-token') || ''; } catch { /* private mode */ } }
  get on() { return !!this.url; }
  async call(path, body) { const r = await this.f(this.url + '/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined), o = await r.json(); if (!r.ok) throw Object.assign(new Error(o.error || 'SERVER PROBLEM'), { told: true, status: r.status }); return o; }
  async start() {
    if (!this.on) return; clearTimeout(this.timer);
    try {
      this.key ||= await crypto.subtle.importKey('raw', raw((await this.call('config')).key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); let o;
      const as = x => this.call('session', { dev: this.device, name: this.typed, ...x });
      if (this.login) { const meta = this.login; this.login = null; try { o = await as({ meta }); } catch (e) { if (!e.told) { this.login = meta; throw e; } this.why = e.message; } if (o && !o.name && !o.ban) this.why = 'META GAVE NO NAME. ALLOW USER PROFILE IN DATA USE CHECKUP'; }
      if (!o && this.token) { try { o = await as({ token: this.token }); } catch (e) { if (!e.told || e.status === 429) throw e; } }
      this.take(o || await as({})); this.tries = 0;
    } catch (e) { if (!this.card) { this.state = 'fail'; this.reason = e.told ? e.message : "CAN'T REACH THE RIPMONKE SERVER"; this.changed(); } this.timer = setTimeout(() => this.start(), TRIES[Math.min(this.tries++, TRIES.length - 1)] * 1000); }
  }
  take(o) {
    this.pid = o.pid; this.token = o.token; try { this.store?.setItem('rm2-token', o.token); } catch { /* private mode */ }
    if (o.ban) this.banned(o.ban); else { Object.assign(this, { state: 'ok', name: o.name || '', mod: !!o.mod, card: o.card, until: 0, reason: '' }); this.timer = setTimeout(() => this.start(), 36e5); this.changed(); if (this.owed) this.opened(); } // cards last two hours
  }
  banned(b) { Object.assign(this, { state: 'banned', until: b.until, reason: b.reason || '', mod: false, card: '' }); clearTimeout(this.timer); this.timer = setTimeout(() => this.start(), Math.min(6e5, Math.max(5000, b.until - Date.now() + 2000))); this.changed(); }
  /** Why you can't play online right now, or ''. */
  get stop() { return { off: '', ok: '', busy: 'CHECKING YOUR ACCOUNT. TRY AGAIN', fail: this.reason, banned: `BANNED UNTIL ${new Date(this.until).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }).toUpperCase()}: ${this.reason}` }[this.state]; }
  /** What a card says, or null when the server never signed it. */
  async read(card) { try { const [p, g, x] = String(card).split('.'); if (x !== undefined || !await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, this.key, raw(g), new TextEncoder().encode(p))) return null; const o = JSON.parse(new TextDecoder().decode(raw(p))); return o.k === 'card' && o.e > Date.now() ? o : null; } catch { return null; } }
  /** Remembers who you played with, so you can still report them after they left. */
  met(list) { const now = Date.now(); for (const o of list) if (o.card && o.card !== this.card) { this.recent.delete(o.key); this.recent.set(o.key, { key: o.key, name: o.name, card: o.card, at: now }); } while (this.recent.size > 40) this.recent.delete(this.recent.keys().next().value); }
  /** The last hour's players, newest first. */
  people() { return [...this.recent.values()].filter(o => Date.now() - o.at < 36e5).reverse(); }
  report(o, reason) { return this.call('report', { token: this.token, card: o.card, name: o.name, reason }); }
  /** Call it often while playing. Says 'still here' every two minutes, and keeps `playing`: how many people play right now, or null when nobody knows. */
  async here() {
    const now = Date.now(); if (!this.on || this.state !== 'ok' || now - (this.beat || 0) < BEAT) return; this.beat = now; let n = null;
    try { n = (await this.call('here', { token: this.token })).n; } catch (e) { if (e.status === 401) this.start(); } n = Number.isInteger(n) && n > 0 ? n : null; if (n !== this.playing) { this.playing = n; this.changed(); }
  }
  /** Tells the server that you opened the mod menu; the moderator website lists who did. Without an account yet, it is told as soon as there is one. */
  async opened() { if (!this.on) return; const again = this.owed; this.owed = false; if (this.state !== 'ok') { this.owed = true; return; } try { await this.call('menu', { token: this.token }); } catch (e) { if (e.status === 401 && !again) { this.owed = true; this.start(); } } }
  /** Asks about yourself and the people in your room. Returns the ones who are banned. */
  async check(pids) { if (this.state !== 'ok') return []; try { const o = await this.call('check', { token: this.token, pids }); if (o.ban) this.banned(o.ban); return o.gone || []; } catch (e) { if (e.status === 401) this.start(); return []; } }
}
