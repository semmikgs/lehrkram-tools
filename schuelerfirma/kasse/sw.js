/* Service Worker der Kasse: Seite und Dateien auch ohne Netz öffnen.
 * Netz zuerst (damit Änderungen sofort ankommen), sonst die gespeicherte Kopie.
 * Schnittstellen (/rest, /auth, /functions) werden nie zwischengespeichert. */
const VERSION = 'sf-kasse-7';
const DATEIEN = ['./', 'index.html', 'kasse.css', 'kasse.js', '../symbole.js', 'manifest.webmanifest', '../bilder/kasse-icon.png', '/lib/lehrkram.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('sf-kasse-') && n !== VERSION).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin || /^\/(rest|auth|functions|storage)\//.test(u.pathname)) return;
  // eigene Dateien: ganzer Tool-Ordner (eine Ebene über kasse/) und die gemeinsame Bibliothek
  const meins = u.pathname.startsWith(new URL('../', location).pathname) || u.pathname === '/lib/lehrkram.js';
  if (!meins) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    try {
      const netz = await Promise.race([fetch(r), new Promise((_, nein) => setTimeout(() => nein(new Error('langsam')), 4000))]);
      // Umgeleitet (z. B. auf /anmelden/, weil die Anmeldung abgelaufen ist) oder Fehler: nicht speichern.
      // Bei Dateien lieber die gespeicherte Kopie nehmen; Seiten (navigate) zeigen die Anmeldung.
      const gut = netz && netz.ok && !netz.redirected && netz.type !== 'opaqueredirect';
      if (gut) { c.put(u.pathname === '/lib/lehrkram.js' ? '/lib/lehrkram.js' : r, netz.clone()); return netz; }
      if (r.mode !== 'navigate') { const k = await c.match(r, { ignoreSearch: true }); if (k) return k; }
      return netz;
    } catch (err) {
      const k = (u.pathname === '/lib/lehrkram.js' && await c.match('/lib/lehrkram.js'))
             || await c.match(r, { ignoreSearch: true })
             || (r.mode === 'navigate' && await c.match('index.html'));
      if (k) return k;
      throw err;
    }
  })());
});
