/* Demo-Ersatz für /lib/lehrkram.js und den Server (Option "Development").
 * Simuliert Anmeldung, Datenbank-Funktionen (sf_*) und WLAN-Ausfall komplett im Browser.
 * Kasse und Verwaltung der Demo teilen sich die Daten (localStorage). Nicht auf lehrkram.de ausliefern. */
(function () {
  'use strict';
  // ---------- Speicher (mit Ersatz, falls localStorage gesperrt ist) ----------
  let ls;
  try { localStorage.setItem('sf.t', '1'); localStorage.removeItem('sf.t'); ls = localStorage; }
  catch (e) {
    const m = {};
    ls = { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, key: (i) => Object.keys(m)[i], get length() { return Object.keys(m).length; } };
    try { Object.defineProperty(window, 'localStorage', { value: ls, configurable: true }); } catch (e2) { /* bleibt */ }
  }
  const lies = (k, d) => { try { const v = JSON.parse(ls.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const schreib = (k, v) => ls.setItem(k, JSON.stringify(v));
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'd' + Date.now().toString(16) + Math.random().toString(16).slice(2));
  const tag = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };

  // ---------- Beispieldaten ----------
  function bild(zeichen, grund) {
    const c = document.createElement('canvas'); c.width = c.height = 300;
    const g = c.getContext('2d');
    const v = g.createLinearGradient(0, 0, 0, 300); v.addColorStop(0, grund[0]); v.addColorStop(1, grund[1]);
    g.fillStyle = v; g.fillRect(0, 0, 300, 300);
    g.font = '170px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(zeichen, 150, 128);
    return c.toDataURL('image/jpeg', 0.8);
  }
  const DB = 'sf.demo.db';
  function startdaten() {
    const G = [['Snacks', '#e0a030'], ['Getränke', '#1565c0'], ['Schulbedarf', '#2e7d32']].map((g, i) => ({ id: uuid(), name: g[0], farbe: g[1], position: i + 1 }));
    // Name, Preis, Bild, Gruppe, Seite, Mindestbestand, Einkaufspreis, Menge Einkauf
    const P = [
      ['Brezel', 120, '🥨', ['#ffe0a8', '#f2b65a'], 0, 1, 15, 45, 60], ['Muffin', 150, '🧁', ['#ffd6e6', '#f08bb4'], 0, 1, 8, 70, 30],
      ['Schokoriegel', 100, '🍫', ['#f1d2bd', '#b9805a'], 0, 1, 10, 45, 48], ['Apfel', 40, '🍎', ['#ffe1dc', '#f39a8b'], 0, 1, 10, 20, 40],
      ['Käsebrötchen', 180, null, null, 0, 1, 6, 90, 20], ['Waffel', 100, null, null, 0, 1, null, null, 0],
      ['Apfelsaft', 80, '🧃', ['#d8f3c4', '#8fd16a'], 1, 1, 12, 35, 48], ['Wasser', 50, '💧', ['#d3ecff', '#7fbef0'], 1, 1, 12, 20, 48],
      ['Kakao', 90, null, null, 1, 1, 10, 40, 24], ['Kugelschreiber', 150, '🖊️', ['#e2e6f3', '#9aa8d6'], 2, 2, 5, 60, 20],
      ['Collegeblock', 250, '📓', ['#fde6cc', '#eab27a'], 2, 2, 5, 120, 10], ['Radiergummi', 60, null, null, 2, 2, 5, 25, 20]];
    const produkte = P.map((p, i) => ({ id: uuid(), name: p[0], preis_cent: p[1], ust: 0, bild: p[2] ? bild(p[2], p[3]) : null,
      gruppe: G[p[4]].id, seite: p[5], position: i + 1, aktiv: true, mindestbestand: p[6], farbe: null }));
    const jetzt = Date.now();
    const einkaeufe = [{ id: uuid(), datum: tag(jetzt - 16 * 864e5), laden: 'Großmarkt (Beispiel)', notiz: '', bild: null, erstellt: new Date(jetzt - 16 * 864e5).toISOString(),
      positionen: P.map((p, i) => ({ produkt: produkte[i].id, name: p[0], menge: p[8], preis_cent: p[7] })).filter((x) => x.menge) }];
    einkaeufe[0].summe_cent = einkaeufe[0].positionen.reduce((s, x) => s + x.menge * x.preis_cent, 0);
    // Verkäufe der letzten 14 Tage (nur Schultage), gleichbleibend erzeugt
    let saat = 7; const zufall = () => (saat = (saat * 9301 + 49297) % 233280) / 233280;
    const belege = [];
    for (let d = 14; d >= 1; d--) {
      const t = new Date(jetzt - d * 864e5); if (t.getDay() === 0 || t.getDay() === 6) continue;
      const n = 6 + Math.floor(zufall() * 8);
      for (let k = 0; k < n; k++) {
        const pos = []; const anzahl = 1 + Math.floor(zufall() * 2);
        for (let j = 0; j < anzahl; j++) {
          const p = produkte[Math.floor(zufall() * 9)];
          if (!pos.some((x) => x.produkt === p.id)) pos.push({ produkt: p.id, name: p.name, preis_cent: p.preis_cent, menge: 1 + (zufall() < 0.2 ? 1 : 0), ust: 0 });
        }
        t.setHours(9 + (k % 2) * 2, 30 + Math.floor(zufall() * 25));
        belege.push({ id: uuid(), art: 'verkauf', zeit: t.toISOString(), eingang: t.toISOString(), kasse_name: k % 3 ? 'Kasse 1' : 'Kasse 2',
          summe_cent: pos.reduce((s, x) => s + x.menge * x.preis_cent, 0), gegeben_cent: null, positionen: pos });
      }
    }
    return { firma: { id: 'demo-firma', name: 'Pausenkiosk (Demo)' }, gruppen: G, produkte, einkaeufe, belege, lagerbuchungen: [] };
  }
  let db = lies(DB, null);
  if (!db) { db = startdaten(); schreib(DB, db); }
  const sichern = () => { schreib(DB, db); anzeigen(); };

  // ---------- Berechnungen wie in setup.sql ----------
  function bestand(pid) {
    const ek = db.einkaeufe.some((e) => e.positionen.some((x) => x.produkt === pid)) || db.lagerbuchungen.some((l) => l.produkt === pid);
    if (!ek) return null;
    let b = 0;
    db.einkaeufe.forEach((e) => e.positionen.forEach((x) => { if (x.produkt === pid) b += x.menge; }));
    db.belege.forEach((v) => v.positionen.forEach((x) => { if (x.produkt === pid) b -= x.menge; }));
    db.lagerbuchungen.forEach((l) => { if (l.produkt === pid) b += l.menge; });
    return b;
  }
  const gruppe = (id) => db.gruppen.find((g) => g.id === id);
  const pjson = (p) => Object.assign({}, p, { farbe: (gruppe(p.gruppe) || {}).farbe || p.farbe || null, bestand: bestand(p.id) });
  const sortP = (a, b) => a.seite - b.seite || a.position - b.position || a.name.localeCompare(b.name);
  const imZeitraum = (zeit, von, bis) => { const t = tag(zeit); return t >= von && t <= bis; };

  function lagerListe(tage) {
    const grenze = Date.now() - tage * 864e5;
    const neu = db.belege.filter((v) => new Date(v.zeit).getTime() >= grenze);
    const vt = new Set(neu.filter((v) => v.art === 'verkauf').map((v) => tag(v.zeit))).size;
    const produkte = db.produkte.filter((p) => p.aktiv).map((p) => {
      let vk = 0; neu.forEach((v) => v.positionen.forEach((x) => { if (x.produkt === p.id) vk += x.menge; }));
      let m = 0, w = 0, letzter = null, letztesDatum = '';
      db.einkaeufe.forEach((e) => e.positionen.forEach((x) => { if (x.produkt === p.id) { m += x.menge; w += x.menge * x.preis_cent; if (e.datum >= letztesDatum) { letztesDatum = e.datum; letzter = x.preis_cent; } } }));
      const g = gruppe(p.gruppe);
      return { id: p.id, name: p.name, gruppe: p.gruppe, gruppe_name: g ? g.name : null, farbe: g ? g.farbe : p.farbe, gpos: g ? g.position : 9999,
        bestand: bestand(p.id), mindestbestand: p.mindestbestand, verkauft: vk, je_tag: Math.round(vk / Math.max(vt, 1) * 10) / 10,
        preis_cent: p.preis_cent, ek_cent: m ? Math.round(w / m) : null, letzter_ek_cent: letzter };
    }).sort((a, b) => a.gpos - b.gpos || a.name.localeCompare(b.name));
    return { tage, verkaufstage: vt, produkte };
  }

  const API = {
    // Kasse
    sf_kasse_start: () => ({ firma: db.firma, kasse: { id: 'demo-kasse-1', name: 'Kasse 1' },
      produkte: db.produkte.filter((p) => p.aktiv).sort(sortP).map(pjson),
      gruppen: db.gruppen.slice().sort((a, b) => a.position - b.position), stand: new Date().toISOString() }),
    sf_kasse_buchen: ({ p_liste }) => {
      const ok = []; const fehler = [];
      p_liste.slice().sort((a, b) => (a.zeit < b.zeit ? -1 : 1)).forEach((b) => {
        if (db.belege.some((x) => x.id === b.id)) { ok.push(b.id); return; }
        if (b.art === 'storno') {
          const o = db.belege.find((x) => x.id === b.bezug);
          if (!o) { fehler.push({ id: b.id, grund: 'Stornierter Beleg fehlt noch', spaeter: true }); return; }
          if (db.belege.some((x) => x.bezug === b.bezug)) { fehler.push({ id: b.id, grund: 'Schon storniert', spaeter: false }); return; }
          db.belege.push({ id: b.id, art: 'storno', bezug: b.bezug, zeit: b.zeit, eingang: new Date().toISOString(), kasse_name: 'Kasse 1',
            summe_cent: -o.summe_cent, positionen: o.positionen.map((x) => Object.assign({}, x, { menge: -x.menge })) });
        } else {
          const s = b.positionen.reduce((t, p) => t + p.menge * p.preis_cent, 0);
          if (s !== b.summe_cent) { fehler.push({ id: b.id, grund: 'Summe stimmt nicht', spaeter: false }); return; }
          db.belege.push(Object.assign({ eingang: new Date().toISOString(), kasse_name: 'Kasse 1' }, b));
        }
        ok.push(b.id);
      });
      sichern(); return { ok, fehler };
    },
    // Verwaltung
    sf_l_start: () => ({ darf: true, firmen: [{ id: db.firma.id, name: db.firma.name, lerngruppe: 'demo-gruppe', gruppenname: 'Kassen Pausenkiosk', besitzer: true }] }),
    sf_l_firma_umbenennen: ({ p_name }) => { db.firma.name = p_name.trim(); sichern(); },
    sf_l_produkte: () => db.produkte.slice().sort((a, b) => (b.aktiv - a.aktiv) || sortP(a, b)).map(pjson),
    sf_l_produkt_speichern: ({ p_daten: d }) => {
      if (d.gruppe && !gruppe(d.gruppe)) throw new Error('Produktgruppe nicht gefunden.');
      const werte = { name: d.name.trim(), preis_cent: d.preis_cent, ust: d.ust || 0, bild: d.bild || null, gruppe: d.gruppe || null,
        mindestbestand: d.mindestbestand === '' || d.mindestbestand == null ? null : +d.mindestbestand, farbe: d.farbe || null };
      if (!d.id) {
        const p = Object.assign({ id: uuid(), seite: d.seite || 1, aktiv: true, position: Math.max(0, ...db.produkte.map((x) => x.position)) + 1 }, werte);
        db.produkte.push(p); sichern(); return p.id;
      }
      const p = db.produkte.find((x) => x.id === d.id); if (!p) throw new Error('Produkt nicht gefunden.');
      Object.assign(p, werte, { seite: d.seite || p.seite, position: d.position != null ? d.position : p.position, aktiv: d.aktiv != null ? d.aktiv : p.aktiv });
      sichern(); return p.id;
    },
    sf_l_produkte_ordnen: ({ p_liste }) => { p_liste.forEach((e) => { const p = db.produkte.find((x) => x.id === e.id); if (p) { p.seite = e.seite; p.position = e.position; } }); sichern(); },
    sf_l_produkt_entfernen: ({ p_id }) => {
      const benutzt = db.belege.some((v) => v.positionen.some((x) => x.produkt === p_id)) || bestand(p_id) != null;
      if (benutzt) { db.produkte.find((x) => x.id === p_id).aktiv = false; sichern(); return 'ausgeblendet'; }
      db.produkte = db.produkte.filter((x) => x.id !== p_id); sichern(); return 'geloescht';
    },
    sf_l_gruppen: () => db.gruppen.slice().sort((a, b) => a.position - b.position)
      .map((g) => Object.assign({}, g, { produkte: db.produkte.filter((p) => p.aktiv && p.gruppe === g.id).length })),
    sf_l_gruppe_speichern: ({ p_daten: d }) => {
      if (!d.name || !d.name.trim()) throw new Error('Bitte einen Namen eingeben.');
      if (!d.id) { const g = { id: uuid(), name: d.name.trim(), farbe: d.farbe || '#e0a030', position: Math.max(0, ...db.gruppen.map((x) => x.position)) + 1 }; db.gruppen.push(g); sichern(); return g.id; }
      const g = gruppe(d.id); g.name = d.name.trim(); g.farbe = d.farbe || g.farbe; sichern(); return g.id;
    },
    sf_l_gruppen_ordnen: ({ p_liste }) => { p_liste.forEach((id, i) => { const g = gruppe(id); if (g) g.position = i + 1; }); sichern(); },
    sf_l_gruppe_loeschen: ({ p_id }) => { db.gruppen = db.gruppen.filter((g) => g.id !== p_id); db.produkte.forEach((p) => { if (p.gruppe === p_id) p.gruppe = null; }); sichern(); },
    sf_l_gruppe_zuordnen: ({ p_gruppe, p_produkte }) => { db.produkte.forEach((p) => { if (p_produkte.includes(p.id)) p.gruppe = p_gruppe; }); sichern(); },
    sf_l_lager: ({ p_tage }) => lagerListe(p_tage || 14),
    sf_l_einkauf_speichern: ({ p_daten: d }) => {
      if (!d.positionen || !d.positionen.length) throw new Error('Der Einkauf braucht mindestens ein Produkt.');
      const pos = d.positionen.map((x) => { const p = db.produkte.find((y) => y.id === x.produkt); if (!p) throw new Error('Produkt nicht gefunden.'); return { produkt: p.id, name: p.name, menge: x.menge, preis_cent: x.preis_cent }; });
      const e = { id: uuid(), datum: d.datum || tag(Date.now()), laden: d.laden || '', notiz: d.notiz || '', bild: d.bild || null, erstellt: new Date().toISOString(), positionen: pos,
        summe_cent: pos.reduce((s, x) => s + x.menge * x.preis_cent, 0) };
      db.einkaeufe.push(e); sichern(); return e.id;
    },
    sf_l_einkaeufe: ({ p_von, p_bis }) => db.einkaeufe.filter((e) => e.datum >= p_von && e.datum <= p_bis)
      .sort((a, b) => (a.datum < b.datum ? 1 : -1)).map((e) => Object.assign({}, e, { bild: undefined, hat_bild: !!e.bild })),
    sf_l_einkauf_bild: ({ p_id }) => (db.einkaeufe.find((e) => e.id === p_id) || {}).bild || null,
    sf_l_einkauf_loeschen: ({ p_id }) => { db.einkaeufe = db.einkaeufe.filter((e) => e.id !== p_id); sichern(); },
    sf_l_lager_buchen: ({ p_liste }) => {
      let n = 0;
      p_liste.forEach((e) => {
        const diff = 'gezaehlt' in e ? e.gezaehlt - (bestand(e.produkt) || 0) : e.menge;
        if (!diff) return;
        db.lagerbuchungen.push({ id: uuid(), produkt: e.produkt, menge: diff, grund: e.grund || ('gezaehlt' in e ? 'inventur' : 'sonstiges'), notiz: e.notiz || '', zeit: new Date().toISOString() });
        n++;
      });
      sichern(); return n;
    },
    sf_l_lagerbuchungen: ({ p_von, p_bis }) => db.lagerbuchungen.filter((l) => imZeitraum(l.zeit, p_von, p_bis))
      .map((l) => ({ zeit: l.zeit, produkt: (db.produkte.find((p) => p.id === l.produkt) || {}).name, menge: l.menge, grund: l.grund, notiz: l.notiz })).reverse(),
    sf_l_kassen: () => ['Kasse 1', 'Kasse 2'].map((k, i) => ({ mitglied: 'm' + i, name: k, code: true, aktiv: true,
      letzter_eingang: (db.belege.filter((v) => v.kasse_name === k).map((v) => v.eingang).sort().pop()) || null,
      heute_cent: db.belege.filter((v) => v.kasse_name === k && tag(v.zeit) === tag(Date.now())).reduce((s, v) => s + v.summe_cent, 0) })),
    sf_l_auswertung: ({ p_von, p_bis }) => {
      const v = db.belege.filter((b) => imZeitraum(b.zeit, p_von, p_bis));
      const jt = {}, jp = {}, jk = {};
      v.forEach((b) => {
        const t = tag(b.zeit); jt[t] = jt[t] || { tag: t, umsatz_cent: 0, belege: 0 }; jt[t].umsatz_cent += b.summe_cent; if (b.art === 'verkauf') jt[t].belege++;
        jk[b.kasse_name] = jk[b.kasse_name] || { kasse: b.kasse_name, umsatz_cent: 0, belege: 0 }; jk[b.kasse_name].umsatz_cent += b.summe_cent; if (b.art === 'verkauf') jk[b.kasse_name].belege++;
        b.positionen.forEach((x) => { jp[x.name] = jp[x.name] || { name: x.name, menge: 0, umsatz_cent: 0 }; jp[x.name].menge += x.menge; jp[x.name].umsatz_cent += x.menge * x.preis_cent; });
      });
      return { umsatz_cent: v.reduce((s, b) => s + b.summe_cent, 0), belege: v.filter((b) => b.art === 'verkauf').length,
        stornos: v.filter((b) => b.art === 'storno').length, storno_cent: -v.filter((b) => b.art === 'storno').reduce((s, b) => s + b.summe_cent, 0),
        einkauf_cent: db.einkaeufe.filter((e) => e.datum >= p_von && e.datum <= p_bis).reduce((s, e) => s + e.summe_cent, 0),
        je_tag: Object.values(jt).sort((a, b) => (a.tag < b.tag ? -1 : 1)),
        je_produkt: Object.values(jp).sort((a, b) => b.umsatz_cent - a.umsatz_cent),
        je_kasse: Object.values(jk).sort((a, b) => (a.kasse < b.kasse ? -1 : 1)) };
    },
    sf_l_buchungen: ({ p_von, p_bis }) => {
      const r = [];
      db.belege.filter((b) => imZeitraum(b.zeit, p_von, p_bis)).forEach((b) => b.positionen.forEach((x, i) => r.push({ beleg: b.id, zeit: b.zeit, eingang: b.eingang,
        kasse: b.kasse_name, art: b.art, bezug: b.bezug || null, nr: i + 1, name: x.name, menge: x.menge, preis_cent: x.preis_cent, ust: x.ust || 0, betrag_cent: x.menge * x.preis_cent })));
      return r;
    },
    sf_l_kollegen: () => [{ nutzer: 'u1', email: 'lehrkraft@kgsschwarmstedt.de', besitzer: true, ich: true }],
    sf_l_kollege: () => { throw new Error('In der Demo nicht möglich.'); }
  };

  // ---------- Netz ----------
  let netz = lies('sf.demo.netz', true);
  const anfrage = (fn, args) => new Promise((ja, nein) => setTimeout(() => {
    if (!netz) return nein(new TypeError('Failed to fetch'));
    if (!API[fn]) return nein(new Error('Demo kennt ' + fn + ' nicht.'));
    try { ja(JSON.parse(JSON.stringify(API[fn](args || {}) ?? null))); } catch (e) { nein(e); }
  }, 120));

  const SITZUNG = 'lehrkram.zugang.schuelerfirma';
  if (!lies(SITZUNG, null)) schreib(SITZUNG, { id: 'demo-kasse-1', code: 'DEMO2026', token: 'demo' });
  const zugang = {
    get: () => lies(SITZUNG, null),
    set: (v) => (v == null ? ls.removeItem(SITZUNG) : schreib(SITZUNG, v)),
    rpc: (fn, args) => anfrage(fn, args)
  };
  const lehrkraft = { get: () => ({ id: 'u1', email: 'lehrkraft@kgsschwarmstedt.de' }), rpc: (fn, args) => anfrage(fn, args) };

  // ---------- Demo-Kopfzeile ----------
  const euro = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
  function anzeigen() {
    const heute = tag(Date.now());
    const e = document.getElementById('demoServer');
    if (e) { const h = db.belege.filter((b) => tag(b.zeit) === heute); e.textContent = h.filter((b) => b.art === 'verkauf').length + ' Verkäufe heute · ' + euro(h.reduce((t, b) => t + b.summe_cent, 0)); }
    const w = document.getElementById('demoWlan');
    if (w) { w.textContent = netz ? 'WLAN an' : 'WLAN aus'; w.setAttribute('aria-pressed', String(!netz)); w.classList.toggle('aus', !netz); }
  }
  window.Lehrkram = {
    CONFIG: {},
    zugang: () => zugang,
    lehrkraft,
    async mitCode(tool, code) { if (String(code).replace(/\W/g, '').length < 6) throw new Error('Der Code ist zu kurz.'); zugang.set({ id: 'demo-kasse-1', code, token: 'demo' }); return zugang.get(); },
    codeAbmelden: () => zugang.set(null),
    lerngruppen: async () => [],
    lerngruppeAnlegen: async () => { throw new Error('In der Demo nicht möglich.'); },
    mitgliederHinzufuegen: async () => { throw new Error('In der Demo nicht möglich.'); },
    layout: { anwenden: () => Promise.resolve(null) },
    kopf(ziel, opt) {
      const kasse = opt && opt.untertitel === 'Kasse';
      ziel.className = 'demo-kopf'; ziel.textContent = '';
      const marke = document.createElement('span'); marke.className = 'demo-marke';
      marke.innerHTML = '<b>Schülerfirma</b> ' + (kasse ? 'Kasse' : 'Verwaltung') + ' <span class="demo-schild">Demo</span>';
      const info = document.createElement('span'); info.className = 'demo-info'; info.innerHTML = 'Server: <b id="demoServer"></b>';
      const wechsel = document.createElement('a'); wechsel.className = 'demo-k'; wechsel.href = kasse ? 'verwaltung.html' : 'index.html'; wechsel.textContent = kasse ? 'Verwaltung' : 'Kasse';
      ziel.append(marke, info);
      if (kasse) {
        const w = document.createElement('button'); w.type = 'button'; w.id = 'demoWlan'; w.className = 'demo-k';
        w.onclick = () => { netz = !netz; schreib('sf.demo.netz', netz); anzeigen(); window.dispatchEvent(new Event(netz ? 'online' : 'offline')); };
        ziel.append(w);
      }
      const neu = document.createElement('button'); neu.type = 'button'; neu.className = 'demo-k'; neu.textContent = 'Demo zurücksetzen';
      neu.onclick = () => {
        if (neu.dataset.sicher) {
          const weg = []; for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (/^(sf\.|lehrkram\.)/.test(k)) weg.push(k); }
          weg.forEach((k) => ls.removeItem(k)); location.reload(); return;
        }
        neu.dataset.sicher = '1'; neu.textContent = 'Wirklich? Nochmal tippen';
        setTimeout(() => { delete neu.dataset.sicher; neu.textContent = 'Demo zurücksetzen'; }, 3000);
      };
      ziel.append(wechsel, neu);
      anzeigen();
    }
  };
})();
