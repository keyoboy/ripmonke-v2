import { cheese } from './cheese.js';
// Voice chat. Players near each other are connected directly, one call per pair, and every voice comes from its ape.
// Nothing is kept: voices go straight to the speakers, past the sound the in-game camera records.
import { Panel, C } from './panel.js';
export const NEAR = 26, FAR = 32, MOST = 9; // metres to connect and to hang up, and how many voices at once
const LOOK = 500, ANSWER = 12000, AGAIN = 6000; // ms
/** Speech needs little: quiet moments cost nothing and the rest is kept small. */
export const thrifty = sdp => sdp.replace(/a=fmtp:(\d+) ([^\r\n]*useinbandfec=1[^\r\n]*)/g, (m, n, r) => `a=fmtp:${n} ${r.replace(/;(usedtx|maxaveragebitrate|stereo)=\d+/g, '')};usedtx=1;maxaveragebitrate=28000;stereo=0`);

export class Voice {
  /** g: { net, sound, store, say, where(id) -> head position of a player in the same place, or null, key(player) -> what stays the same about them, me() -> own head position, changed(), ask() -> what to say while the browser asks for the microphone somewhere you cannot see it } */
  constructor(g) { Object.assign(this, { g, mic: false, hear: true, asking: false, calls: new Map(), rest: new Map(), muted: new Set(), loud: 0, at: 0, was: 'solo' }); try { this.hear = g.store?.getItem('rm2-hear') !== '0'; this.wish = g.store?.getItem('rm2-mic') === '1'; for (const k of JSON.parse(g.store?.getItem('rm2-mute') || '[]')) this.muted.add(String(k)); } catch { /* start fresh */ } }
  keep(k, v) { try { this.g.store?.setItem(k, v); } catch { /* full */ } }
  get online() { return ['host', 'client'].includes(this.g.net.role); }
  others() { return this.g.net.everyone().filter(o => o.id !== this.g.net.me); }
  /** What friends get to hear. It exists before the microphone does, so switching that on or off never needs a new call. */
  line() { const c = this.g.sound.c; if (!c) return null; if (!this.out) { this.out = c.createMediaStreamDestination(); this.gate = c.createGain(); this.gate.gain.value = 0; this.gate.connect(this.out); this.own = c.createAnalyser(); this.own.fftSize = 512; this.gate.connect(this.own); } return this.out.stream; }
  async setMic(on, quiet = false) {
    const { say, changed } = this.g; if (!quiet) { this.wish = on; this.keep('rm2-mic', on ? '1' : '0'); } if (!on) { this.drop(); changed(); return; }
    if (this.mic || this.asking) return; if (!this.online) { if (!quiet) say('YOUR MIC GOES ON WHEN YOU ARE IN A ROOM', 4); changed(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !this.line()) { say('THERE IS NO MICROPHONE HERE', 4); return; } this.asking = true; changed(); const ask = this.g.ask?.(), late = ask && setTimeout(() => say(ask, 7), 900);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      if (!this.wish || !this.online) s.getTracks().forEach(t => t.stop()); else { this.stream = s; this.src = this.g.sound.c.createMediaStreamSource(s); this.src.connect(this.gate); this.mic = true; for (const t of s.getTracks()) t.onended = () => { if (this.stream === s) { this.drop(); changed(); } }; say('YOUR MIC IS ON', 3); }
    } catch (e) { console.warn('mic', e.name); this.wish = false; say(e.name === 'NotFoundError' ? 'THERE IS NO MICROPHONE HERE' : 'THE MICROPHONE IS NOT ALLOWED', 5); }
    clearTimeout(late); this.asking = false; changed();
  }
  drop() { this.loud = this.sample = 0; this.mic = false; this.src?.disconnect(); this.stream?.getTracks().forEach(t => t.stop()); this.src = this.stream = null; }
  setHear(on) { this.hear = on; this.keep('rm2-hear', on ? '1' : '0'); if (!on) this.hangAll(); this.g.changed(); }
  isMuted(o) { return this.muted.has(this.g.key(o)); }
  mute(o, on) { const k = this.g.key(o); on ? this.muted.add(k) : this.muted.delete(k); if (on) this.hang(o.id); while (this.muted.size > 200) this.muted.delete(this.muted.values().next().value); this.keep('rm2-mute', JSON.stringify([...this.muted])); this.rest.delete(o.id); this.g.changed(); }
  wants(o, far) { if (!this.hear || !o.peer || this.isMuted(o)) return false; const p = this.g.where(o.id); return !!p && p.distanceTo(this.g.me()) < far; }

  /** Someone rings. Only people in this room get through, and the lower number always does the calling. */
  ring(c) {
    const o = this.online && this.others().find(o => o.peer && o.peer === c.peer); if (!o || c.type !== 'media' || o.id > this.g.net.me || !this.wants(o, FAR) || (this.calls.size >= MOST && !this.calls.has(o.id)) || !this.line()) { c.close(); return; }
    this.hang(o.id); this.take(o, c); c.answer(this.line(), { sdpTransform: thrifty });
  }
  take(o, c) {
    const L = { c, peer: o.peer, at: Date.now(), level: 0, live: false }; this.calls.set(o.id, L); const end = () => { if (this.calls.get(o.id) === L) this.hang(o.id); };
    c.on('stream', s => { if (L.live || this.calls.get(o.id) !== L) return; const x = this.g.sound.c; L.live = true;
      L.tap = new Audio(); L.tap.muted = true; L.tap.srcObject = s; L.tap.play?.().catch(() => {}); // Chrome keeps a remote voice silent unless something plays it
      L.src = x.createMediaStreamSource(s); L.vol = x.createGain(); L.vol.gain.value = 1.5; L.pan = x.createPanner(); L.pan.panningModel = 'equalpower'; L.pan.refDistance = 2.2; L.pan.rolloffFactor = 1; L.ear = x.createAnalyser(); L.ear.fftSize = 512; L.src.connect(L.vol); L.vol.connect(L.pan); L.vol.connect(L.ear); L.pan.connect(x.destination); });
    c.on('close', end); c.on('error', end);
  }
  hang(id) { const L = this.calls.get(id); if (!L) return; this.calls.delete(id); this.rest.set(id, Date.now() + AGAIN); L.src?.disconnect(); L.vol?.disconnect(); L.pan?.disconnect(); if (L.tap) L.tap.srcObject = null; try { L.c.close(); } catch { /* already gone */ } }
  hangAll() { for (const id of [...this.calls.keys()]) this.hang(id); this.rest.clear(); }
  static level(a, buf) { a.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; return Math.sqrt(s / buf.length); }
  /** silent: the headset is off or the Quest menu is open, so nobody should hear you. */
  tick(dt, silent) {
    const { net, sound } = this.g, now = Date.now(), here = this.online;
    if (here !== this.was) { this.was = here; if (here) { if (this.wish) this.setMic(true, true); else if (this.hear) this.g.say(this.g.hint(), 5); } else { this.drop(); this.hangAll(); } this.g.changed(); }
    if (this.gate) this.gate.gain.value = this.mic && !silent ? 1 : 0; if (!here) return; const buf = this.buf ||= new Float32Array(512);
    this.sample = this.mic && this.own && !silent ? Voice.level(this.own, buf) : 0;
    this.loud = this.mic && !silent ? Math.max(this.sample, this.loud * .9) : 0;
    for (const [id, L] of this.calls) if (L.live) { L.sample = Voice.level(L.ear, buf); L.level = Math.max(L.sample, L.level * .9); const p = this.g.where(id); if (p && L.pan.positionX) { const t = sound.c.currentTime; for (const k of ['x', 'y', 'z']) L.pan['position' + k.toUpperCase()].setTargetAtTime(p[k], t, .03); } else if (p) L.pan.setPosition(p.x, p.y, p.z); }
    if (now < this.at) return; this.at = now + LOOK; const all = this.others();
    for (const [id, L] of [...this.calls]) { const o = all.find(o => o.id === id); if (!o || o.peer !== L.peer || !this.wants(o, FAR) || (!L.live && now - L.at > ANSWER)) this.hang(id); }
    if (!net.peer?.call || net.peer.disconnected || !this.line()) return; const me = this.g.me(), near = all.filter(o => o.id > net.me && !this.calls.has(o.id) && now > (this.rest.get(o.id) || 0) && this.wants(o, NEAR)).sort((a, b) => this.g.where(a.id).distanceTo(me) - this.g.where(b.id).distanceTo(me));
    for (const o of near) { if (this.calls.size >= MOST) break; const c = net.peer.call(o.peer, this.line(), { sdpTransform: thrifty }); if (c) this.take(o, c); }
  }
  // The jaw follows syllables. The name tag uses the longer peak hold below.
  speech(id) { return (id === this.g.net.me ? this.sample : this.calls.get(id)?.sample) || 0; }
  talking(id) { return (id === this.g.net.me ? this.loud : this.calls.get(id)?.level || 0) > .012; }
}

/**
 * Walkie talkies: whoever wears one hears everybody in the room who holds the button of theirs, wherever they are. These are calls of their own, and nothing goes out on them
 * before that button is down, so nobody far away ever gets what you say to the players around you.
 */
export const AIR = { most: 19, close: 12 }; // calls at once, and how near somebody is when you hear them without it
export class Radio {
  /** g: { voice, has(o) -> does that player wear one?, mine() -> do you?, sends(id) -> do they hold the button?, holds() -> do you?, click(on) -> somebody starts or stops } */
  constructor(g) { Object.assign(this, { g, calls: new Map(), rest: new Map(), at: 0, busy: new Set(), sending: false }); }
  get v() { return this.g.voice; }
  line() { const c = this.v.g.sound.c; if (!c || !this.v.line()) return null; if (!this.out) { this.out = c.createMediaStreamDestination(); this.gate = c.createGain(); this.gate.gain.value = 0; this.v.gate.connect(this.gate); this.gate.connect(this.out); } return this.out.stream; }
  wants(o) { return this.v.online && this.v.hear && !!o.peer && !this.v.isMuted(o) && this.g.mine() && this.g.has(o); }
  ring(c) { const o = this.v.g.net.everyone().find(o => o.peer && o.peer === c.peer); if (!o || o.id >= this.v.g.net.me || !this.wants(o) || (this.calls.size >= AIR.most && !this.calls.has(o.id)) || !this.line()) { c.close(); return; } this.hang(o.id); this.take(o, c); c.answer(this.line(), { sdpTransform: thrifty }); }
  take(o, c) {
    const L = { c, peer: o.peer, at: Date.now(), live: false }, end = () => { if (this.calls.get(o.id) === L) this.hang(o.id); }; this.calls.set(o.id, L);
    c.on('stream', s => { if (L.live || this.calls.get(o.id) !== L) return; const x = this.v.g.sound.c, f = (type, hz, q) => { const n = x.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q; return n; }; L.live = true; L.tap = new Audio(); L.tap.muted = true; L.tap.srcObject = s; L.tap.play?.().catch(() => {});
      const bend = x.createWaveShaper(), k = new Float32Array(257); for (let i = 0; i < 257; i++) k[i] = Math.tanh((i / 128 - 1) * 4) * .8; bend.curve = k; L.src = x.createMediaStreamSource(s); L.vol = x.createGain(); L.vol.gain.value = 0; L.ear = x.createAnalyser(); L.ear.fftSize = 512; [L.src, f('highpass', 480, .8), f('lowpass', 2700, .9), bend, f('peaking', 1500, 1), L.vol].reduce((a, b) => (a.connect(b), b)); L.src.connect(L.ear); L.vol.connect(x.destination); });
    c.on('close', end); c.on('error', end);
  }
  hang(id) { const L = this.calls.get(id); if (!L) return; this.calls.delete(id); this.rest.set(id, Date.now() + AGAIN); L.src?.disconnect(); L.vol?.disconnect(); if (L.tap) L.tap.srcObject = null; try { L.c.close(); } catch { /* already gone */ } }
  clear() { for (const id of [...this.calls.keys()]) this.hang(id); this.rest.clear(); this.busy.clear(); }
  /** Who is on the air right now, as far as you can hear. */
  talking(id) { const L = this.calls.get(id); return !!L?.live && this.busy.has(id) && Voice.level(L.ear, this.buf ||= new Float32Array(512)) > .012; }
  /** silent: see Voice. */
  tick(silent) {
    const { net, sound, say } = this.v.g, now = Date.now(), sends = this.v.online && !silent && this.g.holds(); if (sends && !this.sending && !this.v.mic) say('YOUR MIC IS OFF. SWITCH IT ON IN THE VOICE CHAT MENU', 4); this.sending = sends; if (this.gate) this.gate.gain.value = sends ? 1 : 0;
    if (!this.v.online || !this.g.mine() || !this.v.hear) { if (this.calls.size) this.clear(); return; }
    for (const [id, L] of this.calls) { const on = L.live && this.g.sends(id), p = this.v.g.where(id), near = !!p && p.distanceTo(this.v.g.me()) < AIR.close; if (on !== this.busy.has(id)) { on ? this.busy.add(id) : this.busy.delete(id); this.g.click(on); } if (L.vol) L.vol.gain.setTargetAtTime(on && !near ? 1.1 : 0, sound.c.currentTime, .02); }
    if (now < this.at) return; this.at = now + LOOK; const all = this.v.others(); for (const [id, L] of [...this.calls]) { const o = all.find(o => o.id === id); if (!o || o.peer !== L.peer || !this.wants(o) || (!L.live && now - L.at > ANSWER)) this.hang(id); }
    if (!net.peer?.call || net.peer.disconnected || !this.line()) return; for (const o of all) { if (this.calls.size >= AIR.most) break; if (o.id <= net.me || this.calls.has(o.id) || now < (this.rest.get(o.id) || 0) || !this.wants(o)) continue; const c = net.peer.call(o.peer, this.line(), { sdpTransform: thrifty, metadata: { air: 1 } }); if (c) this.take(o, c); }
  }
}

/** The panel for it: rides on the left hand like the other menus. */
export function voicePanel(voice, toggleCheese) {
  const p = new Panel(760, 980, .40); let page = 0;
  p.draw = () => {
    p.title('VOICE & SETTINGS', 55); p.toggle('mic', voice.asking ? 'ASKING…' : 'MY MIC', 150, voice.mic || (voice.wish && !voice.online), () => { voice.setMic(!(voice.mic || (voice.wish && !voice.online))); }); p.toggle('hear', 'HEAR OTHERS', 264, voice.hear, () => voice.setHear(!voice.hear));
    p.toggle('cheese','CHEESE MODE',378,cheese.value,toggleCheese,{note:'REPLACE GORE WITH CHEESE ON YOUR SCREEN'});
    const all = voice.others(), n = Math.max(1, Math.ceil(all.length / 3)); page = Math.min(page, n - 1); p.text(voice.online ? 'PLAYERS' : 'JOIN OR HOST A ROOM TO TALK', 50, 506, 28, C.dim, 'left', 660); if (voice.online && !all.length) p.text('NOBODY ELSE IS HERE YET', 380, 642, 34, C.dim, 'center');
    all.slice(page * 3, page * 3 + 3).forEach((o, i) => { const y = 532 + i * 92, off = voice.isMuted(o); p.text(o.name, 50, y + 42, 32, voice.talking(o.id) ? C.good : off ? C.dim : C.text, 'left', 400); p.button('m' + o.id, off ? 'MUTED' : 'MUTE', 480, y, 230, 82, () => voice.mute(o, !off), { size: 32, fill: off ? C.pick : undefined }); });
    if (n > 1) { p.button('prev', '‹', 50, 814, 120, 66, () => { page = (page + n - 1) % n; }, { size: 44 }); p.text(`${page + 1}/${n}`, 380, 848, 30, C.dim, 'center'); p.button('next', '›', 590, 814, 120, 66, () => { page = (page + 1) % n; }, { size: 44 }); }
    p.text('PLAYERS NEAR YOU HEAR YOU. THE GAME RECORDS NO VOICES.', 380, 906, 24, C.dim, 'center', 680); p.text('SOMEONE NASTY? MUTE THEM, THEN USE THE REPORT BOARD.', 380, 942, 24, C.dim, 'center', 680);
  };
  p.refresh(); p.mesh.visible = false; return p;
}
