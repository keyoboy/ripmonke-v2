// What happens when the browser refuses the graphics card: node test/e2e/graphics.cjs http://localhost:8099/ [shot]
const { chromium } = require('playwright');
(async () => {
  const [url, out] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0; const ok = (n, v, x = '') => { console.log((v ? 'ok   ' : 'FAIL ') + n, x); if (!v) bad++; };
  for (const [times, name] of [[2, 'refused twice, it starts all the same'], [99, 'refused for good, it says what to do']]) {
    const p = await b.newPage({ viewport: { width: 1000, height: 760 } }); await p.addInitScript(n => { const g = HTMLCanvasElement.prototype.getContext, seen = new Set(); HTMLCanvasElement.prototype.getContext = function (t, ...a) { if (/webgl/.test(t)) { seen.add(this); if (seen.size <= n) return null; } return g.call(this, t, ...a); }; }, times); await p.goto(url + '?debug');
    if (times < 9) ok(name, await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 40000 }).then(() => true, () => false));
    else { const s = await p.waitForSelector('#note button', { timeout: 20000 }).then(() => p.textContent('#note'), () => ''); ok(name, /graphics acceleration/.test(s), s.slice(0, 60)); if (out) await p.screenshot({ path: out }); } await p.close();
  } await b.close(); process.exit(bad ? 1 : 0);
})();
