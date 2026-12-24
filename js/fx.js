// Blood, splats, the rope of guts, and every sound (all made on the fly).
import * as T from '../vendor/three.module.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), R = (a = 0, b = 1) => a + Math.random() * (b - a);
const M = new T.Matrix4(), Q = new T.Quaternion(), S = V(), UP = V(0, 1, 0);

function splatTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  for (let k = 0; k < 4; k++) { const cx = 64 + (k % 2) * 128, cy = 64 + (k >> 1) * 128; x.fillStyle = '#fff'; for (let i = 0; i < 30; i++) { const a = R(0, 7), d = R() ** 1.6 * 48, r = Math.max(1.2, (52 - d) * R(.12, .42)); x.beginPath(); x.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r * R(1, 1.7), r * .7, a, 0, 7); x.fill(); } }
  return new T.CanvasTexture(c);
}

export class Fx {
  constructor(scene, height, sound) {
    this.height = height; this.sound = sound; this.N = 420; this.p = Array.from({ length: this.N }, () => ({ on: false, p: V(), v: V(), s: 0, t: 0 })); this.i = 0;
    this.drops = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshPhongMaterial({ color: 0x9c0508, shininess: 120, specular: 0xff9090, emissive: 0x2a0002 }), this.N); this.drops.frustumCulled = false; scene.add(this.drops);
    this.K = 220; const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cell = new Float32Array(this.K); for (let i = 0; i < this.K; i++) cell[i] = i % 4; g.setAttribute('cell', new T.InstancedBufferAttribute(cell, 1));
    const m = new T.MeshPhongMaterial({ color: 0x6e0406, map: splatTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, shininess: 90, specular: 0x884444 });
    m.onBeforeCompile = s => { s.vertexShader = 'attribute float cell;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = uv*.5 + vec2(mod(cell,2.),floor(cell/2.))*.5;'); };
    this.splats = new T.InstancedMesh(g, m, this.K); this.splats.frustumCulled = false; this.splats.count = 0; scene.add(this.splats); this.sn = 0;
    this.links = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshPhongMaterial({ color: 0xc4625c, shininess: 90, specular: 0xffb0a0 }), 96); this.links.frustumCulled = false; this.links.count = 0; scene.add(this.links);
    this.spurts = []; this.ropes = []; for (let i = 0; i < this.N; i++) this.drops.setMatrixAt(i, M.makeScale(0, 0, 0));
  }
  drop(p, v, s) { const o = this.p[this.i = (this.i + 1) % this.N]; o.on = true; o.p.copy(p); o.v.copy(v); o.s = s; o.t = 0; }
  burst(p, d, n, speed, spread = .7) { for (let i = 0; i < n; i++) this.drop(p, V(R(-1, 1), R(-.4, 1), R(-1, 1)).multiplyScalar(spread).add(d).multiplyScalar(speed * R(.3, 1)), R(.003, .0105)); }
  splat(p, s) {
    const e = .12, y = this.height(p.x, p.z), n = V(this.height(p.x - e, p.z) - this.height(p.x + e, p.z), 2 * e, this.height(p.x, p.z - e) - this.height(p.x, p.z + e)).normalize();
    Q.setFromUnitVectors(UP, n).multiply(new T.Quaternion().setFromAxisAngle(UP, R(0, 6.28))); this.splats.setMatrixAt(this.sn % this.K, M.compose(V(p.x, y + .012 + (this.sn % 9) * .0007, p.z), Q, S.set(s, 1, s))); this.sn++; this.splats.count = Math.min(this.K, this.sn); this.splats.instanceMatrix.needsUpdate = true;
  }
  clear() { this.spurts.length = this.ropes.length = 0; this.sn = 0; this.splats.count = 0; }
  /** bodyAt(ape, body, rest) -> world point or null */
  update(dt, bodyAt) {
    for (const s of this.spurts) { s.t += dt; const beat = Math.max(0, Math.sin(s.t * 9)) * Math.exp(-s.t * .35); s.acc += dt * 95 * beat; const p = bodyAt(s.a, s.b, s.r); if (!p) { s.t = 99; continue; } const o = bodyAt(s.a, s.b, s.c); const d = p.clone().sub(o).normalize(); while (s.acc > 1) { s.acc--; this.drop(p, d.clone().multiplyScalar(R(.8, 2.4) * (.4 + beat)).add(V(R(-.3, .3), R(-.1, .5), R(-.3, .3))), R(.003, .008)); } }
    this.spurts = this.spurts.filter(s => s.t < 7);
    this.p.forEach((o, i) => {
      if (!o.on) return; o.t += dt; o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt); const y = this.height(o.p.x, o.p.z);
      if (o.p.y < y || o.t > 3) { o.on = false; this.drops.setMatrixAt(i, M.makeScale(0, 0, 0)); if (o.t <= 3 && Math.random() < .3) this.splat(o.p, R(.08, .2) + o.s * 16); return; }
      const sp = o.v.length(); Q.setFromUnitVectors(UP, S.copy(o.v).normalize()); this.drops.setMatrixAt(i, M.compose(o.p, Q, S.set(o.s, o.s * (1 + sp * .45), o.s)));
    }); this.drops.instanceMatrix.needsUpdate = true;
    let k = 0; this.ropes = this.ropes.filter(r => { const a = bodyAt(r.a, r.b, r.r), b = bodyAt(r.a, r.c, r.s); if (!a || !b) return false; const L = a.distanceTo(b); if (L > 1.9) { this.burst(b, V(0, .3, 0), 10, 1.5); this.sound.play('squelch', b); return false; }
      const sag = Math.sqrt(Math.max(0, 1.9 * 1.9 - L * L)) * .32; let prev = null; for (let i = 0; i <= 23 && k < 96; i++) { const t = i / 23, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; p.x += Math.sin(t * 19) * .018; p.z += Math.cos(t * 17) * .018; p.y = Math.max(p.y, this.height(p.x, p.z) + .015); const d = prev ? p.clone().sub(prev) : V(0, .01, 0); prev = p; Q.setFromUnitVectors(UP, d.lengthSq() ? d.clone().normalize() : UP); const w = .0135 + .003 * Math.sin(i * 2.4); this.links.setMatrixAt(k++, M.compose(p, Q, S.set(w, Math.max(w, d.length() * .8), w))); } return true; });
    this.links.count = k; this.links.instanceMatrix.needsUpdate = true;
  }
  /** Plays one event coming from the simulation. bodyCentre(b) gives a rest-space centre. */
  event(f, centre) {
    const p = f.p ? V(...f.p) : V(), d = f.d ? V(...f.d) : V(0, 1, 0); if (d.lengthSq() > 1) d.normalize(); const s = this.sound;
    if (f.k === 'punch') { s.play('punch', p, Math.min(1.4, .5 + f.s * .09)); if (f.bloody) this.burst(p, d, Math.min(26, 5 + f.s * 2), 2.6); }
    if (f.k === 'crack') { s.play('crack', p); this.burst(p, V(0, .3, 0), 4, 1); }
    if (f.k === 'rip' || f.k === 'slice' || f.k === 'squelch') {
      s.play(f.k, p); this.burst(p, d, f.k === 'squelch' ? 14 : 46, f.k === 'slice' ? 4 : 2.8, .8); for (let i = 0; i < 3; i++) this.splat(V(p.x + R(-.3, .3), 0, p.z + R(-.3, .3)), R(.35, .75));
      if (f.b && f.r && f.k !== 'squelch') for (const b of f.b) { const c = centre(f.a, b); if (c) this.spurts.push({ a: f.a, b, r: f.r, c, t: 0, acc: 0 }); } if (this.spurts.length > 12) this.spurts.splice(0, this.spurts.length - 12);
    }
    if (f.k === 'die' && f.p) s.play('die', p); if (f.k === 'spawn') s.play('spawn', p); if (f.k === 'heal') s.play('heal', p); if (f.k === 'thump') s.play('thump', p, .8); if (f.k === 'grab') s.play('grab', p, .5);
  }
}

export class Sound {
  start() {
    if (this.c) return this.c.resume(); const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(); this.out = c.createDynamicsCompressor(); this.out.connect(c.destination);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), a = n.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; this.ambience();
  }
  listen(p, f, u) { if (!this.c) return; const l = this.c.listener, t = this.c.currentTime; if (l.positionX) { [['positionX', p.x], ['positionY', p.y], ['positionZ', p.z], ['forwardX', f.x], ['forwardY', f.y], ['forwardZ', f.z], ['upX', u.x], ['upY', u.y], ['upZ', u.z]].forEach(([k, v]) => l[k].setTargetAtTime(v, t, .01)); } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  bus(p, g) { const c = this.c, o = c.createGain(); o.gain.value = g; if (p) { const q = c.createPanner(); q.panningModel = 'equalpower'; q.refDistance = 1.2; q.rolloffFactor = 1.1; q.positionX ? (q.positionX.value = p.x, q.positionY.value = p.y, q.positionZ.value = p.z) : q.setPosition(p.x, p.y, p.z); o.connect(q); q.connect(this.out); } else o.connect(this.out); return o; }
  hiss(o, at, len, type, f0, f1, q, g) { const c = this.c, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(g, t + .006); e.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f); f.connect(e); e.connect(o); s.start(t, Math.random() * 1.2, len + .05); }
  tone(o, at, len, type, f0, f1, g) { const c = this.c, t = c.currentTime + at, s = c.createOscillator(), e = c.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + len); e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(g, t + .008); e.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(e); e.connect(o); s.start(t); s.stop(t + len + .05); }
  play(k, p, g = 1) {
    if (!this.c || this.c.state !== 'running') return; const o = this.bus(p, g), h = (...a) => this.hiss(o, ...a), t = (...a) => this.tone(o, ...a), wet = (n, a = 0) => { for (let i = 0; i < n; i++) h(a + R(0, .22), R(.03, .09), 'bandpass', R(300, 1500), R(180, 700), 5, R(.3, .9)); };
    if (k === 'punch') { t(0, .14, 'sine', 150, 48, 1); h(0, .07, 'lowpass', 1800, 300, 1, .8); if (Math.random() < .5) t(.03, .2, 'sawtooth', R(190, 260), R(110, 140), .10); }
    if (k === 'thump') { t(0, .11, 'sine', 125, 62, .8); h(0, .04, 'lowpass', 700, 200, 1, .5); } if (k === 'snap') { h(0, .03, 'highpass', 2600, 1200, 1, .9); t(0, .09, 'triangle', R(420, 760), R(90, 150), .35); wet(2, .01); } if (k === 'stretch') { h(0, .3, 'bandpass', R(260, 420), R(700, 1100), 9, .8); t(0, .28, 'sawtooth', R(60, 80), R(110, 150), .05); wet(3); }
    if (k === 'crack') { for (let i = 0; i < 4; i++) h(i * .018 + R(0, .01), .035, 'bandpass', R(1500, 3400), 900, 3, 1.3); t(0, .08, 'square', 220, 60, .25); t(.06, .3, 'sawtooth', R(300, 380), R(170, 210), .12); }
    if (k === 'rip') { h(0, .34, 'bandpass', 900, 2600, 1.4, .9); for (let i = 0; i < 7; i++) h(i * .035, .04, 'highpass', 1800, 900, 1, .5); wet(9, .1); t(.02, .1, 'square', 180, 50, .2); }
    if (k === 'squelch') { wet(8); t(0, .16, 'sine', 210, 70, .5); } if (k === 'slice') { h(0, .16, 'bandpass', 5200, 1600, 2, 1); t(0, .3, 'sine', 2900, 2100, .06); wet(6, .05); }
    if (k === 'die') { t(0, .7, 'sawtooth', 230, 62, .16); h(0, .6, 'bandpass', 700, 260, 3, .22); } if (k === 'spawn') { t(0, .16, 'sine', 180, 620, .5); t(.12, .22, 'triangle', R(240, 300), 180, .3); t(.3, .16, 'triangle', R(260, 340), 200, .25); }
    if (k === 'grab') h(0, .06, 'lowpass', 900, 300, 1, .6); if (k === 'slap') { h(0, .05, 'lowpass', 1500, 260, 1, .7); t(0, .06, 'sine', 120, 60, .3); } if (k === 'click') { t(0, .05, 'square', 900, 700, .12); } if (k === 'unlock') [523, 659, 784, 1046].forEach((f, i) => t(i * .09, .35, 'triangle', f, f, .3)); if (k === 'heal') { [392, 587, 784, 1175].forEach((f, i) => t(i * .06, .3, 'sine', f, f * 1.02, .3)); wet(4); } if (k === 'blades') { h(0, .25, 'bandpass', 2400, 6000, 4, .6); t(0, .5, 'sine', 3100, 2900, .08); } if (k === 'creak') t(0, .12, 'sawtooth', R(90, 160), R(70, 120), .06);
  }
  ambience() { const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), d = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = .5; g.gain.value = .035; l.frequency.value = .09; d.gain.value = 190; l.connect(d); d.connect(f.frequency); s.connect(f); f.connect(g); g.connect(this.out); s.start(); l.start();
    const bird = () => { if (c.state === 'running') { const o = this.bus(V(R(-14, 14), R(4, 9), R(-14, 14)), .5), f = R(2100, 3900), n = 2 + Math.floor(R(0, 4)); for (let i = 0; i < n; i++) this.tone(o, i * R(.11, .15), .09, 'sine', f * R(.9, 1.1), f * R(1, 1.35), .16); } setTimeout(bird, R(1400, 5200)); }; bird(); }
}
