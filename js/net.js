// Friend codes over PeerJS. The host runs the apes; friends send their hands and get back ops and positions.
import { MORE } from './wallet.js';
export const CODE_LEN = 5, MAX_PLAYERS = 6, MAX_PUBLIC = 20, PUBLIC_ROOMS = 5, PROTO = 33, WEAR = 0x7fffffff /* 24 bits of clothes, 4 of colour, 3 of a moderator's badge */, PLAIN = 0xfffffff, NAME = 20;
import { pin } from './frost.js';
const BEAT = 2500, SILENT = 20000; // friends who say nothing for this long are gone (a headset taken off for a moment is fine)
const RETRY = 3500; // ms before a connection attempt counts as lost
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', PREFIX = 'ripmonke-v2-';
export const makeCode = (rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n) => Array.from({ length: CODE_LEN }, () => ABC[rnd(ABC.length)]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
export const cleanText = (s, n) => String(typeof s === 'string' ? s : '').replace(/[^\p{L}\p{N} _.!?'-]/gu, '').trim().slice(0, n);

/** Days are clamped to 1-5. Keeps {device: {until, reason}}. */
export class BanList {
  constructor(store, now = () => Date.now()) { this.store = store; this.now = now; try { this.map = JSON.parse(store?.getItem('rm2-bans') || '{}') || {}; } catch { this.map = {}; } }
  add(dev, days, reason) { this.map[dev] = { until: this.now() + Math.max(1, Math.min(5, Math.round(days))) * 864e5, reason }; this.save(); }
  check(dev) { const b = Object.hasOwn(this.map, dev) && this.map[dev]; if (!b) return null; if (!(b.until > this.now())) { delete this.map[dev]; this.save(); return null; } return { ...b, days: Math.ceil((b.until - this.now()) / 864e5) }; }
  save() { try { this.store?.setItem('rm2-bans', JSON.stringify(this.map)); } catch { /* private mode */ } }
}

// ---- pose packets: head + two hands, 7 numbers each, two numbers of flags, how far you are rolled over in the air (x, y, z of a rotation), and what each hand holds
const BAR = 16, POSE = 28, SIZE = 64, HAND = 1 << 14, HAMMER = 6; // the MOD bar; how many numbers a pose has, and how many bytes; one more than the most a hand can hold, and the ban hammer, see props.js
export function packPose(head, hands, f) { const a = new Float32Array(POSE); [head, ...hands].forEach((o, i) => a.set([o.p.x, o.p.y, o.p.z, o.q.x, o.q.y, o.q.z, o.q.w], i * 7)); a[21] = (f.gripL ? 1 : 0) | (f.gripR ? 2 : 0) | (f.blades ? 4 : 0) | (f.power ? 8 : 0) | (f.platL ? 16 : 0) | (f.platR ? 32 : 0) | (f.jump ? 64 : 0) | (f.trigL ? 128 : 0) | (f.trigR ? 256 : 0) | (f.fistL ? 512 : 0) | (f.fistR ? 1024 : 0) | (f.pointL ? 2048 : 0) | (f.pointR ? 4096 : 0) | (f.thumbL ? 8192 : 0) | (f.thumbR ? 16384 : 0) | (f.smash ? 32768 : 0); a[22] = (f.spear ? 1 : 0) | (f.hurt ? 2 : 0) | (f.cam >= 0 ? 4 : 0) | (f.flip ? 8 : 0) | (f.bar ? BAR : 0) | (f.cam === 1 ? 32 : 0) | (f.rec ? 64 : 0) | (f.take ? 128 : 0) | (f.light ? 256 : 0) | (f.gunL ? 512 : 0) | (f.gunR ? 1024 : 0) | (f.slam ? 2048 : 0) | (f.cart >= 0 ? f.cart + 1 << 12 : 0) | (f.pack ? 16384 : 0) | (f.follow ? 32768 : 0); if (f.tilt) { const s = f.tilt.w < 0 ? -1 : 1; a.set([f.tilt.x * s, f.tilt.y * s, f.tilt.z * s], 23); } if (f.held) a.set(f.held, 26); return Array.from(a, x => Math.round(x * 1e4) / 1e4); }
/** Returns null unless it is 28 sane numbers: in bounds, unit rotations, hands within reach of the head. */
export function readPose(a) {
  if (!Array.isArray(a) || a.length !== POSE || !a.every((x, i) => typeof x === 'number' && Number.isFinite(x) && (i > 25 ? x >= 0 && x < HAND && x % 1 === 0 : Math.abs(x) < (i === 21 || i === 22 ? 65536 : 620)))) return null;
  const at = i => ({ p: [a[i], a[i + 1], a[i + 2]], q: a.slice(i + 3, i + 7) }), parts = [at(0), at(7), at(14)];
  for (const o of parts) { const l = Math.hypot(...o.q); if (l < .5 || l > 1.5) return null; o.q = o.q.map(x => x / l); }
  for (const o of parts.slice(1)) if (Math.hypot(...o.p.map((x, i) => x - parts[0].p[i])) > 3) return null;
  const f = a[21] | 0, F = a[22] | 0, l = Math.hypot(a[23], a[24], a[25]), tilt = l > 1.01 ? [0, 0, 0, 1] : [a[23], a[24], a[25], Math.sqrt(Math.max(0, 1 - l * l))]; return { tilt, held: [a[26], a[27]], spear: !!(F & 1), hurt: !!(F & 2), cam: F & 4 ? (F & 32 ? 1 : 0) : -1 /* the hand that holds a camera */, flip: !!(F & 8), bar: !!(F & BAR), rec: !!(F & 64), take: !!(F & 128) /* picks up players */, light: !!(F & 256) /* lifts without effort */, gunL: !!(F & 512), gunR: !!(F & 1024), slam: !!(F & 2048) /* throws hurt */, cart: (F >> 12 & 3) - 1 /* sits in this cart of the mine train, and all of this is as seen from there. -1: no */, follow: !!(F & 32768), pack: !!(F & 16384) /* a pickaxe on your back */, head: parts[0], hands: parts.slice(1), gripL: !!(f & 1), gripR: !!(f & 2), blades: !!(f & 4), power: !!(f & 8), platL: !!(f & 16), platR: !!(f & 32), jump: !!(f & 64), trigL: !!(f & 128), trigR: !!(f & 256), fistL: !!(f & 512), fistR: !!(f & 1024), pointL: !!(f & 2048), pointR: !!(f & 4096), thumbL: !!(f & 8192), thumbR: !!(f & 16384), smash: !!(f & 32768) };
}
/** Everybody's pose in one small packet, 64 bytes each: with 20 players, plain numbers would be far too much to send. */
export function packPoses(list) { const b = new DataView(new ArrayBuffer(list.length * SIZE)); list.forEach(([id, a], k) => { let o = k * SIZE; const s = v => { b.setInt16(o, Math.max(-32767, Math.min(32767, Math.round(v)))); o += 2; }; b.setUint16(o, id); b.setUint16(o + 2, a[21]); o += 4; for (let i = 0; i < 3; i++) { b.setFloat32(o, a[i]); o += 4; } for (const h of [0, 7, 14]) for (let i = 3; i < 7; i++) s(a[h + i] * 32767); for (const h of [7, 14]) for (let i = 0; i < 3; i++) s((a[h + i] - a[i]) * 8000); b.setUint16(o, a[22]); o += 2; for (let i = 23; i < 26; i++) s(a[i] * 32767); s(a[26]); s(a[27]); }); return b.buffer; }
export function readPoses(buf) { if (ArrayBuffer.isView(buf)) buf = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); if (!(buf instanceof ArrayBuffer) || buf.byteLength % SIZE || buf.byteLength > SIZE * MAX_PUBLIC) return []; const b = new DataView(buf), out = []; for (let k = 0; k < buf.byteLength; k += SIZE) { const a = new Array(POSE); a[21] = b.getUint16(k + 2); for (let i = 0; i < 3; i++) a[i] = b.getFloat32(k + 4 + i * 4); let o = k + 16; const s = () => { o += 2; return b.getInt16(o - 2); }; for (const h of [0, 7, 14]) for (let i = 3; i < 7; i++) a[h + i] = s() / 32767; for (const h of [7, 14]) for (let i = 0; i < 3; i++) a[h + i] = a[i] + s() / 8000; a[22] = b.getUint16(o); o += 2; for (let i = 23; i < 26; i++) a[i] = s() / 32767; a[26] = s(); a[27] = s(); out.push([b.getUint16(k), a]); } return out; }
// ---- body snapshots: ape id, body id, which cube of the world it is in (150 metres wide, eight in every direction), its place in that in 2.5 mm steps and a 16 bit rotation
const CUBE = 150, BODY = 10;
export function packBodies(list) { const b = new Int16Array(list.length * BODY), c = v => Math.max(-4, Math.min(3, Math.round(v / CUBE))), f = (v, k) => Math.max(-32767, Math.min(32767, Math.round(v * k))); list.forEach(({ a, b: n, p, q }, i) => { const [x, y, z] = [c(p.x), c(p.y), c(p.z)]; b.set([a, n, (x + 4) + (y + 4) * 8 + (z + 4) * 64, f(p.x - x * CUBE, 400), f(p.y - y * CUBE, 400), f(p.z - z * CUBE, 400), f(q.x, 32767), f(q.y, 32767), f(q.z, 32767), f(q.w, 32767)], i * BODY); }); return b.buffer; }
export function readBodies(buf) { if (ArrayBuffer.isView(buf)) buf = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); if (!(buf instanceof ArrayBuffer) || buf.byteLength % (BODY * 2)) return []; const b = new Int16Array(buf), out = []; for (let i = 0; i < b.length; i += BODY) { const k = b[i + 2] & 511, c = [k & 7, k >> 3 & 7, k >> 6].map(v => (v - 4) * CUBE); out.push({ a: b[i], b: b[i + 1], p: c.map((v, j) => v + b[i + 3 + j] / 400), q: [b[i + 6] / 32767, b[i + 7] / 32767, b[i + 8] / 32767, b[i + 9] / 32767] }); } return out; }

/** What a frozen player can't ask for. */
const THAWED = new Set(['spawn', 'heal', 'admin', 'kick', 'announce', 'shoot', 'pull', 'hammer', 'clear', 'go', 'noise', 'start', 'cave', 'kart', 'boo']);
const dressed = P => (P.mod ? P.worn : P.worn & PLAIN); // only moderators wear a badge
const roomId = (code, room) => (room ? `${PREFIX}public-${PROTO}-${room}` : PREFIX + code);
const ERR = { 'peer-unavailable': 'NO ROOM WITH THAT CODE', network: "CAN'T REACH THE CODE SERVER", 'server-error': "CAN'T REACH THE CODE SERVER", 'browser-incompatible': "THIS BROWSER CAN'T DO MULTIPLAYER" };

export class Net {
  /** gate(card): what a player's card says, or null; leave it out to let everybody in. blocked(): why you can't play online. hooks: changed(), joined(id,name), left(id), pose(id,pose), spawn(id), clear(id), welcome(), msg(m), state() */
  constructor(hooks, { name, device, bans, Peer, options = {} }) { Object.assign(this, { hooks, name, device, bans, Peer, options, role: 'solo', code: '', message: '', bad: false, peers: new Map(), roster: new Map(), me: 0, nextId: 1, room: 0, worn: 0, more: 0 /* clothes that don't fit into worn, see LATE in wallet.js */, ice: false /* you are frozen */, card: '', pid: '', gate: null, prove: null, patience: 6000, blocked: () => '' }); }
  get limit() { return this.room ? MAX_PUBLIC : MAX_PLAYERS; }
  /** What you wear, as bits, and your colour from bit 24 on. */
  wear(w, x = 0) { this.worn = w & WEAR; this.more = x & MORE; if (this.role === 'host') this.sendRoster(); else this.send({ t: 'wear', w: this.worn, x: this.more }); }
  /** Both sides keep saying hello, so a crashed or closed game never leaves a ghost behind. */
  beat() {
    const now = Date.now(); if (now - (this.beatAt || 0) < BEAT) return; const slept = now - (this.beatAt || now) > SILENT / 2; this.beatAt = now;
    if (slept) { this.heard = now; for (const P of this.peers.values()) P.heard = now; } // it was us who were away
    if (this.role === 'host') { this.cast({ t: 'beat' }); for (const P of [...this.peers.values()]) if (now - P.heard > SILENT) P.gone?.(); }
    if (this.role === 'client') { this.send({ t: 'beat' }); if (now - this.heard > SILENT) this.lost?.('CONNECTION LOST'); }
  }
  say(m, bad = false) { this.message = m; this.bad = bad; this.hooks.changed?.(); }
  others() { return [...(this.role === 'host' ? this.peers : this.roster).values()].filter(p => p.id !== this.me).map(p => ({ id: p.id, name: p.name })); }
  everyone() { if (this.role === 'client') return [...this.roster.values()].map(p => ({ ...p, host: p.id === 0 })); return [{ id: 0, name: this.name, worn: this.worn, more: this.more, ice: this.ice, card: this.card, host: this.role === 'host', peer: this.role === 'host' ? this.peer?.id : '' }, ...[...this.peers.values()].map(p => ({ id: p.id, name: p.name, worn: dressed(p), more: p.more, ice: !!p.ice, card: p.card, peer: p.c.peer }))]; }

  refused() { const why = this.blocked(); if (why) this.say(why, true); return !!why; }
  /** Goes into the first public lobby with space. The first player there runs it for the others. */
  joinPublic(room = 1, tries = 0) {
    if (this.role !== 'solo') return; if (room > PUBLIC_ROOMS || tries > 6) return this.say('ALL PUBLIC LOBBIES ARE FULL', true);
    this.join('PUBLIC' + room, room, why => { if (why === 'empty') this.host(0, room, () => this.joinPublic(room, tries + 1)); else this.joinPublic(room + 1, tries); });
  }
  host(tries = 0, room = 0, taken) {
    if (this.role !== 'solo' || this.refused()) return; this.role = 'busy'; this.room = room; const code = room ? 'PUBLIC' + room : makeCode(); this.say(room ? 'OPENING THE LOBBY…' : 'OPENING ROOM…');
    const peer = this.peer = new this.Peer(roomId(code, room), this.options);
    peer.on('open', () => { if (this.peer !== peer) return; this.role = 'host'; this.code = code; this.me = 0; this.say(room ? 'YOU ARE THE FIRST ONE HERE' : ''); });
    peer.on('call', c => { if (this.peer === peer && this.role === 'host') this.hooks.call?.(c); else c.close(); });
    peer.on('connection', c => { if (this.peer === peer && this.role === 'host') this.accept(c); else c.close(); });
    peer.on('disconnected', () => { if (this.peer === peer && this.role === 'host') setTimeout(() => { if (this.peer === peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
    peer.on('error', e => { if (this.peer !== peer) return; if (taken && e.type === 'unavailable-id' && this.role === 'busy') { this.stop(); return void setTimeout(taken, 300 + Math.random() * 500); } if (e.type === 'unavailable-id' && tries < 4 && this.role === 'busy') { this.stop(); return this.host(tries + 1); } if (this.role === 'busy') { this.stop(); this.say(ERR[e.type] || 'COULD NOT OPEN A ROOM', true); } });
  }
  accept(c) {
    let P = null; const timer = setTimeout(() => { if (!P) c.close(); }, 8000); let budget = 200, last = Date.now();
    const refuse = (t, extra) => { try { c.send({ t, ...extra }); } catch { /* gone */ } setTimeout(() => c.close(), 400); };
    let asked = false, heard = () => {}; const ask = n => new Promise(r => { heard = r; setTimeout(r, this.patience); try { c.send({ t: 'prove', n }); } catch { r(); } }); // has them sign something, see owns() in account.js
    c.on('data', async m => {
      const now = Date.now(); budget = Math.min(200, budget + (now - last) * .12); last = now; if (--budget < 0 || !m || typeof m !== 'object') return; if (m.t === 'proof') return heard(m.s);
      if (!P) {
        if (asked || m.t !== 'hello' || typeof m.dev !== 'string' || !/^[\w-]{8,64}$/.test(m.dev)) return; clearTimeout(timer);
        if (m.v !== PROTO) return refuse('full', { why: 'DIFFERENT VERSION. BOTH RELOAD THE PAGE' }); const ban = this.bans.check(m.dev); if (ban) return refuse('banned', { days: ban.days, reason: ban.reason });
        asked = true; const id = this.gate ? await this.gate(m.card, ask) : {}; if (!c.open || this.role !== 'host') return; if (!id) return refuse('barred');
        if (this.peers.size >= this.limit - 1) return refuse('full', { why: 'ROOM IS FULL' });
        P = { id: this.nextId++, name: cleanText(id.n, NAME) || cleanText(m.name, 12) || 'MONKE', worn: m.w & WEAR, more: m.x & MORE, card: this.gate ? m.card : '', pid: id.p || '', mod: !!id.m, suit: id.g | 0 /* 1: the moderators turned them into Gigamonk, 2: Thragg, 3: HELLO HELLO */, ward: !!id.i /* invincible */, op: !!id.o /* has the OP menu */, cm: !!id.c /* and the community manager menu */, ice: !!id.f /* frozen */, iced: now, c, dev: m.dev, heard: now, gone: () => { gone(); c.close(); } }; this.peers.set(P.id, P);
        c.send({ t: 'welcome', id: P.id, ...this.hooks.state() }); this.sendRoster(); this.hooks.joined?.(P.id, P.name); this.say(`${P.name} JOINED`); return;
      }
      if (!this.peers.has(P.id)) return; P.heard = now; if (P.ice && THAWED.has(m.t)) return; if (m.t === 'pose' && readPose(m.d)) m.d = pin(P, m.d, now);
      if (m.t === 'pose') { const p = readPose(m.d); if (p) { if (p.bar && !P.mod) { p.bar = false; m.d[22] &= ~BAR; } /* only moderators wear it */ if (!P.mod && (p.gunL || p.gunR)) { p.gunL = p.gunR = false; m.d[22] &= ~1536; } if (!P.op) for (const i of [0, 1]) if ((p.held[i] & 15) === HAMMER) p.held[i] = m.d[26 + i] = 0; P.pose = m.d; this.hooks.pose?.(P.id, p); } }
      else if (m.t === 'spawn') { if (now - (P.spawned || 0) > 700) { P.spawned = now; this.hooks.spawn?.(P.id); } }
      else if (m.t === 'heal') { if (now - (P.healed || 0) > 400) { P.healed = now; this.hooks.heal?.(P.id); } }
      else if (m.t === 'wear') { if (now - (P.dressed || 0) > 250) { P.dressed = now; P.worn = m.w & WEAR; P.more = m.x & MORE; this.sendRoster(); } }
      else if (m.t === 'admin') { if (!P.mod) this.tell(P.id, { t: 'no' }); else if (now - (P.ruled || 0) > 150) { P.ruled = now; this.hooks.admin?.(P.id, m); } }
      else if (m.t === 'kick') { if (!P.mod && !P.cm) this.tell(P.id, { t: 'no' }); else if (now - (P.ousted || 0) > 200) { P.ousted = now; this.oust(P, m); } }
      else if (m.t === 'announce') { if (!P.cm) this.tell(P.id, { t: 'no' }); else if (now - (P.spoke || 0) > 2000) { P.spoke = now; this.hooks.announce?.(P.id, m); } }
      else if (m.t === 'shoot') { const h = m.h ? 1 : 0, S = P.shots ||= [0, 0]; if (P.mod && now - S[h] > 110) { S[h] = now; this.hooks.shoot?.(P.id, m); } } // moderators have guns
      else if (m.t === 'pull') { if (P.op) this.hooks.pull?.(P.id, m); } // from the OP menu, and letting go always counts
      else if (m.t === 'hammer') { if (P.op && now - (P.hit || 0) > 250) { P.hit = now; this.hooks.hammer?.(P.id, m); } }
      else if (m.t === 'boo') { if (P.suit === 3 && now - (P.booed || 0) > 250) { P.booed = now; this.hooks.boo?.(P.id, m); } } // HELLO HELLO touched somebody
      else if (m.t === 'card') { // a newer card: the moderators decided something, or the old one ran out. One at a time, and always the last one
        if (!this.gate || typeof m.card !== 'string' || m.card.length > 700) return; P.fresh = m.card; if (P.reading) return; P.reading = true;
        while (P.fresh && this.peers.has(P.id)) {
          const card = P.fresh; P.fresh = ''; const o = await this.gate(card, ask); if (!this.peers.has(P.id)) return;
          if (o && o.p === P.pid) { const { mod, suit, ward, op } = P; P.card = card; P.mod = !!o.m; P.suit = o.g | 0; P.ward = !!o.i; P.op = !!o.o; P.cm = !!o.c; this.sendRoster(); if (mod && !P.mod) this.hooks.demoted?.(P.id); if (suit !== P.suit) this.hooks.suited?.(P.id); if (P.ward && !ward) this.hooks.warded?.(P.id); if (op && !P.op) this.hooks.deopped?.(P.id); this.freeze(P, !!o.f); }
          await new Promise(r => setTimeout(r, 2000));
        } P.reading = false;
      }
      else if (m.t === 'cam') { if (now - (P.filmed || 0) > 60) { P.filmed = now; this.hooks.cam?.(P.id, m); } } // where they left their camera
      else if (m.t === 'clear') this.hooks.clear?.(P.id);
      else if (m.t === 'smitten') { if (now - (P.struck || 0) > 3000) { P.struck = now; this.hooks.smitten?.(P.id); } } // the moderators' lightning is hitting them
      else if (m.t === 'go' || m.t === 'quit' || m.t === 'noise' || m.t === 'start' || m.t === 'cave' || m.t === 'kart') this.hooks.game?.(P.id, m);
    });
    const gone = () => { clearTimeout(timer); if (P && this.peers.delete(P.id)) { this.hooks.left?.(P.id); this.sendRoster(); this.say(`${P.name} LEFT`); } };
    c.on('close', gone); c.on('error', gone);
  }
  sendRoster() { this.cast({ t: 'roster', list: this.everyone().map(p => [p.id, p.name, p.worn, p.card || '', p.peer || '', p.ice ? 1 : 0, p.more || 0]) }); for (const P of this.peers.values()) this.hooks.wear?.(P.id, dressed(P), P.more); }
  /** Host only: P, a moderator or community manager, wants somebody out, as in kick(). They hear in { t: 'out' } whether it worked, before that player is gone. Moderators can't throw each other out, community managers neither, and they no moderator. */
  oust(P, m) {
    const id = Number.isInteger(m.id) ? m.id : -1, days = Math.max(0, Math.min(5, m.days | 0)), Q = this.peers.get(id), why = id === P.id || (id && !Q) ? 'gone' : (id ? Q.mod || Q.cm && !P.mod : this.hooks.boss?.(P)) ? 'mod' : !id && days ? 'host' : ''; this.tell(P.id, { t: 'out', id, days, why }); if (why) return;
    if (id) return void this.kick(id, m.reason, days); const r = cleanText(m.reason, 40), peer = this.peer; setTimeout(() => { if (this.peer !== peer) return; this.leave(); this.say('A MODERATOR KICKED YOU' + (r ? ': ' + r : ''), true); }, 300); // you run the room, so it closes
  }
  /** A moderator who doesn't run the room asks whoever does. */
  ask(id, reason, days) { if (this.role !== 'client') return false; this.send({ t: 'kick', id, reason: cleanText(reason, 40), days }); return true; }
  kick(id, reason, days) { const P = this.role === 'host' && this.peers.get(id); if (!P) return false; reason = cleanText(reason, 40); if (days) this.bans.add(P.dev, days, reason); try { P.c.send({ t: days ? 'banned' : 'kicked', days, reason }); } catch { /* gone */ } this.peers.delete(id); setTimeout(() => P.c.close(), 400); this.hooks.left?.(id); this.sendRoster(); return true; }
  /** Players the server has banned have to go. */
  expel(pids) { for (const P of [...this.peers.values()]) if (P.pid && pids.includes(P.pid)) { try { P.c.send({ t: 'barred' }); } catch { /* gone */ } this.peers.delete(P.id); setTimeout(() => P.c.close(), 400); this.hooks.left?.(P.id); this.sendRoster(); } }
  /** Players who may not use the mod menu any more. */
  demote(pids) { for (const P of this.peers.values()) if (P.mod && pids.includes(P.pid)) { P.mod = false; this.sendRoster(); this.hooks.demoted?.(P.id); } }
  /** Players who may not use the OP menu any more. */
  deop(pids) { for (const P of this.peers.values()) if (P.op && pids.includes(P.pid)) { P.op = false; this.hooks.deopped?.(P.id); } }
  /** Players who may not use the community manager menu any more. */
  decm(pids) { for (const P of this.peers.values()) if (P.cm && pids.includes(P.pid)) P.cm = false; }
  freeze(P, on) { if (!!P.ice === on) return; P.ice = on; P.iced = Date.now(); P.still = null; this.sendRoster(); this.hooks.iced?.(P.id, on); }
  /** Host only. pids: who of the players here is frozen, as the server says. */
  chill(pids) { for (const P of this.peers.values()) if (P.pid) this.freeze(P, pids.includes(P.pid)); }
  /** Host only: a message for one player. */
  tell(id, m) { try { this.peers.get(id)?.c.send(m); } catch { /* closing */ } }
  cast(m, lossy) { for (const P of this.peers.values()) { if (lossy && (P.c.dataChannel?.bufferedAmount || 0) > 60000) continue; try { P.c.send(m); } catch { /* closing */ } } }

  /** next(why): what to do instead of giving up, for public lobbies. */
  join(code, room = 0, next = null) {
    if (this.role !== 'solo' || this.refused()) return; if (!room) code = cleanCode(code); this.role = 'busy'; this.room = room; this.say(room ? 'LOOKING FOR PLAYERS…' : 'LOOKING FOR ROOM…'); const peer = this.peer = new this.Peer(this.options); let ended = false;
    const end = (m, bad = true, why) => { if (ended || this.peer !== peer) return; ended = true; const was = this.role; this.stop(); if (next && why) return next(why); this.say(m, bad); if (was === 'client') this.hooks.ended?.(); };
    this.lost = end; const timer = setTimeout(() => { if (this.role === 'busy') end('NO ANSWER FROM THAT ROOM', true, 'silent'); }, 15000);
    peer.on('error', e => { if (this.role === 'busy') end(ERR[e.type] || 'COULD NOT JOIN', true, e.type === 'peer-unavailable' && 'empty'); });
    // Connection attempts sometimes get lost on the way, so ask again a few times before giving up.
    let shown = ''; const attempt = left => { if (ended || this.peer !== peer || this.role !== 'busy') return; const old = this.conn, c = this.conn = peer.connect(roomId(code, room), { reliable: true }); try { old?.close(); } catch { /* never opened */ }
      if (left) setTimeout(() => { if (this.conn === c && !c.open) attempt(left - 1); }, RETRY);
      c.on('open', () => c.send({ t: 'hello', v: PROTO, name: this.name, dev: this.device, w: this.worn, x: this.more, card: shown = this.card })); c.on('close', () => { if (this.conn === c) end('THE ROOM CLOSED'); }); c.on('error', () => { if (this.conn === c) end('CONNECTION LOST'); });
      c.on('data', m => { if (this.peer !== peer || this.conn !== c || !m || typeof m !== 'object') return; this.heard = Date.now(); const why = cleanText(m.reason, 40);
        if (m.t === 'prove') return void this.prove?.(m.n, roomId(code, room)).then(s => c.send({ t: 'proof', s })).catch(() => { /* gone, or no account */ });
        if (m.t === 'barred') { end('THIS ROOM COULD NOT CONFIRM YOUR ACCOUNT', true, this.role === 'busy' && 'barred'); this.hooks.barred?.(); return; }
        if (m.t === 'welcome') { clearTimeout(timer); this.role = 'client'; this.code = code; this.me = m.id; this.say('JOINED!'); this.hooks.welcome?.(m); if (this.card !== shown) this.send({ t: 'card', card: this.card }); }
        else if (m.t === 'kicked') end('YOU WERE KICKED' + (why ? ': ' + why : '')); else if (m.t === 'banned') end(`BANNED FOR ${m.days | 0} DAY${m.days === 1 ? '' : 'S'}` + (why ? ': ' + why : ''), true, this.role === 'busy' && 'banned'); else if (m.t === 'full') end(cleanText(m.why, 40) || 'ROOM IS FULL', true, 'full');
        else if (m.t === 'roster' && Array.isArray(m.list)) { const was = this.roster; this.roster = new Map(m.list.slice(0, MAX_PUBLIC).map(([id, n, w, k, at, f, x]) => [id | 0, { id: id | 0, name: cleanText(n, NAME), worn: w & WEAR, more: x & MORE, ice: f === 1, card: typeof k === 'string' && k.length < 700 ? k : '', peer: typeof at === 'string' && /^[\w-]{1,64}$/.test(at) ? at : '' }])); for (const [id, o] of this.roster) if (id !== this.me && !was.has(id)) this.hooks.joined?.(id, o.name); for (const id of was.keys()) if (!this.roster.has(id)) this.hooks.left?.(id); for (const o of this.roster.values()) if (o.id !== this.me) this.hooks.wear?.(o.id, o.worn, o.more); this.hooks.changed?.(); }
        else if (this.role === 'client') { try { this.hooks.msg?.(m); } catch (e) { console.warn('bad message', e); } } }); };
    peer.on('call', c => { if (this.peer === peer && this.role === 'client') this.hooks.call?.(c); else c.close(); });
    peer.on('disconnected', () => { setTimeout(() => { if (this.peer === peer && this.role === 'client' && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); }); // voices are set up through the code server
    peer.on('open', () => { if (!this.conn) attempt(3); });
  }
  send(m) { try { if (this.role === 'client' && this.conn?.open) this.conn.send(m); } catch { /* closing */ } }
  /** Back to solo without telling the hooks. */
  stop() { const p = this.peer; this.peer = this.conn = null; for (const P of this.peers.values()) this.hooks.left?.(P.id); this.peers.clear(); for (const id of this.roster.keys()) if (id !== this.me) this.hooks.left?.(id); this.roster.clear(); this.role = 'solo'; this.room = 0; this.code = ''; this.me = 0; try { p?.destroy(); } catch { /* already gone */ } }
  leave() { const was = this.role; this.stop(); this.say('LEFT THE ROOM'); if (was === 'client') this.hooks.ended?.(); }
}
