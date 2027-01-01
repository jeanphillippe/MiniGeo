/*
 * Quantum Frontier: abrir el juego instalado también sin conexión.
 * Va en la raíz del sitio porque solo puede atender direcciones que empiecen con /quantumfrontier: el resto de MiniGEO no pasa por aquí.
 * La página y el código se piden siempre a internet y la copia se usa solo si no hay señal, así nadie queda con una versión vieja.
 * Imágenes, sonido, letra y three.js salen de la copia. Si se reemplaza uno con el mismo nombre, hay que cambiar CACHE.
 */
const CACHE = 'quantumfrontier-5';
const PAGE = new URL('./quantumfrontier.html', self.location).href;
const WIKI = new URL('./quantumfrontier-wiki.html', self.location).href; // sin conexión se abre si ya se la visitó
const FIXED = /\.(png|jpe?g|webp|woff2|mp3|bin)$|\/three\.min\.js$/;

self.addEventListener('install', (event) => {
  event.waitUntil(saveAll());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const isOld = (name) => name.startsWith('quantumfrontier-') && name !== CACHE;
  event.waitUntil(caches.keys().then((names) => Promise.all(names.filter(isOld).map((name) => caches.delete(name)))));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const isFixed = FIXED.test(url.pathname);
  // El chat, el multijugador y todo lo que no sea del juego sigue su camino normal
  if (request.method !== 'GET' || (url.origin !== self.location.origin && !url.pathname.endsWith('/three.min.js')))
    return;
  if (request.mode === 'navigate') event.respondWith(openPage(request));
  else event.respondWith(isFixed ? fromCopy(request) : fromNetwork(request));
});

// Guarda la página y los archivos que nombra
async function saveAll() {
  const cache = await caches.open(CACHE);
  const html = await (await fetch(PAGE, { cache: 'no-cache' })).text();
  await cache.put(PAGE, asPage(html));
  const files = [...html.matchAll(/(?:src|href)="((?:\.\/quantumfrontier\/|https:\/\/cdnjs)[^"]+)"/g)].map(
    ([, file]) => file
  );
  files.push('./quantumfrontier/assets/fonts/oxanium-latin-wght-normal.woff2');
  // La música: los instrumentos comunes y el primer sistema. Los demás se guardan al visitarlos
  ['efectos.bin', 'core.bin', 'orquesta.bin', 'helios.bin', 'helios.txt'].forEach((name) => files.push(`./quantumfrontier/assets/music/${name}`));
  // Si alguno falla no impide instalar: se guarda la próxima vez que se use
  await Promise.allSettled(files.map((file) => save(cache, new Request(new URL(file, PAGE), { mode: 'cors' }))));
}
async function save(cache, request) {
  const response = await fetch(request);
  if (response.status === 200) await cache.put(request, response);
}
// El servidor puede redirigir la dirección, y una copia redirigida no se puede usar para abrir la página
const asPage = (html) => new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

async function openPage(request) {
  const cache = await caches.open(CACHE);
  const { pathname } = new URL(request.url);
  const page = /\/quantumfrontier-wiki(\.html)?$/.test(pathname) ? WIKI : PAGE;
  try {
    const response = await fetch(request);
    if (response.status === 200 && (page === WIKI || /\/quantumfrontier(\.html)?$/.test(pathname))) {
      await cache.put(page, asPage(await response.clone().text()));
    }
    return response;
  } catch {
    return (await cache.match(page)) || (await cache.match(PAGE)) || Response.error();
  }
}
async function fromNetwork(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.status === 200) {
      await cache.delete(request, { ignoreSearch: true }); // la versión anterior del mismo archivo
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return (await cache.match(request, { ignoreSearch: true })) || Response.error();
  }
}
async function fromCopy(request) {
  const cache = await caches.open(CACHE);
  const copy = await cache.match(request, { ignoreVary: true });
  if (copy) return copy;
  const response = await fetch(request);
  if (response.status === 200 && !request.headers.has('range')) await cache.put(request, response.clone());
  return response;
}
