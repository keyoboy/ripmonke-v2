// The camera: a panel with buttons, the one you hold in your hand, and the list of videos on the title screen.
import * as T from '../vendor/three.module.js';
import { Panel, C } from './panel.js';
import { words } from './theme.js';
import { Lens, Recorder, Shelf, Follow, stand, save, share, canShare, clockText, FPS, LONGEST } from './film.js';
import { whip, smooth, Cam } from './vlog.js';
import { whole } from './whole.js';
import { packStand, AGAIN } from './tripod.js';
import { pads } from './pads.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), mb = f => `${Math.max(1, Math.round(f.blob.size / 1e6))} MB`;
const VIEWS = [['first', 'FIRST PERSON'], ['shoulder', 'SHOULDER'], ['hand', 'IN MY HAND'], ['put', 'STAYS PUT']];
const NEAR = .24, FRONT = .75, copy = o => ({ p: o.p.clone(), q: o.q.clone() }); // how close a hand has to be to grab the camera, and how far in front of you it appears
const when = at => new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export class Camera {
  /** g: { renderer, scene, me, sound, say, vr(), cast, hand(), up(), cam(), dress(view) → undo, here(p), tell(m) }. hand: which hand can hold it, or -1. up: which way is up for the player. cam: the camera in your hand if you can see it. dress gets the players ready for the picture. here: is that place on the map you are on? tell: what the other players hear about a camera that stands somewhere. */
  constructor(g) {
    this.g = g; this.lens = new Lens(g.renderer, g.scene); this.shelf = new Shelf(); this.follow = new Follow(); this.view = 'first'; this.flip = false; this.turned = 0; /* the one in your hand: does it film you? */ this.rec = null; this.secs = 0; this.next = 0; this.page = 0; this.sure = 0; this.saving = false; this.shown = '';
    const p = this.panel = new Panel(900, 1240, .46); p.mesh.visible = false; g.scene.add(p.mesh); p.draw = () => this.draw(p);
    const w = 800 / 900 * p.sx; this.screen = new T.Mesh(new T.PlaneGeometry(w, w * 9 / 16), this.lens.screen); this.screen.position.set(0, (.5 - 361 / 1240) * p.sy, .003); p.mesh.add(this.screen);
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; this.lx = c.getContext('2d'); this.light = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.light.scale.set(.16, .04, 1); this.light.renderOrder = 21; this.light.visible = false; g.scene.add(this.light);
    this.put = null; this.by = -1; this.was = [false, false]; this.told = null; /* put: where the camera was left. by: the hand that carries it */ this.tripod = new Cam(g.scene, this.lens.screen);
    this.shelf.changed.push(() => p.refresh()); p.refresh(); this.shelf.load();
  }
  get open() { return this.panel.mesh.visible; }
  /** The hand that holds the camera right now, or -1. */
  get hand() { if (this.view === 'put') return this.by; return this.view === 'hand' && (this.open || this.rec) ? this.g.hand() : -1; }
  toggle() {
    const { me, sound } = this.g, m = this.panel.mesh; m.visible = !m.visible; sound.play('click', null, .8); this.sure = 0; this.panel.refresh();
    if (m.visible && !this.g.vr()) { m.position.copy(me.head.p).addScaledVector(V(0, 0, -1).applyQuaternion(me.head.q), .62); m.quaternion.copy(me.head.q); }
  }
  hide() { this.panel.mesh.visible = false; }
  look(v = VIEWS[(VIEWS.findIndex(o => o[0] === this.view) + 1) % VIEWS.length][0]) {
    if (v === 'hand' && this.view !== v) this.hint(); const h = this.hand; this.by = -1;
    if (v === 'put') { if (this.view === 'hand' && h >= 0) this.leave(h); else this.bring(); this.g.say(this.g.vr() ? 'GRAB THE CAMERA TO MOVE IT. LET GO AND IT STAYS THERE' : 'GO CLOSE AND HOLD Q TO MOVE IT. LET GO AND IT STAYS', 5); } else this.put = null; this.view = v; this.next = 0; this.panel.refresh(); }
  /** The camera stays exactly where this hand has it now. */
  leave(i) { const { me, up } = this.g; this.put = { hand: copy(me.hands[i]), head: copy(me.head), up: up().clone(), side: i ? 1 : -1 }; this.by = -1; }
  /** It floats right in front of you and looks at you. */
  bring() {
    const { me, cast } = this.g, f = V(0, 0, -1).applyQuaternion(me.head.q); if (Math.hypot(f.x, f.z) < .08) f.copy(V(0, 1, 0).applyQuaternion(me.head.q)); f.y = 0; f.normalize(); const go = f.clone().multiplyScalar(FRONT), hit = cast?.(me.head.p, go, .12); if (hit) go.multiplyScalar(Math.max(.35, hit.t * .95));
    this.put = { hand: { p: me.head.p.clone().add(go).add(V(0, -.14, 0)), q: new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(-f.x, -f.z)) }, head: copy(me.head), up: V(0, 1, 0), side: -1 }; this.by = -1; this.flip = true; this.turned = 1; this.tripod.g.visible = false;
  }
  /** How far away the camera stands when you look right at it and can reach it, or null. */
  ahead() { if (!this.put || this.by >= 0) return null; const { head } = this.g.me, d = V(0, .1, 0).add(this.put.hand.p).sub(head.p), l = d.length(); return l < 1.35 && d.angleTo(V(0, 0, -1).applyQuaternion(head.q)) < Math.atan(.16 / l) ? l : null; }
  /** Which hands are closing right now (able: not one that has just grabbed something else) and which are closed. A closed hand carries the camera, an open one leaves it. */
  carry(shut, held = shut) {
    const was = this.was; this.was = [...shut]; if (this.view !== 'put' || !this.put) return; const { me, sound } = this.g;
    if (this.by >= 0) { if (!held[this.by]) { this.leave(this.by); sound.play('click', null, .6); } return; }
    const at = V(0, .1, 0).add(this.put.hand.p), i = [0, 1].find(i => shut[i] && !was[i] && Math.min(at.distanceTo(me.hands[i].p), this.put.hand.p.distanceTo(me.hands[i].p)) < NEAR); if (i !== undefined) { this.by = i; sound.play('click', null, .8); }
  }
  hint() { this.g.say(this.g.vr() ? 'PULL THE TRIGGER OF THAT HAND TO FLIP THE CAMERA' : 'PRESS X TO FLIP THE CAMERA', 4); }
  /** Turns the camera in your hand around, so that it films you or what is in front of you. Any other view puts it into your hand first, already turned to you. */
  turn() { const on = this.view === 'hand' || this.view === 'put'; this.flip = !on || !this.flip; if (!on) { this.turned = 1; this.look('hand'); } this.next = 0; this.g.sound.play('click', null, .7); this.panel.refresh(); }
  record() { return this.rec ? this.stop() : this.start(); }
  start() {
    const { say, sound } = this.g; if (this.rec || this.saving) return; if (!Recorder.works) { say('THIS BROWSER CANNOT RECORD VIDEO', 4); return; }
    try { this.rec = new Recorder(sound); } catch (e) { console.warn('camera', e.message); say('THE RECORDING DID NOT START', 4); return; } this.secs = 0; this.next = 0; sound.play('go'); this.panel.refresh();
    if (this.view === 'hand' && this.open) { this.hide(); say(this.g.vr() ? `RECORDING. PRESS ${pads.name('camera')}, THEN STOP` : 'RECORDING. PRESS B TO STOP', 4); } // the one in your hand has its own screen
  }
  async stop() {
    const r = this.rec, { say, sound } = this.g; if (!r) return; this.rec = null; this.saving = true; this.panel.refresh(); const secs = this.secs;
    try { const blob = await r.stop(); if (!blob.size) throw new Error('it was empty'); this.page = 0; const at = Date.now(), W = await whole(blob, secs), kept = await this.shelf.add({ at, secs: W.secs, blob: W.blob, thumb: r.thumb, fit: true }); sound.play('coin'); if (secs > 3 && W.film < secs * .6) { console.warn('camera', `${W.film} of ${secs} seconds`, blob.type); say(`THIS DEVICE ONLY RECORDED ${clockText(W.film)} OF ${clockText(secs)}`, 8); } else say(kept ? 'VIDEO READY. PRESS SAVE ON THE CAMERA' : 'NO ROOM TO KEEP IT. SAVE IT BEFORE YOU LEAVE', kept ? 4 : 8); }
    catch (e) { console.warn('camera', e.message); say('THE VIDEO COULD NOT BE MADE', 5); } finally { this.saving = false; this.panel.refresh(); }
  }
  save(f) { try { save(f); this.g.say('SAVED TO YOUR DOWNLOADS', 4); } catch { this.g.say('IT COULD NOT BE SAVED HERE. TRY THE TITLE SCREEN', 5); } }
  /** The first press asks, the second deletes. */
  erase(f) { if (this.sure === f.at) { this.sure = 0; this.shelf.remove(f.at); } else this.sure = f.at; }
  draw(p) {
    p.title('CAMERA', 54); p.x.fillStyle = '#000'; p.x.fillRect(46, 132, 808, 458);
    VIEWS.forEach(([v, t], i) => p.button(v, v === 'put' && this.view === v ? 'BRING IT HERE' : t, 50 + i * 203, 610, 191, 84, () => this.look(v), { size: 25, fill: this.view === v ? C.pick : undefined, stroke: this.view === v ? C.text : undefined }));
    p.button('flip', 'FLIP', 610, 712, 240, 108, () => this.turn(), { size: 46 });
    p.button('rec', this.saving ? 'MAKING THE VIDEO…' : this.rec ? `STOP   ${clockText(this.secs)}` : 'RECORD', 50, 712, 550, 108, () => this.record(), { size: 46, disabled: this.saving, fill: this.rec ? C.main : C.kill });
    const L = this.shelf.list, n = 3, last = Math.max(0, Math.ceil(L.length / n) - 1); this.page = Math.min(this.page, last); p.text(L.length ? `YOUR VIDEOS (${L.length})` : 'YOUR VIDEOS SHOW UP HERE', 50, 862, 28, C.dim); if (last) { p.button('prev', '<', 640, 836, 96, 54, () => this.page--, { size: 30, disabled: !this.page }); p.button('more', '>', 754, 836, 96, 54, () => this.page++, { size: 30, disabled: this.page === last }); }
    L.slice(this.page * n, this.page * n + n).forEach((f, i) => { const y = 906 + i * 104; p.text(when(f.at).toUpperCase(), 50, y + 30, 27, C.text, 'left', 420); p.text(`${clockText(f.secs)}   ${mb(f)}${f.loose ? '   NOT KEPT' : ''}`, 50, y + 66, 23, f.loose ? C.bad : C.dim, 'left', 420); p.button('s' + f.at, 'SAVE', 490, y + 6, 170, 80, () => this.save(f), { size: 30, fill: C.main }); p.button('d' + f.at, this.sure === f.at ? 'SURE?' : 'DELETE', 680, y + 6, 170, 80, () => this.erase(f), { size: 28, fill: this.sure === f.at ? C.kill : undefined }); });
  }
  /** Tells the others where the camera stands: when that changes, and again every now and then. */
  tell(left, past) { const key = left ? [this.flip, !!this.rec].join() : ''; if (!left && !this.told) return; if (left && this.told?.left === left && this.told.key === key && (this.told.t -= past) > 0) return; this.g.tell(left ? packStand(left, this.flip, !!this.rec) : { t: 'cam' }); this.told = left ? { left, key, t: AGAIN } : null; }
  /** Called right before the game is drawn. still: the Quest menu is open. */
  tick(dt, still, yaw) {
    const { me, say } = this.g; this.rec?.pause(still); if (still) { this.wall = 0; return; }
    const wall = performance.now(), past = Math.min(5, (wall - (this.wall || wall)) / 1000); this.wall = wall;
    if (this.rec) { this.secs += past; if (this.secs >= LONGEST) { say('THE VIDEO IS FULL: 5 MINUTES', 5); this.stop(); } }
    const m = this.panel.mesh; if (m.visible && this.g.vr()) { m.position.copy(me.hands[0].p).add(this.hand >= 0 ? V(.38, .16, 0).applyAxisAngle(V(0, 1, 0), yaw) : V(0, .36, 0)); m.lookAt(me.head.p); }
    const t = this.rec ? clockText(this.secs) : ''; if (t !== this.shown) { this.shown = t; if (this.open) this.panel.refresh(); if (t) { const x = this.lx; x.clearRect(0, 0, 256, 64); x.fillStyle = C.blood; x.beginPath(); x.arc(36, 32, 16, 0, 7); x.fill(); words(x, t, 66, 32, 42, C.text, { align: 'left', edge: '#000c', thick: 8 }); this.light.material.map.needsUpdate = true; } }
    this.light.visible = !!this.rec && !this.open; const lid = this.light.visible && this.g.cam()?.lid; if (lid) this.light.position.copy(lid.localToWorld(V(-.058, .038, .006))); else this.light.position.copy(me.head.p).add(V(-.26, .24, -.95).applyAxisAngle(V(0, 1, 0), yaw)); this.light.scale.set(...(lid ? [.056, .014] : [.16, .04]), 1);
    this.turned = whip(this.turned, +this.flip, dt); if (this.put && this.by < 0 && !this.g.here(this.put.hand.p)) this.bring(); /* you went to another map: it comes along */
    const left = this.view === 'put' && this.by < 0 && this.put; if (left) this.tripod.pose(left.hand, left.side, this.flip, left.head, left.up, !!this.rec, dt, me.head); else this.tripod.g.visible = false; this.tell(left, past);
    const h = this.view === 'put' ? this.by : this.g.hand(), held = left ? { ...left, turned: smooth(0, 1, this.turned) } : (this.view === 'hand' || this.view === 'put') && { hand: me.hands[Math.max(0, h)], side: h === 1 ? 1 : -1, turned: smooth(0, 1, this.turned), up: this.g.up() };
    if (!this.rec && !this.open && this.by < 0) { this.follow.p = null; return; }
    const at = this.follow.step(this.view, stand(this.view, me.head, this.g.cast, held), dt); this.next -= past; if (this.next > 0) return; this.next = Math.max(this.next + 1 / (this.rec ? FPS : 12), 0);
    const hid = [m, this.light, this.tripod.g].map(o => [o, o.visible]); for (const [o] of hid) o.visible = false; const undo = this.g.dress(this.view), rec = this.rec, now = performance.now();
    try { this.lens.take(at, rec && (b => rec.frame(b, now))); } finally { undo(); for (const [o, v] of hid) o.visible = v; }
  }
}

/** The same videos as a list on the title screen, for saving outside VR. */
export function videoList(box, shelf) {
  const make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const draw = () => {
    box.hidden = !shelf.list.length; box.replaceChildren(make('h2', 'Your videos')); const ul = make('ul');
    for (const f of shelf.list) {
      const li = make('li'), img = make('img'); img.alt = ''; if (f.thumb) img.src = f.thumb; const t = make('span', `${when(f.at)}, ${clockText(f.secs)}, ${mb(f)}`), s = make('button', 'Save'), d = make('button', 'Delete', 'quiet'); s.onclick = () => { save(f); s.textContent = 'Saved'; }; let sure = false; d.onclick = () => { if (sure) shelf.remove(f.at); else { sure = true; d.textContent = 'Really delete?'; } };
      li.append(img, t, s); if (canShare(f)) { const h = make('button', 'Share', 'quiet'); h.onclick = () => share(f); li.append(h); } li.append(d); ul.append(li);
    }
    box.append(ul, make('p', 'Save puts the video in your Downloads folder. On a Quest, open the Files app to find it.'));
  }; shelf.changed.push(draw); draw();
}
