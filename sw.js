// Only there to say something useful when there is no internet. It never keeps old copies of the game.
const NAME = 'rm-offline-2', PAGE = 'offline.html';
self.addEventListener('install', e => { e.waitUntil(caches.open(NAME).then(c => c.add(new Request(PAGE, { cache: 'reload' })))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('rm-offline-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(async () => await caches.match(PAGE) || Response.error())); });
