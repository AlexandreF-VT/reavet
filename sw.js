// ReaVet hors connexion : l'app s'ouvre toujours depuis la copie enregistrée sur l'appareil,
// sans attendre le réseau. La copie est mise à jour en arrière-plan, et la nouvelle version
// s'affiche à l'ouverture suivante.
const CACHE = 'reavet-v3';
const PAGE = new URL('index.html', self.registration.scope).href;
const ASSETS = ['manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];

// N'enregistre que la vraie page : jamais une erreur serveur ni la page de connexion d'un wifi public.
async function refreshPage() {
  const res = await fetch(PAGE, { cache: 'no-cache' });
  if (!res.ok || res.redirected || !(await res.clone().text()).includes('<title>ReaVet</title>')) {
    throw new Error('Page ReaVet invalide');
  }
  await (await caches.open(CACHE)).put(PAGE, res);
}

async function install() {
  const cache = await caches.open(CACHE);
  await Promise.all([refreshPage(), cache.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' })))]);
  await self.skipWaiting();
}

async function activate() {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('reavet-') && k !== CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
}

async function fromCache(key, request) {
  const cached = await (await caches.open(CACHE)).match(key, { ignoreSearch: true });
  return cached || fetch(request);
}

self.addEventListener('install', e => e.waitUntil(install()));
self.addEventListener('activate', e => e.waitUntil(activate()));
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    e.respondWith(fromCache(PAGE, request));
    e.waitUntil(refreshPage().catch(() => {}));
  } else {
    e.respondWith(fromCache(request, request));
  }
});
