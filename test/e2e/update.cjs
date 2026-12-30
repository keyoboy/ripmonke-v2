// Whoever opens the game again after an update gets the new one at once, although the website lets browsers keep every file for ten minutes. Brings its own server, which answers like the website. Usage: node test/e2e/update.cjs
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { createHash } = require('crypto');
const ROOT = path.join(__dirname, '../..'), TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
(async () => {
  let bad = 0, old = true, broken = null; const ok = (n, v, x = '') => { console.log((v ? 'ok   ' : 'FAIL ') + n, x); if (!v) bad++; }, log = [], NEW = fs.readFileSync(path.join(ROOT, 'js/soundboard.js'), 'utf8'), LAST = NEW.match(/^ {2}\{ name: .*\n(?=\];)/m)[0], COUNT = (NEW.match(/^ {2}\{ name: /gm) || []).length;
  const server = http.createServer((q, s) => {
    const f = decodeURIComponent(q.url.split('?')[0]).replace(/^\/game\//, '').replace(/^$/, 'index.html'), file = path.join(ROOT, f); if (broken === f) { broken = null; q.socket.destroy(); return; } if (!q.url.startsWith('/game/') || !file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { s.writeHead(404); s.end(); return; }
    const body = old && f === 'js/soundboard.js' ? Buffer.from(NEW.replace(LAST, '')) : fs.readFileSync(file), etag = `"${createHash('sha1').update(body).digest('hex').slice(0, 16)}"`, head = { etag, 'cache-control': 'max-age=600' }, same = q.headers['if-none-match'] === etag; log.push([f, same ? 304 : 200]);
    if (same) { s.writeHead(304, head); s.end(); } else { s.writeHead(200, { ...head, 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'content-length': body.length }); s.end(body); }
  }); await new Promise(r => server.listen(0, r)); const url = `http://localhost:${server.address().port}/game/`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: 400, height: 250 } });
  const open = async p => { p ? await p.reload() : (p = await c.newPage(), await p.goto(url)); await p.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 }); await p.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise(r => setTimeout(r, 500)))); return p; }, sounds = p => p.evaluate(async () => (await import('./js/soundboard.js')).CLIPS.length);
  let p = await open(), n = await sounds(p); ok('the old version is there first', n === COUNT - 1, n); await p.close();
  old = false; log.length = 0; p = await open(); n = await sounds(p); ok('opened again after an update: the new one', n === COUNT, `${n} of ${COUNT} sounds`);
  const twice = log.filter(([f, how]) => how === 200 && f !== 'js/soundboard.js').map(([f]) => f); ok('and only what is new is downloaded', !twice.length, JSON.stringify({ asked: log.length, twice }));
  old = true; p = await open(p); n = await sounds(p); ok('the same with a reload, as the Store app does it', n === COUNT - 1, `${n} sounds`);
  broken = 'js/soundboard.js'; p = await open(p); ok('a connection that breaks once does not stop the game', broken === null && await sounds(p) === COUNT - 1);
  await b.close(); server.close(); console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL crashed', e.message); process.exit(1); });
