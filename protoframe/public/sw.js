/*
 * Para jugar sin conexión. Cada archivo se pide primero a la red y, si no hay, se usa la última copia guardada:
 * así nunca queda una versión vieja mientras haya internet, y no hay ninguna lista ni número que mantener.
 */
const CACHE = 'protoframe';
const WAIT = 4000; // milisegundos antes de usar la copia, con una conexión muy lenta

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  event.respondWith(answer(event, request, url));
});
async function answer(event, request, url) {
  const cache = await caches.open(CACHE);
  const key = url.origin + url.pathname; // ?game=... es la misma página
  const fresh = fetch(request).then((response) => {
    if (response.ok && response.status === 200) event.waitUntil(cache.put(key, response.clone()));
    return response;
  });
  // Cloudflare pasa de /play.html a /play: la copia puede estar con cualquiera de los dos nombres
  const copy = (await cache.match(key)) ?? (await cache.match(key.replace(/(index)?\.html$/, '')));
  if (!copy) return fresh;
  const late = new Promise((resolve) => setTimeout(() => resolve(copy), WAIT));
  return Promise.race([fresh.catch(() => copy), late]);
}
