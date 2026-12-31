/* Kleinspan Leer service worker: offline lessons. Same-origin GETs only; the API is never cached. */
const V = 'ks-learn-20261231-beginner-intros';
const CORE = ['./', 'index.html', 'app.css', 'app.js', 'tokens.css', 'fonts.css', 'course.json', 'intros.json', 'audio/ui.json', 'audio/g00u03.json', 'manifest.webmanifest', 'icon.svg', 'privacy.html',
  'wordmark.svg', 'hero-hettie.svg', 'imgpack/core.json', 'imgpack/g00u03.json',
  'woorde.json', 'launch.json', 'hettie.js', 'hettie.css', 'twa.js', 'offline.html'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('ks-learn-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request; const u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async (c) => {
    const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res; }).catch(async () => hit || (r.mode === 'navigate' ? (await c.match('index.html')) || c.match('offline.html') : Response.error()));
    return hit || net;
  }));
});
