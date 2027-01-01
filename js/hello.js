// HELLO HELLO: a red figure in a cloud of black smoke, made from a picture. The moderators turn players into him on their website. What he touches stands still, whispers and crashes.
import * as T from '../vendor/three.module.js';
import { Mist } from './blood.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
/** tall: how many metres the square of the picture is for the figure and for a hand. low: how far the middle of the figure is below his eyes. lead: how far the middle of a hand is in front of the wrist. reach: how thick his hands are for a touch. */
export const HELLO = { tall: [1.34, .50], low: .02, lead: .05, reach: .09, near: 2.2 };
/** secs: how long the game stands still when the whisper can't be heard. */
export const LAST = 27.6;

const VERT = `uniform vec3 up, thumb; uniform float size, part; varying vec2 vU; varying float vFar;
void main() { vec3 c = modelMatrix[3].xyz, to = cameraPosition - c; vFar = length(to); vec3 d = to/max(vFar, 1e-4), r = cross(up, d); float l = length(r); r = l > .02 ? r/l : vec3(1., 0., 0.); vec3 u = part > .5 ? normalize(cross(d, r)) : up;
 vec2 p = position.xy; vU = p + .5; if (part > .5 && dot(r, thumb) > 0.) vU.x = 1. - vU.x; // the picture has its thumb on the left
 gl_Position = projectionMatrix*viewMatrix*vec4(c + (r*p.x + u*p.y)*size, 1.); }`;
// the edge of the cloud falls apart into squares like in the picture. Every square slowly comes and goes, nothing flickers
const FRAG = `uniform sampler2D map; uniform float part, time, near; varying vec2 vU; varying float vFar;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
void main() { vec2 k = vec2((vU.x + part)*.5, vU.y); vec4 t = texture2D(map, k); float cells = part > .5 ? 96. : 150.; vec2 c = floor(vU*cells), m = (c + .5)/cells; float g = texture2D(map, vec2((m.x + part)*.5, m.y)).g*2.; // 1 on the outline, 0 where the smoke ends
 float roll = n(m*5. + vec2(time*.10, -time*.22))*.6 + n(m*11. - vec2(time*.16, time*.3))*.4, grain = .5 + .5*sin(6.283*(h(c) + time*(.15 + .25*h(c + 7.)))), thick = clamp(g*1.25 + (roll - .5)*.55 - .12, 0., 1.);
 float smoke = smoothstep(grain*.72, grain*.72 + .25, thick)*smoothstep(.02, .2, g), solid = smoothstep(.49, .51, t.g), red = smoothstep(.35, .6, t.r), a = max(max(smoke, solid), red)*smoothstep(near, near + .25, vFar); if (a < .01) discard;
 gl_FragColor = vec4(vec3(1., 0., 0.)*red, a);
#include <colorspace_fragment>
}`;
let tex = null; const plane = new T.PlaneGeometry(1, 1), picture = () => tex ||= (() => { const t = new T.TextureLoader().load('assets/hello.webp'); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t; })();
const paint = part => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false, uniforms: { map: { value: picture() }, part: { value: part }, size: { value: HELLO.tall[part] }, near: { value: part ? .06 : .32 } /* from inside him you see past him: that is how he looks out */, time: { value: 0 }, up: { value: V(0, 1, 0) }, thumb: { value: V(0, 1, 0) } } });
const sheet = part => { const m = new T.Mesh(plane, paint(part)); m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = 5 + part; return m; };
/** Once in advance for meanwhile(), so that nothing stands still when the first one shows up. */
export const samples = () => [sheet(0)];

export class Hellos {
  constructor(scene) { this.scene = scene; this.all = new Map(); this.smoke = new Mist(scene, 90, 0x000000, 1.9); this.t = 0; }
  /** list: [{ id, head, hands: [{ p, q }], gone }], everybody who is him and can be seen. */
  tick(dt, list) {
    this.t += dt; const seen = new Set();
    for (const { id, head, hands } of list) {
      seen.add(id); let o = this.all.get(id); if (!o) { o = { g: new T.Group(), body: sheet(0), hands: [sheet(1), sheet(1)], wait: 0 }; o.g.add(o.body, ...o.hands); this.scene.add(o.g); this.all.set(id, o); }
      o.body.position.copy(head.p).y -= HELLO.low; o.body.material.uniforms.time.value = this.t + id * 7;
      hands.forEach((h, i) => { const m = o.hands[i], u = m.material.uniforms; u.up.value.set(0, 0, -1).applyQuaternion(h.q); u.thumb.value.set(0, 1, 0).applyQuaternion(h.q); m.position.copy(h.p).addScaledVector(u.up.value, HELLO.lead); u.time.value = this.t + i * 31 + id * 7; });
      if ((o.wait -= dt) < 0) { o.wait = .11; const a = Math.random() * 6.283; this.smoke.puff(o.body.position.clone().add(V(Math.cos(a) * .24, Math.random() * .6 - .32, Math.sin(a) * .24)), V(Math.cos(a) * .25, .55, Math.sin(a) * .25), 1, .34); if (Math.random() < .4) this.smoke.puff(hands[Math.random() < .5 ? 0 : 1].p, V(0, .3, 0), 1, .12); }
    }
    for (const [id, o] of this.all) if (!seen.has(id)) { o.g.removeFromParent(); for (const m of [o.body, ...o.hands]) m.material.dispose(); this.all.delete(id); } this.smoke.update(dt);
  }
}

/** His music, which never stops. Everybody hears it at about the same place. */
export class Tune {
  constructor(sound, get = f => fetch(f)) { this.sound = sound; this.get = get; this.on = new Map(); this.bufs = new Map(); }
  load(n) { if (!this.bufs.has(n)) { const p = this.get(`assets/sounds/${n}.mp3`).then(r => { if (!r.ok) throw new Error(n + ' did not load'); return r.arrayBuffer(); }).then(b => this.sound.c.decodeAudioData(b)); this.bufs.set(n, p); p.then(b => { p.got = b; }, e => { console.warn(e); setTimeout(() => this.bufs.delete(n), 5000); }); } return this.bufs.get(n); }
  /** list: [{ id, p, vol }]. p: where it comes from, or null for your own. */
  tick(list) {
    const c = this.sound.c; if (!c || (!list.length && !this.on.size)) return; const t = c.currentTime, seen = new Set(); if (list.length) { this.load('hello'); this.load('whisper'); } const b = this.bufs.get('hello')?.got;
    if (b) for (const { id, p, vol } of list) { const key = id + (p ? ' far' : ' own'); seen.add(key); let o = this.on.get(key);
      if (!o) { const s = c.createBufferSource(), g = c.createGain(), n = p && c.createPanner(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); if (n) { n.panningModel = 'equalpower'; n.refDistance = 3; n.rolloffFactor = .8; g.connect(n); n.connect(this.sound.out); } else g.connect(this.sound.out); s.start(0, Date.now() / 1000 % b.duration); this.on.set(key, o = { s, g, n }); }
      if (o.vol !== vol) { o.vol = vol; o.g.gain.setTargetAtTime(vol, t, .08); } if (o.n && p) { if (o.n.positionX) for (const k of ['x', 'y', 'z']) o.n['position' + k.toUpperCase()].setTargetAtTime(p[k], t, .03); else o.n.setPosition(p.x, p.y, p.z); } }
    for (const [k, o] of this.on) if (!seen.has(k)) { this.on.delete(k); o.g.gain.setTargetAtTime(0, t, .05); o.s.stop(t + .4); setTimeout(() => { o.g.disconnect(); o.n?.disconnect(); }, 600); }
  }
  /** The whisper, and nothing else any more. done(): it is over, or it can't be heard. */
  whisper(done) {
    const c = this.sound.c; let over = false; const end = () => { if (!over) { over = true; done(); } }; setTimeout(end, LAST * 1000 + 2500); if (!c) return; const b = this.bufs.get('whisper')?.got, go = b => { if (over) return; const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.onended = end; s.start(); this.whispers = true; };
    this.sound.out?.disconnect(); if (b) go(b); else this.load('whisper').then(go, () => { /* it stands still just as long */ });
  }
}

/** All that is left of the game. Nothing of the device is harmed: starting again is one button. */
export function grave(doc = document, again = () => location.reload()) {
  const d = doc.createElement('div'), h = doc.createElement('h1'), p = doc.createElement('p'), b = doc.createElement('button'); d.id = 'crashed'; d.setAttribute('role', 'alert'); d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;color:#f00;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;font:22px/1.4 monospace;text-align:center;padding:24px';
  h.textContent = 'RIPMONKE CRASHED'; h.style.cssText = 'font:700 clamp(28px,7vw,64px) monospace;margin:0;color:#f00'; p.textContent = 'hello hello'; p.style.margin = '0'; b.textContent = 'Start again'; b.style.cssText = 'font:700 22px monospace;min-height:52px;padding:10px 26px;background:#f00;color:#000;border:0;cursor:pointer'; b.onclick = again; d.append(h, p, b); doc.body.replaceChildren(d); return d;
}
