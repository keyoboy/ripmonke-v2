// The camera players hold: a screen with buttons, and the list of videos on the title screen.
import * as T from '../vendor/three.module.js';
import { Panel, C } from './panel.js';
import { Lens, Recorder, Shelf, Follow, stand, save, share, canShare, clockText, FPS, LONGEST } from './film.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), mb = f => `${Math.max(1, Math.round(f.blob.size / 1e6))} MB`;
const when = at => new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export class Camera {
  /** g: { renderer, scene, me, sound, say, vr(), cast, dress(view) → undo } where dress gets the players ready for the picture */
  constructor(g) {
    this.g = g; this.lens = new Lens(g.renderer, g.scene); this.shelf = new Shelf(); this.follow = new Follow(); this.view = 'first'; this.rec = null; this.secs = 0; this.next = 0; this.page = 0; this.sure = 0; this.saving = false; this.shown = '';
    const p = this.panel = new Panel(900, 1240, .46); p.mesh.visible = false; g.scene.add(p.mesh); p.draw = () => this.draw(p);
    const w = 800 / 900 * p.sx; this.screen = new T.Mesh(new T.PlaneGeometry(w, w * 9 / 16), this.lens.screen); this.screen.position.set(0, (.5 - 361 / 1240) * p.sy, .003); p.mesh.add(this.screen);
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; this.lx = c.getContext('2d'); this.light = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.light.scale.set(.16, .04, 1); this.light.renderOrder = 21; this.light.visible = false; g.scene.add(this.light);
    this.shelf.changed.push(() => p.refresh()); p.refresh(); this.shelf.load();
  }
  get open() { return this.panel.mesh.visible; }
  toggle() {
    const { me, sound } = this.g, m = this.panel.mesh; m.visible = !m.visible; sound.play('click', null, .8); this.sure = 0; this.panel.refresh();
    if (m.visible && !this.g.vr()) { m.position.copy(me.head.p).addScaledVector(V(0, 0, -1).applyQuaternion(me.head.q), .62); m.quaternion.copy(me.head.q); }
  }
  hide() { this.panel.mesh.visible = false; }
  look(v = this.view === 'first' ? 'shoulder' : 'first') { this.view = v; this.next = 0; this.panel.refresh(); }
  record() { return this.rec ? this.stop() : this.start(); }
  start() {
    const { say, sound } = this.g; if (this.rec || this.saving) return; if (!Recorder.works) { say('THIS BROWSER CANNOT RECORD VIDEO', 4); return; }
    try { this.rec = new Recorder(sound); } catch (e) { console.warn('camera', e.message); say('THE RECORDING DID NOT START', 4); return; } this.secs = 0; this.next = 0; sound.play('go'); this.panel.refresh();
  }
  async stop() {
    const r = this.rec, { say, sound } = this.g; if (!r) return; this.rec = null; this.saving = true; this.panel.refresh(); const secs = this.secs;
    try { const blob = await r.stop(); if (!blob.size) throw new Error('it was empty'); this.page = 0; const kept = await this.shelf.add({ at: Date.now(), secs, blob, thumb: r.thumb }); sound.play('coin'); say(kept ? 'VIDEO READY. PRESS SAVE ON THE CAMERA' : 'NO ROOM TO KEEP IT. SAVE IT BEFORE YOU LEAVE', kept ? 4 : 8); }
    catch (e) { console.warn('camera', e.message); say('THE VIDEO COULD NOT BE MADE', 5); } finally { this.saving = false; this.panel.refresh(); }
  }
  save(f) { try { save(f); this.g.say('SAVED TO YOUR DOWNLOADS', 4); } catch { this.g.say('IT COULD NOT BE SAVED HERE. TRY THE TITLE SCREEN', 5); } }
  /** The first press asks, the second deletes. */
  erase(f) { if (this.sure === f.at) { this.sure = 0; this.shelf.remove(f.at); } else this.sure = f.at; }
  draw(p) {
    p.title('CAMERA', 54); p.x.fillStyle = '#000'; p.x.fillRect(46, 132, 808, 458);
    [['first', 'FIRST PERSON'], ['shoulder', 'OVER THE SHOULDER']].forEach(([v, t], i) => p.button(v, t, 50 + i * 405, 610, 395, 84, () => this.look(v), { size: 30, fill: this.view === v ? '#0b5cff' : undefined, stroke: this.view === v ? '#fff' : undefined }));
    p.button('rec', this.saving ? 'MAKING THE VIDEO…' : this.rec ? `STOP   ${clockText(this.secs)}` : 'RECORD', 50, 712, 800, 108, () => this.record(), { size: 46, disabled: this.saving, fill: this.rec ? '#5a0f16' : '#b3121f', stroke: '#ff6a74' });
    const L = this.shelf.list, n = 3, last = Math.max(0, Math.ceil(L.length / n) - 1); this.page = Math.min(this.page, last); p.text(L.length ? `YOUR VIDEOS (${L.length})` : 'YOUR VIDEOS SHOW UP HERE', 50, 862, 28, C.dim); if (last) { p.button('prev', '<', 640, 836, 96, 54, () => this.page--, { size: 30, disabled: !this.page }); p.button('more', '>', 754, 836, 96, 54, () => this.page++, { size: 30, disabled: this.page === last }); }
    L.slice(this.page * n, this.page * n + n).forEach((f, i) => { const y = 906 + i * 104; p.text(when(f.at).toUpperCase(), 50, y + 30, 27, C.text, 'left', 420); p.text(`${clockText(f.secs)}   ${mb(f)}${f.loose ? '   NOT KEPT' : ''}`, 50, y + 66, 23, f.loose ? C.bad : C.dim, 'left', 420); p.button('s' + f.at, 'SAVE', 490, y + 6, 170, 80, () => this.save(f), { size: 30, fill: '#0b3f7a' }); p.button('d' + f.at, this.sure === f.at ? 'SURE?' : 'DELETE', 680, y + 6, 170, 80, () => this.erase(f), { size: 28, fill: this.sure === f.at ? '#5a0f16' : undefined }); });
  }
  /** Called right before the game is drawn. still: the Quest menu is open. */
  tick(dt, still, yaw) {
    const { me, say } = this.g; this.rec?.pause(still); if (still) { this.wall = 0; return; }
    const wall = performance.now(), past = Math.min(5, (wall - (this.wall || wall)) / 1000); this.wall = wall;
    if (this.rec) { this.secs += past; if (this.secs >= LONGEST) { say('THE VIDEO IS FULL: 5 MINUTES', 5); this.stop(); } }
    const m = this.panel.mesh; if (m.visible && this.g.vr()) { m.position.copy(me.hands[0].p).add(V(0, .36, 0)); m.lookAt(me.head.p); }
    const t = this.rec ? clockText(this.secs) : ''; if (t !== this.shown) { this.shown = t; if (this.open) this.panel.refresh(); if (t) { const x = this.lx; x.clearRect(0, 0, 256, 64); x.fillStyle = '#ff2b3a'; x.beginPath(); x.arc(36, 32, 16, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '800 40px system-ui, sans-serif'; x.textBaseline = 'middle'; x.fillText(t, 66, 34); this.light.material.map.needsUpdate = true; } }
    this.light.visible = !!this.rec && !this.open; if (this.light.visible) this.light.position.copy(me.head.p).add(V(-.26, .24, -.95).applyAxisAngle(V(0, 1, 0), yaw));
    if (!this.rec && !this.open) { this.follow.p = null; return; }
    const at = this.follow.step(this.view, stand(this.view, me.head, this.g.cast), dt); this.next -= past; if (this.next > 0) return; this.next = Math.max(this.next + 1 / (this.rec ? FPS : 12), 0);
    const hid = [m, this.light].map(o => [o, o.visible]); for (const [o] of hid) o.visible = false; const undo = this.g.dress(this.view), rec = this.rec, now = performance.now();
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
