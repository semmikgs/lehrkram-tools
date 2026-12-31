/* Laggy Legs auch ohne Netz öffnen. Netz zuerst, damit Änderungen sofort ankommen, sonst die gespeicherte Kopie.
   Bei neuen Dateien DATEIEN ergänzen und VERSION erhöhen. Schnittstellen (/rest) werden nie zwischengespeichert. */
const VERSION = 'laggylegs-8';
const DATEIEN = ['./', 'index.html', 'stil.css', 'comic.css', 'schrift/bangers.woff2', 'imperial.css', 'schrift/baloo.woff2', 'schrift/baskerville.woff2', 'schrift/baskerville-fett.woff2', 'schrift/caslon.woff2', 'bilder/teak.jpg', 'regeln.js', 'training.js', 'tag.js', 'speicher.js', 'profil.js', 'netz.js', 'gast.js', 'vendor/jsQR.js', 'vendor/qrcode.js', 'scheibe.js', 'app.js', 'manifest.webmanifest', 'bilder/icon-180.png', 'bilder/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('laggylegs-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    try {
      const n = await Promise.race([fetch(r), new Promise((_, nein) => setTimeout(() => nein(Error('langsam')), 4000))]);
      if (n.ok && !n.redirected) { c.put(r, n.clone()); return n; }
      return await c.match(r, { ignoreSearch: true }) || n;
    } catch (x) { const k = await c.match(r, { ignoreSearch: true }) || r.mode === 'navigate' && await c.match('index.html'); if (k) return k; throw x; }
  })());
});
