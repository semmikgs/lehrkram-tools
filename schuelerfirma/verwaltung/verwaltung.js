/* Schülerfirma – Verwaltung für Lehrkräfte (nur KGS-Konten)
 * Reiter: Produkte (mit Produktgruppen), Lager, Einkauf, Auswertung, Team, Einstellungen.
 * Rollen: leitung (alles), finanzen, verkauf, personal – Bedienelemente mit data-rolle; der Server prüft zusätzlich. */
(function () {
  'use strict';
  const TOOL = 'schuelerfirma';
  const $ = (id) => document.getElementById(id);
  const L = Lehrkram.lehrkraft;
  const rpc = (fn, args) => L.rpc(fn, args || {}, 'public');
  const euro = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const datumDe = (s) => new Date(s + 'T12:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const STANDARDFARBE = '#e0a030';
  const FARBEN = ['#e0a030', '#d84315', '#c62828', '#ad1457', '#6a1b9a', '#3949ab', '#1565c0', '#00838f', '#2e7d32', '#558b2f', '#6d4c41', '#546e7a'];
  const GRUENDE = { inventur: 'Inventur', verdorben: 'verdorben', eigenverbrauch: 'Eigenverbrauch', sonstiges: 'sonstiges' };
  const ROLLEN = [['leitung', 'Leitung'], ['finanzen', 'Finanzen'], ['verkauf', 'Verkauf'], ['personal', 'Personal']];
  const darf = (...r) => !!firma && (firma.rollen.includes('leitung') || r.some((x) => firma.rollen.includes(x)));
  const rolle = (e, r) => { e.dataset.rolle = r; return e; };
  // Freischaltungen (Seiten-Admin): hat('lager') usw.; Elemente mit data-funktion="a b" sind sichtbar, wenn eine davon an ist
  const hat = (f) => !!firma && (firma.alle_funktionen || (firma.funktionen || []).includes(f));
  function sichtbarkeit(wurzel) {
    (wurzel || document).querySelectorAll('[data-funktion]').forEach((e) => e.classList.toggle('aus-fn', !e.dataset.funktion.split(' ').some(hat)));
  }
  let aktuellerReiter = 'start';
  let mTimer;
  function melden(text) {
    let m = document.getElementById('meldung');
    if (!m) { m = el('div', 'meldung'); m.id = 'meldung'; m.setAttribute('role', 'status'); document.body.append(m); }
    m.textContent = text; m.classList.add('an'); clearTimeout(mTimer); mTimer = setTimeout(() => m.classList.remove('an'), 2600);
  }

  let start = null;        // { darf, firmen }
  let firma = null;        // gewählte Firma
  let produkte = [];
  let gruppen = [];
  let lager = null;        // Ergebnis von sf_l_lager
  let bearbeitet = null;   // Produkt im Dialog
  let bildNeu;             // undefined = unverändert, '' = entfernen, sonst Daten-URL
  let symbolNeu = '';      // '' = automatisch passend zum Namen

  Lehrkram.layout.anwenden(TOOL);
  Lehrkram.kopf($('kopf'), { tool: TOOL, titel: 'Schülerfirma', untertitel: 'Verwaltung', welt: 'schule' });

  // ---------- kleine Helfer ----------
  function fragen(text) {
    return new Promise((ja) => {
      $('frageText').textContent = text;
      $('frageJa').onclick = () => { $('frageDialog').close(); ja(true); };
      $('frageNein').onclick = () => { $('frageDialog').close(); ja(false); };
      $('frageDialog').showModal();
    });
  }
  function centAus(text) {
    const t = String(text).replace(/\s|€/g, '').replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    return Math.round(parseFloat(t) * 100);
  }
  const centText = (c) => (c / 100).toFixed(2).replace('.', ',');
  // Bild verkleinern und als JPEG liefern (kein SVG)
  function bildLesen(datei, max, qualitaet) {
    return new Promise((ja, nein) => {
      const img = new Image(); const url = URL.createObjectURL(datei);
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * s), h = Math.round(img.height * s);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url); ja(c.toDataURL('image/jpeg', qualitaet));
      };
      img.onerror = () => { URL.revokeObjectURL(url); nein(new Error('Dieses Bild kann der Browser nicht lesen (PNG, JPEG oder WebP verwenden).')); };
      img.src = url;
    });
  }
  // Kachel wie an der Kasse: immer ein Bild (Foto oder Symbol), Schrift im unteren Viertel
  function kachel(p) {
    const k = el('div', 'kachel mit-bild' + (p.bild ? '' : ' mit-symbol'));
    k.style.setProperty('--kachel', p.farbe || STANDARDFARBE);
    if (p.bild) { const i = el('img'); i.alt = ''; i.src = p.bild; k.append(i); }
    else { const sy = el('span', 'symbol', SfSymbole.symbol(p)); sy.setAttribute('aria-hidden', 'true'); k.append(sy); }
    const t = el('span', 'text');
    t.append(el('span', 'name', p.name || 'Neues Produkt'), el('span', 'preis', euro(p.preis_cent || 0)));
    k.append(t);
    return k;
  }
  const gruppeVon = (id) => gruppen.find((g) => g.id === id);

  function hinweis(teile) {
    $('firma').hidden = true;
    const h = $('hinweis'); h.hidden = false; h.textContent = '';
    teile.forEach((x) => h.append(x));
  }

  async function laden(waehlen) {
    if (!L.get()) {
      const a = el('a', 'knopf haupt', 'Anmelden'); a.href = '../';                 // Startseite der Schülerfirma mit Anmeldung
      hinweis([el('h1', '', 'Schülerfirma – Verwaltung'), el('p', '', 'Bitte mit deinem lehrkram-Konto (@kgsschwarmstedt.de) anmelden.'), a]);
      return;
    }
    try { start = await rpc('sf_l_start'); }
    catch (e) { hinweis([el('h1', '', 'Fehler'), el('p', 'fehler', e.message)]); return; }
    if (!start.darf) {
      hinweis([el('h1', '', 'Nur für die KGS Schwarmstedt'),
               el('p', '', 'Die Schülerfirma steht nur freigeschalteten Konten mit einer Adresse @kgsschwarmstedt.de zur Verfügung.')]);
      return;
    }
    $('admin').hidden = !start.admin;
    if (start.admin) adminLaden();
    SfHilfe.knoepfeSetzen();
    if (!start.firmen.length) {
      if (start.admin) { $('hinweis').hidden = true; $('firma').hidden = true; return; }
      hinweis([el('h1', '', 'Noch keiner Schülerfirma zugeordnet'),
               el('p', '', 'Die Leitung deiner Schülerfirma (oder der Seiten-Admin) ordnet dich unter „Einstellungen › Lehrkräfte und Rollen“ zu. Danach findest du hier Produkte, Lager, Einkauf, Auswertung und Team.')]);
      return;
    }
    $('hinweis').hidden = true;
    let gemerkt = waehlen;
    try { gemerkt = gemerkt || localStorage.getItem('sf.firma'); } catch (e) { /* privat */ }
    firma = start.firmen.find((f) => f.id === gemerkt) || start.firmen[0];
    try { localStorage.setItem('sf.firma', firma.id); } catch (e) { /* privat */ }
    const w = $('firmaWahl'); w.textContent = '';
    start.firmen.forEach((f) => { const o = el('option', '', f.name); o.value = f.id; o.selected = f.id === firma.id; w.append(o); });
    w.hidden = start.firmen.length < 2;
    $('firma').hidden = false;
    $('firmaTitel').textContent = firma.name;
    $('firmaName').value = firma.name;
    ROLLEN.forEach(([r]) => document.body.classList.toggle('r-' + r, firma.rollen.includes(r)));
    sichtbarkeit();
    SfHilfe.knoepfeSetzen();
    const rb = $('meineRollen'); rb.textContent = '';
    ROLLEN.filter(([r]) => firma.rollen.includes(r)).forEach(([, n]) => rb.append(el('span', 'rolle', n)));
    produkte = []; gruppen = []; lager = null;
    reiterZeigen(location.hash.slice(1) || 'start');
  }
  $('firmaWahl').onchange = () => laden($('firmaWahl').value);

  // ---------- Seiten-Admin ----------
  async function adminLaden() {
    const box = $('adminListe'); box.textContent = 'Lade …';
    let liste;
    try { liste = await rpc('sf_a_firmen'); } catch (e) { box.textContent = e.message; return; }
    box.textContent = '';
    if (!liste.length) box.append(el('p', 'leise', 'Noch keine Schülerfirma.'));
    nutzerZeichnen(liste);
    liste.forEach((f) => {
      const d = el('div', 'afirma');
      d.append(el('b', '', f.name), el('span', 'leise', ' · ' + f.belege + ' Belege · ' + f.gruppen + ' Team-Gruppe(n)'));
      if (f.ohne_leitung) d.append(el('p', 'leise', 'Keine Lehrkraft mit Rolle Leitung – die Leitung liegt beim Seiten-Admin.'));
      const ul = el('ul');
      f.lehrkraefte.forEach((l) => ul.append(el('li', '', l.email + ' – ' + (l.rollen.map((r) => (ROLLEN.find((x) => x[0] === r) || [r, r])[1]).join(', ') || 'keine Rolle'))));
      d.append(ul);
      const form = el('form', 'reihe');
      const mail = el('input'); mail.type = 'email'; mail.required = true; mail.placeholder = 'E-Mail der Lehrkraft'; mail.setAttribute('aria-label', 'E-Mail der Lehrkraft');
      const wahl = el('div', 'rollenwahl');
      ROLLEN.forEach(([r, n]) => { const lab = el('label'); const c = el('input'); c.type = 'checkbox'; c.value = r; lab.append(c, document.createTextNode(n)); wahl.append(lab); });
      const knopf = el('button', 'knopf klein', 'Zuordnen / Rollen setzen'); knopf.type = 'submit';
      const f2 = el('p', 'fehler');
      form.append(mail, wahl, knopf);
      form.onsubmit = async (e) => {
        e.preventDefault(); f2.textContent = '';
        try {
          await rpc('sf_a_lehrkraft', { p_firma: f.id, p_email: mail.value, p_rollen: [...wahl.querySelectorAll('input:checked')].map((c) => c.value) });
          laden(firma && firma.id);
        } catch (err) { f2.textContent = err.message; }
      };
      const fk = el('button', 'knopf', 'Funktionen freischalten (' + (f.funktionen || []).length + ' an)'); fk.type = 'button'; fk.onclick = () => funktionenOeffnen(f);
      const lz = el('button', 'knopf klein gefahr', 'Firma löschen …'); lz.type = 'button'; lz.onclick = () => loeschenOeffnen(f);
      d.append(form, el('p', 'leise', 'Ohne Häkchen = aus der Firma entfernen.'), f2, fk, lz);
      box.append(d);
    });
  }
  // ---------- Seiten-Admin: Firma löschen (vorher sichern) ----------
  let lzFirma = null; let lzDaten = null;
  function loeschenOeffnen(f) {
    lzFirma = f; lzDaten = null;
    $('lzTitel').textContent = '„' + f.name + '“ löschen';
    $('lzName').textContent = f.name; $('lzEingabe').value = ''; $('lzFehler').textContent = ''; $('lzGesichert').textContent = '';
    $('lzLoeschen').disabled = true;
    $('loeschDialog').showModal();
  }
  async function lzExport() {
    if (!lzDaten) lzDaten = await rpc('sf_a_firma_export', { p_firma: lzFirma.id });
    return lzDaten;
  }
  const lzDatei = (endung) => 'schuelerfirma-' + lzFirma.name.toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-') + '-' + new Date().toISOString().slice(0, 10) + '.' + endung;
  $('lzEingabe').oninput = () => { $('lzLoeschen').disabled = $('lzEingabe').value.trim() !== lzFirma.name; };
  $('lzAbbrechen').onclick = () => $('loeschDialog').close();
  $('lzJson').onclick = async () => {
    try {
      const d = await lzExport();
      const blob = new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = lzDatei('json');
      document.body.append(a); a.click(); a.remove();
      $('lzGesichert').textContent = '✓ Komplette Sicherung heruntergeladen.';
    } catch (e) { $('lzFehler').textContent = e.message; }
  };
  // Buchungsliste: jede Geldbewegung eine Zeile (Verkauf/Storno je Position, Einkauf, Tagesabschluss)
  $('lzCsv').onclick = async () => {
    try {
      const d = await lzExport(); const z = [];
      const c = (x) => x == null ? '' : (x / 100).toFixed(2).replace('.', ',');
      d.verkaeufe.forEach((v) => (v.positionen.length ? v.positionen : [{}]).forEach((p) =>
        z.push([String(v.zeit).slice(0, 10), String(v.zeit).slice(11, 19), v.art === 'storno' ? 'Storno' : 'Verkauf', p.name || '', p.menge || '',
                c(p.preis_cent), c(p.preis_cent != null ? p.preis_cent * p.menge : v.summe_cent)  /* Storno: Menge ist negativ */,
                v.verkaeufer_name || v.kasse_name || '', v.id])));
      d.einkaeufe.forEach((e) => z.push([e.datum, '', 'Einkauf' + (e.art ? ' (' + e.art + ')' : ''), [e.laden, e.rechnungsnummer, e.notiz].filter(Boolean).join(' · '), '',
                                          '', c(-(e.betrag_cent != null ? e.betrag_cent : e.summe_cent)), '', e.id]));
      d.tagesabschluesse.forEach((t) => z.push([t.datum, '', 'Tagesabschluss', 'Soll ' + c(t.soll_cent) + ' · gezählt ' + c(t.gezaehlt_cent) +
                                          ' · Differenz ' + c(t.gezaehlt_cent - t.soll_cent) + ' · entnommen ' + c(t.entnommen_cent) + (t.notiz ? ' · ' + t.notiz : ''), '', '', '', '', t.id]));
      z.sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
      csvLaden(lzDatei('csv'), ['Datum', 'Uhrzeit', 'Art', 'Beschreibung', 'Menge', 'Einzelpreis €', 'Betrag €', 'Person', 'Beleg-ID'], z);
      $('lzGesichert').textContent = '✓ Buchungsliste heruntergeladen.';
    } catch (e) { $('lzFehler').textContent = e.message; }
  };
  $('lzLoeschen').onclick = async () => {
    $('lzLoeschen').disabled = true; $('lzFehler').textContent = '';
    try {
      await rpc('sf_a_firma_loeschen', { p_firma: lzFirma.id, p_name: $('lzEingabe').value.trim() });
      $('loeschDialog').close(); melden('„' + lzFirma.name + '“ wurde gelöscht.');
      const war = firma && firma.id === lzFirma.id;
      adminLaden(); if (war) laden(); else laden(firma && firma.id);
    } catch (e) { $('lzFehler').textContent = e.message; $('lzLoeschen').disabled = false; }
  };

  // ---------- Seiten-Admin: Funktionen freischalten ----------
  let fnFirma = null; let fnListe = []; let fnNutzer = null; let fnVorgabe = false;
  // f = Firma; l = Lehrkraft (optional: dann eigene Freischaltungen dieser Lehrkraft)
  function funktionenOeffnen(f, l) {
    fnFirma = f; fnNutzer = l || null;
    fnVorgabe = !!l && !l.funktionen;
    fnListe = ((l && l.funktionen) || f.funktionen || []).slice();
    $('fnTitel').textContent = l ? 'Funktionen für ' + (l.anzeigename || l.email) + ' (' + f.name + ')' : 'Funktionen für „' + f.name + '“ (Vorgabe für alle)';
    $('fnVorgabeZeile').hidden = !l; $('fnVorgabe').checked = fnVorgabe;
    $('fnMeldung').hidden = true; $('fnFehler').textContent = '';
    funktionenZeichnen();
    $('funktionenDialog').showModal();
  }
  $('fnVorgabe').onchange = () => { fnVorgabe = $('fnVorgabe').checked; if (fnVorgabe) fnListe = (fnFirma.funktionen || []).slice(); funktionenZeichnen(); };
  function fnMelden(t) { $('fnMeldung').textContent = t; $('fnMeldung').hidden = !t; }
  function funktionenZeichnen() {
    const box = $('fnListe'); box.textContent = '';
    const K = SF_FUNKTIONEN;
    Object.keys(K.STUFEN).forEach((s) => {
      const teil = el('fieldset', 'fnstufe'); teil.append(el('legend', '', K.STUFEN[s]));
      K.liste.filter((f) => String(f.stufe) === s).forEach((f) => {
        const lab = el('label', 'fn' + (f.geplant ? ' geplant' : ''));
        const c = el('input'); c.type = 'checkbox'; c.checked = fnListe.includes(f.id); c.disabled = !!f.geplant || fnVorgabe;
        c.onchange = () => {
          const r = c.checked ? K.einschalten(fnListe, f.id) : K.ausschalten(fnListe, f.id);
          fnListe = r.liste; fnMelden(r.meldung); funktionenZeichnen();
        };
        const t = el('span', 'fntext'); t.append(el('b', '', f.name), el('span', 'leise', f.text));
        if (f.braucht.length) t.append(el('span', 'braucht', 'braucht: ' + f.braucht.map(K.name).join(', ')));
        lab.append(c, t); teil.append(lab);
      });
      box.append(teil);
    });
  }
  document.querySelectorAll('#funktionenDialog [data-stufe]').forEach((b) => {
    b.onclick = () => { fnVorgabe = false; $('fnVorgabe').checked = false; fnListe = SF_FUNKTIONEN.stufe(+b.dataset.stufe); fnMelden('Vorgabe ' + b.textContent + ' gewählt – einzelne Häkchen kannst du danach noch ändern.'); funktionenZeichnen(); };
  });
  $('fnAbbrechen').onclick = () => $('funktionenDialog').close();
  $('fnSpeichern').onclick = async () => {
    try {
      if (fnNutzer) await rpc('sf_a_lehrkraft_funktionen', { p_firma: fnFirma.id, p_nutzer: fnNutzer.nutzer, p_funktionen: fnVorgabe ? null : fnListe });
      else await rpc('sf_a_funktionen', { p_firma: fnFirma.id, p_funktionen: fnListe });
      $('funktionenDialog').close(); laden(firma && firma.id);
    } catch (e) { $('fnFehler').textContent = e.message; }
  };
  function nutzerZeichnen(firmen) {
    const box = $('adminNutzer'); box.textContent = '';
    const t = el('table', 'tabelle'); const k = t.createTHead().insertRow();
    ['Lehrkraft', 'Firma', 'Rollen', 'Freischaltungen', ''].forEach((x) => k.append(el('th', '', x)));
    k.lastChild.dataset.nichtSortieren = '';
    const tb = t.createTBody();
    firmen.forEach((f) => (f.lehrkraefte || []).forEach((l) => {
      const r = tb.insertRow();
      r.insertCell().textContent = (l.anzeigename ? l.anzeigename + ' · ' : '') + l.email;
      r.insertCell().textContent = f.name;
      r.insertCell().textContent = l.rollen.map((x) => (ROLLEN.find((y) => y[0] === x) || [x, x])[1]).join(', ') || '–';
      const c = r.insertCell();
      if (l.funktionen) { c.append(el('span', 'marke', 'eigene: ' + l.funktionen.length + ' an')); c.dataset.wert = l.funktionen.length; }
      else { c.append(el('span', 'leise', 'Vorgabe der Firma (' + (f.funktionen || []).length + ')')); c.dataset.wert = -1; }
      const b = el('button', 'knopf klein', 'Funktionen'); b.type = 'button'; b.onclick = () => funktionenOeffnen(f, l);
      const x = el('button', 'knopf klein gefahr', 'Entfernen'); x.type = 'button';
      if (f.lehrkraefte.length <= 1) { x.disabled = true; x.title = 'Die letzte Lehrkraft der Firma bleibt.'; }
      x.onclick = async () => {
        if (!await fragen((l.anzeigename || l.email) + ' aus „' + f.name + '“ entfernen? Rollen, die dann niemand mehr hat, übernimmst du als Admin.')) return;
        try { await rpc('sf_a_lehrkraft_entfernen', { p_firma: f.id, p_nutzer: l.nutzer }); melden('Entfernt.'); adminLaden(); laden(firma && firma.id); }
        catch (e) { melden(e.message, true); }
      };
      const zelle = r.insertCell(); zelle.className = 'knoepfe'; zelle.append(b, x);
    }));
    if (!tb.rows.length) { const c = tb.insertRow().insertCell(); c.colSpan = 5; c.className = 'leise'; c.textContent = 'Noch keine Lehrkräfte.'; }
    else SfTabelle.sortierbar(t, { spalte: 1, richtung: 'auf' });
    box.append(t);
  }
  $('adminNeu').onsubmit = async (e) => {
    e.preventDefault(); $('adminFehler').textContent = '';
    try {
      await rpc('sf_a_firma_anlegen', { p_name: $('adminName').value, p_leitung: $('adminLeitung').value });
      $('adminName').value = ''; $('adminLeitung').value = '';
      laden();
    } catch (err) { $('adminFehler').textContent = err.message; }
  };

  // ---------- Reiter ----------
  const REITER = { start: startLaden, produkte: produkteLaden, lager: lagerLaden, einkauf: einkaufReiter, geld: geldLaden, auswertung: auswerten, team: teamLaden, einstellungen: lehrkraefteLaden };
  function reiterZeigen(name) {
    const knopf = document.querySelector('.reiter [data-reiter="' + name + '"]');
    if (!REITER[name] || !knopf || knopf.classList.contains('aus-fn')) name = 'start';
    aktuellerReiter = name;
    document.querySelectorAll('.reiter button').forEach((b) => b.setAttribute('aria-selected', b.dataset.reiter === name));
    document.querySelectorAll('[data-teil]').forEach((s) => { s.hidden = s.dataset.teil !== name; });
    history.replaceState(null, '', '#' + name);
    REITER[name]();
  }
  document.querySelectorAll('.reiter button').forEach((b) => { b.onclick = () => reiterZeigen(b.dataset.reiter); });

  // =====================================================================
  // Produkte und Produktgruppen
  // =====================================================================
  async function produkteLaden() {
    try {
      [produkte, gruppen] = await Promise.all([rpc('sf_l_produkte', { p_firma: firma.id }), rpc('sf_l_gruppen', { p_firma: firma.id })]);
    } catch (e) { $('produktSeiten').textContent = e.message; return; }
    gruppenZeichnen();
    produkteZeichnen();
    kasseStatusLaden();
  }

  // ---------- Änderungen an die Kassen senden ----------
  async function kasseStatusLaden() {
    let st;
    try { st = await rpc('sf_l_kasse_status', { p_firma: firma.id }); } catch (e) { $('kasseStatusText').textContent = e.message; return; }
    const wann = st.gesendet ? new Date(st.gesendet).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : '';
    $('kasseStatus').classList.toggle('offen', !!st.offen);
    $('kasseStatusText').textContent = st.offen
      ? 'Es gibt Änderungen, die die Kassen noch nicht haben.'
      : 'Die Kassen haben den aktuellen Stand' + (wann ? ' (gesendet ' + wann + (st.von ? ' von ' + st.von : '') + ')' : '') + '.';
    $('kasseSenden').disabled = !st.offen;
    return st;
  }
  $('kasseSenden').onclick = async () => {
    $('kasseSenden').disabled = true;
    try { await rpc('sf_l_kasse_senden', { p_firma: firma.id }); melden('An die Kassen gesendet.'); }
    catch (e) { melden(e.message, true); }
    kasseStatusLaden();
  };

  function gruppenZeichnen() {
    const box = $('gruppenListe'); box.textContent = '';
    if (!gruppen.length) box.append(el('p', 'leise', 'Noch keine Gruppen, z. B. „Getränke“, „Snacks“, „Schulbedarf“.'));
    gruppen.forEach((g, i) => {
      const d = el('div', 'gruppe');
      const f = el('span', 'farbe'); f.style.background = g.farbe;
      const n = el('span', '', g.name);
      const z = el('span', 'n', '(' + g.produkte + ')');
      const l = el('button', 'knopf klein', '◀'); l.type = 'button'; l.disabled = i === 0; l.setAttribute('aria-label', g.name + ' nach vorn');
      const r = el('button', 'knopf klein', '▶'); r.type = 'button'; r.disabled = i === gruppen.length - 1; r.setAttribute('aria-label', g.name + ' nach hinten');
      const b = el('button', 'knopf klein', 'Bearbeiten'); b.type = 'button';
      l.onclick = () => gruppenTauschen(i, i - 1); r.onclick = () => gruppenTauschen(i, i + 1);
      b.onclick = () => gruppeBearbeiten(g);
      [l, r, b].forEach((x) => rolle(x, 'verkauf'));
      d.append(f, n, z, l, r, b);
      box.append(d);
    });
  }
  async function gruppenTauschen(a, b) {
    const neu = gruppen.slice(); [neu[a], neu[b]] = [neu[b], neu[a]];
    await rpc('sf_l_gruppen_ordnen', { p_firma: firma.id, p_liste: neu.map((g) => g.id) });
    produkteLaden();
  }

  let gBearbeitet = null; let gFarbe = STANDARDFARBE;
  function farbenZeichnen() {
    const box = $('gFarben'); box.textContent = '';
    FARBEN.forEach((f) => {
      const b = el('button'); b.type = 'button'; b.style.background = f; b.setAttribute('aria-label', 'Farbe ' + f);
      b.setAttribute('aria-pressed', String(f.toLowerCase() === gFarbe.toLowerCase()));
      b.onclick = () => { gFarbe = f; $('gFarbe').value = f; farbenZeichnen(); };
      box.append(b);
    });
  }
  $('gFarbe').oninput = () => { gFarbe = $('gFarbe').value; farbenZeichnen(); };
  function gruppeBearbeiten(g) {
    gBearbeitet = g || null;
    $('gTitel').textContent = g ? 'Produktgruppe bearbeiten' : 'Neue Produktgruppe';
    $('gName').value = g ? g.name : '';
    gFarbe = g ? g.farbe : FARBEN[gruppen.length % FARBEN.length];
    $('gFarbe').value = gFarbe;
    farbenZeichnen();
    $('gLoeschen').hidden = !g;
    $('gFehler').textContent = '';
    const box = $('gProdukte'); box.textContent = '';
    produkte.filter((p) => p.aktiv).forEach((p) => {
      const lab = el('label');
      const c = el('input'); c.type = 'checkbox'; c.value = p.id; c.checked = !!g && p.gruppe === g.id;
      lab.append(c, document.createTextNode(p.name));
      const andere = p.gruppe && (!g || p.gruppe !== g.id) && gruppeVon(p.gruppe);
      if (andere) lab.append(el('span', 'alt', '(' + andere.name + ')'));
      box.append(lab);
    });
    if (!box.children.length) box.append(el('p', 'leise', 'Noch keine Produkte.'));
    $('gruppeDialog').showModal();
  }
  $('gruppeNeu').onclick = () => gruppeBearbeiten(null);
  $('gAbbrechen').onclick = () => $('gruppeDialog').close();
  $('gruppeForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const id = await rpc('sf_l_gruppe_speichern', { p_firma: firma.id, p_daten: { id: gBearbeitet ? gBearbeitet.id : null, name: $('gName').value, farbe: gFarbe } });
      const an = [...$('gProdukte').querySelectorAll('input:checked')].map((c) => c.value);
      const ab = produkte.filter((p) => p.gruppe === id && !an.includes(p.id)).map((p) => p.id);
      if (an.length) await rpc('sf_l_gruppe_zuordnen', { p_firma: firma.id, p_gruppe: id, p_produkte: an });
      if (ab.length) await rpc('sf_l_gruppe_zuordnen', { p_firma: firma.id, p_gruppe: null, p_produkte: ab });
      $('gruppeDialog').close();
      produkteLaden();
    } catch (err) { $('gFehler').textContent = err.message; }
  };
  $('gLoeschen').onclick = async () => {
    if (!gBearbeitet) return;
    $('gruppeDialog').close();
    if (!await fragen('Gruppe „' + gBearbeitet.name + '“ löschen? Die Produkte bleiben erhalten und sind danach ohne Gruppe.')) { $('gruppeDialog').showModal(); return; }
    try { await rpc('sf_l_gruppe_loeschen', { p_firma: firma.id, p_id: gBearbeitet.id }); produkteLaden(); }
    catch (err) { alert(err.message); }
  };

  function produkteZeichnen() {
    const box = $('produktSeiten'); box.textContent = '';
    const aktiv = produkte.filter((p) => p.aktiv);
    const seiten = [...new Set([1].concat(aktiv.map((p) => p.seite)))].sort();
    seiten.forEach((s) => {
      box.append(el('h3', '', 'Seite ' + s));
      const liste = el('div', 'pliste');
      const dieser = aktiv.filter((p) => p.seite === s).sort((a, b) => a.position - b.position);
      if (!dieser.length) liste.append(el('p', 'leise', 'Noch keine Produkte.'));
      dieser.forEach((p, i) => {
        const t = el('div', 'ptile');
        const k = kachel(p); k.setAttribute('role', 'button'); k.tabIndex = 0; k.setAttribute('aria-label', p.name + ' bearbeiten');
        k.onclick = () => { if (darf('verkauf')) bearbeiten(p); };
        k.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bearbeiten(p); } };
        const pf = el('div', 'pfeile');
        const l = el('button', 'knopf klein', '◀'); l.type = 'button'; l.disabled = i === 0; l.setAttribute('aria-label', 'nach vorn');
        const r = el('button', 'knopf klein', '▶'); r.type = 'button'; r.disabled = i === dieser.length - 1; r.setAttribute('aria-label', 'nach hinten');
        l.onclick = () => tauschen(dieser, i, i - 1); r.onclick = () => tauschen(dieser, i, i + 1);
        pf.append(l, r); rolle(pf, 'verkauf');
        t.append(k, pf); liste.append(t);
      });
      box.append(liste);
    });
    const weg = produkte.filter((p) => !p.aktiv);
    $('ausgeblendet').hidden = !weg.length;
    const wl = $('ausgeblendetListe'); wl.textContent = '';
    weg.forEach((p) => {
      const t = el('div', 'ptile'); t.append(kachel(p));
      const b = rolle(el('button', 'knopf klein', 'Wieder anzeigen'), 'verkauf'); b.type = 'button';
      b.onclick = async () => { await rpc('sf_l_produkt_speichern', { p_firma: firma.id, p_daten: Object.assign({}, p, { aktiv: true, farbe: '' }) }); produkteLaden(); };
      t.append(b); wl.append(t);
    });
  }
  async function tauschen(liste, a, b) {
    const neu = liste.slice(); [neu[a], neu[b]] = [neu[b], neu[a]];
    await rpc('sf_l_produkte_ordnen', { p_firma: firma.id, p_liste: neu.map((p, i) => ({ id: p.id, seite: p.seite, position: i + 1 })) });
    produkteLaden();
  }

  function vorschau() {
    const g = gruppeVon($('pGruppe').value);
    const p = { name: $('pName').value, preis_cent: centAus($('pPreis').value) || 0, farbe: g ? g.farbe : STANDARDFARBE,
                bild: bildNeu === undefined ? (bearbeitet && bearbeitet.bild) : bildNeu, symbol: symbolNeu };
    $('pSymbolInfo').textContent = p.bild ? '(gilt, wenn das Foto entfernt wird)' : '';
    $('pSymbole').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.symbol === symbolNeu)));
    const auto = $('pSymbole').querySelector('[data-symbol=""] .sy'); if (auto) auto.textContent = SfSymbole.vorschlag(p.name);
    const box = $('pVorschauBox'); box.textContent = ''; box.append(kachel(p));
  }
  function bearbeiten(p) {
    bearbeitet = p || null; bildNeu = undefined; symbolNeu = (p && p.symbol) || '';
    symboleZeichnen();
    $('pTitel').textContent = p ? 'Produkt bearbeiten' : 'Neues Produkt';
    $('pName').value = p ? p.name : '';
    $('pPreis').value = p ? centText(p.preis_cent) : '';
    const sel = $('pGruppe'); sel.textContent = '';
    const o0 = el('option', '', '– ohne Gruppe –'); o0.value = ''; sel.append(o0);
    gruppen.forEach((g) => { const o = el('option', '', g.name); o.value = g.id; sel.append(o); });
    sel.value = (p && p.gruppe) || '';
    $('pSeite').value = String(p ? p.seite : 1);
    $('pUst').value = String(p ? p.ust : 0);
    $('pMindest').value = p && p.mindestbestand != null ? p.mindestbestand : '';
    $('pBild').value = '';
    $('pEntfernen').hidden = !p;
    $('pFehler').textContent = '';
    vorschau();
    $('produktDialog').showModal();
  }
  function symboleZeichnen() {
    const box = $('pSymbole'); box.textContent = '';
    const knopf = (sym, titel, inhalt) => {
      const b = el('button', 'symbolknopf'); b.type = 'button'; b.dataset.symbol = sym; b.title = titel; b.setAttribute('aria-label', titel);
      b.append(inhalt); b.onclick = () => { symbolNeu = sym; vorschau(); }; return b;
    };
    const auto = el('span'); auto.append(el('span', 'sy', '🛍️'), el('small', '', 'passend'));
    box.append(knopf('', 'Automatisch passend zum Namen', auto));
    SfSymbole.GRUPPEN.forEach(([n, liste]) => liste.forEach((sym) => box.append(knopf(sym, n + ' ' + sym, el('span', 'sy', sym)))));
  }
  $('produktNeu').onclick = () => bearbeiten(null);
  $('pAbbrechen').onclick = () => $('produktDialog').close();
  ['pName', 'pPreis'].forEach((id) => { $(id).oninput = vorschau; });
  $('pGruppe').onchange = vorschau;
  $('pBildWeg').onclick = () => { bildNeu = ''; $('pBild').value = ''; vorschau(); };
  $('pBild').onchange = async () => {
    const f = $('pBild').files[0]; if (!f) return;
    try { bildNeu = await bildLesen(f, 360, 0.82); vorschau(); } catch (e) { $('pFehler').textContent = e.message; }
  };
  $('produktForm').onsubmit = async (e) => {
    e.preventDefault();
    const preis = centAus($('pPreis').value);
    if (preis == null || preis > 100000) { $('pFehler').textContent = 'Preis bitte so eingeben: 1,20'; return; }
    const d = {
      id: bearbeitet ? bearbeitet.id : null, name: $('pName').value.trim(), preis_cent: preis,
      ust: +$('pUst').value, farbe: '', gruppe: $('pGruppe').value, seite: +$('pSeite').value,
      mindestbestand: $('pMindest').value === '' ? '' : +$('pMindest').value,
      bild: bildNeu === undefined ? ((bearbeitet && bearbeitet.bild) || '') : bildNeu,
      symbol: symbolNeu
    };
    if (bearbeitet && d.seite !== bearbeitet.seite) d.position = 999;
    try {
      await rpc('sf_l_produkt_speichern', { p_firma: firma.id, p_daten: d });
      $('produktDialog').close(); produkteLaden();
    } catch (err) { $('pFehler').textContent = err.message; }
  };
  $('pEntfernen').onclick = async () => {
    if (!bearbeitet) return;
    $('produktDialog').close();
    if (!await fragen('„' + bearbeitet.name + '“ entfernen?')) { $('produktDialog').showModal(); return; }
    try {
      const r = await rpc('sf_l_produkt_entfernen', { p_firma: firma.id, p_id: bearbeitet.id });
      if (r === 'ausgeblendet') await fragen('Das Produkt wurde schon verkauft oder eingekauft. Es wird nur ausgeblendet, damit Belege und Lager vollständig bleiben.');
      produkteLaden();
    } catch (err) { alert(err.message); }
  };

  // =====================================================================
  // Lager
  // =====================================================================
  let inventur = false;
  async function lagerLaden() {
    const t = $('lagerTabelle'); t.textContent = 'Lade …';
    try { lager = await rpc('sf_l_lager', { p_firma: firma.id, p_tage: +$('lagerTage').value }); }
    catch (e) { t.textContent = e.message; return; }
    lagerZeichnen();
    if (hat('einkaufsliste')) einkaufslisteZeichnen();
    if (hat('inventur')) korrekturenLaden();
  }
  $('lagerTage').onchange = lagerLaden;

  const knapp = (p) => p.bestand != null && (p.bestand <= 0 || (p.mindestbestand != null && p.bestand <= p.mindestbestand));
  function reichweite(p) {
    if (p.bestand == null || !p.je_tag) return '';
    if (p.bestand <= 0) return 'leer';
    const t = p.bestand / p.je_tag;
    return t >= 60 ? '> 60 Tage' : '≈ ' + Math.floor(t) + ' Tage';
  }
  function lagerZeichnen() {
    const t = $('lagerTabelle'); t.textContent = '';
    $('lagerHinweis').textContent = lager.verkaufstage
      ? 'In den letzten ' + lager.tage + ' Tagen wurde an ' + lager.verkaufstage + ' Tag(en) verkauft. „Je Tag“ ist der Schnitt dieser Verkaufstage, „reicht“ zählt Verkaufstage. Spaltenüberschrift antippen zum Sortieren.'
      : 'In den letzten ' + lager.tage + ' Tagen wurde nichts verkauft.';
    const mitMindest = hat('einkaufsliste'); const mitKorrektur = hat('inventur');
    const kopf = t.createTHead().insertRow();
    const spalten = inventur ? ['Produkt', 'Bestand laut Liste', 'Gezählt']
      : ['Produkt', 'Bestand'].concat(mitMindest ? ['Mindest'] : []).concat(['Verkauft', 'Je Tag', 'Reicht', 'EK Ø', 'VK', 'Gewinn/Stk.']).concat(mitKorrektur ? [''] : []);
    spalten.forEach((x, i) => kopf.append(el('th', i ? 'z' : '', x)));
    const tb = t.createTBody();
    lager.produkte.forEach((p) => {
      const r = tb.insertRow();
      if (!inventur && mitMindest && knapp(p)) r.className = p.bestand <= 0 ? 'leer' : 'knapp';
      const c0 = r.insertCell(); const dot = el('span', 'punkt'); dot.style.background = p.farbe || STANDARDFARBE;
      c0.append(dot, document.createTextNode(p.name));
      if (p.gruppe_name) c0.append(el('span', 'leise', ' · ' + p.gruppe_name));
      const zelle = (v, w) => { const c = r.insertCell(); c.className = 'z'; c.textContent = v; if (w != null) c.dataset.wert = w; return c; };
      if (inventur) {
        zelle(p.bestand == null ? '–' : p.bestand, p.bestand);
        const c = zelle(''); const i = el('input'); i.type = 'number'; i.min = '0'; i.inputMode = 'numeric'; i.dataset.produkt = p.id;
        i.placeholder = p.bestand == null ? '' : String(Math.max(p.bestand, 0)); i.setAttribute('aria-label', 'Gezählt ' + p.name);
        c.append(i);
        return;
      }
      zelle(p.bestand == null ? '–' : p.bestand, p.bestand);
      if (mitMindest) zelle(p.mindestbestand == null ? '' : p.mindestbestand, p.mindestbestand);
      zelle(p.verkauft, p.verkauft);
      zelle(p.je_tag ? String(p.je_tag).replace('.', ',') : '0', p.je_tag || 0);
      const rw = p.bestand != null && p.je_tag ? (p.bestand <= 0 ? 0 : p.bestand / p.je_tag) : null;
      zelle(reichweite(p), rw);
      zelle(p.ek_cent == null ? '–' : euro(p.ek_cent), p.ek_cent);
      zelle(euro(p.preis_cent), p.preis_cent);
      zelle(p.ek_cent == null ? '–' : euro(p.preis_cent - p.ek_cent) + (p.preis_cent ? ' (' + Math.round((p.preis_cent - p.ek_cent) / p.preis_cent * 100) + ' %)' : ''), p.ek_cent == null ? null : p.preis_cent - p.ek_cent);
      if (mitKorrektur) {
        const c = zelle(''); const b = rolle(el('button', 'knopf klein', '±'), 'verkauf'); b.type = 'button'; b.setAttribute('aria-label', 'Bestand von ' + p.name + ' korrigieren');
        b.onclick = () => korrigieren(p); c.append(b);
      }
    });
    if (!lager.produkte.length) { const c = tb.insertRow().insertCell(); c.colSpan = spalten.length; c.className = 'leise'; c.textContent = 'Noch keine Produkte.'; }
    else if (!inventur) { kopf.lastChild.dataset.nichtSortieren = ''; SfTabelle.sortierbar(t); }
    $('inventurKnopf').hidden = inventur; $('inventurSpeichern').hidden = !inventur; $('inventurAbbrechen').hidden = !inventur;
    sichtbarkeit();
  }
  $('inventurKnopf').onclick = () => { inventur = true; lagerZeichnen(); };
  $('inventurAbbrechen').onclick = () => { inventur = false; lagerZeichnen(); };
  $('inventurSpeichern').onclick = async () => {
    const liste = [...$('lagerTabelle').querySelectorAll('input[data-produkt]')]
      .filter((i) => i.value !== '').map((i) => ({ produkt: i.dataset.produkt, gezaehlt: +i.value, grund: 'inventur' }));
    if (!liste.length) { inventur = false; lagerZeichnen(); return; }
    try {
      const n = await rpc('sf_l_lager_buchen', { p_firma: firma.id, p_liste: liste });
      inventur = false; await lagerLaden();
      $('lagerHinweis').textContent = 'Inventur gespeichert: ' + n + ' Abweichung(en) gebucht.';
    } catch (e) { alert(e.message); }
  };

  let kProdukt = null;
  function korrigieren(p) {
    kProdukt = p;
    $('kTitel').textContent = p.name + ': Bestand korrigieren';
    $('kStand').textContent = 'Bestand laut Liste: ' + (p.bestand == null ? 'noch nie erfasst' : p.bestand) + '. Für eine Zählung besser „Inventur“ nutzen.';
    $('kMenge').value = ''; $('kNotiz').value = ''; $('kFehler').textContent = '';
    $('korrekturDialog').showModal();
  }
  $('kAbbrechen').onclick = () => $('korrekturDialog').close();
  $('korrekturForm').onsubmit = async (e) => {
    e.preventDefault();
    const m = parseInt($('kMenge').value, 10);
    if (!m) { $('kFehler').textContent = 'Bitte eine Änderung eingeben, z. B. -2.'; return; }
    try {
      await rpc('sf_l_lager_buchen', { p_firma: firma.id, p_liste: [{ produkt: kProdukt.id, menge: m, grund: $('kGrund').value, notiz: $('kNotiz').value }] });
      $('korrekturDialog').close(); lagerLaden();
    } catch (err) { $('kFehler').textContent = err.message; }
  };

  function vorschlag(p) {
    const woche = Math.ceil((p.je_tag || 0) * 5);
    const ziel = Math.max(woche, (p.mindestbestand || 0) * 2, 1);
    return Math.max(ziel - Math.max(p.bestand || 0, 0), 1);
  }
  function einkaufslisteZeichnen() {
    const box = $('einkaufsliste'); box.textContent = '';
    const liste = lager.produkte.filter(knapp);
    if (!liste.length) { box.append(el('p', 'leise', 'Nichts nachzukaufen. (Produkte ohne Lagerführung – nie eingekauft – erscheinen hier nicht.)')); return; }
    const ul = el('ul', 'zettel');
    liste.forEach((p) => {
      const li = el('li'); const lab = el('label');
      const c = el('input'); c.type = 'checkbox'; c.checked = true; c.dataset.produkt = p.id;
      const m = el('input'); m.type = 'number'; m.min = '1'; m.value = vorschlag(p); m.style.width = '80px'; m.dataset.menge = p.id;
      m.setAttribute('aria-label', 'Menge ' + p.name);
      lab.append(c, document.createTextNode(p.name));
      li.append(lab, m, el('span', 'leise', 'Stück · Bestand ' + p.bestand + (p.mindestbestand != null ? ', Mindest ' + p.mindestbestand : '')));
      ul.append(li);
    });
    const b = rolle(el('button', 'knopf haupt', 'Als Einkauf übernehmen'), 'finanzen verkauf'); b.type = 'button';
    b.onclick = () => {
      const zeilen = [...ul.querySelectorAll('input[type=checkbox]:checked')].map((c) => {
        const p = lager.produkte.find((x) => x.id === c.dataset.produkt);
        return { produkt: p.id, menge: +ul.querySelector('[data-menge="' + p.id + '"]').value || 1, preis_cent: p.letzter_ek_cent || p.ek_cent || '' };
      });
      if (hat('assistent')) {
        const betrag = zeilen.reduce((s2, z) => s2 + (z.menge || 0) * (z.preis_cent || 0), 0);
        einkaufAssistent({ art: 'ware', betrag_cent: betrag || null, positionen: zeilen.map((z) => ({ produkt: z.produkt, menge: z.menge, preis_cent: z.preis_cent === '' ? null : z.preis_cent })) });
      } else { reiterZeigen('einkauf'); einkaufFormular(zeilen); }
    };
    box.append(ul, b);
  }
  async function korrekturenLaden() {
    const box = $('korrekturen'); box.textContent = '';
    const bis = new Date(); const von = new Date(); von.setDate(von.getDate() - 30);
    try {
      const l = await rpc('sf_l_lagerbuchungen', { p_firma: firma.id, p_von: iso(von), p_bis: iso(bis) });
      if (!l.length) { box.append(el('p', 'leise', 'Keine Korrekturen.')); return; }
      const t = el('table', 'tabelle'); const k = t.createTHead().insertRow();
      ['Zeit', 'Produkt', 'Menge', 'Grund', 'Notiz'].forEach((x) => k.append(el('th', '', x)));
      const tb = t.createTBody();
      l.forEach((x) => { const r = tb.insertRow();
        [new Date(x.zeit).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }), x.produkt, (x.menge > 0 ? '+' : '') + x.menge, GRUENDE[x.grund] || x.grund, x.notiz]
          .forEach((v) => { r.insertCell().textContent = v; }); });
      box.append(t);
    } catch (e) { box.textContent = e.message; }
  }

  // =====================================================================
  // Einkauf (einfach: Datum, Laden, Betrag – je nach Freischaltung mehr)
  // =====================================================================
  const ARTEN = [['ware', 'Ware zum Verkaufen', 'Lebensmittel, Getränke, alles was an der Kasse verkauft wird'],
    ['material', 'Verbrauchsmaterial', 'Becher, Servietten, Spülmittel, Tüten'],
    ['ausstattung', 'Ausstattung', 'Geräte, Kasse, Regale – Dinge, die lange halten'],
    ['gebuehr', 'Gebühren', 'Kontoführung, Genehmigungen'],
    ['sonstiges', 'Sonstiges', 'alles andere']];
  const artName = (a) => (ARTEN.find((x) => x[0] === a) || [a, 'nicht angegeben'])[1];
  let ekBild = null;
  let einkaeufe = [];
  async function einkaufReiter() {
    if (!produkte.length && hat('einkauf_produkte')) { try { produkte = await rpc('sf_l_produkte', { p_firma: firma.id }); } catch (e) { /* weiter */ } }
    if (!lager && hat('einkauf_produkte')) { try { lager = await rpc('sf_l_lager', { p_firma: firma.id, p_tage: 14 }); } catch (e) { /* weiter */ } }
    const sel = $('ekArt'); if (!sel.options.length) { const o0 = el('option', '', '– bitte wählen –'); o0.value = ''; sel.append(o0); ARTEN.forEach(([v, n]) => { const o = el('option', '', n); o.value = v; sel.append(o); }); }
    if (!$('ekZeilen').tBodies[0].rows.length) einkaufFormular([]);
    if (!$('ekVon').value) { const h = new Date(); $('ekVon').value = iso(new Date(h.getFullYear(), 0, 1)); $('ekBis').value = iso(h); }
    $('ekDirekt').hidden = hat('assistent') ? false : false;
    einkaeufeLaden();
  }
  function ekPreisVorschlag(pid) {
    const p = lager && lager.produkte.find((x) => x.id === pid);
    return p ? (p.letzter_ek_cent || p.ek_cent || '') : '';
  }
  function einkaufFormular(zeilen) {
    $('ekDatum').value = iso(new Date());
    $('ekLaden').value = ''; $('ekNotiz').value = ''; $('ekBetrag').value = ''; $('ekRnr').value = ''; $('ekArt').value = '';
    $('ekBild').value = ''; ekBild = null; $('ekVorschau').hidden = true; $('ekFehler').textContent = '';
    const tb = $('ekZeilen').tBodies[0]; tb.textContent = '';
    (zeilen.length ? zeilen : [{}, {}]).forEach(ekZeile);
    ekSumme();
    if (zeilen.length) { $('ekArt').value = 'ware'; $('ekDirekt').open = true; $('ekDirekt').scrollIntoView({ behavior: 'smooth' }); }
  }
  function ekZeile(z) {
    z = z || {};
    const tb = $('ekZeilen').tBodies[0];
    const r = tb.insertRow();
    const sel = el('select'); sel.setAttribute('aria-label', 'Produkt');
    const o0 = el('option', '', '– Produkt wählen –'); o0.value = ''; sel.append(o0);
    produkte.filter((p) => p.aktiv).forEach((p) => { const o = el('option', '', p.name); o.value = p.id; sel.append(o); });
    sel.value = z.produkt || '';
    const m = el('input'); m.type = 'number'; m.min = '1'; m.inputMode = 'numeric'; m.value = z.menge || ''; m.setAttribute('aria-label', 'Menge');
    const pr = el('input'); pr.inputMode = 'decimal'; pr.placeholder = '0,00'; pr.value = z.preis_cent !== '' && z.preis_cent != null ? centText(z.preis_cent) : '';
    pr.setAttribute('aria-label', 'Preis je Stück');
    const s = el('span');
    const weg = el('button', 'knopf klein', '✕'); weg.type = 'button'; weg.setAttribute('aria-label', 'Zeile entfernen');
    weg.onclick = () => { r.remove(); ekSumme(); };
    sel.onchange = () => { if (!pr.value) { const v = ekPreisVorschlag(sel.value); if (v !== '') pr.value = centText(v); } ekSumme(); };
    m.oninput = pr.oninput = ekSumme;
    r.insertCell().append(sel);
    [m, pr, s].forEach((x) => { const c = r.insertCell(); c.className = 'z'; c.append(x); });
    r.insertCell().append(weg);
  }
  function ekPositionen() {
    return [...$('ekZeilen').tBodies[0].rows].map((r) => {
      const [sel, m, pr] = r.querySelectorAll('select, input');
      return { produkt: sel.value, menge: parseInt(m.value, 10), preis_cent: centAus(pr.value), zeile: r };
    });
  }
  function ekSumme() {
    let s = 0;
    ekPositionen().forEach((p) => {
      const z = p.menge > 0 && p.preis_cent != null ? p.menge * p.preis_cent : 0;
      p.zeile.cells[3].firstChild.textContent = z ? euro(z) : '';
      s += z;
    });
    $('ekSumme').textContent = euro(s);
    if (s && !$('ekBetrag').value) $('ekBetrag').placeholder = centText(s);
  }
  $('ekZeileNeu').onclick = () => ekZeile({});
  $('ekBild').onchange = async () => {
    const f = $('ekBild').files[0]; if (!f) { ekBild = null; $('ekVorschau').hidden = true; return; }
    try { ekBild = await bildLesen(f, 1400, 0.7); $('ekVorschau').src = ekBild; $('ekVorschau').hidden = false; }
    catch (e) { $('ekFehler').textContent = e.message; }
  };
  // gemeinsame Prüfung für Formular und Assistent
  function einkaufPruefen(d) {
    if (!d.datum) return 'Bitte das Datum angeben.';
    if (d.datum > iso(new Date())) return 'Das Datum liegt in der Zukunft.';
    if (d.betrag_cent == null || d.betrag_cent <= 0) return 'Bitte den Gesamtbetrag vom Kassenzettel eintragen, z. B. 48,60.';
    if (hat('beleg_pflicht') && !d.bild) return 'Bitte ein Foto vom Kassenzettel machen – das ist bei euch Pflicht.';
    if (d.positionen && d.positionen.some((p) => !p.produkt || !(p.menge > 0) || p.preis_cent == null)) return 'Jede Produkt-Zeile braucht Produkt, Menge und Preis je Stück.';
    return null;
  }
  async function einkaufSpeichern(d) {
    await rpc('sf_l_einkauf_speichern', { p_firma: firma.id, p_daten: {
      datum: d.datum, laden: d.laden || '', notiz: d.notiz || '', bild: d.bild || '', betrag_cent: d.betrag_cent,
      art: d.art || '', rechnungsnummer: d.rechnungsnummer || '', positionen: d.positionen || [] } });
    lager = null;
  }
  $('einkaufForm').onsubmit = async (e) => {
    e.preventDefault(); $('ekFehler').textContent = '';
    const pos = hat('einkauf_produkte') ? ekPositionen().filter((p) => p.produkt || p.menge || p.preis_cent).map((p) => ({ produkt: p.produkt, menge: p.menge, preis_cent: p.preis_cent })) : [];
    let betrag = centAus($('ekBetrag').value);
    if (betrag == null && pos.length) betrag = pos.reduce((s, p) => s + (p.menge || 0) * (p.preis_cent || 0), 0);
    const d = { datum: $('ekDatum').value, laden: $('ekLaden').value.trim(), betrag_cent: betrag, art: hat('ausgabe_art') ? $('ekArt').value : '',
      rechnungsnummer: hat('rechnungsnummer') ? $('ekRnr').value.trim() : '', bild: hat('beleg_foto') ? ekBild : null, notiz: $('ekNotiz').value.trim(), positionen: pos };
    const f = einkaufPruefen(d); if (f) { $('ekFehler').textContent = f; return; }
    try { await einkaufSpeichern(d); einkaufFormular([]); $('ekDirekt').open = false; einkaeufeLaden(); melden('Einkauf gespeichert ✓'); }
    catch (err) { $('ekFehler').textContent = err.message; }
  };

  // ---------- Assistent „Einkauf eintragen“ ----------
  function eingabe(box, d, feld, opt) {
    const i = el('input'); Object.assign(i, opt || {}); i.className = 'gross-eingabe';
    if (d[feld] != null) i.value = opt && opt.anzeigen ? opt.anzeigen(d[feld]) : d[feld];
    i.oninput = () => { d[feld] = opt && opt.lesen ? opt.lesen(i.value) : i.value; };
    box.append(i); return i;
  }
  function chips(box, werte, klick) {
    const w = el('div', 'chips');
    werte.forEach(([v, n, t]) => { const b = el('button', 'chip'); b.type = 'button'; b.textContent = n; if (t) b.title = t; b.onclick = () => klick(v, b, w); w.append(b); });
    box.append(w); return w;
  }
  async function einkaufAssistent(vorgabe) {
    if (!einkaeufe.length) { try { einkaeufe = await rpc('sf_l_einkaeufe', { p_firma: firma.id, p_von: '2000-01-01', p_bis: iso(new Date()) }); } catch (e) { /* weiter */ } }
    if (hat('einkauf_produkte')) {
      if (!produkte.length) { try { produkte = await rpc('sf_l_produkte', { p_firma: firma.id }); } catch (e) { /* weiter */ } }
      if (!lager) { try { lager = await rpc('sf_l_lager', { p_firma: firma.id, p_tage: 14 }); } catch (e) { /* weiter */ } }
    }
    const laeden = [...new Set(einkaeufe.map((e) => e.laden).filter(Boolean))].slice(0, 6);
    const d = Object.assign({ datum: iso(new Date()), positionen: [] }, vorgabe || {});
    SfAssistent.starten({
      titel: 'Einkauf eintragen', daten: d, speichernText: 'Einkauf speichern',
      schritte: [
        { titel: 'Wann hast du eingekauft?', hinweis: 'Das Datum steht oben auf dem Kassenzettel.',
          zeigen: (box) => {
            const i = eingabe(box, d, 'datum', { type: 'date', max: iso(new Date()) });
            const gestern = new Date(); gestern.setDate(gestern.getDate() - 1);
            chips(box, [[iso(new Date()), 'Heute'], [iso(gestern), 'Gestern']], (v) => { d.datum = v; i.value = v; });
          }, pruefen: () => (!d.datum ? 'Bitte ein Datum wählen.' : d.datum > iso(new Date()) ? 'Das Datum liegt in der Zukunft.' : null) },
        { titel: 'Wo hast du eingekauft?', hinweis: 'Name des Ladens – steht ganz oben auf dem Kassenzettel.',
          zeigen: (box) => { const i = eingabe(box, d, 'laden', { maxLength: 60, placeholder: 'z. B. Bäckerei Sonnenschein' }); if (laeden.length) chips(box, laeden.map((l) => [l, l]), (v) => { d.laden = v; i.value = v; }); },
          pruefen: () => (!d.laden || !d.laden.trim() ? 'Bitte den Laden eintragen.' : null) },
        { titel: 'Wie viel hat alles zusammen gekostet?', hinweis: 'Die Endsumme unten auf dem Kassenzettel („Summe“, „Total“, „zu zahlen“).',
          zeigen: (box) => { const i = eingabe(box, d, 'betrag_cent', { inputMode: 'decimal', placeholder: '0,00', lesen: centAus, anzeigen: centText }); i.classList.add('betrag'); const zl = el('div', 'betragzeile'); i.replaceWith(zl); zl.append(i, el('span', 'einheit', '€')); },
          pruefen: () => (d.betrag_cent == null || d.betrag_cent <= 0 ? 'Bitte einen Betrag eingeben, z. B. 48,60.' : null) },
        { titel: 'Was wurde gekauft?', hinweis: 'Das hilft später bei der Abrechnung: Ware wird verkauft, Material wird verbraucht, Ausstattung bleibt lange.', wenn: () => hat('ausgabe_art'),
          zeigen: (box) => {
            const w = el('div', 'auswahl');
            ARTEN.forEach(([v, n, t]) => { const b = el('button', 'auswahlknopf' + (d.art === v ? ' an' : '')); b.type = 'button'; b.append(el('b', '', n), el('span', '', t));
              b.onclick = () => { d.art = v; w.querySelectorAll('button').forEach((x) => x.classList.toggle('an', x === b)); }; w.append(b); });
            box.append(w);
          }, pruefen: () => (!d.art ? 'Bitte eine Art auswählen.' : null) },
        { titel: 'Bon- oder Rechnungsnummer', hinweis: 'Steht meist oben oder unten auf dem Beleg („Bon-Nr.“, „Beleg“, „Rechnung“). Kein Beleg mit Nummer? Einfach leer lassen.', wenn: () => hat('rechnungsnummer'),
          zeigen: (box) => { eingabe(box, d, 'rechnungsnummer', { maxLength: 40, placeholder: 'z. B. 4711' }); } },
        { titel: 'Foto vom Kassenzettel', hinweis: hat('beleg_pflicht') ? 'Pflicht: Fotografiere den Kassenzettel, sodass alles lesbar ist.' : 'Fotografiere den Kassenzettel, sodass alles lesbar ist. Den Zettel trotzdem aufbewahren!', wenn: () => hat('beleg_foto'),
          zeigen: (box) => {
            const i = el('input'); i.type = 'file'; i.accept = 'image/*'; i.setAttribute('capture', 'environment'); i.className = 'gross-eingabe';
            const v = el('img', 'ekvorschau gross'); v.alt = 'Kassenzettel'; v.hidden = !d.bild; if (d.bild) v.src = d.bild;
            const f = el('p', 'fehler');
            i.onchange = async () => { const x = i.files[0]; if (!x) return; try { d.bild = await bildLesen(x, 1400, 0.7); v.src = d.bild; v.hidden = false; } catch (e) { f.textContent = e.message; } };
            box.append(i, v, f);
          }, pruefen: () => (hat('beleg_pflicht') && !d.bild ? 'Bitte ein Foto machen – bei euch ist das Pflicht.' : null) },
        { titel: 'Was genau hast du gekauft?', hinweis: 'Nur Ware zum Verkaufen eintragen: Produkt, Stückzahl, Preis je Stück. So weiß das Lager Bescheid. Rest (z. B. Pfand) darf übrig bleiben.',
          wenn: () => hat('einkauf_produkte') && (!hat('ausgabe_art') || d.art === 'ware'),
          zeigen: (box) => {
            const liste = el('div', 'stueckliste');
            const rest = el('p', 'rest');
            const neu = () => {
              let s = 0; d.positionen.forEach((p) => { s += (p.menge || 0) * (p.preis_cent || 0); });
              const r = (d.betrag_cent || 0) - s;
              rest.textContent = 'Produkte zusammen: ' + euro(s) + ' · Kassenzettel: ' + euro(d.betrag_cent || 0) + (r ? ' · nicht zugeordnet: ' + euro(r) : ' ✓');
              rest.className = 'rest' + (r < 0 ? ' zuviel' : '');
            };
            produkte.filter((p) => p.aktiv).forEach((p) => {
              let pos = d.positionen.find((x) => x.produkt === p.id);
              const z = el('div', 'stueck'); const n = el('span', 'n', p.name);
              const m = el('input'); m.type = 'number'; m.min = '0'; m.inputMode = 'numeric'; m.placeholder = '0'; m.value = pos ? pos.menge : ''; m.setAttribute('aria-label', 'Stück ' + p.name);
              const pr = el('input'); pr.inputMode = 'decimal'; pr.placeholder = 'Preis/Stk.'; pr.setAttribute('aria-label', 'Preis je Stück ' + p.name);
              const vor = pos ? pos.preis_cent : ekPreisVorschlag(p.id); if (vor !== '' && vor != null) pr.value = centText(vor);
              const upd = () => {
                const menge = parseInt(m.value, 10) || 0; const preis = centAus(pr.value);
                d.positionen = d.positionen.filter((x) => x.produkt !== p.id);
                if (menge > 0) { pos = { produkt: p.id, menge, preis_cent: preis }; d.positionen.push(pos); }
                neu();
              };
              m.oninput = pr.oninput = upd;
              z.append(n, m, el('span', 'leise', 'Stk. à'), pr, el('span', 'leise', '€'));
              liste.append(z);
            });
            box.append(liste, rest); neu();
          },
          pruefen: () => (d.positionen.some((p) => p.preis_cent == null) ? 'Bitte bei jedem Produkt mit Stückzahl auch den Preis je Stück eintragen.' : null) },
        { titel: 'Alles richtig?', hinweis: 'Prüfe kurz die Angaben. Danach den Kassenzettel in den Ordner „Schülerfirma“ legen.',
          zeigen: (box) => {
            const dl = el('dl', 'zusammenfassung');
            const zeile = (a, b) => { dl.append(el('dt', '', a), el('dd', '', b)); };
            zeile('Datum', datumDe(d.datum)); zeile('Laden', d.laden); zeile('Betrag', euro(d.betrag_cent || 0));
            if (hat('ausgabe_art')) zeile('Art', artName(d.art));
            if (hat('rechnungsnummer')) zeile('Bon-Nr.', d.rechnungsnummer || '–');
            if (hat('beleg_foto')) zeile('Foto', d.bild ? 'ja' : 'nein');
            if (d.positionen.length) zeile('Produkte', d.positionen.map((p) => p.menge + '× ' + (produkte.find((x) => x.id === p.produkt) || {}).name).join(', '));
            box.append(dl);
            const n = el('label', '', 'Notiz (freiwillig)'); const i = el('input'); i.maxLength = 300; i.value = d.notiz || ''; i.oninput = () => { d.notiz = i.value; }; n.append(i); box.append(n);
          }, pruefen: () => einkaufPruefen(d) }
      ],
      speichern: async (x) => { await einkaufSpeichern(x); return 'gespeichert'; },
      fertig: () => { melden('Einkauf gespeichert ✓ – Kassenzettel aufbewahren!'); if (aktuellerReiter === 'einkauf') einkaeufeLaden(); else if (aktuellerReiter === 'start') startLaden(); }
    });
  }
  $('ekAssistent').onclick = () => (hat('assistent') ? einkaufAssistent() : ($('ekDirekt').open = true));
  $('sEinkauf').onclick = () => (hat('assistent') ? einkaufAssistent() : (reiterZeigen('einkauf'), $('ekDirekt').open = true));

  $('ekVon').onchange = $('ekBis').onchange = () => einkaeufeLaden();
  async function einkaeufeLaden() {
    const box = $('einkaufListe'); box.textContent = 'Lade …';
    let liste;
    try { liste = await rpc('sf_l_einkaeufe', { p_firma: firma.id, p_von: $('ekVon').value, p_bis: $('ekBis').value }); }
    catch (e) { box.textContent = e.message; return; }
    einkaeufe = liste;
    const dl = $('ladenListe'); dl.textContent = '';
    [...new Set(liste.map((e) => e.laden).filter(Boolean))].forEach((l) => { const o = el('option'); o.value = l; dl.append(o); });
    box.textContent = '';
    if (!liste.length) { box.append(el('p', 'leise', 'Keine Einkäufe in diesem Zeitraum.')); return; }
    box.append(el('p', '', 'Summe: ' + euro(liste.reduce((s, x) => s + x.summe_cent, 0)) + ' in ' + liste.length + ' Einkauf/Einkäufen'));
    liste.forEach((x) => {
      const d = el('div', 'einkauf'); const k = el('div', 'kopf');
      k.append(el('b', '', datumDe(x.datum)), el('span', '', x.laden || 'ohne Laden'));
      if (hat('ausgabe_art')) k.append(el('span', x.art ? 'marke' : 'marke fehlt', artName(x.art)));
      if (hat('rechnungsnummer') && x.rechnungsnummer) k.append(el('span', 'leise', 'Nr. ' + x.rechnungsnummer));
      k.append(el('span', 'platz'), el('b', '', euro(x.summe_cent)));
      if (x.hat_bild) { const f = el('button', 'knopf klein', 'Kassenzettel'); f.type = 'button'; f.onclick = () => fotoZeigen(x.id); k.append(f); }
      else if (hat('beleg_foto')) k.append(el('span', 'marke fehlt', 'ohne Foto'));
      const w = rolle(el('button', 'knopf klein', 'Löschen'), 'finanzen'); w.type = 'button'; w.onclick = () => einkaufLoeschen(x); k.append(w);
      d.append(k);
      if (hat('einkauf_produkte') && x.positionen.length) {
        const ul = el('ul');
        x.positionen.forEach((p) => ul.append(el('li', '', p.menge + '× ' + p.name + ' à ' + euro(p.preis_cent))));
        const r = x.summe_cent - x.positionen.reduce((s, p) => s + p.menge * p.preis_cent, 0);
        if (r) ul.append(el('li', '', 'nicht zugeordnet: ' + euro(r)));
        d.append(ul);
      }
      if (x.notiz) d.append(el('p', 'leise', x.notiz));
      box.append(d);
    });
  }
  async function fotoZeigen(id) {
    try { $('fotoBild').src = await rpc('sf_l_einkauf_bild', { p_firma: firma.id, p_id: id }); $('fotoDialog').showModal(); }
    catch (e) { alert(e.message); }
  }
  $('fotoZu').onclick = () => $('fotoDialog').close();
  async function einkaufLoeschen(x) {
    if (!await fragen('Einkauf vom ' + datumDe(x.datum) + ' (' + euro(x.summe_cent) + ') löschen?' + (hat('lager') ? ' Der Bestand verringert sich entsprechend.' : ''))) return;
    try { await rpc('sf_l_einkauf_loeschen', { p_firma: firma.id, p_id: x.id }); lager = null; einkaeufeLaden(); }
    catch (e) { alert(e.message); }
  }
  function csvLaden(name, kopf, zeilen) {
    const feld = (v) => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const blob = new Blob(['\ufeff' + [kopf.join(';')].concat(zeilen.map((z) => z.map(feld).join(';'))).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
  }
  // Export: lieber zu viel als zu wenig – jede Zeile vollständig, Positionen und Rest als eigene Zeilen
  $('ekCsv').onclick = () => {
    const z = [];
    einkaeufe.forEach((x) => {
      const basis = [datumDe(x.datum), x.laden, x.rechnungsnummer || '', x.art ? artName(x.art) : 'nicht angegeben', centText(x.summe_cent), x.hat_bild ? 'ja' : 'nein', x.id];
      let s = 0;
      x.positionen.forEach((p, i) => { s += p.menge * p.preis_cent; z.push(basis.concat([i + 1, p.name, p.menge, centText(p.preis_cent), centText(p.menge * p.preis_cent), x.notiz, x.von_email || '', x.erstellt ? new Date(x.erstellt).toLocaleString('de-DE') : ''])); });
      const r = x.summe_cent - s;
      if (r || !x.positionen.length) z.push(basis.concat([x.positionen.length + 1, x.positionen.length ? 'nicht zugeordnet' : 'gesamt', '', '', centText(r), x.notiz, x.von_email || '', x.erstellt ? new Date(x.erstellt).toLocaleString('de-DE') : '']));
    });
    csvLaden('schuelerfirma_einkaeufe_' + $('ekVon').value + '_bis_' + $('ekBis').value + '.csv',
      ['Datum', 'Laden', 'Bon-/Rechnungsnr.', 'Art', 'Betrag Beleg', 'Foto', 'Einkauf-ID', 'Pos', 'Produkt', 'Menge', 'Preis je Stück', 'Betrag Position', 'Notiz', 'Erfasst von', 'Erfasst am'], z);
  };

  // =====================================================================
  // Start: große Knöpfe, Kennzahlen, „Das ist noch zu tun“
  // =====================================================================
  async function startLaden() {
    const h = new Date(); const monat = iso(new Date(h.getFullYear(), h.getMonth(), 1));
    const vor14 = new Date(); vor14.setDate(vor14.getDate() - 14);
    const vor30 = new Date(); vor30.setDate(vor30.getDate() - 30);
    const anfragen = [
      hat('uebersicht') || hat('aufgaben') ? rpc('sf_l_auswertung', { p_firma: firma.id, p_von: iso(vor30) < monat ? iso(vor30) : monat, p_bis: iso(h) }) : null,
      hat('aufgaben') && hat('einkauf') ? rpc('sf_l_einkaeufe', { p_firma: firma.id, p_von: iso(vor30), p_bis: iso(h) }) : null,
      hat('aufgaben') && hat('tagesabschluss') ? rpc('sf_l_tagesabschluesse', { p_firma: firma.id, p_von: iso(vor14), p_bis: iso(h) }) : null,
      hat('aufgaben') && hat('einkaufsliste') ? rpc('sf_l_lager', { p_firma: firma.id, p_tage: 14 }) : null,
      hat('uebersicht') ? rpc('sf_l_auswertung', { p_firma: firma.id, p_von: monat, p_bis: iso(h) }) : null];
    let a30, eks, tas, lg, am;
    try { [a30, eks, tas, lg, am] = await Promise.all(anfragen.map((x) => x || Promise.resolve(null))); }
    catch (e) { $('aufgaben').textContent = e.message; return; }
    // Kennzahlen dieses Monats
    const z = $('startZahlen'); z.textContent = '';
    if (am) {
      const ueber = am.umsatz_cent - (am.einkauf_cent || 0);
      [['Eingenommen (' + h.toLocaleDateString('de-DE', { month: 'long' }) + ')', euro(am.umsatz_cent), ''], ['Ausgegeben', euro(am.einkauf_cent || 0), ''],
       ['Übrig', euro(ueber), ueber >= 0 ? 'gut' : 'schlecht'], ['Verkäufe', String(am.belege), '']].forEach(([t, w, k]) => {
        const d = el('div', 'zahl ' + k); d.append(el('span', 'leise', t), el('b', '', w)); z.append(d);
      });
    }
    // Aufgaben
    const ul = $('aufgaben'); ul.textContent = '';
    const aufgabe = (text, knopf, aktion, art) => {
      const li = el('li', art || ''); li.append(el('span', '', text));
      if (knopf) { const b = el('button', 'knopf klein', knopf); b.type = 'button'; b.onclick = aktion; li.append(b); }
      ul.append(li);
    };
    if (tas && a30) {
      const erledigt = new Set(tas.map((t) => t.datum));
      const offen = a30.je_tag.filter((t) => t.tag >= iso(vor14) && t.tag < iso(h) && !erledigt.has(t.tag)).map((t) => t.tag);
      offen.forEach((t) => aufgabe('Tagesabschluss fehlt für ' + datumDe(t), 'Jetzt machen', () => tagesabschlussAssistent(t), 'wichtig'));
    }
    if (eks) {
      const ohneFoto = hat('beleg_foto') ? eks.filter((e) => !e.hat_bild) : [];
      if (ohneFoto.length) aufgabe(ohneFoto.length + ' Einkauf/Einkäufe der letzten 30 Tage ohne Foto vom Kassenzettel', 'Ansehen', () => reiterZeigen('einkauf'));
      const ohneArt = hat('ausgabe_art') ? eks.filter((e) => !e.art) : [];
      if (ohneArt.length) aufgabe(ohneArt.length + ' Einkauf/Einkäufe ohne „Art der Ausgabe“', 'Ansehen', () => reiterZeigen('einkauf'));
      const letzter = eks.map((e) => e.datum).sort().pop();
      if (a30 && a30.belege > 0 && (!letzter || letzter < iso(vor14))) aufgabe('Seit über zwei Wochen wurde kein Einkauf eingetragen – liegen noch Kassenzettel herum?', 'Einkauf eintragen', () => $('sEinkauf').click());
    }
    if (hat('produkte') && darf('verkauf')) {
      try {
        const st = await rpc('sf_l_kasse_status', { p_firma: firma.id });
        if (st.offen) aufgabe('Geänderte Produkte sind noch nicht an die Kassen gesendet.', 'Ansehen', () => reiterZeigen('produkte'), 'wichtig');
      } catch (e) { /* Hinweis ist nur eine Hilfe */ }
    }
    if (lg) {
      const knappe = lg.produkte.filter(knapp);
      if (knappe.length) aufgabe('Knapp: ' + knappe.slice(0, 5).map((p) => p.name).join(', ') + (knappe.length > 5 ? ' …' : ''), 'Einkaufsliste', () => reiterZeigen('lager'));
    }
    if (!ul.children.length) ul.append(el('li', 'fertig', 'Alles erledigt – gut gemacht!'));
  }
  $('sAuswertung').onclick = () => reiterZeigen('auswertung');

  // =====================================================================
  // Geld: Tagesabschluss
  // =====================================================================
  const STUECKELUNG = [5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];
  const stName = (c) => (c >= 100 ? (c / 100) + ' €' : c + ' ct');
  let abschluesse = [];
  async function geldLaden() {
    const t = $('taTabelle'); t.textContent = 'Lade …';
    const h = new Date(); const v = new Date(); v.setDate(v.getDate() - 90);
    try { abschluesse = await rpc('sf_l_tagesabschluesse', { p_firma: firma.id, p_von: iso(v), p_bis: iso(h) }); }
    catch (e) { t.textContent = e.message; return; }
    t.textContent = '';
    const kopf = t.createTHead().insertRow();
    const sp = ['Tag', 'Einnahmen'].concat(hat('wechselgeld') ? ['Wechselgeld'] : []).concat(['Soll', 'Gezählt', 'Differenz'])
      .concat(hat('wechselgeld') ? ['Entnommen', 'Bleibt'] : []).concat(['Notiz', 'Von']);
    sp.forEach((x, i) => kopf.append(el('th', i && i < sp.length - 2 ? 'z' : '', x)));
    const tb = t.createTBody();
    abschluesse.forEach((a) => {
      const r = tb.insertRow();
      const z = (text, w, kl) => { const c = r.insertCell(); c.textContent = text; if (w != null) c.dataset.wert = w; if (kl) c.className = kl; return c; };
      z(datumDe(a.datum), a.datum.replace(/-/g, ''));
      z(euro(a.einnahmen_cent), a.einnahmen_cent, 'z');
      if (hat('wechselgeld')) z(euro(a.anfang_cent), a.anfang_cent, 'z');
      z(euro(a.soll_cent), a.soll_cent, 'z'); z(euro(a.gezaehlt_cent), a.gezaehlt_cent, 'z');
      const diff = a.gezaehlt_cent - a.soll_cent;
      z((diff > 0 ? '+' : '') + euro(diff), diff, 'z ' + (diff === 0 ? 'gut' : Math.abs(diff) <= 200 ? 'knapp-text' : 'schlecht'));
      if (hat('wechselgeld')) { z(euro(a.entnommen_cent), a.entnommen_cent, 'z'); z(euro(a.gezaehlt_cent - a.entnommen_cent), a.gezaehlt_cent - a.entnommen_cent, 'z'); }
      z(a.notiz || ''); z(a.von || '');
    });
    if (!abschluesse.length) { const c = tb.insertRow().insertCell(); c.colSpan = sp.length; c.className = 'leise'; c.textContent = 'Noch kein Tagesabschluss in den letzten 90 Tagen.'; }
    SfTabelle.sortierbar(t, { spalte: 0, richtung: 'ab' });
  }
  async function tagesabschlussAssistent(tag) {
    const h = new Date(); const v = new Date(); v.setDate(v.getDate() - 14);
    let vorschlag;
    try { vorschlag = await rpc('sf_l_tagesabschluss_vorschlag', { p_firma: firma.id, p_datum: tag || iso(h) }); }
    catch (e) { alert(e.message); return; }
    const d = { datum: vorschlag.datum, einnahmen_cent: vorschlag.einnahmen_cent, anfang_cent: hat('wechselgeld') ? vorschlag.anfang_cent : 0,
      zaehlung: {}, gezaehlt_cent: null, entnommen_cent: 0, notiz: '', offen: vorschlag.offen || [] };
    const neuLaden = async () => {
      const x = await rpc('sf_l_tagesabschluss_vorschlag', { p_firma: firma.id, p_datum: d.datum });
      d.einnahmen_cent = x.einnahmen_cent; if (hat('wechselgeld')) d.anfang_cent = x.anfang_cent; d.vorhanden = x.vorhanden;
    };
    d.vorhanden = vorschlag.vorhanden;
    const soll = () => (d.anfang_cent || 0) + (d.einnahmen_cent || 0);
    SfAssistent.starten({
      titel: 'Tagesabschluss', daten: d, speichernText: 'Abschluss speichern',
      schritte: [
        { titel: 'Für welchen Tag?', hinweis: 'Meist heute. Fehlt ein Abschluss von einem früheren Tag, kannst du ihn hier nachholen.',
          zeigen: (box) => {
            const i = eingabe(box, d, 'datum', { type: 'date', max: iso(h) });
            const vorschlaege = [[iso(h), 'Heute']].concat(d.offen.filter((t) => t !== iso(h)).slice(0, 5).map((t) => [t, datumDe(t) + ' (fehlt)']));
            chips(box, vorschlaege, (x) => { d.datum = x; i.value = x; });
          },
          pruefen: () => (!d.datum ? 'Bitte einen Tag wählen.' : d.datum > iso(h) ? 'Der Tag liegt in der Zukunft.' : null) },
        { titel: 'Wechselgeld am Morgen', hinweis: 'Wie viel Geld lag VOR dem Verkauf in der Kasse? Vorgeschlagen ist, was beim letzten Abschluss in der Kasse geblieben ist.', wenn: () => hat('wechselgeld'),
          zeigen: (box) => {
            neuLaden().then(() => { i.value = centText(d.anfang_cent || 0); if (d.vorhanden) box.append(el('p', 'hinweis', 'Für diesen Tag gibt es schon einen Abschluss – er wird ersetzt.')); });
            const i = eingabe(box, d, 'anfang_cent', { inputMode: 'decimal', lesen: (x) => centAus(x) ?? 0, anzeigen: centText }); i.classList.add('betrag'); const zl = el('div', 'betragzeile'); i.replaceWith(zl); zl.append(i, el('span', 'einheit', '€'));
          } },
        { titel: 'Zähle das Geld in der Kasse', hinweis: 'Tippe ein, wie viele Münzen und Scheine es von jeder Sorte sind. Oder unten direkt die Summe, wenn schon gezählt.',
          zeigen: (box) => {
            if (!hat('wechselgeld')) neuLaden();
            const g = el('div', 'zaehler'); const summe = el('p', 'zaehlsumme');
            const direkt = el('input'); direkt.inputMode = 'decimal'; direkt.placeholder = 'oder Summe direkt'; direkt.className = 'gross-eingabe';
            const neu = () => {
              const s = STUECKELUNG.reduce((t, c) => t + c * (d.zaehlung[c] || 0), 0);
              if (s > 0) { d.gezaehlt_cent = s; direkt.value = ''; }
              summe.textContent = 'Gezählt: ' + euro(d.gezaehlt_cent || 0);
            };
            STUECKELUNG.forEach((c) => {
              const f = el('label', 'stueckelung'); f.append(el('span', '', stName(c)));
              const i = el('input'); i.type = 'number'; i.min = '0'; i.inputMode = 'numeric'; i.placeholder = '0'; i.value = d.zaehlung[c] || '';
              i.oninput = () => { d.zaehlung[c] = parseInt(i.value, 10) || 0; neu(); }; f.append(i); g.append(f);
            });
            direkt.oninput = () => { d.zaehlung = {}; g.querySelectorAll('input').forEach((x) => { x.value = ''; }); d.gezaehlt_cent = centAus(direkt.value); summe.textContent = 'Gezählt: ' + euro(d.gezaehlt_cent || 0); };
            if (d.gezaehlt_cent != null && !Object.values(d.zaehlung).some(Boolean)) direkt.value = centText(d.gezaehlt_cent);
            box.append(g, direkt, summe); neu();
          },
          pruefen: () => (d.gezaehlt_cent == null ? 'Bitte das gezählte Geld eintragen (auch 0 ist möglich).' : null) },
        { titel: 'Stimmt das Geld?', hinweis: '',
          zeigen: (box) => {
            const diff = (d.gezaehlt_cent || 0) - soll();
            const dl = el('dl', 'zusammenfassung');
            const zeile = (a, b) => { dl.append(el('dt', '', a), el('dd', '', b)); };
            if (hat('wechselgeld')) zeile('Wechselgeld am Morgen', euro(d.anfang_cent || 0));
            zeile('Einnahmen laut Kasse', euro(d.einnahmen_cent || 0)); zeile('Sollte in der Kasse sein', euro(soll())); zeile('Gezählt', euro(d.gezaehlt_cent || 0));
            box.append(dl);
            const a = el('p', 'ampel ' + (diff === 0 ? 'gut' : Math.abs(diff) <= 200 ? 'knapp' : 'schlecht'));
            a.textContent = diff === 0 ? 'Passt genau – super!' : (diff > 0 ? euro(diff) + ' zu viel. ' : euro(-diff) + ' zu wenig. ')
              + (diff === 0 ? '' : Math.abs(diff) <= 200 ? 'Kleine Differenzen kommen vor (Rückgeld). Bitte kurz notieren.' : 'Bitte noch einmal zählen. Häufige Gründe: Storno vergessen, falsches Rückgeld, Geld schon herausgenommen, Verkäufe noch nicht hochgeladen (iPad ohne WLAN).');
            box.append(a);
            const n = el('label', '', diff ? 'Was könnte der Grund sein? (bitte ausfüllen)' : 'Notiz (freiwillig)');
            const i = el('input'); i.maxLength = 300; i.value = d.notiz; i.oninput = () => { d.notiz = i.value; }; n.append(i); box.append(n);
          },
          pruefen: () => ((d.gezaehlt_cent || 0) !== soll() && !d.notiz.trim() ? 'Bei einer Differenz bitte kurz notieren, was passiert sein könnte.' : null) },
        { titel: 'Geld herausnehmen', hinweis: 'Nimmst du Geld aus der Kasse (z. B. in den Tresor oder zur Bank)? Lass genug Wechselgeld für den nächsten Tag drin.', wenn: () => hat('wechselgeld'),
          zeigen: (box) => {
            const bleibt = el('p', 'zaehlsumme');
            const i = eingabe(box, d, 'entnommen_cent', { inputMode: 'decimal', lesen: (x) => centAus(x) ?? 0, anzeigen: centText }); i.classList.add('betrag'); const zl = el('div', 'betragzeile'); i.replaceWith(zl); zl.append(i, el('span', 'einheit', '€'));
            const neu = () => { bleibt.textContent = 'Bleibt als Wechselgeld in der Kasse: ' + euro((d.gezaehlt_cent || 0) - (d.entnommen_cent || 0)); };
            i.addEventListener('input', neu);
            const vorschlag = Math.max(0, (d.gezaehlt_cent || 0) - (d.anfang_cent || 0));
            chips(box, [[vorschlag, 'Alles außer Wechselgeld (' + euro(vorschlag) + ')'], [0, 'Nichts']], (x) => { d.entnommen_cent = x; i.value = centText(x); neu(); });
            box.append(bleibt); neu();
          },
          pruefen: () => ((d.entnommen_cent || 0) > (d.gezaehlt_cent || 0) ? 'Es kann nicht mehr herausgenommen werden, als in der Kasse ist.' : null) }
      ],
      speichern: async () => {
        await rpc('sf_l_tagesabschluss_speichern', { p_firma: firma.id, p_daten: {
          datum: d.datum, anfang_cent: d.anfang_cent || 0, gezaehlt_cent: d.gezaehlt_cent, entnommen_cent: d.entnommen_cent || 0,
          notiz: d.notiz.trim(), zaehlung: d.zaehlung } });
        return 'ok';
      },
      fertig: () => { melden('Tagesabschluss gespeichert ✓'); if (aktuellerReiter === 'geld') geldLaden(); else if (aktuellerReiter === 'start') startLaden(); }
    });
  }
  $('taAssistent').onclick = () => tagesabschlussAssistent();
  $('sAbschluss').onclick = () => tagesabschlussAssistent();
  $('taCsv').onclick = () => {
    csvLaden('schuelerfirma_tagesabschluesse.csv', ['Tag', 'Einnahmen laut Kasse', 'Wechselgeld morgens', 'Soll', 'Gezählt', 'Differenz', 'Entnommen', 'Bleibt in der Kasse', 'Notiz', 'Erfasst von', 'Erfasst am', 'Zählung'],
      abschluesse.map((a) => [datumDe(a.datum), centText(a.einnahmen_cent), centText(a.anfang_cent), centText(a.soll_cent), centText(a.gezaehlt_cent),
        centText(a.gezaehlt_cent - a.soll_cent), centText(a.entnommen_cent), centText(a.gezaehlt_cent - a.entnommen_cent), a.notiz || '', a.von || '',
        a.erstellt ? new Date(a.erstellt).toLocaleString('de-DE') : '', Object.entries(a.zaehlung || {}).filter(([, n]) => n).map(([c, n]) => n + '×' + stName(+c)).join(' ')]));
  };

  // =====================================================================
  // Team (Verkäufer:innen mit eigenem Code)
  // =====================================================================
  async function teamLaden() {
    const box = $('teamListe'); box.textContent = 'Lade …'; $('teamFehler').textContent = '';
    let t;
    try { t = await rpc('sf_l_team', { p_firma: firma.id }); } catch (e) { box.textContent = e.message; return; }
    box.textContent = '';
    if (!t.gruppen.length) box.append(el('p', 'leise', 'Noch keine Team-Gruppe verknüpft. Lege unter Mein Konto eine Lerngruppe an (z. B. „Willis Café – Team“), trage die Schüler:innen mit Vornamen ein und verknüpfe sie hier.'));
    t.gruppen.forEach((g) => {
      const d = el('div', 'teamgruppe');
      const h = el('h3', '', g.name);
      if (g.zugriff) { const a = el('a', 'knopf klein', 'Mitglieder & Codes'); a.href = '/konto/#gruppe=' + g.id; h.append(a); }
      else h.append(el('span', 'leise', '(Codes verwaltet eine andere Lehrkraft – sie kann dich unter Mein Konto zur Gruppe hinzufügen)'));
      const lo = rolle(el('button', 'knopf klein', 'Verknüpfung lösen'), 'personal'); lo.type = 'button';
      lo.onclick = async () => {
        if (!await fragen('„' + g.name + '“ von der Firma lösen? Die Codes funktionieren dann an der Kasse nicht mehr; Belege bleiben.')) return;
        try { await rpc('sf_l_team_gruppe', { p_firma: firma.id, p_gruppe: g.id, p_an: false }); teamLaden(); } catch (e) { $('teamFehler').textContent = e.message; }
      };
      h.append(lo);
      d.append(h);
      const tab = el('table', 'tabelle'); const k = tab.createTHead().insertRow();
      ['Name', 'Code', 'Zuletzt verkauft', 'Verkäufe 30 Tage', 'Heute'].forEach((x, i) => k.append(el('th', i > 2 ? 'z' : '', x)));
      const tb = tab.createTBody();
      g.mitglieder.forEach((m) => {
        const r = tb.insertRow();
        r.insertCell().textContent = m.name;
        r.insertCell().textContent = !m.code ? 'noch kein Code' : (m.aktiv ? 'aktiv' : 'gesperrt');
        r.insertCell().textContent = m.letzter_verkauf ? new Date(m.letzter_verkauf).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '–';
        if (m.letzter_verkauf) r.cells[2].dataset.wert = new Date(m.letzter_verkauf).getTime();
        const c1 = r.insertCell(); c1.className = 'z'; c1.textContent = m.verkaeufe_30; c1.dataset.wert = m.verkaeufe_30;
        const c2 = r.insertCell(); c2.className = 'z'; c2.textContent = euro(m.heute_cent); c2.dataset.wert = m.heute_cent;
      });
      if (!g.mitglieder.length) { const c = tb.insertRow().insertCell(); c.colSpan = 5; c.className = 'leise'; c.textContent = 'Noch keine Mitglieder.'; }
      else SfTabelle.sortierbar(tab);
      const sc = el('div', 'scroll'); sc.append(tab); d.append(sc);
      box.append(d);
    });
    // Auswahl: eigene/gemeinsame Lerngruppen (Schule), die noch nicht verknüpft sind
    const sel = $('teamGruppe'); sel.textContent = '';
    try {
      const alle = await Lehrkram.lerngruppen({ bereiche: ['schule'] });
      alle.filter((x) => !t.gruppen.some((g) => g.id === x.id)).forEach((x) => { const o = el('option', '', x.name + ' (' + x.mitglieder.length + ')'); o.value = x.id; sel.append(o); });
    } catch (e) { /* ohne Liste */ }
    if (!sel.options.length) { const o = el('option', '', 'keine weitere Lerngruppe – erst unter Mein Konto anlegen'); o.value = ''; sel.append(o); }
  }
  $('teamVerknuepfen').onsubmit = async (e) => {
    e.preventDefault(); $('teamFehler').textContent = '';
    if (!$('teamGruppe').value) return;
    try { await rpc('sf_l_team_gruppe', { p_firma: firma.id, p_gruppe: $('teamGruppe').value, p_an: true }); teamLaden(); }
    catch (err) { $('teamFehler').textContent = err.message; }
  };

  // =====================================================================
  // Auswertung: „Wie läuft’s?“ (Übersicht) und Verkaufszahlen (sortierbar, Spitzenreiter)
  // =====================================================================
  function zeitraum(art) {
    const h = new Date(); let v = new Date(h);
    if (art === 'woche') v.setDate(h.getDate() - ((h.getDay() + 6) % 7));
    if (art === 'monat') v = new Date(h.getFullYear(), h.getMonth(), 1);
    if (art === 'jahr') v = new Date(h.getFullYear(), 0, 1);
    $('von').value = iso(v); $('bis').value = iso(h);
    auswerten();
  }
  document.querySelectorAll('[data-zeitraum]').forEach((b) => { b.onclick = () => zeitraum(b.dataset.zeitraum); });
  $('von').onchange = $('bis').onchange = () => auswerten();
  // Tabelle mit sortierbaren Spalten: spalten = [{ titel, zahl }], zeilen = [[{ text, wert, kl, knoten }]]
  function sortTabelle(spalten, zeilen, start, leer) {
    const t = el('table', 'tabelle'); const k = t.createTHead().insertRow();
    spalten.forEach((s) => k.append(el('th', s.zahl ? 'z' : '', s.titel)));
    const tb = t.createTBody();
    zeilen.forEach((r) => { const tr = tb.insertRow(); r.forEach((c, i) => {
      const td = tr.insertCell(); if (c.knoten) td.append(c.knoten); else td.textContent = c.text != null ? c.text : '';
      if (c.wert != null) td.dataset.wert = c.wert; td.className = (spalten[i].zahl ? 'z ' : '') + (c.kl || '');
    }); });
    if (!zeilen.length) { const c = tb.insertRow().insertCell(); c.colSpan = spalten.length; c.className = 'leise'; c.textContent = leer || 'keine Daten'; }
    else SfTabelle.sortierbar(t, start);
    const s = el('div', 'scroll'); s.append(t); return s;
  }
  async function auswerten() {
    if (!$('von').value) { const h = new Date(); $('von').value = iso(new Date(h.getFullYear(), h.getMonth(), 1)); $('bis').value = iso(h); }
    const box = $('auswertungInhalt'); box.textContent = 'Lade …';
    let a, lg;
    try {
      [a, lg] = await Promise.all([rpc('sf_l_auswertung', { p_firma: firma.id, p_von: $('von').value, p_bis: $('bis').value }),
                                   rpc('sf_l_lager', { p_firma: firma.id, p_tage: 14 })]);
    } catch (e) { box.textContent = e.message; return; }
    box.textContent = '';
    const ek = {}; lg.produkte.forEach((p) => { ek[p.name] = p.ek_cent; });
    const ueberschuss = a.umsatz_cent - (a.einkauf_cent || 0);

    if (hat('uebersicht')) {
      box.append(el('h3', '', 'Wie läuft’s?'));
      const z = el('div', 'zahlen');
      [['Eingenommen', euro(a.umsatz_cent), ''], ['Ausgegeben (Einkäufe)', euro(a.einkauf_cent || 0), ''],
       ['Übrig', euro(ueberschuss), ueberschuss >= 0 ? 'gut' : 'schlecht'], ['Verkäufe', a.belege, ''],
       ['Ø je Verkauf', a.belege ? euro(Math.round(a.umsatz_cent / a.belege)) : '–', ''], ['Stornos', a.stornos + ' (' + euro(a.storno_cent) + ')', '']].forEach(([t, w, k]) => {
        const d = el('div', 'zahl ' + k); d.append(el('span', 'leise', t), el('b', '', String(w))); z.append(d);
      });
      box.append(z);
      box.append(el('p', 'leise', '„Übrig“ = Einnahmen minus alle Einkäufe im Zeitraum (Geld, das tatsächlich übrig ist). Ware, die noch im Lager liegt, ist darin schon als Ausgabe enthalten.'));
      if (a.je_tag.length > 1) {
        box.append(el('h3', '', 'Einnahmen je Tag'));
        const max = Math.max(...a.je_tag.map((t) => t.umsatz_cent), 1);
        const b = el('div', 'balken');
        a.je_tag.forEach((t) => {
          const r = el('div', 'zeile2'); const bar = el('div', 'b'); bar.style.width = Math.max(0, t.umsatz_cent / max * 100) + '%';
          const w = el('div'); w.append(bar);
          r.append(el('span', '', new Date(t.tag + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })), w, el('span', 'z', euro(t.umsatz_cent)));
          b.append(r);
        });
        box.append(b);
      }
    }

    if (hat('verkaufszahlen')) {
      // Spitzenreiter: Gewinn = (Verkaufspreis − Einkaufspreis Ø) × verkaufte Stück
      const prod = a.je_produkt.filter((p) => p.menge).map((p) => {
        const e = ek[p.name];
        const gewinn = e != null ? p.umsatz_cent - p.menge * e : null;
        return Object.assign({}, p, { ek: e, gewinn, stueck: e != null && p.menge ? Math.round(gewinn / p.menge) : null });
      });
      const mitGewinn = prod.filter((p) => p.gewinn != null).sort((x, y) => y.gewinn - x.gewinn);
      const maxG = Math.max(1, ...mitGewinn.map((p) => p.gewinn));
      const platz = {}; mitGewinn.slice(0, 3).forEach((p, i) => { if (p.gewinn > 0) platz[p.name] = i + 1; });
      const kopf = el('div', 'werkzeug'); kopf.append(el('h3', 'flex', 'Verkaufszahlen je Produkt'), el('span', 'leise', 'Spaltenüberschrift antippen zum Sortieren'));
      box.append(kopf);
      if (mitGewinn.length) {
        const sp = el('div', 'spitzen');
        mitGewinn.slice(0, 3).filter((p) => p.gewinn > 0).forEach((p, i) => {
          const k = el('div', 'spitze platz' + (i + 1));
          k.append(el('span', 'rang', (i + 1) + '. Platz'), el('b', '', p.name), el('span', '', euro(p.gewinn) + ' Gewinn'),
            el('span', 'leise', p.menge + ' Stück × ' + euro(p.stueck) + ' je Stück'));
          sp.append(k);
        });
        box.append(sp);
      }
      const indikator = (p) => {
        if (p.gewinn == null) return null;
        const w = el('div', 'indikator'); const b = el('div', 'ib' + (p.gewinn < 0 ? ' neg' : '')); b.style.width = Math.max(2, Math.abs(p.gewinn) / maxG * 100) + '%';
        w.append(b); if (platz[p.name]) w.append(el('span', 'stern', '★ ' + platz[p.name])); return w;
      };
      box.append(sortTabelle(
        [{ titel: 'Produkt' }, { titel: 'Stück', zahl: true }, { titel: 'Einnahmen', zahl: true }, { titel: 'VK Ø', zahl: true }, { titel: 'EK Ø', zahl: true },
         { titel: 'Gewinn/Stück', zahl: true }, { titel: 'Gewinn', zahl: true }, { titel: 'Spitzenreiter' }],
        prod.map((p) => [{ text: p.name }, { text: p.menge, wert: p.menge }, { text: euro(p.umsatz_cent), wert: p.umsatz_cent },
          { text: euro(Math.round(p.umsatz_cent / p.menge)), wert: Math.round(p.umsatz_cent / p.menge) },
          { text: p.ek != null ? euro(p.ek) : '–', wert: p.ek }, { text: p.stueck != null ? euro(p.stueck) : '–', wert: p.stueck },
          { text: p.gewinn != null ? euro(p.gewinn) : '–', wert: p.gewinn, kl: p.gewinn != null && p.gewinn < 0 ? 'schlecht' : '' },
          { knoten: indikator(p), wert: p.gewinn }]),
        { spalte: 6, richtung: 'ab' }, 'keine Verkäufe im Zeitraum'));
      box.append(el('p', 'leise', 'Spitzenreiter = die drei Produkte mit dem meisten Gewinn (Verkaufspreis − durchschnittlicher Einkaufspreis) × Stückzahl. Der Balken zeigt den Gewinn im Vergleich zum besten Produkt.'
        + (prod.some((p) => p.gewinn == null) ? ' „–“: für dieses Produkt ist noch kein Einkaufspreis bekannt' + (hat('einkauf_produkte') ? '.' : ' (dafür muss „Produkte im Einkauf“ freigeschaltet sein).') : '')));
      const zwei = el('div', 'zwei');
      const w1 = el('div'); w1.append(el('h3', '', 'Je Tag'), sortTabelle([{ titel: 'Tag' }, { titel: 'Verkäufe', zahl: true }, { titel: 'Einnahmen', zahl: true }],
        a.je_tag.map((t) => [{ text: new Date(t.tag + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }), wert: +t.tag.replace(/-/g, '') },
          { text: t.belege, wert: t.belege }, { text: euro(t.umsatz_cent), wert: t.umsatz_cent }]), { spalte: 0, richtung: 'ab' }, 'keine Verkäufe'));
      const w2 = el('div'); w2.append(el('h3', '', 'Je Verkäufer:in'), sortTabelle([{ titel: 'Name' }, { titel: 'Verkäufe', zahl: true }, { titel: 'Einnahmen', zahl: true }],
        a.je_kasse.map((k) => [{ text: k.kasse }, { text: k.belege, wert: k.belege }, { text: euro(k.umsatz_cent), wert: k.umsatz_cent }]), { spalte: 2, richtung: 'ab' }, 'keine Verkäufe'));
      zwei.append(w1, w2); box.append(zwei);
    }
    if (hat('jahresuebersicht')) {
      box.append(el('h3', '', 'Jahresübersicht'));
      box.append(el('p', 'leise', 'Kommt als Nächstes: Einnahmen und Ausgaben je Monat und nach Art der Ausgabe – als Grundlage für Kassenwart bzw. Steuerberatung.'));
    }
    box.append(el('p', 'leise', 'Stornos sind eigene Gegenbuchungen; Belege werden nie gelöscht. Gezählt wird nach der Uhrzeit an der Kasse.'));
  }
  $('csv').onclick = async () => {
    try {
      const rows = await rpc('sf_l_buchungen', { p_firma: firma.id, p_von: $('von').value, p_bis: $('bis').value });
      csvLaden('schuelerfirma_verkaeufe_' + $('von').value + '_bis_' + $('bis').value + '.csv',
        ['Datum', 'Uhrzeit', 'Beleg', 'Art', 'Storno von', 'Verkauft von', 'Pos', 'Produkt', 'Menge', 'Einzelpreis', 'Betrag', 'USt %', 'Abgleich'],
        rows.map((r) => { const d = new Date(r.zeit);
          return [d.toLocaleDateString('de-DE'), d.toLocaleTimeString('de-DE'), r.beleg, r.art, r.bezug || '', r.kasse, r.nr, r.name,
                  r.menge, centText(r.preis_cent), centText(r.betrag_cent), r.ust, new Date(r.eingang).toLocaleString('de-DE')]; }));
    } catch (e) { alert(e.message); }
  };

  // =====================================================================
  // Einstellungen
  // =====================================================================
  function freigeschaltetZeigen() {
    const ul = $('freigeschaltet'); ul.textContent = '';
    Object.keys(SF_FUNKTIONEN.STUFEN).forEach((s) => {
      const an = SF_FUNKTIONEN.liste.filter((f) => String(f.stufe) === s && hat(f.id));
      if (an.length) ul.append(el('li', '', SF_FUNKTIONEN.STUFEN[s] + ': ' + an.map((f) => f.name).join(', ')));
    });
    if (!ul.children.length) ul.append(el('li', 'leise', 'Noch nichts freigeschaltet.'));
  }
  async function lehrkraefteLaden() {
    freigeschaltetZeigen();
    const t = $('lehrkraefte'); t.textContent = ''; $('kollegeFehler').textContent = '';
    let liste;
    try { liste = await rpc('sf_l_lehrkraefte', { p_firma: firma.id }); } catch (e) { t.textContent = e.message; return; }
    const k = t.createTHead().insertRow();
    ['Lehrkraft'].concat(ROLLEN.map((r) => r[1])).concat(['']).forEach((x, i) => k.append(el('th', i ? 'z' : '', x)));
    const tb = t.createTBody();
    const leitung = darf('leitung');
    if (!hat('rollen')) [...k.cells].slice(1).forEach((c) => c.classList.add('aus-fn'));
    liste.forEach((l) => {
      const r = tb.insertRow();
      r.insertCell().textContent = (l.anzeigename ? l.anzeigename + ' · ' : '') + l.email + (l.ich ? ' (du)' : '');
      const boxen = ROLLEN.map(([ro, n]) => {
        const c = r.insertCell(); c.className = 'z';
        const i = el('input'); i.type = 'checkbox'; i.checked = l.rollen.includes(ro); i.disabled = !leitung; i.value = ro;
        i.setAttribute('aria-label', n + ' für ' + l.email); c.append(i); return i;
      });
      const c = r.insertCell();
      if (!hat('rollen')) [...r.cells].slice(1).forEach((x) => x.classList.add('aus-fn'));
      if (leitung && hat('rollen')) {
        const sp = el('button', 'knopf klein', 'Speichern'); sp.type = 'button';
        sp.onclick = async () => {
          const rollen = boxen.filter((i) => i.checked).map((i) => i.value);
          if (!rollen.length && !await fragen(l.email + ' aus der Firma entfernen?')) return;
          try { await rpc('sf_l_lehrkraft_setzen', { p_firma: firma.id, p_email: l.email, p_rollen: rollen }); if (l.ich) laden(firma.id); else lehrkraefteLaden(); }
          catch (e) { $('kollegeFehler').textContent = e.message; }
        };
        c.append(sp);
      }
    });
  }
  $('kollegeForm').onsubmit = async (e) => {
    e.preventDefault(); $('kollegeFehler').textContent = '';
    try {
      await rpc('sf_l_lehrkraft_setzen', { p_firma: firma.id, p_email: $('kollegeMail').value, p_rollen: hat('rollen') ? ['verkauf'] : ['leitung'] });
      $('kollegeMail').value = ''; lehrkraefteLaden();
    } catch (err) { $('kollegeFehler').textContent = err.message; }
  };
  $('umbenennenForm').onsubmit = async (e) => {
    e.preventDefault();
    try { await rpc('sf_l_firma_umbenennen', { p_firma: firma.id, p_name: $('firmaName').value }); laden(firma.id); }
    catch (err) { alert(err.message); }
  };

  laden();
})();
