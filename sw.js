// Offline copy of the published game. The page itself always comes from the network when there is one, so a new
// build shows at once. Its files carry the build in their address (?v=...) and the 3D library a fixed version,
// so those never change and can be served straight from the copy.
const CACHE = 'orbit-survivors-v1';
const LIBRARY = 'https://cdn.jsdelivr.net/npm/three@';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

/** Saves a file and drops older builds of the same one. */
async function keep(request, response) {
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
  const url = new URL(request.url);
  if (!url.searchParams.has('v')) return;
  for (const old of await cache.keys(request, { ignoreSearch: true })) {
    if (old.url !== request.url) await cache.delete(old);
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const ours = request.url.startsWith(self.registration.scope);
  const fixed = request.url.startsWith(LIBRARY) || (ours && url.searchParams.has('v'));
  if (!fixed && !ours) return;
  event.respondWith((async () => {
    if (fixed) {
      const saved = await caches.match(request);
      if (saved) return saved;
    }
    try {
      const response = await fetch(request);
      if (response.ok) event.waitUntil(keep(request, response.clone()));
      return response;
    } catch (error) {
      const saved = await caches.match(request, { ignoreSearch: request.mode === 'navigate' });
      if (saved) return saved;
      throw error;
    }
  })());
});
