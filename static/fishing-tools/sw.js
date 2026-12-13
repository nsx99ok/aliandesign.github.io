/* Fishing Tools service worker — offline-first for anglers with no signal. */
const CACHE = 'fishing-tools-v1';
const PRECACHE = [
  '/fishing-tools/',
  '/fishing-tools/tools/fish-weight-calculator.html',
  '/fishing-tools/tools/line-converter.html',
  '/fishing-tools/tools/hook-size-chart.html',
  '/fishing-tools/tools/best-fishing-time.html',
  '/fishing-tools/assets/style.css',
  '/fishing-tools/assets/fishing.js',
  '/fishing-tools/assets/favicon.svg',
  '/fishing-tools/manifest.json'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE).catch(() => null))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // HTML: network-first so updates land, cache is the safety net when offline
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => null);
        return res;
      }).catch(() => caches.match(req).then((r) => r || caches.match('/fishing-tools/')))
    );
    return;
  }

  // Static assets: cache-first
  e.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => null);
      return res;
    }).catch(() => cached))
  );
});
