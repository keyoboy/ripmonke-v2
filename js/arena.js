// Portals, places and the player's side of the game modes. The rules themselves are in rounds.js.
import { KartClub } from './karts.js';
import { trackFor } from './kartplan.js';
import { mallGround } from './mallplan.js';
import * as T from '../vendor/three.module.js';
import { AREA, MODES, NAMES, SPOTS, areaAt, known, buildHub, portal, clock } from './areas.js';
import { buildCanyon, acidAt } from './canyon.js';
import { buildHex } from './hex.js';
import { buildFacility, plan, Dots } from './facility.js';
import { Round, WAIT } from './rounds.js';
import { Body, loadHound } from './hound.js';
import { Hunt, PICK, HEAD, LONG, TRY } from './hunt.js';
import { buildBackrooms, maze } from './backrooms.js';
import { buildLounge } from './lounge.js';
import { raiseSchool } from './school.js';
import { buildParkour } from './parkour.js';
import { Caves, seaAt, lavaAt } from './caves.js';
import { BASE } from './caveplan.js';
import { EDGE } from './abyssplan.js';
import { Suit } from './monster.js';
import { PAY } from './wallet.js';
import { C, words } from './theme.js';
import { pads } from './pads.js';
const HOLD = 8, NIGHT = new T.Color('#050101'); // seconds a new map stays dark at most while its shaders are not ready
const WHOLE = 1.8; // seconds a player whose head was smashed in a round lies there, before they are whole again and taken away
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), BUILD = { parkour: buildParkour, lounge: (s, p, g) => buildLounge(s, p, () => g.net.everyone().map(o => ({ name: o.name, y: (o.id === g.net.me ? g.me : g.players.get(o.id)?.cur)?.head.p.y ?? 0 }))), acid: buildCanyon, hex: buildHex, blackout: buildFacility, monster: (s, p, g, a) => buildBackrooms(s, p, g.net, () => a.press(), a.maze ||= maze()) }, LOSE = { acid: 'MELTED!', ko: 'KNOCKED OUT!', fell: 'YOU FELL!', hound: 'IT GOT YOU!', monster: 'THE MONSTER SMASHED YOUR HEAD!', left: 'YOU LEFT THE ROUND' };

export class Arena {
  /** g: { scene, monster (see monster.js), lobby, gate: { p, look } for the portal in the forest, phys, loco, net, me, local, input, state, players, sound, fx, say, buzz, hands, carry (see carry.js), turnTo(yaw), names(id), apes() -> what the apes in this map are made of (see ApeView.blobs), flood(y, dt): the acid stands that high, limp(): you have no head and can do nothing, whole(fresh): is every shader of what you see ready? fresh: you are somewhere new } */
  constructor(g) {
    this.g = g; const home = g.gate.p; this.gate = portal(g.lobby, 'forest', home, g.gate.look); for (let k = 0; k < 9; k++) g.phys.addBox(home.clone().add(V(0, .93 + Math.sin(k / 8 * Math.PI) * 1.02, 0).add(V(Math.cos(k / 8 * Math.PI) * 1.02, 0, 0).applyQuaternion(this.gate.g.quaternion))), [.12, .12, .12], this.gate.g.quaternion);
    this.places = {}; this.slabs = {}; this.wish = null; this.area = 'forest'; this.mine = null; this.cool = 1; this.plan = null; this.info = Object.fromEntries(MODES.map(m => [m, { m, ph: 'idle', time: 0, ids: [], last: '' }])); this.sky = { bg: g.scene.background, fog: g.scene.fog }; this.charge = 1; this.home = null; this.count = null; this.touring = false; this.deaf = 0; this.heights = new Map();
    this.hud = this.makeHud(); g.scene.add(this.hud); this.veil = new T.Mesh(new T.SphereGeometry(.3, 16, 12), new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); this.veil.renderOrder = 50; this.veil.visible = false; g.scene.add(this.veil);
    loadHound().then(a => { this.houndAsset = a; if (this.places.blackout) this.addHound(); }).catch(e => console.warn(e)); this.suit = g.monster ? new Suit(g.scene, g.monster) : null; g.scene.onBeforeRender = (r, s, camera) => { if (this.area === 'forest') { g.sight?.(camera, r.shadowMap.needsUpdate); if (this.caves.g.visible) this.caves.look(camera); } else this.places[this.area]?.look?.(camera); }; this.places.caves = this.caves = new Caves(this); this.karts = new KartClub(this); this.reset();
  }
  makeHud() { const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const t = new T.CanvasTexture(c), s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false })), x = c.getContext('2d'); s.scale.set(.82, .077, 1); s.renderOrder = 51; /* above every veil */ s.visible = false; s.write = a => { if (a === s.was) return; s.was = a; s.visible = !!a; x.clearRect(0, 0, 1024, 96); words(x, a, 512, 48, 56, C.text, { max: 1000, edge: '#1d0302e6', thick: 14 }); t.needsUpdate = true; }; return s; }
  /** Only whoever runs the room has rounds. */
  reset() {
    const { net, me, players, hands, state } = this.g; this.caves.reset(); this.karts.reset(); this.rounds = net.role === 'client' ? null : Object.fromEntries(MODES.map(m => { const o = { plan: m === 'monster' ? this.maze ||= maze() : this.plan ||= plan(), emit: x => { net.cast(x); this.on(x); }, pose: id => (id === net.me ? me : players.get(id)?.ready ? players.get(id).cur : null), name: id => this.name(id), fists: () => hands.list.filter(h => hands.armed(h)), smash: (id, d, by) => { this.g.smash(id, d, by); this.whole.set(id, WHOLE); }, renew: id => this.g.renew(id), carried: id => this.g.carry.of(id), ward: id => this.g.ward(id), spite: (id, i, d) => { const h = hands.list.find(h => h.player === id && h.i === i); if (h) hands.burst(h, d); }, mods: id => (id === net.me ? { power: state.superPunch, blades: state.blades, spear: state.spear, smash: state.headSmash } : players.get(id)?.flags) }; return [m, m === 'monster' ? new Hunt(o) : new Round(m, o)]; }));
    this.whole = new Map(); this.who = null; this.out = false; for (const m of MODES) Object.assign(this.info[m], { ph: 'idle', time: 0, ids: [], last: '' }); if (this.touring) this.mine = null; else if (this.area === 'monster') { this.mine = null; this.ask('go', { m: 'monster' }); } else if (this.mine) { this.mine = null; this.to(this.area === 'forest' ? 'forest' : 'hub'); }
  }
  name(id) { return this.g.net.everyone().find(p => p.id === id)?.name || 'MONKE'; }
  snapshot() { return [...MODES.map(m => this.rounds[m].info()), this.caves.rules.info(), this.caves.mines.rules.info(), this.caves.scoot.rules.info(), ...this.karts.league.snapshot()]; }
  /** Colours everything you see for a moment. */
  flash(color, k) { this.veil.material.color.set(color); this.veil.material.opacity = k; }
  place(a) {
    const g = this.g; if (a === 'forest') return null; if (a === 'school') while (!this.places.school) this.ahead(Infinity); if (!this.places[a]) { this.places[a] = a === 'hub' ? buildHub(g.scene, g.phys) : (a === 'karts' || trackFor(a)) ? this.karts.build(a) : BUILD[a](g.scene, g.phys, g, this); if (a === 'blackout') this.addHound(); g.phys.step(1 / 72); } return this.places[a];
  }
  /** Gets a place ready for apes, which need its ground even when whoever runs the room has never been there. False while it is still being built. y: how high up in it, because the third level of the mine is a file of its own, p: where exactly, because the Rift is one, too. */
  ready(a, y = 0, p = null) {
    if (a === 'forest') return true; if (a === 'caves') { const C = this.caves, o = C.whole && y < BASE + EDGE ? (C.mines.whole && p && C.rifted(p) ? C.rift : C.mines) : C; if (!o.whole) o.load(); return o.whole; } if (a === 'school' && !this.places.school?.whole) { this.ahead(6); if (!this.places.school?.whole) return false; } if (!this.places[a]) { this.place(a); const P = this.places[a]; P.g.visible = a === this.area; if (a === 'hex' && this.info.hex.ph === 'play') for (const i of this.rounds.hex.tiles.keys()) P.drop(i); }
    if (a === 'hex' && this.places.hex.going.size && !['play', 'over'].includes(this.info.hex.ph)) this.places.hex.reset(); return true;
  }
  /** Ground for what falls off a player, or for a whole limp player, in a place this game may never have been to. The school takes a while, so it starts out as a bare floor. */
  footing(a, y = 0, p = null) { const low = a === 'caves' && y < BASE + EDGE, sunk = low && p && this.caves.rifted(p), k = sunk ? 'rift' : low ? 'abyss' : a; if (!this.ready(a, y, p)) this.slabs[k] ||= sunk ? this.g.phys.addBox(V(-13, BASE - 274, -203), [125, .5, 185]) : this.g.phys.addBox(V(0, AREA[a] - (low ? 93 : a === 'caves' ? 46 : .5), 0), [90, .5, 90]); else if (this.slabs[k]) { this.g.phys.remove(this.slabs[k]); this.slabs[k] = null; } }
  /** The school is by far the biggest place. It is built a few milliseconds at a time while a moderator has the menu open, so that going there doesn't stop the picture, and the rooms at the far end while they are already there. */
  ahead(ms = 3) {
    if (this.places.school?.whole) return; const { scene, phys } = this.g, end = performance.now() + ms; this.raising ||= raiseSchool(scene, phys);
    do { const P = this.raising.next().value; if (P) { this.places.school = P; if (P.whole) { this.raising = null; this.footing('school'); } phys.step(1 / 72); return; } } while (performance.now() < end);
  }
  addHound() { if (this.hound || !this.houndAsset) return; this.hound = new Body(this.places.blackout.g, this.houndAsset); this.places.blackout.hound = this.hound; }
  /** Puts the player somewhere else, facing `yaw`. */
  to(a, slot = 0) {
    this.karts.leaving(a);
    const g = this.g, P = this.place(a), was = this.area, s = P ? P.spawn(slot) : { p: this.gate.at.clone().add(V(0, 1, 0)).addScaledVector(V(0, 0, 1).applyQuaternion(this.gate.g.quaternion), 1.3), yaw: Math.PI + Math.atan2(V(0, 0, 1).applyQuaternion(this.gate.g.quaternion).x, V(0, 0, 1).applyQuaternion(this.gate.g.quaternion).z) };
    if (a !== was) { this.touring = false; g.fx.moved(); this.heights.clear(); } this.area = a; this.cool = 1.2; g.turnTo(s.yaw, s.p); g.lobby.visible = a === 'forest'; for (const [k, p] of Object.entries(this.places)) p.g.visible = k === a;
    g.scene.background = P ? new T.Color(P.bg) : this.sky.bg; g.scene.fog = P ? (P.fog ? new T.FogExp2(P.bg, P.fog) : null) : this.sky.fog; this.veil.material.color.set(a === 'blackout' ? 0 : 0xffffff); this.veil.material.opacity = 1; if (was !== a) { g.sound.play('portal'); g.buzz(0, .7, 140); g.buzz(1, .7, 140); } this.held = HOLD; g.whole(true); this.quitAt = 0; this.wish = null; if ((a === 'caves') !== (was === 'caves')) this.caves.here(a === 'caves'); g.moved();
  }
  /** The shaders of a new map may still be on their way. It stays dark until the picture is complete, but not for ever. */
  hold(dt) {
    if (!(this.held > 0)) return false; if (this.g.whole()) { this.held = 0; return false; } this.held -= dt; const v = this.veil.material; v.opacity = 1; v.color.lerp(NIGHT, Math.min(1, dt * 5)); return true;
  }
  /** Into the caves or out of them through the hole in the giant tree: nothing flashes, because both sides look the same there. */
  slip(a) {
    const g = this.g, P = this.places[a]; this.area = a; this.touring = false; this.heights.clear(); g.lobby.visible = a === 'forest'; for (const [k, p] of Object.entries(this.places)) p.g.visible = k === a; g.scene.background = P ? new T.Color(P.bg) : this.sky.bg; g.scene.fog = P ? new T.FogExp2(P.bg, P.fog) : this.sky.fog; this.wish = null; this.caves.here(a === 'caves'); }
  /** The height of the ground below a point. The forest and the flat places simply know it. In the others a ray looks for it, once for every quarter of a metre unless it has to be exact. */
  floor(x, z, y, exact) {
    const P = this.places[this.area]; if (!P) return mallGround(x, z, y) ?? (this.caves.gap(x, z) ? -20 : this.g.height(x, z)); if (!P.rough || !(y > -1e6)) return P.floor; const find = (x, z, y) => { const d = this.g.phys.ground({ x, y, z }, 40); return d === null ? P.floor : y - d; }; if (exact) return find(x, z, y + .5);
    if (this.seen !== P.changed || this.heights.size > 2e4) { this.heights.clear(); this.seen = P.changed; } const i = Math.round(x * 4), k = Math.round(z * 4), l = Math.floor(y * 2), key = ((i + 4096) * 8192 + k + 4096) * 4096 + l + 2048; let h = this.heights.get(key); if (h === undefined) this.heights.set(key, h = find(i / 4, k / 4, l / 2 + .8)); return h;
  }
  /** The ground below, for blob shadows; null over a drop. */
  under(p) { if (areaAt(p.y) === 'forest') return mallGround(p.x, p.z, p.y) ?? (this.caves.gap(p.x, p.z) ? null : this.g.height(p.x, p.z)); const d = this.g.phys.ground(p, 3); return d === null ? null : p.y - d; }
  get playing() { return MODES.includes(this.area); }
  // ---- asking the host
  /** Everything that friends may ask for is checked where it is done. */
  ask(m, more) { const { net } = this.g; if (m === 'go') { this.deaf = 0; this.touring = false; } if (net.role === 'client') net.send({ t: m, ...more }); else this.asked(net.me, { t: m, ...more }); }
  asked(id, m) { // host only; everything a friend sends is checked here
    if (!this.rounds) return; if (m.t === 'kart') { this.karts.ask(id, m); return; } const P = id === this.g.net.me ? this.g.me : this.g.players.get(id)?.cur; if (!P) return;
    if (m.t === 'cave') (m.do === 'lever' || m.do === 'mine' ? this.caves.mines.rules : m.do === 'scoot' ? this.caves.scoot.rules : this.caves.rules)?.asked(id, m); else if (m.t === 'go' && MODES.includes(m.m)) { for (const k of MODES) if (k !== m.m) this.rounds[k].leave(id); if (!this.rounds[m.m].enter(id)) this.rounds[m.m].tell(); } else if (m.t === 'quit') for (const k of MODES) this.rounds[k].leave(id); else if (m.t === 'noise') this.rounds.blackout.noise(id, P.head.p); else if (m.t === 'start') this.rounds.monster.press(id);
  }
  gone(id) { this.karts.league?.gone(id); if (this.rounds) for (const k of MODES) this.rounds[k].leave(id); this.caves.rules?.gone(id); this.caves.mines.rules?.last.delete(id); this.caves.scoot.rules?.gone(id); this.caves.heads.delete(id); }
  /** Out of any round. Old news from the host may still say you are in it, so don't listen to that for a moment. */
  drop() { this.mine = this.who = this.home = null; this.got = 0; this.next = null; this.ask('quit'); if (this.g.net.role === 'client') this.deaf = 1.5; }
  leave() { if (!this.playing) return; this.drop(); this.to('hub'); }
  /** Moderators can look around anywhere without a round. */
  visit(a) {
    if (!known(a)) return; if (trackFor(a)) a = 'karts'; const to = SPOTS[a] ? 'caves' : a, C = this.caves; if (to === 'caves' && !this.there(a)) { this.wish = a; this.coming().load(); return; } this.drop(); this.hound?.show(false); this.touring = false; this.to(to, SPOTS[a] || this.spot(a)); if (!MODES.includes(a)) return; this.touring = true; const on = this.info[a].ph === 'play';
    if (a === 'hex' && !on) this.places.hex.reset(); if (a === 'blackout') { this.places.blackout.reset(); const vr = this.g.input.vr; Dots.px.value = vr ? 1.7 : 1.1; this.charge = 1; this.hound?.show(on); this.fresh = true; this.g.say(vr ? 'HOLD RIGHT TRIGGER TO SCAN' : 'HOLD LEFT CLICK TO SCAN', 4); }
  }
  /** Is this part of the caves built? */
  there(a) { const C = this.caves; return C.whole && (!(SPOTS[a] > 1) || C.mines.whole) && (!(SPOTS[a] > 3) || C.rift.whole); }
  /** The part of them that has to come next. */
  coming() { const C = this.caves; return !C.whole ? C : !C.mines.whole ? C.mines : C.rift; }
  /** Where a visitor lands: in the backrooms that is the maze, not the shut waiting room. */
  spot(a) { return a === 'monster' ? 1000 + Math.floor(Math.random() * this.place(a).spots.length) : 0; }
  /** Two presses leave, for players without the menu. */
  quit() { const now = performance.now(); if (this.quitAt && now - this.quitAt < 3500) this.leave(); else { this.quitAt = now; this.g.say(`PRESS ${pads.name('menu', this.g.input.vr)} AGAIN TO LEAVE`, 3); } }
  // ---- be the monster
  buttons() { return this.area === 'monster' ? [this.places.monster.btn] : []; }
  press() { const I = this.info.monster; if (I.ph !== 'idle') { this.g.sound.play('deny'); return; } this.ask('start'); }
  get hunting() { return this.who === this.g.net.me && this.info.monster.ph === 'play'; }
  warp(slot) { const s = this.places.monster.spawn(slot); this.g.turnTo(s.yaw, s.p); this.veil.material.color.set(0); this.veil.material.opacity = 1; this.g.moved(); }
  prey() { const I = this.info.monster, L = []; for (const [id, on] of I.ids) { if (!on || id === this.g.net.me || id === I.who) continue; const p = this.g.players.get(id); if (p?.ready) L.push(p.cur.head.p); } return L; }
  hunt(m, was) {
    const { net, say, sound, buzz, input } = this.g, s = m.ids.find(x => x[0] === net.me); if (!s) return; if (this.mine !== 'monster') { this.mine = 'monster'; if (this.area !== 'monster') this.to('monster'); if (m.ph === 'play' && !s[1]) say('WAIT HERE FOR THE NEXT ROUND', 4); }
    if (was === m.ph) return;
    if (m.ph === 'play' && s[1]) { this.who = m.who; this.loose = false; if (this.hunting) { say(m.n < 2 ? 'YOU ARE THE MONSTER! PRACTICE ALONE' : 'YOU ARE THE MONSTER!', 5); sound.play('roar'); buzz(0, 1, 600); buzz(1, 1, 600); } else { this.warp(1000 + s[2]); say('HIDE! THE MONSTER IS COMING', 5); sound.play('go'); } }
    if (m.ph === 'over' || m.ph === 'idle') { this.who = null; if (!this.places.monster.room(this.g.me.head.p) && this.home === null) this.home = m.ph === 'over' ? 4 : .01; }
  }
  hunted(dt, I, p) {
    const { say, sound, net, buzz } = this.g, P = this.places.monster, mm = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, n = I.ids.length, on = I.ids.find(x => x[0] === net.me)?.[1], left = I.ids.filter(x => x[1] && x[0] !== I.who).length;
    if (P.gate.through(p) && this.cool < 0) { this.leave(); return ''; }
    if (I.ph === 'idle') return n > 1 ? `${n} PLAYERS HERE   ·   PRESS THE RED BUTTON` : 'ONLY YOU HERE   ·   RED BUTTON: PRACTICE';
    if (I.ph === 'wait') { const k = Math.max(0, Math.ceil(PICK - I.time)); if (k !== this.count && k > 0) sound.play('click'); this.count = k; return `CHOOSING THE MONSTER IN ${k}`; }
    if (I.ph === 'over') return I.last; const go = Math.ceil(HEAD - I.time), clock = mm(Math.max(0, (I.n < 2 ? TRY : LONG) - I.time));
    if (this.hunting) {
      const prey = this.prey(); if (go > 0) return `YOU ARE LET OUT IN ${go}`;
      if (!this.loose) { this.loose = true; const far = q => Math.min(999, ...prey.map(o => Math.hypot(o.x - q.x, o.z - q.z))), L = P.spots.map((q, i) => [far(q), i]).sort((a, b) => a[0] - b[0]), k = L.find(a => a[0] > 20) || L.at(-1); this.warp(1000 + k[1]); say(this.g.input.vr ? 'HUNT! SQUEEZE GRIP TO PICK THEM UP' : 'HUNT! HOLD Q OR E TO PICK THEM UP', 5); sound.play('roar'); }
      const d = Math.min(...prey.map(o => o.distanceTo(p))); return I.n < 2 ? `PRACTICE   ·   ${clock}` : `${clock}   ·   ${left} LEFT   ·   NEAREST ${Number.isFinite(d) ? Math.round(d) + ' M' : '?'}`;
    }
    const M = this.g.players.get(I.who); if (on && M?.ready && go <= 0) { const q = M.cur.head.p, d = q.distanceTo(p); this.beat = (this.beat || 0) - dt; if (d < 18 && this.beat < 0) { this.beat = .35 + d * .05; sound.play('heart', null, 1.1 - d / 22); buzz(0, Math.max(0, .5 - d * .025), 40); } this.growl = (this.growl || 2) - dt; if (this.growl < 0) { this.growl = 2.5 + Math.random() * 3; if (d < 30) sound.play('growl', q.clone(), 1.6); } }
    return on ? (go > 0 ? `HIDE! THE MONSTER IS LET OUT IN ${go}` : `SURVIVE   ·   ${clock}   ·   ${left} LEFT`) : `${left} STILL HIDING   ·   ${clock}`;
  }
  /** Coins for every 10 seconds you last in the other modes. */
  pay(dt) { const { wallet, sound } = this.g, m = this.mine; if (!m || m === 'monster' || this.info[m].ph !== 'play') return; this.purse = (this.purse || 0) + dt; if (this.purse > PAY.every) { this.purse -= PAY.every; wallet.earn(PAY.coins); this.got = (this.got || 0) + PAY.coins; sound.play('coin', null, .5); } }
  // ---- news from the host
  on(m) {
    if (m.t === 'kart') { this.karts.hear(m); return; }
    const { net, say, sound, loco, me, fx, buzz } = this.g, own = m.id === net.me, here = m.m === this.area; if (m.t === 'cave') { this.caves.hear(m); return; } if (m.t === 'mine') { this.caves.mines.hear(m); return; } if (m.t === 'rift') { this.caves.scoot.hear(m); return; }
    if (m.t === 'g') {
      const I = this.info[m.m]; if (!I) return; const was = I.ph; Object.assign(I, m); if (m.m === 'hex' && was !== m.ph && m.ph === 'play' && (this.touring || !here)) this.places.hex?.reset(); if (this.touring && here && was !== m.ph) { if (m.m === 'blackout') { this.hound?.show(m.ph === 'play'); this.fresh = true; } } if (this.deaf > 0) return; if (m.m === 'monster') return this.hunt(m, was); const s = m.ids.find(x => x[0] === net.me);
      if (s && s[1] && this.mine !== m.m && (m.ph === 'wait' || m.ph === 'play')) { this.mine = m.m; this.to(m.m, m.ids.findIndex(x => x[0] === net.me)); if (m.m === 'hex') this.places.hex.reset(); if (m.m === 'blackout') { this.places.blackout.reset(); this.hound?.show(false); const vr = this.g.input.vr; Dots.px.value = vr ? 1.7 : 1.1; say(vr ? 'HOLD RIGHT TRIGGER TO SCAN' : 'HOLD LEFT CLICK TO SCAN', 4); this.next = [4, vr ? 'A OR B: BIG SCAN' : 'RIGHT CLICK: BIG SCAN', 3, 'IT CAN HEAR BIG SCANS']; } if (m.m === 'acid') say('CLIMB! PUNCH THE OTHERS OFF!', 6); if (m.m === 'hex') say("KEEP MOVING! TILES DROP BEHIND YOU", 6); }
      if (this.mine === m.m && was !== m.ph) { if (m.ph === 'play') { this.purse = this.got = 0; say('GO!', 1.5); sound.play('go'); if (m.m === 'blackout') this.hound?.show(true), this.fresh = true; } if (m.ph === 'idle') { this.mine = null; if (this.area === m.m) this.home = .01; } }
      return;
    }
    if (m.t === 'out' && m.m === 'monster') {
      if (m.why === 'monster' && here) { const p = own ? me.head.p : this.g.players.get(m.id)?.cur.head.p; if (p) fx.burst(p.clone(), V(0, 1, 0), 20, 3); if (m.id !== net.me && this.hunting) { buzz(0, 1, 200); buzz(1, 1, 200); } }
      if (own) { if (this.mine !== 'monster') return; if (m.why !== 'left') { say(LOSE.monster, 3); sound.play('scare'); buzz(0, 1, 600); buzz(1, 1, 600); this.veil.material.color.set(0x7a0008); this.veil.material.opacity = 1; } this.home = m.why === 'left' ? .01 : WHOLE; } else if (here) say(`${this.name(m.id)} ${m.why === 'left' ? 'LEFT' : 'GOT SMASHED'}`, 2.5); return;
    }
    if (m.t === 'won' && m.m === 'monster') { if (!here) return; const win = m.ids.includes(net.me); say(win ? `YOU WIN! +${PAY.win} COINS` : m.text, 5); if (win) { this.g.wallet.earn(PAY.win); sound.play('unlock'); sound.play('coin'); } return; }
    if (m.t === 'out') { if (own && this.mine === m.m) { this.mine = null; if (m.why === 'left') { this.home = .01; return; } say(LOSE[m.why] || 'OUT!', 3); buzz(0, 1, 500); buzz(1, 1, 500); if (m.why === 'hound' && this.hound) { this.hound.show(true); this.hound.attack(me.head.p, me.head.q); sound.play('scare'); this.home = 1.6; } else { sound.play(m.why === 'acid' ? 'sizzle' : 'out'); if (m.why === 'acid') { this.veil.material.color.set(0x9dff20); this.veil.material.opacity = 1; } this.home = m.why === 'fell' ? .2 : this.g.limp() ? WHOLE : .7; } } else if (here && !own) { say(`${this.name(m.id)} IS OUT`, 2.5); sound.play('out'); } return; }
    if (m.t === 'won') { if (here || this.area === 'hub') { say(m.id === net.me ? 'YOU WIN!' : m.text, 5); if (m.id === net.me) { sound.play('unlock'); buzz(0, 1, 300); buzz(1, 1, 300); } } return; }
    if (m.t === 'tiles') { if (this.places.hex) for (const i of m.l) this.places.hex.drop(i); return; }
    if (m.t === 'hit') { if (own) { loco.shove(V(...m.v)); buzz(0, 1, 160); buzz(1, 1, 160); this.veil.material.color.set(0xff2020); this.veil.material.opacity = .45; } if (here) { sound.play('punch', V(...m.p), .6 + m.s * .6); fx.burst(V(...m.p), V(...m.v).multiplyScalar(.2), m.m === 'acid' ? 7 : 2, 1); } if (m.by === net.me) buzz(1, .8, 80); const s = this.info[m.m].ids.find(x => x[0] === m.id); if (s) s[2] = m.hp; return; }
    if (m.t === 'hound') { if (this.area === 'blackout' && this.hound && !(this.hound.scare > 0)) { this.hound.aim(m.d[0], m.d[1], m.d[2], m.s, this.fresh); this.fresh = false; } return; }
    if (m.t === 'roar' && here && this.hound) sound.play('roar', this.hound.p.clone().setY(AREA.blackout + 2));
  }
  /** Somebody died in the middle of a round: they are out of it, and whole again in a moment. */
  slain(id) { if (this.rounds) for (const m of MODES) { const R = this.rounds[m]; if (R.ph === 'play' && R.ids.get(id)?.alive) { this.whole.set(id, WHOLE); R.out(id, m === 'monster' ? 'monster' : 'ko'); } } }
  simulate(dt) { this.karts.league?.step(dt); const A = this.info.acid; if (A.ph === 'play' || A.ph === 'over') this.g.flood(AREA.acid + acidAt(A.time), dt); for (const [id, t] of this.whole) if (t > dt) this.whole.set(id, t - dt); else { this.whole.delete(id); this.g.renew(id); } if (this.rounds) for (const m of MODES) this.rounds[m].step(dt); this.caves.rules?.step(dt); this.caves.mines.rules?.step(dt); this.caves.scoot.rules?.step(dt); if (this.caves.whole) { this.g.bathe(dt, seaAt, p => (this.caves.rifted(p) ? this.caves.rift.lift(p) : 1.2)); this.g.flood(lavaAt, dt, 'caves'); this.caves.pass(); } }
  // ---- lidar
  others() { const L = []; for (const p of this.g.players.values()) if (p.ready && areaAt(p.cur.head.p.y) === 'blackout') L.push(p.cur.head.p); return L; }
  burst() { if (this.area !== 'blackout') return false; if (this.charge < 1) { this.g.sound.play('deny'); return true; } this.charge = 0; this.bang = 9; this.g.sound.play('ping'); this.g.buzz(1, 1, 220); this.ask('noise'); return true; }
  lidar(dt) {
    const { me, input, sound, buzz } = this.g, F = this.places.blackout, H = me.hands[1], vr = input.vr, o = vr ? H.p.clone() : me.head.p.clone(), d = V(0, 0, -1).applyQuaternion(vr ? H.q : me.head.q); this.charge = Math.min(1, this.charge + dt / 5); F.hound = this.hound;
    const on = input.playing && !this.g.limp() && !(this.hound?.scare > 0) && (vr ? input.trig[1] : input.scan); if (on) { F.scan(o, d, .30, Math.min(60, Math.ceil(dt * 2600)), this.others(), this.g.apes()); this.hiss = (this.hiss || 0) - dt; if (this.hiss < 0) { this.hiss = .13; sound.play('scan', null, .5); buzz(1, .15, 20); } }
    if (this.bang > 0) { this.bang--; F.scan(me.head.p.clone(), V(0, 0, -1).applyQuaternion(me.head.q), 1.15, 260, this.others(), this.g.apes()); }
  }
  // ---- every frame
  tick(dt) {
    const g = this.g, { me, say, sound } = g; clock.value += dt; this.cool -= dt; this.deaf -= dt; if (this.next?.length && this.area === 'blackout' && (this.next[0] -= dt) < 0) { say(this.next[1], 3); this.next.splice(0, 2); } for (const m of MODES) { const I = this.info[m]; if (I.ph === 'wait' || I.ph === 'play') I.time += dt; }
    if (this.home !== null && (this.home -= dt) <= 0) { this.home = null; this.hound?.show(false); if (this.area === 'monster') this.warp(0); else if (this.playing) { this.to('hub'); if (this.got) { say(`+${this.got} COINS`, 3); this.got = 0; } } }
    const p = me.head.p; if (g.input.playing && this.cool < 0) { if (this.area === 'forest' && this.gate.through(p)) this.to('hub'); else if (this.area === 'lounge' || this.area === 'school') { if (this.places[this.area].back.through(p)) this.to('forest'); else if (areaAt(p.y) !== this.area) this.to(this.area); } else if (this.area === 'hub') { const P = this.places.hub.portals; for (const [k, o] of Object.entries(P)) if (o.through(p)) { this.cool = 1; if (k === 'back') this.to('forest'); else if (k === 'parkour' || k === 'karts') this.to(k); else { const I = this.info[k]; if (k === 'monster' || I.ph === 'idle' || (I.ph === 'wait' && I.time < WAIT - 1.6)) this.ask('go', { m: k }); else { sound.play('deny'); say('WAIT FOR THIS ROUND TO END', 2.5); this.cool = 2; } } break; } } }
    const alive = I => I.ids.filter(x => x[1]).length; if (this.area === 'hub') this.places.hub.portals.parkour.label.write('3 LEVELS OVER THE VOID'); if (this.area === 'hub') for (const m of MODES) { const I = this.info[m], L = this.places.hub.portals[m].label; L.write(m === 'monster' ? (I.ph === 'play' ? `ROUND ON, ${I.ids.length} INSIDE` : I.ids.length ? `${I.ids.length} INSIDE` : 'WALK IN TO PLAY') : I.ph === 'wait' ? `STARTS IN ${Math.max(0, Math.ceil(WAIT - I.time))}` : I.ph === 'play' ? `${alive(I)} LEFT` : I.last || 'WALK IN TO PLAY'); }
    const P = this.places[this.area]; if (P?.tick) P.tick(dt, this.info[this.area]); if (this.area !== 'hex') this.places.hex?.tick(dt); /* apes may be standing on those tiles */ let text = ''; this.pay(dt); if (this.area === 'hub') text = `${g.wallet.purse} COINS`;
    if (this.area === 'parkour' && g.input.playing && this.cool < .9) text = P.play(dt, p, { goto: s => { this.cool = 1.2; g.turnTo(s.yaw, s.p); this.veil.material.color.set(0xffffff); this.veil.material.opacity = .8; g.moved(); }, leave: () => this.to('hub'), say, sound });
    this.caves.build(this.area === 'caves' ? 8 : this.wish ? 12 : 3); if (this.area === 'forest') this.caves.mouth(dt); if (this.area === 'caves') { text = this.caves.run(dt); const o = this.cool < 0 && g.input.playing && this.caves.outs?.some(o => o.through(p)); if (o) { text = ''; this.to('forest'); } else if (this.caves.fallen(p) || areaAt(p.y) !== 'caves') this.to('caves', this.caves.rift.whole && this.caves.rifted(p) ? 4 : p.y < BASE + EDGE ? 2 : 0); }
    if (this.wish) { const C = this.caves, L = this.coming(), n = SPOTS[this.wish] > 3 ? 3 : SPOTS[this.wish] > 1 ? 2 : 1, done = +C.whole + +C.mines.whole; if (this.there(this.wish)) this.visit(this.wish); else if (L.phase === 'failed') { say(`${NAMES[this.wish]} DID NOT LOAD. TRY AGAIN`, 4); sound.play('deny'); this.wish = null; } else { L.load(); text = `LOADING THE ${NAMES[this.wish]}   ·   ${Math.round((Math.min(done, n - 1) + L.got) / n * 100)}%`; } }
    if (this.area === 'monster' && !this.touring) text = this.hunted(dt, this.info.monster, p);
    else if (this.playing) {
      const I = this.info[this.area], s = I.ids.find(x => x[0] === g.net.me); if (I.ph === 'wait') { const n = Math.max(0, Math.ceil(WAIT - I.time)); text = `STARTS IN ${n}   ·   ${alive(I)} PLAYER${alive(I) === 1 ? '' : 'S'}`; if (n !== this.count && n <= 3 && n > 0) sound.play('click'); this.count = n; }
      if (I.ph === 'play') { const c = `${Math.floor(I.time / 60)}:${String(Math.floor(I.time % 60)).padStart(2, '0')}`; if (this.area === 'acid') text = `${alive(I)} LEFT   ·   HEALTH ${s ? s[2] : 0}   ·   ACID ${Math.max(0, p.y - .32 - AREA.acid - acidAt(I.time)).toFixed(1)} M BELOW`; if (this.area === 'hex') text = `${alive(I)} LEFT   ·   ${c}`; if (this.area === 'blackout') text = `${alive(I)} LEFT   ·   ${c}   ·   BIG SCAN ${this.charge >= 1 ? 'READY' : Math.round(this.charge * 100) + '%'}`; }
      if (I.ph === 'over') text = I.last;
      if (this.area === 'blackout') { this.lidar(dt); this.hound?.update(dt, (q, mode) => sound.play('step', q, mode === 'chase' ? 1.3 : .8)); if (this.hound?.on && I.ph === 'play') { const d = this.hound.p.distanceTo(p); this.beat = (this.beat || 0) - dt; if (d < 16 && this.beat < 0) { this.beat = .35 + d * .05; sound.play('heart', null, 1.1 - d / 20); g.buzz(0, .5 - d * .025, 40); } } }
      if (this.area === 'acid' && I.ph === 'play' && Math.random() < dt * 2.5) { const a = Math.random() * 6.28; sound.play('bubble', V(p.x + Math.cos(a) * 3, AREA.acid + acidAt(I.time), p.z + Math.sin(a) * 3)); }
      if (areaAt(p.y) !== this.area && (I.ph !== 'play' || this.touring) && this.home === null) { this.to(this.area, this.touring ? this.spot(this.area) : 0); }
      if (this.touring) text = I.ph === 'play' ? `WATCHING   ·   ${alive(I)} LEFT` : 'LOOKING AROUND';
    }
    if (this.area === 'karts' || this.karts.track) text = this.karts.tick(dt);
    const dark = this.hold(dt); if (dark && this.held < HOLD - .5) text = 'GETTING THE MAP READY…'; this.hud.write(text); if (text) { if (this.karts.track) this.hud.position.copy(this.karts.eye).add(V(0,.49,-1).applyQuaternion(this.karts.gaze)); else this.hud.position.copy(p).add(g.inView(V(0, .36, -.95))); }
    const v = this.veil.material; if (!dark && v.opacity > 0) v.opacity = Math.max(0, v.opacity - dt * 1.9); this.veil.visible = v.opacity > 0; this.veil.position.copy(p);
  }
}
