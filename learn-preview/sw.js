/* Retired preview copy (/learn-preview/). This worker replaces the old offline worker,
   deletes only that copy's own caches (ksp-learn-*), unregisters itself and sends
   open /learn-preview/ pages to the live course at /learn/. It never touches the
   /learn/ caches (ks-learn-*) or any saved progress in localStorage. */
const PREFIX = 'ksp-learn-';
const DIR = '/learn-preview/';
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith(PREFIX)).map((k) => caches.delete(k)));
    await self.clients.claim();
    const wins = await self.clients.matchAll({ type: 'window' });
    await self.registration.unregister();
    await Promise.all(wins.map((c) => {
      const u = new URL(c.url);
      if (u.pathname !== DIR && !u.pathname.startsWith(DIR)) return undefined;
      return c.navigate('/learn/' + u.hash).catch(() => {});
    }));
  })());
});
