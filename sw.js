// Erst das Netz (damit Änderungen ankommen), offline aus dem Speicher.
// Figur und Stimme sind groß und tragen eine Versionsnummer: die kommen immer zuerst aus dem Speicher.
const SPEICHER = 'yoga-4';
const GROSS = ['modell.js?v=4', 'stimme.js?v=4'];
const DATEIEN = [...GROSS, './', 'index.html', 'stil.css', 'koerper.js', 'bewegung.js', 'inhalte.js', 'klang.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(SPEICHER).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: GROSS.includes(d) ? 'default' : 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('yoga-') && k !== SPEICHER).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(SPEICHER);
    if (GROSS.some((d) => e.request.url.endsWith('/' + d))) { const da = await c.match(e.request); if (da) return da; }
    const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), 4000);
    try {
      const antwort = await fetch(e.request, { signal: stopp.signal }); clearTimeout(uhr);
      if (antwort.ok) e.waitUntil(c.put(e.request, antwort.clone()).catch(() => {}));
      return antwort;
    } catch {
      return (await c.match(e.request)) || (await c.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
