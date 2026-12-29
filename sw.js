// Garde l'application (pas les cartes ni les récits) disponible sans réseau.
const CACHE = 'recits-v33';
const FILES = ['./', 'style.css', 'app.js', 'core.js', 'streets.js', 'noms.js', 'mots.js', 'duo.js', 'demo.js', 'nav.js', 'routes.js', 'traffic.js', 'family.js', 'move.js', 'siwis.js', 'quiz.js', 'data/gems.json', 'collection.js', 'voice/text.js', 'voice/worker.js', 'voice/ort.wasm.min.mjs', 'voice/ort-wasm-simd-threaded.mjs', 'voice/piper_phonemize.js', 'icon.svg', 'manifest.webmanifest', 'vendor/leaflet.js', 'vendor/leaflet.css',
  'vendor/figtree.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim().then(() => caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('recits-') && n !== CACHE).map(n => caches.delete(n)))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (/\.(onnx|wasm|data)$/.test(new URL(e.request.url).pathname)) return;   // gardés par voice/worker.js
  // Toujours demander au site si le fichier a changé : le téléphone garde sinon une version ancienne
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
