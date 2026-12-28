// The camera's insides: where it stands, a flat picture of the game, and turning that into a video file.
// Nothing here is sent anywhere. Videos stay in this browser's own storage until the player saves or deletes them.
import * as T from '../vendor/three.module.js';
import { aimCam, lensOf } from './vlog.js';
import { whole } from './whole.js';

export const W = 1280, H = 720, FPS = 30, LONGEST = 300; // seconds
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);

/** Where the camera wants to be. cast(from, delta, radius) says how far along delta something is in the way ({ t: 0..1 }) or null. held: { hand, side, turned, up } for the one in your hand, see aimCam. One that stays put has the same, with the hand and head as they were when it was let go. */
export function stand(view, head, cast, held) {
  if ((view === 'hand' || view === 'put') && held) return lensOf(aimCam(held.hand, held.side, held.turned, held.head || head, held.up), held.hand, cast);
  const f = V(0, 0, -1).applyQuaternion(head.q); if (view !== 'shoulder') return { p: head.p.clone().addScaledVector(f, .02), q: head.q.clone() };
  const flat = Math.hypot(f.x, f.z) > .08 ? f : V(0, 1, 0).applyQuaternion(head.q).multiplyScalar(-Math.sign(f.y) || 1), yaw = Math.atan2(-flat.x, -flat.z), pitch = Math.asin(Math.max(-1, Math.min(1, f.y))) * .7;
  const q = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')), from = head.p.clone().add(V(0, .08, 0)), go = V(.42, .16, 1.45).applyEuler(new T.Euler(pitch * .6, yaw, 0, 'YXZ')), hit = cast?.(from, go, .1);
  return { p: from.addScaledVector(go, hit ? Math.max(.12, hit.t * .97) : 1), q };
}
const SOFT = { first: [30, 14], shoulder: [9, 7], hand: [24, 13], put: [24, 13] }; // how closely it follows: place, direction
/** Follows a goal softly, and jumps when the player was moved somewhere else. */
export class Follow {
  constructor() { this.p = null; this.q = new T.Quaternion(); this.view = ''; }
  step(view, goal, dt) {
    if (!this.p || this.view !== view || this.p.distanceTo(goal.p) > 2.5) { this.p = goal.p.clone(); this.q.copy(goal.q); this.view = view; return this; }
    const [a, b] = SOFT[view] || SOFT.first; this.p.lerp(goal.p, 1 - Math.exp(-dt * a)); this.q.slerp(goal.q, 1 - Math.exp(-dt * b)); return this;
  }
}
export const clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const fileName = (at, type) => { const d = new Date(at), n = x => String(x).padStart(2, '0'); return `ripmonke-${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}.${/mp4/.test(type) ? 'mp4' : 'webm'}`; };
export const TYPES = ['video/mp4;codecs=avc1.64002A,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/webm;codecs=h264,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const pickType = can => TYPES.find(t => can(t)) || '';

/** Draws the game into a picture of its own, in VR too, and hands out the pixels. */
export class Lens {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene; this.cam = new T.PerspectiveCamera(68, W / H, .04, 200); this.busy = 0; this.pool = [];
    const target = samples => { const t = new T.WebGLRenderTarget(W, H, { samples, depthBuffer: samples > 0, colorSpace: T.SRGBColorSpace, internalFormat: 'RGBA8', generateMipmaps: false }); t.isXRRenderTarget = true; /* the same colours as on screen */ return t; };
    this.shot = target(4); this.flip = target(0); const quad = up => new T.ShaderMaterial({ uniforms: { map: { value: this.shot.texture } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: up ? 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }' : 'varying vec2 u; void main(){ u=vec2(uv.x,1.-uv.y); gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D map; varying vec2 u; void main(){ gl_FragColor=vec4(texture2D(map,u).rgb,1.); }' });
    this.screen = quad(true); this.screen.depthTest = this.screen.depthWrite = true; const m = new T.Mesh(new T.PlaneGeometry(2, 2), quad(false)); m.frustumCulled = false; this.sheet = new T.Scene(); this.sheet.add(m); this.flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  /** Takes a picture from a place. With `use`, its pixels arrive there a moment later. */
  take(at, use) {
    if (use && this.busy > 1) return; // the last pictures are still on their way: skip one instead of falling behind
    const r = this.r, was = r.getRenderTarget(), xr = r.xr.enabled; this.cam.position.copy(at.p); this.cam.quaternion.copy(at.q);
    r.xr.enabled = false;
    try {
      r.setRenderTarget(this.shot); r.render(this.scene, this.cam);
      if (use) {
        r.setRenderTarget(this.flip); r.render(this.sheet, this.flat); this.busy++; const b = this.pool.pop() || new Uint8Array(W * H * 4);
        r.readRenderTargetPixelsAsync(this.flip, 0, 0, W, H, b).then(() => use(b)).catch(e => console.warn('camera', e.message)).finally(() => { this.busy--; this.pool.push(b); });
      }
    } finally { r.xr.enabled = xr; r.setRenderTarget(was); }
  }
}

/** Pixels and sound in, a video out. */
export class Recorder {
  static get works() { return typeof MediaRecorder === 'function' && (typeof MediaStreamTrackGenerator === 'function' || !!globalThis.HTMLCanvasElement?.prototype.captureStream); }
  constructor(sound) {
    let track; this.t0 = performance.now(); this.last = -1; this.thumb = '';
    if (typeof MediaStreamTrackGenerator === 'function') { track = new MediaStreamTrackGenerator({ kind: 'video' }); this.w = track.writable.getWriter(); this.w.closed.catch(() => {}); }
    else { const c = document.createElement('canvas'); c.width = W; c.height = H; this.x = c.getContext('2d'); this.x.fillRect(0, 0, W, H); track = c.captureStream(FPS).getVideoTracks()[0]; }
    const s = new MediaStream([track]); this.track = track; if (sound?.c) { this.sound = sound; this.ear = sound.c.createMediaStreamDestination(); sound.out.connect(this.ear); s.addTrack(this.ear.stream.getAudioTracks()[0]); }
    const type = pickType(t => MediaRecorder.isTypeSupported(t)); this.m = new MediaRecorder(s, { ...(type && { mimeType: type }), videoBitsPerSecond: 8e6, audioBitsPerSecond: 128e3 }); this.bits = []; this.m.ondataavailable = e => { if (e.data.size) this.bits.push(e.data); };
    this.done = new Promise((ok, no) => { this.m.onstop = () => ok(new Blob(this.bits, { type: (this.m.mimeType || type || 'video/webm').split(';')[0] })); this.m.onerror = e => no(e.error || new Error('the recorder stopped')); }); this.done.catch(() => {}); this.m.start(1000);
  }
  frame(b, at) {
    if (this.m.state !== 'recording' || at <= this.last) return; this.last = at;
    if (this.w) { if (this.w.desiredSize < -4) return; const f = new VideoFrame(b, { format: 'RGBX', codedWidth: W, codedHeight: H, timestamp: Math.round((at - this.t0) * 1000) }); this.w.write(f).catch(() => f.close()); }
    else this.x.putImageData(new ImageData(new Uint8ClampedArray(b), W, H), 0, 0);
    if (!this.thumb || (!this.later && at - this.t0 > 1500)) { this.later = !!this.thumb; this.thumb = small(b); }
  }
  pause(on) { if (on && this.m.state === 'recording') this.m.pause(); else if (!on && this.m.state === 'paused') this.m.resume(); }
  async stop() { if (this.m.state !== 'inactive') this.m.stop(); try { return await this.done; } finally { if (this.ear) try { this.sound.out.disconnect(this.ear); } catch { /* already gone */ } this.w?.close().catch(() => {}); this.track.stop(); } }
}
function small(b) { const c = document.createElement('canvas'), k = 4; c.width = W / k; c.height = H / k; const x = c.getContext('2d'), o = x.createImageData(c.width, c.height), s = new Uint32Array(b.buffer), d = new Uint32Array(o.data.buffer); for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) d[j * c.width + i] = s[j * k * W + i * k] | 0xff000000; x.putImageData(o, 0, 0); return c.toDataURL('image/jpeg', .7); }

/** The videos kept in this browser. When it has no room, a video still lives until the page closes. */
export class Shelf {
  constructor() { this.list = []; this.changed = []; this.db = null; }
  tell() { for (const f of this.changed) f(); }
  open() { return this.opening ||= new Promise((ok, no) => { const q = indexedDB.open('rm-films', 1); q.onupgradeneeded = () => q.result.createObjectStore('films', { keyPath: 'at' }); q.onsuccess = () => ok(this.db = q.result); q.onerror = () => no(q.error); }); }
  run(mode, f) { return this.open().then(db => new Promise((ok, no) => { const t = db.transaction('films', mode), q = f(t.objectStore('films')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error || q.error); })); }
  async load() { try { const old = await this.run('readonly', s => s.getAll()); this.list = [...this.list, ...old.filter(o => !this.list.some(l => l.at === o.at))].sort((a, b) => b.at - a.at); } catch { /* private window: videos last until the page closes */ } this.tell(); for (const f of [...this.list]) if (!f.fit) await this.mend(f); }
  /** Videos from before the game knew how to finish them: many players only showed their first second. */
  async mend(f) { const { blob, secs } = await whole(f.blob, f.secs); f.fit = true; if (blob !== f.blob) { f.blob = blob; f.secs = secs; } if (!f.loose && this.list.includes(f)) try { await this.run('readwrite', s => s.put(f)); } catch { /* it is still whole in here */ } this.tell(); }
  async add(film) { this.list.unshift(film); let kept = true; try { await this.run('readwrite', s => s.put(film)); navigator.storage?.persist?.().catch(() => {}); } catch { kept = false; film.loose = true; } this.tell(); return kept; }
  async remove(at) { this.list = this.list.filter(f => f.at !== at); this.tell(); try { await this.run('readwrite', s => s.delete(at)); } catch { /* it was never stored */ } }
}
/** Puts a video in the device's downloads. */
export function save(film) { const a = document.createElement('a'), u = URL.createObjectURL(film.blob); a.href = u; a.download = fileName(film.at, film.blob.type); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 120000); film.saved = true; }
const asFile = f => new File([f.blob], fileName(f.at, f.blob.type), { type: f.blob.type });
export const canShare = f => { try { return !!navigator.canShare?.({ files: [asFile(f)] }); } catch { return false; } };
export const share = f => navigator.share({ files: [asFile(f)], title: 'Ripmonke' }).catch(() => {});
