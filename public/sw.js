const C = 'mp-v19';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/app.js', '/lib.js', '/style.css']))));
self.addEventListener('fetch', e => { if (new URL(e.request.url).pathname.startsWith('/api/')) return; e.respondWith(fetch(e.request).catch(() => caches.match(e.request))); });
