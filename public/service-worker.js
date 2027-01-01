const CACHE_NAME = 'babembe-cache-v19';
const urlsToCache = ['/', '/manifest.json'];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
      .catch(() => {})
  );
});

// Supprime les anciens caches pour que les mises à jour d'apparence s'affichent
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Réseau d'abord, cache en secours (hors API, uploads et socket.io)
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' ||
      url.pathname.startsWith('/api') ||
      url.pathname.startsWith('/uploads') ||
      url.pathname.startsWith('/socket.io')) return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
