// The moderators' soundboard: recordings that everybody on the same map hears, coming from the moderator who plays them.
/** secs: without the silence at the end. vol: they were recorded very differently, this makes all of them about as loud as a screaming ape. To add one: put the .mp3 in assets/sounds and a line in here. */
export const CLIPS = [
  { name: 'TIKI TIKI X YARA YARA', file: 'tiki', secs: 16.9, vol: .75 },
  { name: 'THE RAKE SCREAM', file: 'rake', secs: 2.3, vol: .26 },
  { name: 'BLYYAAAAAAAT', file: 'blyat', secs: 3.9, vol: 1.05 },
  { name: 'HUSS HUSS HUSS', file: 'huss', secs: 2.35, vol: 1.1 },
  { name: 'LOUD DUNK', file: 'dunk', secs: 2.45, vol: .2 },
  { name: 'MLG AIRHORN', file: 'airhorn', secs: 3, vol: .66 },
  { name: 'I WANT A HAMBURGER', file: 'hamburger', secs: 8.9, vol: 1.15 },
  { name: 'MONEY', file: 'money', secs: 3.05, vol: 1.5 },
  { name: 'LEGO DIE', file: 'lego', secs: 1.15, vol: 1.6 },
  { name: 'THE TING GOES BARK FART', file: 'ting', secs: 14.65, vol: .75 },
  { name: 'LONG BRAIN FART', file: 'brain', secs: 11.75, vol: .24 },
];
const LATE = 1.2; // seconds: whoever gets it later than this starts in the middle, where the others are by then

export class Soundboard {
  /** sound: see fx.js. me(): your own id. where(id): that player's head, or null when they are on another map. muted(id): you don't want to hear them. changed(): something started or stopped. */
  constructor({ sound, me, where, muted = () => false, changed = () => {}, get = f => fetch(f) }) { Object.assign(this, { sound, me, where, muted, changed, get }); this.on = new Map(); /* player → what they play */ this.files = new Map(); this.ready = new Map(); }
  /** Fetches the recordings, so that they start at once later. */
  fetch() { for (const i of CLIPS.keys()) this.file(i).catch(() => { /* the next one who plays it tries again */ }); }
  file(i) { return this.once(this.files, i, async () => { const f = `assets/sounds/${CLIPS[i].file}.mp3`, r = await this.get(f); if (!r.ok) throw new Error(`${f} did not load (error ${r.status})`); return r.arrayBuffer(); }); }
  load(i) { return this.once(this.ready, i, async () => { const b = await this.file(i), a = await this.sound.c.decodeAudioData(b.slice(0)); return a; }); }
  once(map, i, make) { if (!map.has(i)) { const p = make(); map.set(i, p); p.catch(e => { console.warn(e); map.delete(i); }); } return map.get(i); }
  /** One at a time for every player: the next one cuts off the last. */
  async play(id, i) {
    this.stop(id); const K = Number.isInteger(i) && CLIPS[i], c = this.sound.c; if (!K || !c) return; const P = { id, i, from: c.currentTime, vol: 0 }; this.on.set(id, P); this.changed();
    const a = await this.load(i).catch(() => null); if (this.on.get(id) !== P) return; const late = c.currentTime - P.from, skip = late > LATE ? late : 0; if (!a || skip >= K.secs) { this.stop(id); return; }
    const s = P.src = c.createBufferSource(), g = P.gain = c.createGain(); s.buffer = a; g.gain.value = 0; P.from = c.currentTime - skip; s.connect(g);
    if (id === this.me()) g.connect(this.sound.out); else { const n = P.pan = c.createPanner(); n.panningModel = 'equalpower'; n.refDistance = 4; n.rolloffFactor = .6; g.connect(n); n.connect(this.sound.out); } // heard across a whole map, only quieter
    s.onended = () => { if (this.on.get(id) === P) { this.on.delete(id); this.changed(); } }; this.follow(P, 0); s.start(0, skip);
  }
  stop(id) { const P = this.on.get(id), c = this.sound.c; if (!P) return; this.on.delete(id); if (P.src) { P.gain.gain.cancelScheduledValues(c.currentTime); P.gain.gain.setTargetAtTime(0, c.currentTime, .02); P.src.stop(c.currentTime + .15); } this.changed(); }
  clear() { for (const id of [...this.on.keys()]) this.stop(id); }
  /** It goes along with the player. On another map nobody hears it, until they come back. */
  follow(P, soft = .04) {
    const own = P.id === this.me(), t = this.sound.c.currentTime, p = own ? null : this.where(P.id), v = (own || p) && !this.muted(P.id) ? CLIPS[P.i].vol : 0;
    if (v !== P.vol) { P.vol = v; if (soft) P.gain.gain.setTargetAtTime(v, t, soft); else P.gain.gain.setValueAtTime(v, t); }
    if (p && P.pan) { if (!P.pan.positionX) P.pan.setPosition(p.x, p.y, p.z); else for (const k of ['x', 'y', 'z']) { const o = P.pan['position' + k.toUpperCase()]; if (soft) o.setTargetAtTime(p[k], t, .03); else o.setValueAtTime(p[k], t); } }
  }
  tick() { for (const P of this.on.values()) if (P.src) this.follow(P); }
  /** What that player plays, and how far it is: 0 to 1. */
  now(id) { const P = this.on.get(id); return P ? { i: P.i, k: P.src ? Math.min(1, (this.sound.c.currentTime - P.from) / CLIPS[P.i].secs) : 0 } : null; }
}
