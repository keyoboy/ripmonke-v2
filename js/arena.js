// Portals, places and the player's side of the game modes. The rules themselves are in rounds.js.
import * as T from '../vendor/three.module.js';
import { AREA, MODES, areaAt, buildHub, portal, clock } from './areas.js';
import { buildCanyon, acidAt } from './canyon.js';
import { buildHex } from './hex.js';
import { buildFacility, plan, Dots } from './facility.js';
import { Round, WAIT } from './rounds.js';
import { Body, loadHound } from './hound.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), BUILD = { acid: buildCanyon, hex: buildHex, blackout: buildFacility }, LOSE = { acid: 'MELTED!', ko: 'KNOCKED OUT!', fell: 'YOU FELL!', hound: 'IT GOT YOU!', left: 'YOU LEFT THE ROUND' };

export class Arena {
  /** g: { scene, lobby, phys, loco, net, me, local, input, state, players, sound, fx, say, buzz, hands, turnTo(yaw), names(id) } */
  constructor(g) {
    this.g = g; const home = V(-4.35, g.height(-4.35, -.1) - .02, -.1); this.gate = portal(g.lobby, 'forest', home, V(0, 0, 1)); for (let k = 0; k < 9; k++) g.phys.addBox(home.clone().applyMatrix4(new T.Matrix4()).add(V(0, .93 + Math.sin(k / 8 * Math.PI) * 1.02, 0).add(V(Math.cos(k / 8 * Math.PI) * 1.02, 0, 0).applyQuaternion(this.gate.g.quaternion))), [.12, .12, .12], this.gate.g.quaternion);
    this.places = {}; this.area = 'forest'; this.mine = null; this.cool = 1; this.plan = null; this.info = Object.fromEntries(MODES.map(m => [m, { m, ph: 'idle', time: 0, ids: [], last: '' }])); this.sky = { bg: g.scene.background, fog: g.scene.fog }; this.kept = null; this.charge = 1; this.home = null; this.count = null;
    this.hud = this.makeHud(); g.scene.add(this.hud); this.veil = new T.Mesh(new T.SphereGeometry(.3, 16, 12), new T.MeshBasicMaterial({ color: 0xffffff, side: T.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false })); this.veil.renderOrder = 50; this.veil.visible = false; g.scene.add(this.veil);
    loadHound().then(a => { this.houndAsset = a; if (this.places.blackout) this.addHound(); }).catch(e => console.warn(e)); this.reset();
  }
  makeHud() { const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const t = new T.CanvasTexture(c), s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false })), x = c.getContext('2d'); s.scale.set(.82, .077, 1); s.renderOrder = 19; s.visible = false; s.write = a => { if (a === s.was) return; s.was = a; s.visible = !!a; x.clearRect(0, 0, 1024, 96); x.font = '900 50px "Arial Black", Roboto, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.strokeStyle = '#000d'; x.strokeText(a, 512, 50, 1000); x.fillStyle = '#eaffff'; x.fillText(a, 512, 50, 1000); t.needsUpdate = true; }; return s; }
  /** Only whoever runs the room has rounds. */
  reset() {
    const { net, me, players, hands } = this.g; this.rounds = net.role === 'client' ? null : Object.fromEntries(MODES.map(m => [m, new Round(m, { plan: this.plan ||= plan(), emit: x => { net.cast(x); this.on(x); }, pose: id => (id === net.me ? me : players.get(id)?.ready ? players.get(id).cur : null), name: id => this.name(id), fists: () => hands.list })]));
    for (const m of MODES) Object.assign(this.info[m], { ph: 'idle', time: 0, ids: [], last: '' }); if (this.mine) { this.mine = null; this.to(this.area === 'forest' ? 'forest' : 'hub'); }
  }
  name(id) { return this.g.net.everyone().find(p => p.id === id)?.name || 'MONKE'; }
  snapshot() { return MODES.map(m => this.rounds[m].info()); }
  place(a) {
    const g = this.g; if (a === 'forest') return null; if (!this.places[a]) { this.places[a] = a === 'hub' ? buildHub(g.scene, g.phys) : BUILD[a](g.scene, g.phys); if (a === 'blackout') this.addHound(); g.phys.step(1 / 72); } return this.places[a];
  }
  addHound() { if (this.hound || !this.houndAsset) return; this.hound = new Body(this.places.blackout.g, this.houndAsset); this.places.blackout.hound = this.hound; }
  /** Puts the player somewhere else, facing `yaw`. */
  to(a, slot = 0) {
    const g = this.g, P = this.place(a), was = this.area, s = P ? P.spawn(slot) : { p: this.gate.at.clone().add(V(0, 1, 0)).addScaledVector(V(0, 0, 1).applyQuaternion(this.gate.g.quaternion), 1.3), yaw: Math.PI + Math.atan2(V(0, 0, 1).applyQuaternion(this.gate.g.quaternion).x, V(0, 0, 1).applyQuaternion(this.gate.g.quaternion).z) };
    if (a === 'acid' || a === 'hex') { const mod = ['platforms', 'speed', 'longArms', 'superPunch', 'blades']; if (!this.kept) { this.kept = Object.fromEntries(mod.map(k => [k, g.state[k]])); for (const k of mod) g.state[k] = false; } } else if (a === 'blackout') { if (!this.kept) { this.kept = { ...g.state }; for (const k of ['platforms', 'speed', 'longArms', 'superPunch', 'blades']) g.state[k] = false; } } else if (this.kept) { for (const k of ['platforms', 'speed', 'longArms', 'superPunch', 'blades']) g.state[k] = this.kept[k]; this.kept = null; }
    this.area = a; this.cool = 1.2; g.turnTo(s.yaw, s.p); g.lobby.visible = a === 'forest'; for (const [k, p] of Object.entries(this.places)) p.g.visible = k === a;
    g.scene.background = P ? new T.Color(P.bg) : this.sky.bg; g.scene.fog = P ? (P.fog ? new T.FogExp2(P.bg, P.fog) : null) : this.sky.fog; this.veil.material.color.set(a === 'blackout' ? 0 : 0xffffff); this.veil.material.opacity = 1; if (was !== a) { g.sound.play('portal'); g.buzz(0, .7, 140); g.buzz(1, .7, 140); } this.quitAt = 0;
  }
  floor(x, z) { const P = this.places[this.area]; return P ? P.floor : this.g.height(x, z); }
  /** The ground below, for blob shadows; null over a drop. */
  under(p) { if (areaAt(p.y) === 'forest') return this.g.height(p.x, p.z); const d = this.g.phys.ground(p, 3); return d === null ? null : p.y - d; }
  get playing() { return MODES.includes(this.area); }
  // ---- asking the host
  ask(m, more) { const { net } = this.g; if (net.role === 'client') net.send({ t: m, ...more }); else this.asked(net.me, { t: m, ...more }); }
  asked(id, m) { // host only; everything a friend sends is checked here
    if (!this.rounds) return; const P = id === this.g.net.me ? this.g.me : this.g.players.get(id)?.cur; if (!P) return;
    if (m.t === 'go' && MODES.includes(m.m)) { for (const k of MODES) if (k !== m.m) this.rounds[k].leave(id); if (!this.rounds[m.m].enter(id)) this.rounds[m.m].tell(); } else if (m.t === 'quit') for (const k of MODES) this.rounds[k].leave(id); else if (m.t === 'noise') this.rounds.blackout.noise(id, P.head.p);
  }
  gone(id) { if (this.rounds) for (const k of MODES) this.rounds[k].leave(id); }
  quit() { if (!this.playing) return false; const now = performance.now(); if (now - (this.quitAt || 0) < 3500 && this.quitAt) { this.mine = null; this.ask('quit'); this.to('hub'); } else { this.quitAt = now; this.g.say(this.g.input.vr ? 'PRESS Y AGAIN TO LEAVE' : 'PRESS M AGAIN TO LEAVE', 3); } return true; }
  // ---- news from the host
  on(m) {
    const { net, say, sound, loco, me, fx, buzz } = this.g, own = m.id === net.me, here = m.m === this.area;
    if (m.t === 'g') {
      const I = this.info[m.m]; if (!I) return; const was = I.ph; Object.assign(I, m); const s = m.ids.find(x => x[0] === net.me);
      if (s && s[1] && this.mine !== m.m && (m.ph === 'wait' || m.ph === 'play')) { this.mine = m.m; this.to(m.m, m.ids.findIndex(x => x[0] === net.me)); if (m.m === 'hex') this.places.hex.reset(); if (m.m === 'blackout') { this.places.blackout.reset(); this.hound?.show(false); const vr = this.g.input.vr; Dots.px.value = vr ? 1.7 : 1.1; say(vr ? 'HOLD RIGHT TRIGGER TO SCAN' : 'HOLD LEFT CLICK TO SCAN', 4); this.next = [4, vr ? 'A OR B: BIG SCAN' : 'RIGHT CLICK: BIG SCAN', 3, 'IT CAN HEAR BIG SCANS']; } if (m.m === 'acid') say('CLIMB! PUNCH THE OTHERS OFF!', 6); if (m.m === 'hex') say("KEEP MOVING! TILES DROP BEHIND YOU", 6); }
      if (this.mine === m.m && was !== m.ph) { if (m.ph === 'play') { say('GO!', 1.5); sound.play('go'); if (m.m === 'blackout') this.hound?.show(true), this.fresh = true; } if (m.ph === 'idle') { this.mine = null; if (this.area === m.m) this.home = .01; } }
      return;
    }
    if (m.t === 'out') { if (own && this.mine === m.m) { this.mine = null; if (m.why === 'left') { this.home = .01; return; } say(LOSE[m.why] || 'OUT!', 3); buzz(0, 1, 500); buzz(1, 1, 500); if (m.why === 'hound' && this.hound) { this.hound.show(true); this.hound.attack(me.head.p, me.head.q); sound.play('scare'); this.home = 1.6; } else { sound.play(m.why === 'acid' ? 'sizzle' : 'out'); if (m.why === 'acid') { this.veil.material.color.set(0x9dff20); this.veil.material.opacity = 1; } this.home = m.why === 'fell' ? .2 : .7; } } else if (here && !own) { say(`${this.name(m.id)} IS OUT`, 2.5); sound.play('out'); } return; }
    if (m.t === 'won') { if (here || this.area === 'hub') { say(m.id === net.me ? 'YOU WIN!' : m.text, 5); if (m.id === net.me) { sound.play('unlock'); buzz(0, 1, 300); buzz(1, 1, 300); } } return; }
    if (m.t === 'tiles') { if (this.places.hex) for (const i of m.l) this.places.hex.drop(i); return; }
    if (m.t === 'hit') { if (own) { loco.shove(V(...m.v)); buzz(0, 1, 160); buzz(1, 1, 160); this.veil.material.color.set(0xff2020); this.veil.material.opacity = .45; } if (here) { sound.play('punch', V(...m.p), .6 + m.s * .6); fx.burst(V(...m.p), V(...m.v).multiplyScalar(.2), m.m === 'acid' ? 7 : 2, 1); } if (m.by === net.me) buzz(1, .8, 80); const s = this.info[m.m].ids.find(x => x[0] === m.id); if (s) s[2] = m.hp; return; }
    if (m.t === 'hound') { if (this.area === 'blackout' && this.hound && !(this.hound.scare > 0)) { this.hound.aim(m.d[0], m.d[1], m.d[2], m.s, this.fresh); this.fresh = false; } return; }
    if (m.t === 'roar' && here && this.hound) sound.play('roar', this.hound.p.clone().setY(AREA.blackout + 2));
  }
  simulate(dt) { if (this.rounds) for (const m of MODES) this.rounds[m].step(dt); }
  // ---- lidar
  others() { const L = []; for (const p of this.g.players.values()) if (p.ready && areaAt(p.cur.head.p.y) === 'blackout') L.push(p.cur.head.p); return L; }
  burst() { if (this.area !== 'blackout') return false; if (this.charge < 1) { this.g.sound.play('deny'); return true; } this.charge = 0; this.bang = 9; this.g.sound.play('ping'); this.g.buzz(1, 1, 220); this.ask('noise'); return true; }
  lidar(dt) {
    const { me, input, sound, buzz } = this.g, F = this.places.blackout, H = me.hands[1], vr = input.vr, o = vr ? H.p.clone() : me.head.p.clone(), d = V(0, 0, -1).applyQuaternion(vr ? H.q : me.head.q); this.charge = Math.min(1, this.charge + dt / 5); F.hound = this.hound;
    const on = input.playing && !(this.hound?.scare > 0) && (vr ? input.trig[1] : input.scan); if (on) { F.scan(o, d, .30, Math.min(60, Math.ceil(dt * 2600)), this.others()); this.hiss = (this.hiss || 0) - dt; if (this.hiss < 0) { this.hiss = .13; sound.play('scan', null, .5); buzz(1, .15, 20); } }
    if (this.bang > 0) { this.bang--; F.scan(me.head.p.clone(), V(0, 0, -1).applyQuaternion(me.head.q), 1.15, 260, this.others()); }
  }
  // ---- every frame
  tick(dt) {
    const g = this.g, { me, say, sound } = g; clock.value += dt; this.cool -= dt; if (this.next?.length && this.area === 'blackout' && (this.next[0] -= dt) < 0) { say(this.next[1], 3); this.next.splice(0, 2); } for (const m of MODES) { const I = this.info[m]; if (I.ph === 'wait' || I.ph === 'play') I.time += dt; }
    if (this.home !== null && (this.home -= dt) <= 0) { this.home = null; this.hound?.show(false); if (this.playing) this.to('hub'); }
    const p = me.head.p; if (g.input.playing && this.cool < 0) { if (this.area === 'forest' && this.gate.through(p)) this.to('hub'); else if (this.area === 'hub') { const P = this.places.hub.portals; for (const [k, o] of Object.entries(P)) if (o.through(p)) { this.cool = 1; if (k === 'back') this.to('forest'); else { const I = this.info[k]; if (I.ph === 'idle' || (I.ph === 'wait' && I.time < WAIT - 1.6)) this.ask('go', { m: k }); else { sound.play('deny'); say('WAIT FOR THIS ROUND TO END', 2.5); this.cool = 2; } } break; } } }
    const alive = I => I.ids.filter(x => x[1]).length; if (this.area === 'hub') for (const m of MODES) { const I = this.info[m], L = this.places.hub.portals[m].label; L.write(I.ph === 'wait' ? `STARTS IN ${Math.max(0, Math.ceil(WAIT - I.time))}` : I.ph === 'play' ? `${alive(I)} LEFT` : I.last || 'WALK IN TO PLAY'); }
    const P = this.places[this.area]; if (P?.tick) P.tick(dt, this.info[this.area]); let text = '';
    if (this.playing) {
      const I = this.info[this.area], s = I.ids.find(x => x[0] === g.net.me); if (I.ph === 'wait') { const n = Math.max(0, Math.ceil(WAIT - I.time)); text = `STARTS IN ${n}   ·   ${alive(I)} PLAYER${alive(I) === 1 ? '' : 'S'}`; if (n !== this.count && n <= 3 && n > 0) sound.play('click'); this.count = n; }
      if (I.ph === 'play') { const c = `${Math.floor(I.time / 60)}:${String(Math.floor(I.time % 60)).padStart(2, '0')}`; if (this.area === 'acid') text = `${alive(I)} LEFT   ·   HEALTH ${s ? s[2] : 0}   ·   ACID ${Math.max(0, p.y - .32 - AREA.acid - acidAt(I.time)).toFixed(1)} M BELOW`; if (this.area === 'hex') text = `${alive(I)} LEFT   ·   ${c}`; if (this.area === 'blackout') text = `${alive(I)} LEFT   ·   ${c}   ·   BIG SCAN ${this.charge >= 1 ? 'READY' : Math.round(this.charge * 100) + '%'}`; }
      if (I.ph === 'over') text = I.last;
      if (this.area === 'blackout') { this.lidar(dt); this.hound?.update(dt, (q, mode) => sound.play('step', q, mode === 'chase' ? 1.3 : .8)); if (this.hound?.on && I.ph === 'play') { const d = this.hound.p.distanceTo(p); this.beat = (this.beat || 0) - dt; if (d < 16 && this.beat < 0) { this.beat = .35 + d * .05; sound.play('heart', null, 1.1 - d / 20); g.buzz(0, .5 - d * .025, 40); } } }
      if (this.area === 'acid' && I.ph === 'play' && Math.random() < dt * 2.5) { const a = Math.random() * 6.28; sound.play('bubble', V(p.x + Math.cos(a) * 3, AREA.acid + acidAt(I.time), p.z + Math.sin(a) * 3)); }
      if (areaAt(p.y) !== this.area && I.ph !== 'play' && this.home === null) { this.to(this.area, 0); }
    }
    this.hud.write(text); if (text) this.hud.position.copy(p).add(V(0, .36, -.95).applyAxisAngle(V(0, 1, 0), g.yaw()));
    const v = this.veil.material; if (v.opacity > 0) v.opacity = Math.max(0, v.opacity - dt * 1.9); this.veil.visible = v.opacity > 0; this.veil.position.copy(p);
  }
}
