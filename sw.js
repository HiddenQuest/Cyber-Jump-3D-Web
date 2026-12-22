/* Cyber Jump Service Worker (base URL & precache manifest injected at build time) */
const CACHE_VERSION = 'b19a2de14c';
const BASE_URL = '/Cyber-Jump-3D-Web/';
const STATIC_CACHE = `cyber-jump-static-${CACHE_VERSION}`;
const RUNTIME_CACHE = `cyber-jump-runtime-${CACHE_VERSION}`;
const PRECACHE_ASSETS = [
  "/Cyber-Jump-3D-Web/",
  "/Cyber-Jump-3D-Web/assets/index-C--bIVBh.css",
  "/Cyber-Jump-3D-Web/assets/index-CTr5Ss0_.js",
  "/Cyber-Jump-3D-Web/icons/apple-touch-icon.png",
  "/Cyber-Jump-3D-Web/icons/icon-192.png",
  "/Cyber-Jump-3D-Web/icons/icon-512.png",
  "/Cyber-Jump-3D-Web/icons/icon-maskable-512.png",
  "/Cyber-Jump-3D-Web/icons/icon.svg",
  "/Cyber-Jump-3D-Web/index.html",
  "/Cyber-Jump-3D-Web/manifest.webmanifest",
  "/Cyber-Jump-3D-Web/models/platform.glb",
  "/Cyber-Jump-3D-Web/models/player.glb",
  "/Cyber-Jump-3D-Web/models/start-platform.glb"
];

const FONT_ORIGINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith('cyber-jump-') && key !== STATIC_CACHE && key !== RUNTIME_CACHE
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Runtime stale-while-revalidate cache for Google Fonts so typography works offline
  if (FONT_ORIGINS.includes(url.origin)) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              void cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);
        return cached || (await networkPromise) || Response.error();
      })
    );
    return;
  }

  // Only handle same-origin requests beyond fonts
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first, fallback to cached app shell offline
  if (request.mode === 'navigate') {
    const shellUrl = `${BASE_URL}index.html`;
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            void caches.open(STATIC_CACHE).then((cache) => cache.put(shellUrl, copy));
          }
          return response;
        })
        .catch(async () => {
          return (
            (await caches.match(shellUrl, { ignoreSearch: true })) ||
            (await caches.match(BASE_URL, { ignoreSearch: true })) ||
            Response.error()
          );
        })
    );
    return;
  }

  // Static assets (JS, CSS, GLB models, icons, manifest): cache-first with ignoreSearch for ?v= queries
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;

      return fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            void caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => Response.error());
    })
  );
});
