// Service worker: deixa o app abrir sem internet e guarda as capas já vistas.
const VERSION = 'cantinho-v5';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/store.js', 'js/game.js', 'js/ui.js', 'js/icons.js', 'js/books-api.js', 'js/ai-search.js', 'js/suggest.js',
  'js/views/home.js', 'js/views/books.js', 'js/views/avaliar.js', 'js/views/memories.js', 'js/views/calendar.js', 'js/views/goals.js',
  'js/views/level.js', 'js/views/room.js', 'js/views/suggestions.js', 'js/views/best.js', 'js/views/settings.js',
  'js/room/room3d.js', 'js/room/models.js', 'js/room/catalog.js',
  'vendor/three/three.module.js', 'vendor/three/addons/controls/OrbitControls.js',
  'vendor/meshopt/meshopt_decoder.js',
  'models/abajur.glb', 'models/cadeira.glb', 'models/cesto-la.glb', 'models/cortinas.glb',
  'models/estante.glb', 'models/gato.glb', 'models/lareira.glb', 'models/luminaria.glb',
  'models/mesinha.glb', 'models/piano.glb', 'models/pilha-livros.glb', 'models/poltrona.glb',
  'models/prateleira.glb', 'models/quadro-flores.glb', 'models/relogio.glb', 'models/sofa.glb',
  'models/tapete-persa.glb', 'models/tapete-redondo.glb', 'models/vaso-planta.glb', 'models/vitrola.glb',
  'models/xicara.glb',
  'vendor/three/addons/loaders/GLTFLoader.js', 'vendor/three/addons/utils/BufferGeometryUtils.js',
  'vendor/fonts/playfair-display-latin-600-normal.woff2', 'vendor/fonts/playfair-display-latin-700-normal.woff2',
  'vendor/fonts/playfair-display-latin-400-italic.woff2', 'vendor/fonts/lato-latin-400-normal.woff2',
  'vendor/fonts/lato-latin-700-normal.woff2', 'vendor/fonts/lato-latin-400-italic.woff2', 'vendor/fonts/great-vibes-latin-400-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png',
  'img/canto.webp', 'img/capa-0.webp', 'img/capa-1.webp', 'img/capa-2.webp', 'img/capa-3.webp',
  'img/capa-4.webp', 'img/coroa.webp', 'img/jardim.webp', 'img/livro-florido.webp', 'img/mancha-azul.webp',
  'img/mancha-lilas.webp', 'img/mancha-ocre.webp', 'img/mancha-rosa.webp', 'img/mancha-salvia.webp', 'img/moldura.webp',
  'img/papel.webp', 'img/pincel-forte.webp', 'img/pincel-rosa.webp', 'img/pincel-salvia.webp', 'img/prateleira.webp',
  'img/raminho.webp', 'img/rosa-esboco.webp', 'img/rosa.webp', 'img/topo.webp',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== 'capas').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // capas de livros: guarda depois da primeira vez
  if (/covers\.openlibrary\.org|books\.google|googleusercontent|mzstatic\.com|images-amazon\.com|media-amazon\.com/.test(url.host) && e.request.destination === 'image') {
    e.respondWith(caches.open('capas').then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return; // APIs: sempre internet
  // arquivos do app: rede primeiro (pega atualizações), cache se offline
  e.respondWith(fetch(e.request).then((res) => {
    const copy = res.clone();
    caches.open(VERSION).then((c) => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('index.html'))));
});
