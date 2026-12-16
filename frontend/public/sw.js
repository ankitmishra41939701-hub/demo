// Caches the app shell so the installed app opens quickly. Game traffic is never cached.
const CACHE = 'bullseye-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add('/')).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const save = async (key, response) => {
  if (response.ok) (await caches.open(CACHE)).put(key, response.clone());
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;

  if (request.mode === 'navigate') {
    // Newest page first; the cached one only when offline.
    event.respondWith(fetch(request).then((r) => save('/', r)).catch(() => caches.match('/')));
  } else if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    // Asset file names change with their content, so a cached copy is always right.
    event.respondWith(
      caches.match(request).then((hit) => hit ?? fetch(request).then((r) => save(request, r))),
    );
  }
});
