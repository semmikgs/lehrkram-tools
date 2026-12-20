/* Demo-Ersatz für /lib/lehrkram.js und den Server (Option "Development").
 * Simuliert Anmeldung, Datenbank-Funktionen (sf_*), Rollen und WLAN-Ausfall komplett im Browser.
 * Beispielfirma „Willis Café“ mit Team, Produkten, Einkäufen und Verkäufen der letzten vier Wochen.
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
  let zaehler = 0;
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'd' + Date.now().toString(16) + (zaehler++) + Math.random().toString(16).slice(2));
  const tag = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };

  // ---------- Beispieldaten „Willis Café“ ----------
  function bild(zeichen, grund) {
    // fertige Bilder bevorzugen: Safari auf dem iPad zeichnet große Emoji nicht in ein Canvas
    if (window.SF_DEMO_BILDER && window.SF_DEMO_BILDER[zeichen + grund[0]]) return window.SF_DEMO_BILDER[zeichen + grund[0]];
    const c = document.createElement('canvas'); c.width = c.height = 300;
    const g = c.getContext('2d');
    const v = g.createLinearGradient(0, 0, 0, 300); v.addColorStop(0, grund[0]); v.addColorStop(1, grund[1]);
    g.fillStyle = v; g.fillRect(0, 0, 300, 300);
    g.font = '170px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(zeichen, 150, 128);
    return c.toDataURL('image/jpeg', 0.8);
  }
  const DB = 'sf.demo.db.v6';
  const LEHRKRAEFTE = [
    { id: 'lk-1', email: 'b.wilke@beispiel.de', anzeigename: 'B. Wilke', rollen: ['leitung'] },
    { id: 'lk-2', email: 's.hansen@beispiel.de', anzeigename: 'S. Hansen', rollen: ['finanzen'] },
    { id: 'lk-3', email: 't.krueger@beispiel.de', anzeigename: 'T. Krüger', rollen: ['verkauf'], eigeneStufe: 1 },
    { id: 'lk-4', email: 'm.yilmaz@beispiel.de', anzeigename: 'M. Yilmaz', rollen: ['verkauf', 'personal'] },
    { id: 'lk-5', email: 'j.becker@beispiel.de', anzeigename: 'J. Becker', rollen: ['personal'] }];
  const TEAM = ['Mia', 'Ben', 'Lea', 'Noah', 'Emma', 'Finn', 'Sofia', 'Paul', 'Hanna', 'Elias', 'Kasse 1'];
  const CODES = ['MIA4KP7Z', 'BEN8RT2Q', 'LEA3WX9M', 'NOAH5JD2', 'EMMA7HV4', 'FINN2ZK8', 'SOFI6QP3', 'PAUL9MW5', 'HANN4TX7', 'ELIA8BR2', 'KASSE1XY'];

  // ein kleines Bild „Kassenzettel“ für die Beispieldaten
  function kassenzettel() {
    const c = document.createElement('canvas'); c.width = 240; c.height = 360; const g = c.getContext('2d');
    g.fillStyle = '#e9e5dc'; g.fillRect(0, 0, 240, 360); g.fillStyle = '#fffdf7'; g.fillRect(30, 15, 180, 330);
    g.fillStyle = '#333'; g.font = 'bold 15px sans-serif'; g.fillText('KASSENBON', 75, 45); g.font = '11px monospace';
    for (let i = 0; i < 12; i++) { g.fillText('Artikel ' + (i + 1), 45, 75 + i * 18); g.fillText((Math.random() * 9 + 1).toFixed(2), 160, 75 + i * 18); }
    g.font = 'bold 13px monospace'; g.fillText('SUMME', 45, 310); g.fillText('48,60', 155, 310);
    return c.toDataURL('image/jpeg', 0.6);
  }
  function startdaten() {
    let saat = 11; const zufall = () => (saat = (saat * 9301 + 49297) % 233280) / 233280;
    const G = [['Heißgetränke', '#6d4c41'], ['Kaltgetränke', '#1565c0'], ['Backwaren', '#e0a030'], ['Obst & Snacks', '#2e7d32'], ['Süßes', '#ad1457']]
      .map((g, i) => ({ id: uuid(), name: g[0], farbe: g[1], position: i + 1 }));
    // Name, VK, Emoji, Verlauf, Gruppe, Seite, Mindest, EK, Beliebtheit
    const P = [
      ['Kaffee', 100, '☕', ['#f3e2d3', '#b7835c'], 0, 1, 20, 25, 8], ['Cappuccino', 150, '☕', ['#fff3e6', '#e3b98f'], 0, 1, 20, 35, 6],
      ['Kakao', 120, '🍫', ['#f1d2bd', '#a86f4a'], 0, 1, 20, 30, 9], ['Tee', 80, null, '🍵', 0, 1, 15, 10, 3],
      ['Apfelschorle', 100, '🧃', ['#d8f3c4', '#8fd16a'], 1, 1, 24, 40, 7], ['Wasser', 60, '💧', ['#d3ecff', '#7fbef0'], 1, 1, 24, 20, 6],
      ['Orangensaft', 120, '🍊', ['#ffe7c2', '#f6a840'], 1, 1, 12, 50, 4],
      ['Brezel', 100, '🥨', ['#ffe0a8', '#f2b65a'], 2, 1, 20, 40, 10], ['Käsebrötchen', 180, '🥪', ['#fff1c7', '#e8c56a'], 2, 1, 15, 85, 7],
      ['Croissant', 120, '🥐', ['#ffeccc', '#eab56a'], 2, 1, 12, 50, 5], ['Laugenstange', 100, null, '🥖', 2, 1, 12, 40, 4],
      ['Apfel', 40, '🍎', ['#ffe1dc', '#f39a8b'], 3, 2, 15, 18, 4], ['Obstbecher', 150, null, '🍇', 3, 2, 8, 70, 3],
      ['Muffin', 150, '🧁', ['#ffd6e6', '#f08bb4'], 4, 2, 10, 65, 6], ['Waffel', 100, null, '🧇', 4, 2, 10, 35, 5],
      ['Schokocookie', 80, '🍪', ['#f1dcc4', '#c08a55'], 4, 2, 15, 30, 6]];
    // Fotos (hier gezeichnet) für die meisten Produkte; einige nur mit eingebautem Symbol
    const produkte = P.map((p, i) => ({ id: uuid(), name: p[0], preis_cent: p[1], ust: 0, bild: p[2] ? bild(p[2], p[3]) : null, symbol: p[2] ? null : p[3],
      gruppe: G[p[4]].id, seite: p[5], position: i + 1, aktiv: true, mindestbestand: p[6], farbe: null, ek: p[7], beliebt: p[8] }));
    const gruppeTeam = { id: 'lg-team', name: 'Willis Café – Team', mitglieder: TEAM.map((n, i) => ({ id: 'm-' + i, alias: n, position: i + 1, zugang: 'z-' + i, code: CODES[i], aktiv: true })) };
    const gruppeKlasse = { id: 'lg-9b', name: 'Klasse 9b (WPK Wirtschaft)', mitglieder: ['Ali', 'Jana', 'Tom', 'Lina'].map((n, i) => ({ id: 'm9-' + i, alias: n, position: i + 1 })) };

    // Verkäufe: Schultage der letzten 4 Wochen, zwei große Pausen, je Pause 2 Verkäufer:innen
    const jetzt = new Date(); const belege = [];
    const gewicht = produkte.reduce((s, p) => s + p.beliebt, 0);
    const ziehen = () => { let r = zufall() * gewicht; for (const p of produkte) { r -= p.beliebt; if (r <= 0) return p; } return produkte[0]; };
    let schicht = 0;
    for (let d = 28; d >= 1; d--) {
      const t = new Date(jetzt); t.setDate(t.getDate() - d);
      if (t.getDay() === 0 || t.getDay() === 6) continue;
      [[9, 35], [11, 25]].forEach(([h, m]) => {
        const wer = [schicht % 10, (schicht + 3) % 10]; schicht++;
        const n = 14 + Math.floor(zufall() * 12);
        for (let k = 0; k < n; k++) {
          const pos = []; const anzahl = 1 + (zufall() < 0.35 ? 1 : 0) + (zufall() < 0.1 ? 1 : 0);
          for (let j = 0; j < anzahl; j++) {
            const p = ziehen(); const da = pos.find((x) => x.produkt === p.id);
            if (da) da.menge++; else pos.push({ produkt: p.id, name: p.name, preis_cent: p.preis_cent, menge: 1, ust: 0 });
          }
          const zeit = new Date(t); zeit.setHours(h, m + Math.floor(zufall() * 18), Math.floor(zufall() * 60));
          const v = wer[k % 2]; const summe = pos.reduce((s, x) => s + x.menge * x.preis_cent, 0);
          const geg = zufall() < 0.5 ? summe : Math.ceil(summe / 100) * 100 + (zufall() < 0.3 ? 500 : 0);
          belege.push({ id: uuid(), art: 'verkauf', zeit: zeit.toISOString(), eingang: zeit.toISOString(), kasse: 'z-' + v, kasse_name: TEAM[v],
            summe_cent: summe, gegeben_cent: geg, positionen: pos });
          if (zufall() < 0.012) {
            const st = new Date(zeit.getTime() + 60000);
            belege.push({ id: uuid(), art: 'storno', bezug: belege[belege.length - 1].id, zeit: st.toISOString(), eingang: st.toISOString(), kasse: 'z-' + v,
              kasse_name: TEAM[v], summe_cent: -summe, positionen: pos.map((x) => Object.assign({}, x, { menge: -x.menge })) });
          }
        }
      });
    }
    // Einkäufe: Startbestand vor 4 Wochen, dann montags Nachkauf passend zum Verbrauch der Vorwoche
    const verkauftZwischen = (pid, a, b) => belege.filter((v) => v.zeit >= a && v.zeit < b)
      .reduce((s, v) => s + v.positionen.filter((x) => x.produkt === pid).reduce((t, x) => t + x.menge, 0), 0);
    const einkaeufe = [];
    const zettel = kassenzettel();
    let nr = 4180;
    const einkauf = (datum, laden, pos, art, extra) => {
      const ps = pos.filter((x) => x.menge > 0);
      const s = ps.reduce((t, x) => t + x.menge * x.preis_cent, 0) + ((extra && extra.rest) || 0);
      if (ps.length || (extra && extra.rest)) einkaeufe.push({ id: uuid(), datum: tag(datum), laden, notiz: (extra && extra.notiz) || '', bild: zettel, erstellt: new Date(datum).toISOString(),
        positionen: ps, summe_cent: s, betrag_cent: s, art: art || 'ware', rechnungsnummer: String(nr++), von_email: 's.hansen@beispiel.de' });
    };
    const start = new Date(jetzt); start.setDate(start.getDate() - 29);
    einkauf(start, 'Großmarkt (Startbestand)', produkte.map((p) => ({ produkt: p.id, name: p.name, menge: p.mindestbestand * 3, preis_cent: p.ek })));
    for (let w = 3; w >= 1; w--) {
      const mo = new Date(jetzt); mo.setDate(mo.getDate() - mo.getDay() + 1 - 7 * (w - 1)); mo.setHours(7, 30, 0, 0);
      if (mo > jetzt) continue;
      const vor = new Date(mo); vor.setDate(vor.getDate() - 7);
      const back = produkte.filter((p) => p.gruppe === G[2].id); const rest = produkte.filter((p) => p.gruppe !== G[2].id);
      const menge = (p) => Math.ceil(verkauftZwischen(p.id, vor.toISOString(), mo.toISOString()) * (p.name === 'Orangensaft' || p.name === 'Croissant' ? 0.75 : 1.05));
      einkauf(mo, 'Bäckerei Sonnenschein', back.map((p) => ({ produkt: p.id, name: p.name, menge: menge(p), preis_cent: p.ek })));
      einkauf(new Date(mo.getTime() + 3600e3), 'Großmarkt', rest.map((p) => ({ produkt: p.id, name: p.name, menge: menge(p), preis_cent: p.ek + (w === 1 && p.name === 'Kaffee' ? 2 : 0) })));
    }
    // Verbrauchsmaterial und eine Ausgabe ohne Foto/Art (zeigt „Das ist noch zu tun“)
    const vor20 = new Date(jetzt); vor20.setDate(vor20.getDate() - 20);
    einkauf(vor20, 'Drogeriemarkt', [], 'material', { rest: 1890, notiz: 'Becher, Servietten, Spülmittel' });
    const vor3 = new Date(jetzt); vor3.setDate(vor3.getDate() - 3); vor3.setHours(15, 0, 0, 0);
    einkaufs_ohne(vor3);
    function einkaufs_ohne(d) { einkaeufe.push({ id: uuid(), datum: tag(d), laden: 'Supermarkt', notiz: '', bild: null, erstellt: d.toISOString(), positionen: [],
      summe_cent: 1249, betrag_cent: 1249, art: null, rechnungsnummer: '', von_email: 't.krueger@beispiel.de' }); }
    // Tagesabschlüsse für alle Verkaufstage bis vorgestern
    const tage = [...new Set(belege.map((b) => tag(b.zeit)))].sort();
    const abschluesse = []; let bleibt = 3000;
    tage.slice(0, -2).forEach((t, i) => {
      const ein = belege.filter((b) => tag(b.zeit) === t).reduce((s, b) => s + b.summe_cent, 0);
      const diff = i % 7 === 3 ? -50 : i % 11 === 5 ? 20 : 0;
      const gez = bleibt + ein + diff; const ent = gez - 3000;
      abschluesse.push({ id: uuid(), datum: t, anfang_cent: bleibt, einnahmen_cent: ein, soll_cent: bleibt + ein, gezaehlt_cent: gez, entnommen_cent: ent,
        notiz: diff < 0 ? 'vermutlich falsches Rückgeld' : diff > 0 ? 'Trinkgeld?' : '', zaehlung: {}, von: 's.hansen@beispiel.de', erstellt: new Date(t + 'T14:00').toISOString() });
      bleibt = gez - ent;
    });
    const vorWoche = new Date(jetzt); vorWoche.setDate(vorWoche.getDate() - 6); vorWoche.setHours(14, 0, 0, 0);
    const lagerbuchungen = [
      { id: uuid(), produkt: produkte[9].id, menge: -3, grund: 'verdorben', notiz: 'vom Vortag, nicht mehr verkauft', zeit: vorWoche.toISOString() },
      { id: uuid(), produkt: produkte[13].id, menge: -2, grund: 'eigenverbrauch', notiz: 'Probe für das neue Rezept', zeit: vorWoche.toISOString() }];
    produkte.forEach((p) => { delete p.ek; delete p.beliebt; });
    return { firma: { id: 'demo-willi', name: 'Willis Café' }, lehrkraefte: LEHRKRAEFTE, gruppen: G, produkte, einkaeufe, belege, lagerbuchungen,
      lerngruppen: [gruppeTeam, gruppeKlasse], verknuepft: ['lg-team'], abschluesse,
      funktionen: window.SF_FUNKTIONEN ? window.SF_FUNKTIONEN.stufe(2) : [],
      _lk: LEHRKRAEFTE.forEach((l) => { l.funktionen = l.eigeneStufe && window.SF_FUNKTIONEN ? window.SF_FUNKTIONEN.stufe(l.eigeneStufe) : null; delete l.eigeneStufe; }), andereFirmen: [{ id: 'demo-kiosk', name: 'Pausenkiosk Oberstufe', lehrkraefte: [{ email: 'k.meyer@beispiel.de', rollen: ['finanzen'] }], gruppen: 1, belege: 0, ohne_leitung: true, funktionen: window.SF_FUNKTIONEN ? window.SF_FUNKTIONEN.stufe(1) : [] }] };
  }
  let db = lies(DB, null);
  if (!db) { db = startdaten(); schreib(DB, db); }
  const sichern = () => { schreib(DB, db); anzeigen(); };

  // ---------- Ansicht (Rolle) für die Präsentation ----------
  const ANSICHTEN = { leitung: ['lk-1', 'Leitung (alle Rechte)'], finanzen: ['lk-2', 'Finanzen'], verkauf: ['lk-3', 'Verkauf (nur Stufe 1)'],
    personal: ['lk-5', 'Personal'], admin: ['admin', 'Seiten-Admin (alle Rechte)'] };
  const ansicht = lies('sf.demo.ansicht', 'leitung');
  const ADMIN = { id: 'admin', email: 'admin@beispiel.de', anzeigename: 'Seiten-Admin', rollen: ['leitung', 'finanzen', 'verkauf', 'personal'], funktionen: null };
  const ichLk = () => ansicht === 'admin' ? ADMIN : db.lehrkraefte.find((l) => l.id === ANSICHTEN[ansicht][0]) || { id: '-', rollen: [], funktionen: null };
  const rollenIch = () => ichLk().rollen;
  const NAMEN = { leitung: 'Leitung', finanzen: 'Finanzen', verkauf: 'Verkauf', personal: 'Personal' };
  function pruefen(rollen) {
    const r = rollenIch();
    if (!r.length) throw new Error('Keine Berechtigung.');
    if (rollen && !r.includes('leitung') && !rollen.some((x) => r.includes(x))) throw new Error('Dafür fehlt dir die Rolle ' + rollen.map((x) => NAMEN[x]).join(' oder ') + '.');
  }

  // ---------- Berechnungen wie in setup.sql ----------
  function bestand(pid) {
    const lager = db.einkaeufe.some((e) => e.positionen.some((x) => x.produkt === pid)) || db.lagerbuchungen.some((l) => l.produkt === pid);
    if (!lager) return null;
    let b = 0;
    db.einkaeufe.forEach((e) => e.positionen.forEach((x) => { if (x.produkt === pid) b += x.menge; }));
    db.belege.forEach((v) => v.positionen.forEach((x) => { if (x.produkt === pid) b -= x.menge; }));
    db.lagerbuchungen.forEach((l) => { if (l.produkt === pid) b += l.menge; });
    return b;
  }
  const gruppe = (id) => db.gruppen.find((g) => g.id === id);
  const pjson = (p) => Object.assign({}, p, { farbe: (gruppe(p.gruppe) || {}).farbe || p.farbe || null, bestand: bestand(p.id) });
  // „An Kassen senden“: Kassen zeigen den zuletzt gesendeten Stand (wie sf_kassendaten_live in setup.sql)
  function kassendatenLive() {
    return JSON.parse(JSON.stringify({
      produkte: db.produkte.filter((p) => p.aktiv).sort(sortP).map((p) => { const x = pjson(p); delete x.bestand; delete x.geaendert; return x; }),
      gruppen: db.gruppen.slice().sort((a, b) => a.position - b.position) }));
  }
  function kasseStand() {
    // Versionsnummer je Demo-Datensatz eindeutig (Zeit), damit Kassen nach „Demo zurücksetzen“ neu laden
    if (!db.kasse) { db.kasse = { version: Math.floor(Date.now() / 1000), daten: kassendatenLive(), gesendet: new Date().toISOString(), von: 'B. Wilke' }; sichern(); }
    return db.kasse;
  }
  const sortP = (a, b) => a.seite - b.seite || a.position - b.position || a.name.localeCompare(b.name);
  const imZeitraum = (zeit, von, bis) => { const t = tag(zeit); return t >= von && t <= bis; };
  const verkaeufer = () => { const out = []; db.lerngruppen.filter((g) => db.verknuepft.includes(g.id)).forEach((g) => g.mitglieder.forEach((m) => { if (m.zugang) out.push(m); })); return out; };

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
  function lehrkraftSetzen(email, rollen) {
    const r = [...new Set(rollen || [])].filter((x) => NAMEN[x]);
    let l = db.lehrkraefte.find((x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!l && !r.length) return;
    if (!l) {
      if (!/@/.test(email)) throw new Error('Bitte eine E-Mail-Adresse eingeben.');
      if (db.lehrkraefte.length >= 12) throw new Error('Höchstens 12 Lehrkräfte je Firma.');
      l = { id: 'lk-' + uuid().slice(0, 6), email: String(email).trim().toLowerCase(), anzeigename: null, rollen: [] }; db.lehrkraefte.push(l);
    }
    if (!r.includes('leitung') && l.rollen.includes('leitung') && !db.lehrkraefte.some((x) => x !== l && x.rollen.includes('leitung')))
      throw new Error('Die Firma braucht mindestens eine Leitung. Gib zuerst einer anderen Lehrkraft die Rolle Leitung.');
    if (!r.length) db.lehrkraefte = db.lehrkraefte.filter((x) => x !== l); else l.rollen = r;
    sichern();
  }

  const API = {
    // ----- Kasse -----
    sf_kasse_start: () => {
      const v = verkaeufer().find((m) => m.zugang === zugang.get().id);
      if (!v || !v.aktiv) throw new Error('Dieser Code gehört zu keiner Schülerfirma oder ist gesperrt.');
      return { firma: db.firma, kasse: { id: v.zugang, name: v.alias }, funktionen: db.funktionen,
        produkte: kasseStand().daten.produkte.map((x) => Object.assign({}, x, { bestand: bestand(x.id) })),
        gruppen: kasseStand().daten.gruppen, version: kasseStand().version, stand: new Date().toISOString() };
    },
    sf_kasse_version: () => kasseStand().version,
    sf_l_kasse_status: () => {
      pruefen(); const k = kasseStand();
      return { version: k.version, gesendet: k.gesendet, von: k.von, offen: JSON.stringify(k.daten) !== JSON.stringify(kassendatenLive()) };
    },
    sf_l_kasse_senden: () => {
      pruefen(['verkauf']); const k = kasseStand();
      k.daten = kassendatenLive(); k.version += 1; k.gesendet = new Date().toISOString(); k.von = ichLk().anzeigename || ichLk().email; sichern();
      return k.version;
    },
    sf_kasse_buchen: ({ p_liste }) => {
      const ok = []; const fehler = [];
      p_liste.slice().sort((a, b) => (a.zeit < b.zeit ? -1 : 1)).forEach((b) => {
        if (db.belege.some((x) => x.id === b.id)) { ok.push(b.id); return; }
        const vid = b.verkaeufer || zugang.get().id;
        const v = verkaeufer().find((m) => m.zugang === vid);
        const kasse = v ? v.zugang : null; const kname = v ? v.alias : (b.verkaeufer_name || 'unbekannt') + ' (Gerät)';
        if (b.art === 'storno') {
          const o = db.belege.find((x) => x.id === b.bezug);
          if (!o) { fehler.push({ id: b.id, grund: 'Stornierter Beleg fehlt noch', spaeter: true }); return; }
          if (db.belege.some((x) => x.bezug === b.bezug)) { fehler.push({ id: b.id, grund: 'Schon storniert', spaeter: false }); return; }
          db.belege.push({ id: b.id, art: 'storno', bezug: b.bezug, zeit: b.zeit, eingang: new Date().toISOString(), kasse, kasse_name: kname,
            summe_cent: -o.summe_cent, positionen: o.positionen.map((x) => Object.assign({}, x, { menge: -x.menge })) });
        } else {
          const s = b.positionen.reduce((t, p) => t + p.menge * p.preis_cent, 0);
          if (s !== b.summe_cent) { fehler.push({ id: b.id, grund: 'Summe stimmt nicht', spaeter: false }); return; }
          db.belege.push({ id: b.id, art: 'verkauf', zeit: b.zeit, eingang: new Date().toISOString(), kasse, kasse_name: kname,
            summe_cent: b.summe_cent, gegeben_cent: b.gegeben_cent, positionen: b.positionen });
        }
        ok.push(b.id);
      });
      sichern(); return { ok, fehler, version: kasseStand().version };
    },
    // ----- Verwaltung -----
    sf_l_start: () => ({ darf: true, admin: ansicht === 'admin',
      firmen: rollenIch().length ? [{ id: db.firma.id, name: db.firma.name, rollen: rollenIch(), funktionen: ichLk().funktionen || db.funktionen, eigene_funktionen: !!ichLk().funktionen, alle_funktionen: ansicht === 'admin' }] : [] }),
    sf_a_lehrkraft_entfernen: ({ p_firma, p_nutzer }) => {
      if (ansicht !== 'admin') throw new Error('Nur für Seiten-Admins.');
      if (p_firma !== db.firma.id) throw new Error('In der Demo nur für Willis Café.');
      if (!db.lehrkraefte.some((l) => l.id === p_nutzer)) throw new Error('Diese Lehrkraft gehört nicht zur Firma.');
      if (db.lehrkraefte.length <= 1) throw new Error('Die letzte Lehrkraft der Firma kann nicht entfernt werden.');
      db.lehrkraefte = db.lehrkraefte.filter((l) => l.id !== p_nutzer); sichern();
    },
    sf_a_lehrkraft_funktionen: ({ p_firma, p_nutzer, p_funktionen }) => {
      if (ansicht !== 'admin') throw new Error('Nur für Seiten-Admins.');
      const l = p_firma === db.firma.id ? db.lehrkraefte.find((x) => x.id === p_nutzer) : null;
      if (!l) throw new Error('In der Demo nur für Willis Café.');
      l.funktionen = p_funktionen ? p_funktionen.slice() : null; sichern();
    },
    sf_a_funktionen: ({ p_firma, p_funktionen }) => {
      if (ansicht !== 'admin') throw new Error('Nur für Seiten-Admins.');
      if (p_firma === db.firma.id) db.funktionen = p_funktionen; else { const f = db.andereFirmen.find((x) => x.id === p_firma); if (f) f.funktionen = p_funktionen; }
      sichern();
    },
    sf_l_tagesabschluss_vorschlag: ({ p_datum }) => {
      pruefen();
      const ein = db.belege.filter((b) => tag(b.zeit) === p_datum).reduce((s, b) => s + b.summe_cent, 0);
      const vorher = db.abschluesse.filter((a) => a.datum < p_datum).sort((a, b) => (a.datum < b.datum ? 1 : -1))[0];
      const erledigt = new Set(db.abschluesse.map((a) => a.datum));
      const offen = [...new Set(db.belege.map((b) => tag(b.zeit)))].filter((t) => !erledigt.has(t) && t >= tag(Date.now() - 14 * 864e5)).sort().reverse();
      return { datum: p_datum, einnahmen_cent: ein, anfang_cent: vorher ? vorher.gezaehlt_cent - vorher.entnommen_cent : 0, offen, vorhanden: erledigt.has(p_datum) };
    },
    sf_l_tagesabschluss_speichern: ({ p_daten: d }) => {
      pruefen(['finanzen', 'verkauf']);
      if (d.gezaehlt_cent == null || d.gezaehlt_cent < 0) throw new Error('Bitte das gezählte Geld angeben.');
      const ein = db.belege.filter((b) => tag(b.zeit) === d.datum).reduce((s, b) => s + b.summe_cent, 0);
      db.abschluesse = db.abschluesse.filter((a) => a.datum !== d.datum);
      db.abschluesse.push({ id: uuid(), datum: d.datum, anfang_cent: d.anfang_cent || 0, einnahmen_cent: ein, soll_cent: (d.anfang_cent || 0) + ein, gezaehlt_cent: d.gezaehlt_cent,
        entnommen_cent: d.entnommen_cent || 0, notiz: d.notiz || '', zaehlung: d.zaehlung || {}, von: ichLk().email, erstellt: new Date().toISOString() });
      sichern();
    },
    sf_l_tagesabschluesse: ({ p_von, p_bis }) => { pruefen(); return db.abschluesse.filter((a) => a.datum >= p_von && a.datum <= p_bis).sort((a, b) => (a.datum < b.datum ? 1 : -1)); },
    sf_l_firma_umbenennen: ({ p_name }) => { pruefen(['leitung']); db.firma.name = p_name.trim(); sichern(); },
    sf_l_lehrkraefte: () => { pruefen(); return db.lehrkraefte.map((l) => ({ nutzer: l.id, email: l.email, anzeigename: l.anzeigename, rollen: l.rollen, ich: l.id === ichLk().id })); },
    sf_l_lehrkraft_setzen: ({ p_email, p_rollen }) => { pruefen(['leitung']); lehrkraftSetzen(p_email, p_rollen); },
    sf_l_produkte: () => { pruefen(); return db.produkte.slice().sort((a, b) => (b.aktiv - a.aktiv) || sortP(a, b)).map(pjson); },
    sf_l_produkt_speichern: ({ p_daten: d }) => {
      pruefen(['verkauf']);
      if (d.gruppe && !gruppe(d.gruppe)) throw new Error('Produktgruppe nicht gefunden.');
      const werte = { name: d.name.trim(), preis_cent: d.preis_cent, ust: d.ust || 0, bild: d.bild || null, symbol: d.symbol || null, gruppe: d.gruppe || null,
        mindestbestand: d.mindestbestand === '' || d.mindestbestand == null ? null : +d.mindestbestand, farbe: d.farbe || null };
      if (!d.id) {
        const p = Object.assign({ id: uuid(), seite: d.seite || 1, aktiv: true, position: Math.max(0, ...db.produkte.map((x) => x.position)) + 1 }, werte);
        db.produkte.push(p); sichern(); return p.id;
      }
      const p = db.produkte.find((x) => x.id === d.id); if (!p) throw new Error('Produkt nicht gefunden.');
      Object.assign(p, werte, { seite: d.seite || p.seite, position: d.position != null ? d.position : p.position, aktiv: d.aktiv != null ? d.aktiv : p.aktiv });
      sichern(); return p.id;
    },
    sf_l_produkte_ordnen: ({ p_liste }) => { pruefen(['verkauf']); p_liste.forEach((e) => { const p = db.produkte.find((x) => x.id === e.id); if (p) { p.seite = e.seite; p.position = e.position; } }); sichern(); },
    sf_l_produkt_entfernen: ({ p_id }) => {
      pruefen(['verkauf']);
      const benutzt = db.belege.some((v) => v.positionen.some((x) => x.produkt === p_id)) || bestand(p_id) != null;
      if (benutzt) { db.produkte.find((x) => x.id === p_id).aktiv = false; sichern(); return 'ausgeblendet'; }
      db.produkte = db.produkte.filter((x) => x.id !== p_id); sichern(); return 'geloescht';
    },
    sf_l_gruppen: () => { pruefen(); return db.gruppen.slice().sort((a, b) => a.position - b.position)
      .map((g) => Object.assign({}, g, { produkte: db.produkte.filter((p) => p.aktiv && p.gruppe === g.id).length })); },
    sf_l_gruppe_speichern: ({ p_daten: d }) => {
      pruefen(['verkauf']);
      if (!d.name || !d.name.trim()) throw new Error('Bitte einen Namen eingeben.');
      if (!d.id) { const g = { id: uuid(), name: d.name.trim(), farbe: d.farbe || '#e0a030', position: Math.max(0, ...db.gruppen.map((x) => x.position)) + 1 }; db.gruppen.push(g); sichern(); return g.id; }
      const g = gruppe(d.id); g.name = d.name.trim(); g.farbe = d.farbe || g.farbe; sichern(); return g.id;
    },
    sf_l_gruppen_ordnen: ({ p_liste }) => { pruefen(['verkauf']); p_liste.forEach((id, i) => { const g = gruppe(id); if (g) g.position = i + 1; }); sichern(); },
    sf_l_gruppe_loeschen: ({ p_id }) => { pruefen(['verkauf']); db.gruppen = db.gruppen.filter((g) => g.id !== p_id); db.produkte.forEach((p) => { if (p.gruppe === p_id) p.gruppe = null; }); sichern(); },
    sf_l_gruppe_zuordnen: ({ p_gruppe, p_produkte }) => { pruefen(['verkauf']); db.produkte.forEach((p) => { if (p_produkte.includes(p.id)) p.gruppe = p_gruppe; }); sichern(); },
    sf_l_lager: ({ p_tage }) => { pruefen(); return lagerListe(p_tage || 14); },
    sf_l_einkauf_speichern: ({ p_daten: d }) => {
      pruefen(['finanzen', 'verkauf']);
      const pos = (d.positionen || []).map((x) => { const p = db.produkte.find((y) => y.id === x.produkt); if (!p) throw new Error('Produkt nicht gefunden.'); return { produkt: p.id, name: p.name, menge: x.menge, preis_cent: x.preis_cent }; });
      const ps = pos.reduce((s, x) => s + x.menge * x.preis_cent, 0);
      const betrag = d.betrag_cent != null && d.betrag_cent !== '' ? +d.betrag_cent : ps;
      if (!(betrag > 0)) throw new Error('Bitte den Betrag des Einkaufs angeben.');
      const e = { id: uuid(), datum: d.datum || tag(Date.now()), laden: d.laden || '', notiz: d.notiz || '', bild: d.bild || null, erstellt: new Date().toISOString(), positionen: pos,
        summe_cent: betrag, betrag_cent: betrag, art: d.art || null, rechnungsnummer: d.rechnungsnummer || '', von_email: ichLk().email };
      db.einkaeufe.push(e); sichern(); return e.id;
    },
    sf_l_einkaeufe: ({ p_von, p_bis }) => { pruefen(); return db.einkaeufe.filter((e) => e.datum >= p_von && e.datum <= p_bis)
      .sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : (a.erstellt < b.erstellt ? 1 : -1))).map((e) => Object.assign({}, e, { bild: undefined, hat_bild: !!e.bild })); },
    sf_l_einkauf_bild: ({ p_id }) => { pruefen(); return (db.einkaeufe.find((e) => e.id === p_id) || {}).bild || null; },
    sf_l_einkauf_loeschen: ({ p_id }) => { pruefen(['finanzen']); db.einkaeufe = db.einkaeufe.filter((e) => e.id !== p_id); sichern(); },
    sf_l_lager_buchen: ({ p_liste }) => {
      pruefen(['verkauf']);
      let n = 0;
      p_liste.forEach((e) => {
        const diff = 'gezaehlt' in e ? e.gezaehlt - (bestand(e.produkt) || 0) : e.menge;
        if (!diff) return;
        db.lagerbuchungen.push({ id: uuid(), produkt: e.produkt, menge: diff, grund: e.grund || ('gezaehlt' in e ? 'inventur' : 'sonstiges'), notiz: e.notiz || '', zeit: new Date().toISOString() });
        n++;
      });
      sichern(); return n;
    },
    sf_l_lagerbuchungen: ({ p_von, p_bis }) => { pruefen(); return db.lagerbuchungen.filter((l) => imZeitraum(l.zeit, p_von, p_bis))
      .map((l) => ({ zeit: l.zeit, produkt: (db.produkte.find((p) => p.id === l.produkt) || {}).name, menge: l.menge, grund: l.grund, notiz: l.notiz })).reverse(); },
    sf_l_team: () => {
      pruefen();
      const heute = tag(Date.now()); const grenze = Date.now() - 30 * 864e5;
      return { gruppen: db.lerngruppen.filter((g) => db.verknuepft.includes(g.id)).map((g) => ({ id: g.id, name: g.name, zugriff: true,
        mitglieder: g.mitglieder.map((m) => {
          const meine = db.belege.filter((v) => m.zugang && v.kasse === m.zugang);
          return { mitglied: m.id, name: m.alias, code: !!m.zugang, aktiv: !!m.aktiv,
            letzter_verkauf: meine.map((v) => v.zeit).sort().pop() || null,
            heute_cent: meine.filter((v) => tag(v.zeit) === heute).reduce((s, v) => s + v.summe_cent, 0),
            verkaeufe_30: meine.filter((v) => v.art === 'verkauf' && new Date(v.zeit).getTime() > grenze).length };
        }) })) };
    },
    sf_l_team_gruppe: ({ p_gruppe, p_an }) => {
      pruefen(['personal']);
      if (p_an) { if (!db.verknuepft.includes(p_gruppe)) db.verknuepft.push(p_gruppe); }
      else db.verknuepft = db.verknuepft.filter((x) => x !== p_gruppe);
      sichern();
    },
    sf_l_auswertung: ({ p_von, p_bis }) => {
      pruefen();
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
        je_kasse: Object.values(jk).sort((a, b) => b.umsatz_cent - a.umsatz_cent) };
    },
    sf_l_buchungen: ({ p_von, p_bis }) => {
      pruefen();
      const r = [];
      db.belege.filter((b) => imZeitraum(b.zeit, p_von, p_bis)).forEach((b) => b.positionen.forEach((x, i) => r.push({ beleg: b.id, zeit: b.zeit, eingang: b.eingang,
        kasse: b.kasse_name, art: b.art, bezug: b.bezug || null, nr: i + 1, name: x.name, menge: x.menge, preis_cent: x.preis_cent, ust: x.ust || 0, betrag_cent: x.menge * x.preis_cent })));
      return r;
    },
    // ----- Seiten-Admin -----
    sf_a_firmen: () => {
      if (ansicht !== 'admin') throw new Error('Nur für Seiten-Admins.');
      return [{ id: db.firma.id, name: db.firma.name, funktionen: db.funktionen, lehrkraefte: db.lehrkraefte.map((l) => ({ nutzer: l.id, email: l.email, anzeigename: l.anzeigename, rollen: l.rollen, funktionen: l.funktionen || null })), gruppen: db.verknuepft.length,
        belege: db.belege.length, ohne_leitung: !db.lehrkraefte.some((l) => l.rollen.includes('leitung')) }].concat(db.andereFirmen);
    },
    sf_a_firma_export: ({ p_firma }) => {
      if (ansicht !== 'admin') throw new Error('Nur für Seiten-Admins.');
      if (p_firma !== db.firma.id) return { firma: db.andereFirmen.find((f) => f.id === p_firma) || null, verkaeufe: [], einkaeufe: [], tagesabschluesse: [], produkte: [], lagerbuchungen: [] };
      return JSON.parse(JSON.stringify({ export: new Date().toISOString(), firma: db.firma, lehrkraefte: db.lehrkraefte.map((l) => ({ email: l.email, rollen: l.rollen })),
        gruppen: db.gruppen, produkte: db.produkte, verkaeufe: db.belege, einkaeufe: db.einkaeufe, lagerbuchungen: db.lagerbuchungen, tagesabschluesse: db.abschluesse }));
    },
    sf_a_firma_loeschen: ({ p_firma, p_name }) => {
      if (ansicht !== 'admin') throw new Error('Nur für Seiten-Admins.');
      const f = p_firma === db.firma.id ? db.firma : db.andereFirmen.find((x) => x.id === p_firma);
      if (!f) throw new Error('Firma nicht gefunden.');
      if ((p_name || '').trim() !== f.name) throw new Error('Der Name stimmt nicht – zur Sicherheit genau „' + f.name + '“ eintippen.');
      if (f === db.firma) throw new Error('Willis Café ist die Demo-Firma und bleibt stehen – in der Demo lassen sich nur neu angelegte Firmen löschen.');
      db.andereFirmen = db.andereFirmen.filter((x) => x !== f); sichern();
    },
    sf_a_firma_anlegen: ({ p_name, p_leitung }) => {
      if (ansicht !== 'admin') throw new Error('Nur für Seiten-Admins.');
      db.andereFirmen.push({ id: uuid(), name: p_name.trim(), lehrkraefte: [{ email: p_leitung.trim().toLowerCase(), rollen: ['leitung'] }], gruppen: 0, belege: 0, funktionen: window.SF_FUNKTIONEN.stufe(1) });
      sichern();
    },
    sf_a_lehrkraft: ({ p_firma, p_email, p_rollen }) => {
      if (ansicht !== 'admin') throw new Error('Nur für Seiten-Admins.');
      if (p_firma === db.firma.id) return lehrkraftSetzen(p_email, p_rollen);
      const f = db.andereFirmen.find((x) => x.id === p_firma); if (!f) throw new Error('Firma nicht gefunden.');
      f.lehrkraefte = f.lehrkraefte.filter((l) => l.email !== p_email.trim().toLowerCase());
      if ((p_rollen || []).length) f.lehrkraefte.push({ email: p_email.trim().toLowerCase(), rollen: p_rollen });
      sichern();
    }
  };

  // ---------- Netz ----------
  let netz = lies('sf.demo.netz', true);
  const anfrage = (fn, args) => new Promise((ja, nein) => setTimeout(() => {
    if (!netz) return nein(new TypeError('Failed to fetch'));
    if (!API[fn]) return nein(new Error('Demo kennt ' + fn + ' nicht.'));
    // Kasse und Verwaltung sind getrennte Seiten (evtl. in zwei Tabs): immer den neuesten Stand lesen
    db = lies(DB, null) || db;
    try { ja(JSON.parse(JSON.stringify(API[fn](args || {}) ?? null))); } catch (e) { nein(e); }
  }, 120));

  const SITZUNG = 'lehrkram.zugang.schuelerfirma';
  const zugang = {
    get: () => lies(SITZUNG, null),
    set: (v) => (v == null ? ls.removeItem(SITZUNG) : schreib(SITZUNG, v)),
    rpc: (fn, args) => anfrage(fn, args)
  };
  const lehrkraft = { get: () => ({ id: ichLk().id, email: ichLk().email }), rpc: (fn, args) => anfrage(fn, args) };

  // ---------- Demo-Kopfzeile ----------
  const euro = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
  function anzeigen() {
    const heute = tag(Date.now());
    const e = document.getElementById('demoServer');
    if (e) { const h = db.belege.filter((b) => tag(b.zeit) === heute); e.textContent = h.filter((b) => b.art === 'verkauf').length + ' Verkäufe heute · ' + euro(h.reduce((t, b) => t + b.summe_cent, 0)); }
    const w = document.getElementById('demoWlan');
    if (w) { w.textContent = netz ? 'WLAN an' : 'WLAN aus'; w.setAttribute('aria-pressed', String(!netz)); w.classList.toggle('aus', !netz); }
  }
  function codesZeigen() {
    const karte = document.querySelector('#anmeldung .karte');
    if (!karte || document.getElementById('demoCodes')) return;
    const d = document.createElement('div'); d.id = 'demoCodes'; d.className = 'demo-codes';
    const p = document.createElement('p'); p.innerHTML = '<b>Demo:</b> Name antippen, um sich mit dem Code dieser Person anzumelden.'; d.append(p);
    verkaeufer().forEach((m) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'knopf klein'; b.textContent = m.alias;
      b.title = 'Code ' + m.code;
      b.onclick = () => { const f = document.getElementById('codeFeld'); f.value = m.code; document.getElementById('codeForm').requestSubmit(); };
      d.append(b);
    });
    karte.append(d);
  }
  window.Lehrkram = {
    CONFIG: {},
    zugang: () => zugang,
    lehrkraft,
    async mitCode(tool, code) {
      if (!netz) throw new TypeError('Failed to fetch');
      const c = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
      const m = verkaeufer().find((x) => x.code === c);
      if (!m) throw new Error('Unbekannter Code. (Demo: Namen unten antippen.)');
      if (!m.aktiv) throw new Error('Dieser Code ist gesperrt.');
      zugang.set({ id: m.zugang, code: c, token: 'demo' }); return zugang.get();
    },
    codeAbmelden: () => zugang.set(null),
    lerngruppen: async () => db.lerngruppen.map((g) => ({ id: g.id, name: g.name, bereich: 'schule', mitglieder: g.mitglieder })),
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
        setTimeout(codesZeigen, 0);
      } else {
        const lab = document.createElement('label'); lab.className = 'demo-ansicht'; lab.textContent = 'Ansicht ';
        const sel = document.createElement('select'); sel.setAttribute('aria-label', 'Ansicht als Rolle');
        Object.keys(ANSICHTEN).forEach((k) => { const o = document.createElement('option'); o.value = k; o.textContent = ANSICHTEN[k][1]; o.selected = k === ansicht; sel.append(o); });
        sel.onchange = () => { schreib('sf.demo.ansicht', sel.value); location.reload(); };
        lab.append(sel); ziel.append(lab);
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
