/* Vaikunthapali service worker: the board works offline, rooms need the server. */
const CACHE = 'hskgames-v18';
const SHELL = [
  '/', '/index.html', '/home.js',
  '/vaikunthapali/', '/vaikunthapali/index.html',
  '/chaturanga/', '/chaturanga/index.html',
  '/privacy/', '/privacy/index.html',
  '/ludo/', '/ludo/index.html',
  ...Array.from({ length: 12 }, (_, i) => '/vaikunthapali/art/square-' + (i + 1) + '.webp'),
  '/ludo.js', '/ludo-app.js', '/ludo.css',
  '/vaikunthapali/sponsor-store.svg', '/vaikunthapali/sponsor-parcel.svg',
  '/chess.js', '/chess-app.js', '/chess.css', '/chessbot.js', '/reception.js',
  '/style.css', '/app.js', '/board.js', '/i18n.js', '/ads.js', '/sfx.js', '/board-art.js',
  '/manifest.webmanifest', '/icon-192.png', '/icon-512.png',
  '/icon-maskable-512.png', '/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('hskgames-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // rooms and throws are never cached
  if (url.pathname.startsWith('/api/')) return;

  // a page load: try the network, fall back to the cached shell
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(async () => {
      const cache = await caches.open(CACHE);
      const path = url.pathname.replace(/\/index\.html$|\/$/, '');
      const page = await cache.match(path + '/index.html');
      return page || await cache.match('/index.html') || Response.error();
    }));
    return;
  }

  // everything else: cache first, keyed without the ?v= version string
  const key = url.origin + url.pathname;
  event.respondWith(
    caches.match(key).then(hit => {
      if (hit) return hit;
      return fetch(req).then(res => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(key, copy));
        }
        return res;
      });
    })
  );
});
