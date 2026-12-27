// Draws the second sheet of pictures for the secret school and writes assets/school2.webp and js/schoolart2.js.
// node tools/build_school.cjs [folder for a copy of every picture]. Needs playwright. The drawings are in school_pictures.js.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright'), home = path.join(__dirname, '..');
const TYPE = { js: 'text/javascript', html: 'text/html', json: 'application/json', css: 'text/css', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2', wasm: 'application/wasm' };
const site = http.createServer((q, r) => { const f = path.join(home, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(home) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
site.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); let bad = 0; p.on('pageerror', e => { bad++; console.log('ERR', e.message, (e.stack || '').split('\n')[1]); }); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 300)));
  try {
    await p.goto(`http://127.0.0.1:${site.address().port}/?debug`); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 }); await p.evaluate(() => { rm.renderer.setAnimationLoop(null); });
    const r = await p.evaluate(async all => { const { build } = await import('/tools/school_pictures.js'); return build(rm.asset, all); }, !!process.argv[2]), raw = d => Buffer.from(d.split(',')[1], 'base64');
    fs.writeFileSync(path.join(home, 'assets/school2.webp'), raw(r.file)); fs.writeFileSync(path.join(home, 'js/schoolart2.js'), `// Made by tools/build_school.cjs. Where every picture is in assets/school2.webp: [from the left, from the top, width, height].\nexport const SHEET = ${JSON.stringify({ size: r.size, at: r.at }).replace(/\],/g, '],\n  ').replace('"at":{', '"at":{\n  ')};\n`);
    if (process.argv[2]) for (const [n, d] of Object.entries(r.all)) fs.writeFileSync(path.join(process.argv[2], n + '.png'), raw(d)); console.log(Object.keys(r.at).length, 'pictures,', r.size.join(' x '), 'full to', r.used, 'at', r.scale.toFixed(2), 'and', (raw(r.file).length / 1024 | 0), 'kB'); if (bad) process.exitCode = 1;
  } finally { await b.close(); site.close(); }
});
