// Nothing makes everybody's game stand still at once. Players in one room, in a headset's browser. Usage: node test/e2e/smooth.cjs <url> <broker host:port> <shaders|boards>
const { chromium } = require('playwright');
const QUEST = 'Mozilla/5.0 (X11; Linux x86_64; Quest 3S) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/38.2.0.30 Chrome/134.0.0.0 VR Safari/537.36';
(async () => {
  const [url, broker, part] = process.argv.slice(2), t0 = Date.now(); let bad = 0; const ok = (n, v, x = '') => { console.log((v ? 'ok   ' : 'FAIL ') + n, x, process.env.CLOCK ? ((Date.now() - t0) / 1000).toFixed(0) + ' s' : ''); if (!v) bad++; }, wait = ms => new Promise(r => setTimeout(r, ms));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=WebRtcHideLocalIpsWithMdns'] }), NAMES = ['HOST', 'ANNA'];
  const open = async n => {
    const c = await b.newContext({ viewport: { width: 200, height: 130 }, userAgent: QUEST }), p = await c.newPage(); p.on('pageerror', e => ok(n + ': no errors', false, e.message));
    await p.addInitScript(() => { window.MADE = 0; const G = WebGL2RenderingContext.prototype, link = G.linkProgram; G.linkProgram = function (x) { window.MADE++; return link.call(this, x); }; }); // every shader the game asks for
    await p.goto(url + '?debug&broker=' + broker); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 80000 }); await p.click('#desk');
    await p.evaluate(n => { rm.net.name = n; window.key = code => dispatchEvent(new KeyboardEvent('keydown', { code })); window.V = (...a) => new rm.T.Vector3(...a); rm.renderer.domElement.requestPointerLock = () => {}; Object.defineProperty(document, 'pointerLockElement', { value: rm.renderer.domElement, configurable: true }); }, n); return p;
  };
  const P = await Promise.all(NAMES.map(open)), [h, a] = P, until = (p, f, x, t = 20000) => p.waitForFunction(f, x, { timeout: t }).then(() => true, () => false);
  await h.evaluate(() => rm.net.host()); await until(h, () => rm.net.role === 'host'); const code = await h.evaluate(() => rm.net.code); await a.evaluate(x => rm.net.join(x), code); await until(a, () => rm.net.role === 'client');
  ok('two players in one room', (await Promise.all(P.map(p => until(p, () => [...rm.players.values()].some(q => q.ready))))).every(Boolean)); const id = await a.evaluate(() => rm.net.me);
  if (part === 'shaders') {
    // the caves arrive by themselves a few seconds after the start, and theirs come one by one
    ok('the caves are there', (await Promise.all(P.map(p => until(p, () => { const C = rm.arena.caves; return C.whole && C.mood === rm.input.vr; }, null, 60000)))).every(Boolean)); await wait(1500);
    await h.evaluate(() => { window.ape = () => rm.sim.all().find(a => a.model.id < 2000); window.op = o => { const a = ape(); if (a) rm.sim.op(a, o); }; window.self = (id, o) => rm.sim.op(rm.sim.get(2000 + id), o); });
    const count = () => Promise.all(P.map(p => p.evaluate(() => MADE))), heal = [a, () => key('KeyH')], arm = [h, id => self(id, { t: 'tear', j: 4 })];
    for (const [n, p, f] of [["a player's arm comes off", ...arm], ['it heals', ...heal], ['and comes off again', ...arm], ['and heals again', ...heal], ['somebody spawns an ape', h, () => key('KeyF')], ['it is wounded', h, () => op({ t: 'wound', b: 0, p: [0, .30, .12], r: .06, k: 0 })], ['cut in two', h, () => op({ t: 'slice', b: 0, n: [0, 1, 0], d: .25, id: 90 })], ['and loses its head', h, () => op({ t: 'tear', j: 0 })], ['somebody puts clothes on', a, () => rm.net.wear(3)], ['and a lot more', a, () => rm.net.wear(0x7f8)], ['changes colour', a, () => rm.net.wear(3 | 2 << 24)], ['a message turns up', h, () => rm.say('HELLO', 1)], ['and another one', h, () => rm.say('HELLO AGAIN', 1)]]) {
      const was = await count(); await p.evaluate(f, id); await wait(900); const now = await count(), L = now.map((x, i) => x - was[i]); ok(n + ': nobody needs a new shader', L.every(x => !x), L.map((x, i) => `${NAMES[i]} ${x}`).join(', '));
    }
  } else {
    // whoever comes, goes or changes clothes changes what the boards say, in all games at the same moment
    for (const p of P) await p.evaluate(() => { window.PAINT = 0; for (const q of [rm.board, rm.desktop, rm.menu, rm.talk, rm.reports]) { const d = q.draw; q.draw = (...x) => { window.PAINT++; return d(...x); }; } rm.input.pitch = 0; const b = rm.board.mesh.getWorldPosition(V()), l = rm.me.head.p; rm.input.yaw = Math.atan2(b.x - l.x, b.z - l.z); }); // looking the other way
    await wait(1500); await Promise.all(P.map(p => p.evaluate(() => { window.PAINT = 0; }))); for (let i = 1; i < 6; i++) { await a.evaluate(i => rm.net.wear(i), i); await wait(300); } const L = await Promise.all(P.map(p => p.evaluate(() => PAINT))); ok('nobody paints a board that nobody sees', L.every(x => !x), L.map((x, i) => `${NAMES[i]} ${x}`).join(', '));
    const d = await open('BOBO'); await d.evaluate(x => rm.net.join(x), code); await until(d, () => rm.net.role === 'client'); await until(h, () => rm.net.everyone().length === 3); await wait(600);
    const said = await h.evaluate(async () => { const b = rm.board, T = [], text = b.text; b.text = function (s, ...x) { T.push(String(s)); return text.call(this, s, ...x); }; const at = b.mesh.getWorldPosition(V()), f = V(0, 0, 1).applyQuaternion(b.mesh.getWorldQuaternion(new rm.T.Quaternion())); rm.camera.position.copy(at).addScaledVector(f, 1.2); rm.camera.lookAt(at); rm.camera.updateMatrixWorld(); const v = b.tex.version; rm.renderer.render(rm.scene, rm.camera); return { T, up: b.tex.version > v }; });
    ok('it is right again as soon as somebody looks', said.up && said.T.some(s => s.includes('BOBO')), said.T.join(' | ').slice(0, 120)); ok('and what is on it can be pressed at once', await a.evaluate(() => { rm.board.later(); return rm.board.items.length > 0 && !rm.board.old; }));
  }
  await b.close(); console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL crashed', e.message); process.exit(1); });
