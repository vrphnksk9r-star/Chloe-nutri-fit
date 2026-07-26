const CACHE = 'chloe-fit-v1';
const CORE = ['./index.html', './'];
const STATIC = ['./manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...CORE, ...STATIC])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => (k !== CACHE ? caches.delete(k) : null)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const isCore = CORE.some((a) => url.pathname.endsWith(a.replace('./', '/')) || (a === './' && url.pathname.endsWith('/')));
  if (isCore) {
    // Network-first for the app shell — always fetches the latest build
    // first, so future updates show up immediately instead of getting
    // stuck behind a stale cached copy.
    e.respondWith(
      fetch(e.request)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
        .catch(() => caches.match(e.request))
    );
  } else {
    e.respondWith(caches.match(e.request).then((c) => c || fetch(e.request)));
  }
});
