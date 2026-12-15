// Rolespire service worker (phase 9 design §4). It keeps one thing, an offline page, and shows
// it when a page can't load. Everything else goes straight to the network, so a new deploy is
// always what people get. Served by Laravel at /sw.js so it can look after the whole site.
//
// Change CACHE (v2, v3…) whenever offline.html changes, or browsers keep the old copy.
const CACHE = 'rolespire-offline-v1';
const OFFLINE_URL = '/spa/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(OFFLINE_URL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))),
      // Pages don't wait for this worker to start: the browser fetches them alongside it.
      self.registration.navigationPreload?.enable(),
    ]),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return; // scripts, data, images: the browser as usual
  event.respondWith(
    Promise.resolve(event.preloadResponse)
      .then((preloaded) => preloaded || fetch(event.request))
      .catch(() => caches.match(OFFLINE_URL)),
  );
});
