// Hireline service worker (phase 9 design §4). It keeps one thing, an offline page, and shows
// it when a page can't load. Everything else goes straight to the network, so a new deploy is
// always what people get. Served by Laravel at /sw.js so it can look after the whole site.
const CACHE = 'hireline-offline-v1';
const OFFLINE_URL = '/spa/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(OFFLINE_URL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return; // scripts, data, images: the browser as usual
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_URL)));
});
