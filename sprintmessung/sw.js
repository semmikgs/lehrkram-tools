// Offline-Speicher der Sprintmessung (gilt nur für diesen Ordner)
// Auf dem Sportplatz ist das Netz oft schwach: Seite und Bausteine liegen nach dem ersten Öffnen im Gerät.
const CACHE = 'sprintmessung-v2';
const FILES = ['index.html', 'lib/speicher.js', 'lib/jspdf.umd.min.js'];
// Gemeinsame Bibliothek der Plattform (Anmeldung, Konto-Speicher): Netz zuerst, sonst gespeicherter Stand.
// Fehlt sie ganz (erster Besuch offline), startet die Seite trotzdem – dann nur lokal.
const PLATTFORM = '/lib/lehrkram.js';
const BASE = new URL('./', self.location).pathname;            // z. B. /sport/sprintmessung/
const netzZuerst = (f) => f.endsWith('.html') || f === 'lib/speicher.js';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const f of FILES) {
      if (await c.match(f)) continue;
      const r = await fetch(f, { cache: 'no-cache' });
      if (!r.ok) throw new Error('fehlt: ' + f);
      await c.put(f, r);
    }
    try { const r = await fetch(PLATTFORM, { cache: 'no-cache' }); if (r.ok) await c.put(PLATTFORM, r); } catch (err) { /* nicht nötig für den lokalen Modus */ }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('sprintmessung-')) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function ausNetzOderSpeicher(f, url) {
  const c = await caches.open(CACHE);
  const netz = fetch(url.pathname + url.search, { cache: 'no-store' }).then((r) => { if (r.ok) c.put(f, r.clone()); return r; });
  // schwaches Netz: nach 3,5 s den gespeicherten Stand nehmen
  try { const r = await Promise.race([netz, new Promise((ok) => setTimeout(ok, 3500))]); if (r && r.ok) return r; } catch (err) {}
  const alt = await c.match(f);
  if (alt) return alt;
  return netz;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname === PLATTFORM) { e.respondWith(ausNetzOderSpeicher(PLATTFORM, url)); return; }
  if (!url.pathname.startsWith(BASE)) return;
  let f = decodeURIComponent(url.pathname.slice(BASE.length));
  if (f === '' || f.endsWith('/')) f += 'index.html';
  if (!FILES.includes(f)) return;
  if (netzZuerst(f)) e.respondWith(ausNetzOderSpeicher(f, url));
  else e.respondWith(caches.match(f).then((r) => r || fetch(e.request)));
});

self.addEventListener('message', (e) => {
  if (e.data === 'status' && e.ports[0]) {
    caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.match(f)))).then((rs) => {
      const n = rs.filter(Boolean).length;
      e.ports[0].postMessage({ ok: n === FILES.length, n, total: FILES.length });
    });
  }
});
