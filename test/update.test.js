import test from 'node:test'; import assert from 'node:assert'; import { readFileSync } from 'node:fs';
const code = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), HOME = 'https://site.test/game/';
/** The helper with a pretend browser around it. web(address, how): what the website answers. */
function helper(web) {
  const on = {}, asked = [], self = { addEventListener: (k, f) => { on[k] = f; }, registration: { scope: HOME }, clients: {}, skipWaiting() {} }, caches = { match: async f => new Response('no internet: ' + f) };
  new Function('self', 'caches', 'fetch', code)(self, caches, async (r, o = {}) => { asked.push([r.url.replace(HOME, ''), o.cache || 'default']); return web(r, o); });
  return { asked, get(url, o = {}) { let a = null; on.fetch({ request: { method: 'GET', mode: 'cors', cache: 'default', destination: 'script', url: HOME + url, ...o, headers: new Headers(o.headers) }, respondWith: p => { a = p; } }); return a; } };
}
const file = (text = 'x', status = 200) => new Response(text, { status, headers: { 'cache-control': 'max-age=600', 'content-type': 'text/javascript' } });
test('every file of the game is asked for again, and scripts are not kept in memory over a reload', async () => {
  const h = helper(() => file('new')), a = await h.get('js/menu.js'); assert.equal(await a.text(), 'new'); assert.equal(a.headers.get('cache-control'), 'no-cache'); assert.equal(a.headers.get('content-type'), 'text/javascript', 'or the browser would not run it'); await h.get('assets/ape.bin', { destination: '' }); await h.get('', { mode: 'navigate', destination: 'document' });
  assert.deepEqual(h.asked, [['js/menu.js', 'no-cache'], ['assets/ape.bin', 'no-cache'], ['', 'no-cache']]); const v = await h.get('vendor/three.module.js'); assert.equal(v.headers.get('cache-control'), 'max-age=600', 'as it came, so that the browser can keep it ready to run');
});
test('it stays out of everything else', () => { const h = helper(() => file()); for (const [url, o] of [['x', { url: 'https://elsewhere.test/api' }], ['js/a.js', { cache: 'no-store' }], ['js/a.js', { method: 'POST' }], ['film.mp4', { destination: 'video', headers: { range: 'bytes=0-' } }]]) assert.equal(h.get(url, o), null, url); assert.equal(h.asked.length, 0); });
test('one bad moment of the connection is not the end, and without internet it says so', async () => {
  let n = 0; const h = helper(() => { if (n++) return file('there'); throw new TypeError('lost'); }); assert.equal(await (await h.get('js/main.js')).text(), 'there'); assert.deepEqual(h.asked.map(a => a[1]), ['no-cache', 'default']); n = 0;
  const busy = helper(() => (n++ ? file('there') : file('busy', 503))); assert.equal(await (await busy.get('js/main.js')).text(), 'there'); const gone = helper(() => file('', 404)); assert.equal((await gone.get('js/none.js')).status, 404); assert.equal(gone.asked.length, 1);
  const off = helper(() => { throw new TypeError('no internet'); }); assert.equal(await (await off.get('', { mode: 'navigate', destination: 'document' })).text(), 'no internet: offline.html'); await assert.rejects(off.get('js/main.js'));
});
