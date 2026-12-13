const C = 'mp-v22';
// Bij elke nieuwe versie een nieuwe naam, zodat telefoons de nieuwe bestanden ophalen
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/app.js', '/lib.js', '/style.css']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Eerst het netwerk, bij geen verbinding de bewaarde kopie (zo opent de app ook offline)
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/r/')) return;
  e.respondWith(fetch(e.request).then(res => { if (res.ok) { const copy = res.clone(); caches.open(C).then(c => c.put(e.request, copy)); } return res; }).catch(() => caches.match(e.request).then(m => m || caches.match('/'))));
});
