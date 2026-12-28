// What a rip and a burst head really sound like: node test/e2e/sound.cjs http://localhost:8099/
// They are drawn into a buffer, so nobody has to listen. [url] [old: only measure]
const { chromium } = require('playwright');
(async () => {
  const [url, old] = process.argv.slice(2), b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage(), ok = (c, t) => { console.log(c || old ? 'ok' : 'FAIL', t); if (!c && !old) process.exitCode = 1; };
  p.on('pageerror', e => ok(false, e.message)); await p.goto(url + 'privacy.html');
  const r = await p.evaluate(async () => {
    const { Sound } = await import('/js/fx.js'), T = await import('/vendor/three.module.js'), P = new T.Vector3(.3, 1, 0), Off = window.OfflineAudioContext, out = {}, V = (...a) => new T.Vector3(...a);
    const gore = s => { s.play('smash', P); s.play('rip', P); s.play('die', P); for (let i = 0; i < 6; i++) s.play('snap', P, .8); s.voice(3, 'scream', P); };
    let takes = null; { window.AudioContext = function () { const c = new Off(2, 128, 48000); Object.defineProperty(c, 'state', { get: () => 'running' }); return c; }; const s = new Sound(); s.ambience = () => {}; const t = performance.now(); s.start(); if (s.bake) { while ([...s.takes.values()].flat().length < 95 && performance.now() - t < 30000) await new Promise(r => setTimeout(r, 50)); takes = s.takes; out.kinds = takes.size; out.bakeMs = performance.now() - t; out.mb = [...takes.values()].flat().reduce((n, x) => n + x.length * 4, 0) / 1e6; } }
    const draw = async (f, { late = 0, tone = 0 } = {}) => {
      const c = new Off(2, 96000, 48000); let made = 0; for (const k of ['createGain', 'createBiquadFilter', 'createOscillator', 'createBufferSource', 'createPanner']) { const o = c[k].bind(c); c[k] = () => { made++; return o(); }; }
      window.AudioContext = function () { return c; }; Object.defineProperty(c, 'state', { get: () => 'running' }); const s = new Sound(); s.ambience = () => {}; if (s.bake) s.bake = async () => {}; s.start(); if (takes) s.takes = takes; s.listen(V(0, 1.5, 1), V(0, 0, -1), V(0, 1, 0));
      if (tone) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 9000; g.gain.value = tone; o.connect(g); g.connect(s.out); o.start(); } made = 0;
      c.suspend(.2).then(() => { if (late) Object.defineProperty(c, 'currentTime', { get: () => .2 - late, configurable: true }); f(s); if (late) delete c.currentTime; c.resume(); });
      const B = (await c.startRendering()).getChannelData(0), o = Math.floor(.2 * 48000 / 128) * 128; let peak = 0, step = 0, clip = 0; for (const x of B) { peak = Math.max(peak, Math.abs(x)); clip += Math.abs(x) > 1; } for (let i = o - 2; i < o + 300; i++) step = Math.max(step, Math.abs(B[i] - B[i - 1])); return { peak, step, made, clip, B };
    };
    const part = (B, a, b) => { let s = 0, k = 0; for (let i = Math.floor(a * 48000); i < b * 48000; i++) { const w = i * 9000 / 48000 * 6.283185; s += B[i] * Math.sin(w); k += B[i] * Math.cos(w); } return 2 * Math.hypot(s, k) / ((b - a) * 48000); };
    const strip = ({ peak, step, made, clip }) => ({ peak, step, made, clip }); out.one = strip(await draw(gore)); out.late = strip(await draw(gore, { late: .05 })); out.three = strip(await draw(s => { gore(s); gore(s); gore(s); }));
    const q = await draw(gore, { tone: .02 }); out.quiet = part(q.B, .1, .19); out.ducked = part(q.B, .28, .45); return out;
  });
  const f = x => +x.toFixed(2);
  if (r.kinds) ok(r.kinds >= 40 && r.mb < 25, `all sounds are drawn in advance: ${r.kinds} kinds in ${f(r.bakeMs / 1000)} s, ${f(r.mb)} MB`);
  ok(r.one.made < 45, `a burst head, a rip and a scream take ${r.one.made} pieces`); ok(r.late.step < .2, `started 50 ms late it does not click: jump of ${f(r.late.step)} (${f(r.one.step)} in time)`);
  ok(!r.one.clip && !r.three.clip, `nothing is too loud: peak ${f(r.one.peak)}, three at once ${f(r.three.peak)}`); ok(r.ducked / r.quiet > .3, `other sounds stay: a quiet tone at ${f(r.quiet * 100)}, during the rip ${f(r.ducked * 100)}`);
  await b.close();
})();
