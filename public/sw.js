/*
 * Minimum-viable service worker so the app is "installable" on Android Chrome.
 * No caching — every request goes straight to the network. The presence of a
 * `fetch` listener is what Chrome requires to surface the Install prompt.
 */
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Network-only passthrough. Existing Firebase / Vite caching still apply.
  event.respondWith(fetch(event.request));
});
