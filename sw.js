// Sees to it that whoever opens the game gets the newest version, and says something useful when there is no internet. It never keeps copies of the game itself.
const NAME = 'rm-offline-2', PAGE = 'offline.html';
self.addEventListener('install', e => { e.waitUntil(caches.open(NAME).then(c => c.add(new Request(PAGE, { cache: 'reload' })))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('rm-offline-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
/** The website lets browsers use every file for ten minutes without asking again: that long after an update people still got the old game, or half of it. So this asks every time. Whatever is still the same is not downloaded again. If that goes wrong, once more the usual way. */
const newest = r => fetch(r, { cache: 'no-cache' }).then(a => (a.status < 500 ? a : fetch(r)), () => fetch(r));
/** The browser also keeps scripts in its memory for as long as they allow, even over a reload (which is how the Store app comes back). So they don't allow it any more. */
const ask = a => { const h = new Headers(a.headers); h.set('cache-control', 'no-cache'); return new Response(a.body, { status: a.status, statusText: a.statusText, headers: h }); };
self.addEventListener('fetch', e => {
  const r = e.request; if (r.mode === 'navigate') e.respondWith(newest(r).catch(async () => await caches.match(PAGE) || Response.error()));
  else if (r.method === 'GET' && r.cache === 'default' && r.url.startsWith(self.registration.scope) && !r.headers.has('range')) e.respondWith(r.destination && !r.url.includes('/vendor/') ? newest(r).then(ask) : newest(r)); // what is in vendor never changes, and as it is the browser can keep it ready to run
});
