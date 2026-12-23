// Erst das Netz (damit Änderungen ankommen), offline aus dem Speicher.
const SPEICHER = 'yoga-3';
const DATEIEN = ['./', 'index.html', 'stil.css', 'koerper.js', 'bewegung.js', 'inhalte.js', 'klang.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(SPEICHER).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('yoga-') && k !== SPEICHER).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(SPEICHER);
    try {
      const antwort = await fetch(e.request, { signal: AbortSignal.timeout(4000) });
      if (antwort.ok) c.put(e.request, antwort.clone());
      return antwort;
    } catch {
      return (await c.match(e.request)) || (await c.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
