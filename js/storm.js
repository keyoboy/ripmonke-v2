// The moderators' lightning: a giant bolt out of the sky. The game of whoever it hits freezes, everybody else sees them burn up.
import * as T from '../vendor/three.module.js';
import { Mist } from './blood.js';
import { Panel } from './panel.js';
import { C, rand } from './theme.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = (a = 0, b = 1) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** Seconds: until it hits, then until the game it hit stands still, and until the others see them vanish. */
export const CHARGE = .9, HOLD = .4, GONE = 3.2;
const TALL = 75, LEADER = .24, DARK = new T.Color(0x040812), LIGHT = new T.Color(0xdbe6ff);

/** A jagged line from a to b: its middle gets pushed aside, then the middles of both halves, and so on. */
export function crack(a, b, rnd, wild = .16, deep = 6) {
  let P = [a.clone(), b.clone()], s = a.distanceTo(b) * wild;
  for (let i = 0; i < deep; i++, s *= .5) { const N = [P[0]]; for (let j = 1; j < P.length; j++) N.push(P[j - 1].clone().lerp(P[j], .36 + rnd() * .28).add(V((rnd() - .5) * s, (rnd() - .5) * s * .4, (rnd() - .5) * s)), P[j]); P = N; }
  return P;
}
/** How much of the picture is white t seconds after the bolt hit: one flash and a weaker one, never a flicker, because that can hurt people. */
export const flash = t => (t < 0 ? 0 : Math.max(.78 * Math.exp(-t * 6.5), t > .17 ? .4 * Math.exp(-(t - .17) * 6.5) : 0));
/** How dark the sky gets around it. own: it hit you, and stays that way. */
export const gloom = (t, own) => (t < 0 ? .56 * clamp((t + CHARGE) / (CHARGE * .7)) : own ? .56 - .2 * clamp(t / HOLD) : .56 * clamp(1 - t / 1.5));
/** How bright the bolt is. Before it hits, a faint feeler comes down. */
export const power = (t, own) => (t < 0 ? .2 : Math.max(1.3 * Math.exp(-t * 3), t > .17 ? 1.15 * Math.exp(-(t - .17) * 3) : 0, own ? .8 : 0));

const VERT = `attribute vec3 dir; attribute vec4 rim; varying float vS, vT, vB; // rim: which edge, half the width, when it shows up, how bright
void main() { vec4 w = modelMatrix*vec4(position, 1.); vec3 e = cameraPosition - w.xyz, s = cross(dir, e/length(e)); float l = length(s); s = l > .001 ? s/l : vec3(1., 0., 0.);
 w.xyz += s*rim.x*max(rim.y, length(e)*.004); vS = rim.x; vT = rim.z; vB = rim.w; gl_Position = projectionMatrix*viewMatrix*w; }`;
const FRAG = `uniform float grow, power; varying float vS, vT, vB;
void main() { if (vT > grow) discard; float a = abs(vS), core = smoothstep(.22, .06, a), halo = pow(1. - a, 3.); gl_FragColor = vec4((vec3(.16, .30, 1.)*halo*.9 + vec3(.78, .88, 1.)*core*1.5)*vB*power, 1.);
#include <colorspace_fragment>
}`;
const glow = () => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { grow: { value: 0 }, power: { value: 0 } }, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });

/** Ribbons of light that always turn their flat side to you. */
class Ribbons {
  constructor() { this.pos = []; this.dir = []; this.rim = []; this.idx = []; }
  /** Along the points P, half as wide as w0 (at the start) and w1. t0 to t1: when it shows up. */
  add(P, w0, w1, t0 = 0, t1 = t0, light = 1) {
    const n = P.length, o = this.pos.length / 3; if (n < 2) return this;
    for (let i = 0; i < n; i++) { const d = P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), k = i / (n - 1), q = o + i * 2; for (const s of [-1, 1]) { this.pos.push(P[i].x, P[i].y, P[i].z); this.dir.push(d.x, d.y, d.z); this.rim.push(s, w0 + (w1 - w0) * k, t0 + (t1 - t0) * k, light); } if (i) this.idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } return this;
  }
  mesh(mat, old) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('dir', new T.Float32BufferAttribute(this.dir, 3)); g.setAttribute('rim', new T.Float32BufferAttribute(this.rim, 4)); g.setIndex(this.idx);
    if (old) { old.geometry.dispose(); old.geometry = g; return old; } const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 50; return m;
  }
}

let burnt = null;
/** What it leaves on the ground: soot, with the tracks that the current burnt into it. */
function soot() {
  if (burnt) return burnt; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), rnd = rand(77), g = x.createRadialGradient(256, 256, 0, 256, 256, 200); g.addColorStop(0, '#000000f5'); g.addColorStop(.3, '#040302e0'); g.addColorStop(.62, '#0a070470'); g.addColorStop(1, '#0a070400'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); x.lineCap = x.lineJoin = 'round';
  const arm = (X, Y, a, len, w) => { let [px, py] = [X, Y]; for (let i = 0; i < 9 && w > .5; i++) { a += (rnd() - .5) * 1.1; const nx = px + Math.cos(a) * len / 9, ny = py + Math.sin(a) * len / 9; x.lineWidth = w; x.strokeStyle = '#020101d8'; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); if (rnd() < .55) arm(nx, ny, a + (rnd() < .5 ? -1 : 1) * (.5 + rnd() * .5), len * .5 * (1 - i / 11), w * .55); px = nx; py = ny; w *= .82; } };
  for (let i = 0; i < 11; i++) arm(256, 256, i / 11 * 6.283 + rnd() * .5, 215 + rnd() * 25, 11); burnt = new T.CanvasTexture(c); burnt.colorSpace = T.SRGBColorSpace; return burnt;
}

const zig = (x, X, Y, s) => { x.save(); x.shadowColor = '#7fb0ff'; x.shadowBlur = 26; x.fillStyle = C.gold; x.beginPath(); [[.16, -1], [-.52, .12], [-.08, .12], [-.26, 1], [.52, -.26], [.06, -.26], [.42, -1]].forEach(([a, b], i) => (i ? x.lineTo : x.moveTo).call(x, X + a * s, Y + b * s)); x.closePath(); x.fill(); x.restore(); };
/** Day and time, or the date when the day of the week alone could mean two of them. */
export const till = (t, now = Date.now()) => new Date(t).toLocaleString([], { ...(t - now > 6 * 864e5 ? { month: 'short', day: 'numeric' } : { weekday: 'short' }), hour: '2-digit', minute: '2-digit' }).toUpperCase();
export const left = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60); return [h && h + ' H', m % 60 && m % 60 + ' MIN', 'LEFT'].filter(Boolean).join(' '); };

export class Storm {
  /** floor(x, z, y): the ground below a point. buzz(hand, strength, ms) */
  constructor({ scene, sound, buzz, floor, sparks }) {
    Object.assign(this, { scene, sound, buzz, floor, sparks, list: [], yaw: null, turning: false });
    this.veil = new T.Mesh(new T.SphereGeometry(.31, 16, 12), new T.MeshBasicMaterial({ side: T.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.veil.renderOrder = 49; this.veil.visible = false; scene.add(this.veil);
    this.smoke = new Mist(scene, 34); this.smoke.mesh.material.color.set(0x23252b);
  }
  /**
   * Lightning comes down in CHARGE seconds. at(): where to, as long as that can still change. own: it hits you, so that is the ground in front of you. Otherwise it is the head of who it hits.
   * hands: yours, for the sparks that jump over to them. done(): it has just hit.
   */
  call(at, { own = false, seed = 1, hands = null, done = null } = {}) {
    const s = { at, own, seed, hands, done, p: at().clone(), t: -CHARGE, hit: false, spark: 0, fume: 0, g: null }; this.list.push(s); this.sound.play('charge', own ? null : s.p, own ? 1 : 1.6); return s;
  }
  /** The bolt, around the point it goes for. */
  build(s) {
    const { own, p } = s, rnd = rand(s.seed), under = y => this.floor(p.x, p.z, y), g = under(p.y), O = V(), rib = new Ribbons(); s.solid = Number.isFinite(g) && Math.abs(p.y - g) < 3.4; const foot = V(0, s.solid ? g - p.y : own ? -1 : -14, 0);
    const knee = V((rnd() - .5) * 3.4, 8 + rnd() * 3, (rnd() - .5) * 3.4), sky = V((rnd() - .5) * 34, TALL, (rnd() - .5) * 34), high = crack(sky, knee, rnd, .2, 7), low = s.low = crack(knee, O, rnd, .24, 6), when = j => .74 * j / (high.length - 1);
    rib.add(high, 1.5, 1, 0, .74).add(low, 1, own ? .34 : .6, .74, .9); if (foot.y < -.3) rib.add(crack(O, foot, rnd, .3, 3), .45, .3, .9, .92);
    for (let i = 0; i < 4; i++) { const wind = (P, a, b, wide) => { let q = V(); return P.filter((_, j) => j % 3 === 0 || j === P.length - 1).map((p, j, L) => { const e = Math.min(1, j / 3, (L.length - 1 - j) / 3); q = q.multiplyScalar(.55).add(V(rnd() - .5, (rnd() - .5) * .4, rnd() - .5).multiplyScalar(wide)); return p.clone().addScaledVector(q, a + (b - a) * e); }); }; rib.add(wind(high, .4, 1, 2.6), .3, .2, .05, .78, .8).add(wind(low, .25, 1, own ? .5 : 1), .2, .09, .78, .92, .85); } // thinner ones that wind around it
    const fork = (a, dir, len, w, t, deep) => { const P = crack(a, a.clone().addScaledVector(dir.normalize(), len), rnd, .24, deep); rib.add(P, w, w * .15, t, Math.min(1, t + .2), .7); return P; }, down = k => V(rnd() - .5, -k - rnd() * .4, rnd() - .5);
    for (let i = 0; i < 12; i++) { const j = 6 + Math.floor(rnd() * (high.length - 16)), len = TALL * (.1 + .24 * rnd()) * (1 - .5 * j / high.length), P = fork(high[j], down(.25), len, .62, when(j), 5); for (let k = 0; k < 2; k++) fork(P[8 + Math.floor(rnd() * 18)], down(.2), len * (.25 + rnd() * .3), .3, Math.min(.98, when(j) + .1), 4); }
    for (let i = 0; i < 6; i++) fork(low[8 + Math.floor(rnd() * 48)], down(.1), 1 + rnd() * 2.6, own ? .08 : .15, .86, 4);
    if (s.solid) for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + rnd(), P = []; for (const q of crack(foot, foot.clone().add(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(1 + rnd() * 2.6)), rnd, .42, 5)) { const y = this.floor(p.x + q.x, p.z + q.z, p.y + foot.y + .6) - p.y; if (!(Math.abs(y - foot.y) < .8)) break; P.push(q.setY(y + .07 + rnd() * .06)); } rib.add(P, own ? .035 : .075, .012, .92, 1); }
    s.mat = glow(); s.g = new T.Group(); s.g.position.copy(p); s.g.add(s.bolt = rib.mesh(s.mat)); this.scene.add(s.g);
  }
  /** The soot lies on whatever the ground looks like there, and stops at edges. */
  scorch(s) {
    const n = 14, size = 3.6, y0 = this.floor(s.p.x, s.p.z, s.p.y), P = [], U = [], K = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const x = s.p.x + (i / n - .5) * size, z = s.p.z + (j / n - .5) * size, y = this.floor(x, z, y0 + .6), on = Math.abs(y - y0) < .7; P.push(x, on ? y + .022 : y0, z); U.push(i / n, j / n); K.push(1, 1, 1, on ? 1 : 0); if (i && j) { const q = i * (n + 1) + j; I.push(q - n - 2, q - n - 1, q, q - n - 2, q, q - 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(K, 4)); g.setIndex(I);
    s.burn = new T.Mesh(g, new T.MeshBasicMaterial({ map: soot(), transparent: true, depthWrite: false, vertexColors: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); s.burn.renderOrder = -1; this.scene.add(s.burn);
  }
  strike(s, eye) {
    s.hit = true; const k = s.own ? 1 : clamp(1.15 - eye.p.distanceTo(s.p) / 45, .25), at = s.p.clone().add(V(0, .15, 0)); this.sound.play('thunder', null, s.own ? 1.15 : .35 + .75 * k); for (const h of [0, 1]) this.buzz(h, s.own ? 1 : .8 * k, s.own ? 900 : 420);
    this.sparks.burst(at, V(0, .8, 0), 90, 5.5); this.smoke.puff(at, V(0, 1.4, 0), 8, .8); if (s.solid) this.scorch(s); s.done?.();
  }
  /** Small sparks that crawl over the one it hit, or jump over to your hands. */
  crawl(s) {
    const rnd = Math.random, rib = new Ribbons(); if (s.own) for (const o of s.hands || []) { const h = o.p.clone().sub(s.p), a = s.low.reduce((b, q) => (Math.abs(q.y - h.y - .35) < Math.abs(b.y - h.y - .35) ? q : b)); for (let i = 0; i < 2; i++) rib.add(crack(a, h, rnd, .34, 5), i ? .02 : .05, i ? .008 : .018); for (let i = 0; i < 3; i++) rib.add(crack(h, h.clone().add(V(R(-.2, .2), R(-.05, .25), R(-.2, .2))), rnd, .4, 4), .014, .004); }
    else for (let i = 0; i < 7; i++) { const on = a => V(Math.cos(a) * R(.12, .34), R(-1, .16), Math.sin(a) * R(.12, .34)), a = R(0, 6.283); rib.add(crack(on(a), on(a + R(.7, 1.9)), rnd, .5, 4), .03, .01); }
    if (!s.arcs) { s.arcs = rib.mesh(glow()); s.arcs.material.uniforms.grow.value = 1; s.g.add(s.arcs); } else rib.mesh(null, s.arcs);
  }
  /** eye: your head { p, q } */
  tick(dt, eye) {
    let dark = 0, white = 0;
    for (const s of [...this.list]) {
      s.t += dt; const { t, own } = s; if (t < (own ? -LEADER : HOLD)) { const q = s.at(); if (q) s.p.copy(q); } if (t > -LEADER && !s.g) this.build(s); if (s.g) s.g.position.copy(s.p); if (t >= 0 && !s.hit) this.strike(s, eye);
      if (s.g) { const u = s.mat.uniforms; u.grow.value = t < 0 ? clamp((t + LEADER) / LEADER) ** 1.4 : 1; u.power.value = power(t, own); s.bolt.visible = own || t < 1.9; }
      const near = own ? 1 : clamp(1.6 - eye.p.distanceTo(s.p) / 40), puff = (dy, v, n, big) => this.smoke.puff(s.p.clone().add(V(R(-.15, .15), dy, R(-.15, .15))), V(0, v, 0), n, big); dark = Math.max(dark, gloom(t, own) * near); white = Math.max(white, flash(t) * near); s.spark -= dt; s.fume -= dt;
      if (t < 0 && s.spark < 0) { s.spark = .1; if (own) for (const h of s.hands || []) this.sparks.burst(h.p, V(0, .4, 0), 1, 1.2); else this.sparks.burst(s.p.clone().add(V(R(-.3, .3), R(-.6, .2), R(-.3, .3))), V(0, .5, 0), 2, 1.3); }
      if (t >= 0 && t < (own ? HOLD + .2 : 1.6) && s.spark < 0) { s.spark = own ? .13 : .16; this.crawl(s); } if (s.arcs) { s.arcs.visible = own || t < 1.7; s.arcs.material.uniforms.power.value = own ? .9 : clamp(1.7 - t); }
      if (!own && t > .3 && t < GONE && s.fume < 0) { s.fume = .12; puff(R(-.7, .15), .9, 1, .5); } if (!own && t > GONE && !s.ash) { s.ash = true; puff(-.4, .7, 14, .85); this.sparks.burst(s.p.clone().add(V(0, -.4, 0)), V(0, .3, 0), 30, 1.8); this.sound.play('sizzle', s.p, 1.1); }
      if (!own && s.burn) s.burn.material.opacity = clamp((26 - t) / 6); if (!own && t > 26) this.drop(s);
    }
    this.smoke.update(dt); this.shade(dark, white, eye);
  }
  /** Light in front of dark, as one layer. */
  shade(dark, white, eye) { const a = 1 - (1 - dark) * (1 - white), m = this.veil.material; m.opacity = a; this.veil.visible = a > .004; if (this.veil.visible) { m.color.copy(LIGHT).multiplyScalar(white / a).add(DARK.clone().multiplyScalar(dark * (1 - white) / a)); this.veil.position.copy(eye.p); } }
  drop(s) { for (const o of [s.g, s.burn]) if (o) this.scene.remove(o); for (const o of [s.bolt, s.arcs, s.burn]) if (o) { o.geometry.dispose(); o.material.dispose(); } this.list = this.list.filter(o => o !== s); }

  // ---- the game stands still
  /** The sign that says why. tell(): { until, ban, vr, pc }, see draw. */
  get board() { if (this.sign) return this.sign; const p = this.sign = new Panel(1000, 640, 1.12); p.mesh.children[0].visible = false; Object.assign(p.mesh.material, { depthTest: false, depthWrite: false }); p.mesh.renderOrder = 52; p.mesh.visible = false; this.scene.add(p.mesh); p.draw = () => this.draw(p); return p; }
  draw(p) {
    const { until, ban, vr, pc } = this.told, long = ban > until + 6e4; p.title('YOU WERE SMITTEN', 88); zig(p.x, 92, 300, 92); zig(p.x, 908, 300, 92); p.text('A MODERATOR STRUCK YOU DOWN', 500, 196, 42, C.text, 'center', 760);
    p.text(long ? `FROZEN UNTIL ${till(until)}` : 'YOU ARE BANNED UNTIL', 500, 290, long ? 48 : 40, long ? C.gold : C.dim, 'center', 640); p.text(long ? `BANNED UNTIL ${till(ban)}` : till(until), 500, 372, long ? 42 : 84, C.gold, 'center', 640); p.text(this.rest = left(until - Date.now()), 500, 458, 38, C.dim, 'center', 640); p.text(vr ? (pc ? 'TO LEAVE, PRESS ESC ON THE KEYBOARD' : 'TO LEAVE, PRESS THE META BUTTON') : 'YOU CAN CLOSE THIS PAGE', 500, 566, 36, C.text, 'center', 860);
  }
  /** Only the sign still moves, so that it stays where you look. */
  hold(dt, eye, told) {
    const p = this.board, m = p.mesh, was = this.told; this.told = told; if (!m.visible || was?.until !== told.until || was?.ban !== told.ban || was?.vr !== told.vr || this.rest !== left(told.until - Date.now())) p.refresh(); if (!m.visible) { m.visible = true; this.yaw = null; this.big = 0; } this.big = Math.min(1, this.big + dt * 3.5); m.scale.setScalar(.6 + .4 * (1 - (1 - this.big) ** 3));
    const f = V(0, 0, -1).applyQuaternion(eye.q); if (told.vr) { const yaw = f.x * f.x + f.z * f.z > .06 ? Math.atan2(f.x, f.z) : this.yaw ?? 0; this.yaw ??= yaw; const d = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)); if (Math.abs(d) > .55) this.turning = true; if (this.turning) { this.yaw += d * (1 - Math.exp(-dt * 4)); if (Math.abs(d) < .06) this.turning = false; } f.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
    m.position.copy(eye.p).addScaledVector(f, told.vr ? 1.55 : 1.12).add(V(0, told.vr ? -.16 : -.2, 0)); m.lookAt(eye.p); this.veil.position.copy(eye.p);
  }
  /** It is over: nothing of your own lightning stays. */
  thaw() { for (const s of this.list.filter(s => s.own)) this.drop(s); if (this.sign) this.sign.mesh.visible = false; this.veil.visible = false; }
}
