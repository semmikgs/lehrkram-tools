/* Demo-Ersatz für /lib/lehrkram.js: simuliert Anmeldung und Server im Browser.
 * Nur für die Demo-Datei (Option "Development"), nicht auf lehrkram.de ausliefern. */
(function () {
  'use strict';
  // Speicher-Ersatz, falls der Browser localStorage sperrt
  let ls;
  try { localStorage.setItem('sf.t', '1'); localStorage.removeItem('sf.t'); ls = localStorage; }
  catch (e) {
    const m = {};
    ls = { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } };
    try { Object.defineProperty(window, 'localStorage', { value: ls, configurable: true }); } catch (e2) { /* bleibt */ }
  }
  const lies = (k, d) => { try { const v = JSON.parse(ls.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const schreib = (k, v) => ls.setItem(k, JSON.stringify(v));

  // Produktbilder zeichnen (Beispiele)
  function bild(zeichen, grund) {
    const c = document.createElement('canvas'); c.width = c.height = 240;
    const g = c.getContext('2d');
    const v = g.createLinearGradient(0, 0, 0, 240); v.addColorStop(0, grund[0]); v.addColorStop(1, grund[1]);
    g.fillStyle = v; g.fillRect(0, 0, 240, 240);
    g.font = '150px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(zeichen, 120, 132);
    return c.toDataURL('image/jpeg', 0.85);
  }
  const P = [
    ['Brezel', 120, '🥨', ['#ffe0a8', '#f2b65a']], ['Apfelsaft', 80, '🧃', ['#d8f3c4', '#8fd16a']],
    ['Schokoriegel', 100, '🍫', ['#f1d2bd', '#b9805a']], ['Wasser', 50, '💧', ['#d3ecff', '#7fbef0']],
    ['Muffin', 150, '🧁', ['#ffd6e6', '#f08bb4']], ['Apfel', 40, '🍎', ['#ffe1dc', '#f39a8b']],
    ['Käsebrötchen', 180, '🥪', ['#fff1c7', '#e8c56a']], ['Kakao', 90, '🥛', ['#efe4da', '#c9a88c']],
    ['Kugelschreiber', 150, '🖊️', ['#e2e6f3', '#9aa8d6'], 2], ['Collegeblock', 250, '📓', ['#fde6cc', '#eab27a'], 2],
    ['Radiergummi', 60, '🧽', ['#fff5c2', '#e9d65c'], 2], ['Schul-Shirt', 1200, '👕', ['#d6e7ff', '#6f9fe0'], 2]
  ];
  const produkte = P.map((p, i) => ({ id: 'demo-p' + (i + 1), name: p[0], preis_cent: p[1], ust: 0, bild: bild(p[2], p[3]),
                                       farbe: null, seite: p[4] || 1, position: i + 1, aktiv: true }));

  // simulierter Server
  const SERVER = 'sf.demo.server';
  let netz = lies('sf.demo.netz', true);
  const server = () => lies(SERVER, []);
  function buchen(liste) {
    const s = server(); const ok = []; const fehler = [];
    liste.slice().sort((a, b) => (a.zeit < b.zeit ? -1 : 1)).forEach((b) => {
      if (s.some((x) => x.id === b.id)) { ok.push(b.id); return; }
      if (b.art === 'storno') {
        if (!s.some((x) => x.id === b.bezug)) { fehler.push({ id: b.id, grund: 'Stornierter Beleg fehlt noch', spaeter: true }); return; }
        if (s.some((x) => x.bezug === b.bezug)) { fehler.push({ id: b.id, grund: 'Schon storniert', spaeter: false }); return; }
      } else {
        const sum = b.positionen.reduce((t, p) => t + p.menge * p.preis_cent, 0);
        if (sum !== b.summe_cent) { fehler.push({ id: b.id, grund: 'Summe stimmt nicht', spaeter: false }); return; }
      }
      s.push(Object.assign({ eingang: new Date().toISOString() }, b)); ok.push(b.id);
    });
    schreib(SERVER, s); anzeigen();
    return { ok, fehler };
  }
  const verzoegert = (f) => new Promise((ja, nein) => setTimeout(() => {
    if (!netz) return nein(new TypeError('Failed to fetch'));
    try { ja(f()); } catch (e) { nein(e); }
  }, 250));

  const SITZUNG = 'lehrkram.zugang.schuelerfirma';
  if (!lies(SITZUNG, null)) schreib(SITZUNG, { id: 'demo-kasse-1', code: 'DEMO2026', token: 'demo' });
  const zugang = {
    get: () => lies(SITZUNG, null),
    set: (v) => (v == null ? ls.removeItem(SITZUNG) : schreib(SITZUNG, v)),
    rpc: (fn, args) => verzoegert(() => {
      if (fn === 'sf_kasse_start') return { firma: { id: 'demo', name: 'Pausenkiosk (Demo)' }, kasse: { id: 'demo-kasse-1', name: 'Kasse 1' }, produkte, stand: new Date().toISOString() };
      if (fn === 'sf_kasse_buchen') return buchen(args.p_liste);
      throw new Error('Unbekannt: ' + fn);
    })
  };

  // Demo-Kopfzeile mit Schaltern
  const euro = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
  function anzeigen() {
    const s = server();
    const e = document.getElementById('demoServer');
    if (e) e.textContent = s.filter((b) => b.art === 'verkauf').length + ' Verkäufe · ' + euro(s.reduce((t, b) => t + b.summe_cent, 0));
    const w = document.getElementById('demoWlan');
    if (w) { w.textContent = netz ? 'WLAN an' : 'WLAN aus'; w.setAttribute('aria-pressed', String(!netz)); w.classList.toggle('aus', !netz); }
  }
  window.Lehrkram = {
    CONFIG: {},
    zugang: () => zugang,
    async mitCode(tool, code) { if (String(code).replace(/\W/g, '').length < 6) throw new Error('Der Code ist zu kurz.'); zugang.set({ id: 'demo-kasse-1', code, token: 'demo' }); return zugang.get(); },
    codeAbmelden: () => zugang.set(null),
    layout: { anwenden: () => Promise.resolve(null) },
    kopf(ziel) {
      ziel.className = 'demo-kopf'; ziel.textContent = '';
      ziel.innerHTML = '<span class="demo-marke"><b>Schülerfirma</b> Kasse <span class="demo-schild">Demo</span></span>'
        + '<span class="demo-info">Server: <b id="demoServer"></b></span>'
        + '<button type="button" id="demoWlan" class="demo-k"></button>'
        + '<button type="button" id="demoNeu" class="demo-k">Demo zurücksetzen</button>';
      ziel.querySelector('#demoWlan').onclick = () => {
        netz = !netz; schreib('sf.demo.netz', netz); anzeigen();
        window.dispatchEvent(new Event(netz ? 'online' : 'offline'));
      };
      const neu = ziel.querySelector('#demoNeu');
      neu.onclick = () => {
        if (neu.dataset.sicher) {
          Object.keys(ls === localStorage ? localStorage : {}).forEach((k) => { if (/^(sf\.|lehrkram\.)/.test(k)) ls.removeItem(k); });
          ['sf.demo.server', 'sf.demo.netz', SITZUNG, 'sf.warte.demo-kasse-1', 'sf.belege.demo-kasse-1', 'sf.daten.demo-kasse-1', 'sf.fehler.demo-kasse-1', 'sf.zuletzt'].forEach((k) => ls.removeItem(k));
          location.reload(); return;
        }
        neu.dataset.sicher = '1'; neu.textContent = 'Wirklich? Nochmal tippen';
        setTimeout(() => { delete neu.dataset.sicher; neu.textContent = 'Demo zurücksetzen'; }, 3000);
      };
      anzeigen();
    }
  };
})();
