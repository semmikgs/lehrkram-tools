/* Schülerfirma – Verwaltung für Lehrkräfte (nur KGS-Konten) */
(function () {
  'use strict';
  const TOOL = 'schuelerfirma';
  const $ = (id) => document.getElementById(id);
  const L = Lehrkram.lehrkraft;
  const rpc = (fn, args) => L.rpc(fn, args || {}, 'public');
  const euro = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  let start = null;        // { darf, firmen }
  let firma = null;        // gewählte Firma
  let produkte = [];
  let bearbeitet = null;   // Produkt im Dialog
  let bildNeu;             // undefined = unverändert, '' = entfernen, sonst Daten-URL

  Lehrkram.layout.anwenden(TOOL);
  Lehrkram.kopf($('kopf'), { tool: TOOL, titel: 'Schülerfirma', untertitel: 'Verwaltung', welt: 'schule' });

  function hinweis(html) {
    ['neu', 'firma'].forEach((id) => { $(id).hidden = true; });
    const h = $('hinweis'); h.hidden = false; h.textContent = '';
    html.forEach((x) => h.append(x));
  }

  async function laden(waehlen) {
    if (!L.get()) {
      const a = el('a', 'knopf haupt', 'Anmelden'); a.href = '/konto/?zurueck=' + encodeURIComponent(location.pathname);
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
    $('hinweis').hidden = true;
    if (!start.firmen.length) { neuZeigen(); return; }
    const gemerkt = waehlen || localStorage.getItem('sf.firma');
    firma = start.firmen.find((f) => f.id === gemerkt) || start.firmen[0];
    try { localStorage.setItem('sf.firma', firma.id); } catch (e) { /* privat */ }
    const w = $('firmaWahl'); w.textContent = '';
    start.firmen.forEach((f) => { const o = el('option', '', f.name); o.value = f.id; o.selected = f.id === firma.id; w.append(o); });
    w.hidden = start.firmen.length < 2;
    $('neu').hidden = true; $('firma').hidden = false;
    $('firmaTitel').textContent = firma.name;
    $('firmaName').value = firma.name;
    $('gruppenName').textContent = firma.gruppenname;
    $('kasseNeu').hidden = !firma.besitzer;
    $('kollegeForm').hidden = !firma.besitzer;
    reiterZeigen(location.hash.slice(1) || 'produkte');
  }

  // ---------- Neue Firma ----------
  async function neuZeigen() {
    $('neu').hidden = false; $('firma').hidden = true;
    const sel = $('neuGruppe'); sel.textContent = '';
    try {
      const g = await Lehrkram.lerngruppen({ bereiche: ['schule'] });
      g.forEach((x) => { const o = el('option', '', x.name + ' (' + x.mitglieder.length + ')'); o.value = x.id; sel.append(o); });
    } catch (e) { /* ohne Liste */ }
    if (!sel.options.length) { sel.disabled = true; sel.append(el('option', '', 'keine Gruppen vorhanden')); }
  }
  $('neuForm').onsubmit = async (e) => {
    e.preventDefault();
    $('neuFehler').textContent = '';
    const name = $('neuName').value.trim();
    try {
      let gruppe;
      if (document.querySelector('[name=gruppeArt]:checked').value === 'neu') {
        const n = +$('neuAnzahl').value;
        const g = await Lehrkram.lerngruppeAnlegen('Kassen ' + name, 'schule',
          Array.from({ length: n }, (_, i) => ({ alias: 'Kasse ' + (i + 1) })));
        gruppe = g.id;
      } else {
        gruppe = $('neuGruppe').value;
        if (!gruppe || $('neuGruppe').disabled) throw new Error('Bitte eine Gruppe wählen.');
      }
      const id = await rpc('sf_l_firma_anlegen', { p_name: name, p_lerngruppe: gruppe });
      location.hash = 'kassen';
      await laden(id);
    } catch (err) { $('neuFehler').textContent = err.message; }
  };
  $('firmaWahl').onchange = () => laden($('firmaWahl').value);

  // ---------- Reiter ----------
  function reiterZeigen(name) {
    if (!document.querySelector('[data-teil="' + name + '"]')) name = 'produkte';
    document.querySelectorAll('.reiter button').forEach((b) => b.setAttribute('aria-selected', b.dataset.reiter === name));
    document.querySelectorAll('[data-teil]').forEach((s) => { s.hidden = s.dataset.teil !== name; });
    history.replaceState(null, '', '#' + name);
    ({ produkte: produkteLaden, kassen: kassenLaden, auswertung: auswerten, einstellungen: kollegenLaden })[name]();
  }
  document.querySelectorAll('.reiter button').forEach((b) => { b.onclick = () => reiterZeigen(b.dataset.reiter); });

  // ---------- Produkte ----------
  function kachel(p) {
    const k = el('div', 'kachel');
    const bild = el('div', 'bild');
    if (p.farbe) bild.style.setProperty('--kachel', p.farbe);
    if (p.bild) { const i = el('img'); i.alt = ''; i.src = p.bild; bild.append(i); }
    else bild.append(el('span', '', (p.name || '?').slice(0, 2).toUpperCase()));
    const t = el('div', 'text');
    t.append(el('span', 'name', p.name || 'Neues Produkt'), el('span', 'preis', euro(p.preis_cent || 0)));
    k.append(bild, t);
    return k;
  }
  async function produkteLaden() {
    try { produkte = await rpc('sf_l_produkte', { p_firma: firma.id }); }
    catch (e) { $('produktSeiten').textContent = e.message; return; }
    produkteZeichnen();
  }
  function produkteZeichnen() {
    const box = $('produktSeiten'); box.textContent = '';
    const aktiv = produkte.filter((p) => p.aktiv);
    const seiten = [...new Set([1].concat(aktiv.map((p) => p.seite)))].sort();
    seiten.forEach((s) => {
      box.append(el('h2', '', 'Seite ' + s));
      const liste = el('div', 'pliste');
      const dieser = aktiv.filter((p) => p.seite === s).sort((a, b) => a.position - b.position);
      if (!dieser.length) liste.append(el('p', 'leise', 'Noch keine Produkte.'));
      dieser.forEach((p, i) => {
        const t = el('div', 'ptile');
        const k = kachel(p); k.setAttribute('role', 'button'); k.tabIndex = 0; k.onclick = () => bearbeiten(p);
        const pf = el('div', 'pfeile');
        const l = el('button', 'knopf klein', '◀'); l.disabled = i === 0; l.setAttribute('aria-label', 'nach vorn');
        const r = el('button', 'knopf klein', '▶'); r.disabled = i === dieser.length - 1; r.setAttribute('aria-label', 'nach hinten');
        l.onclick = () => tauschen(dieser, i, i - 1); r.onclick = () => tauschen(dieser, i, i + 1);
        pf.append(l, r);
        t.append(k, pf); liste.append(t);
      });
      box.append(liste);
    });
    const weg = produkte.filter((p) => !p.aktiv);
    $('ausgeblendet').hidden = !weg.length;
    const wl = $('ausgeblendetListe'); wl.textContent = '';
    weg.forEach((p) => {
      const t = el('div', 'ptile'); t.append(kachel(p));
      const b = el('button', 'knopf klein', 'Wieder anzeigen');
      b.onclick = async () => { await rpc('sf_l_produkt_speichern', { p_firma: firma.id, p_daten: Object.assign({}, p, { aktiv: true }) }); produkteLaden(); };
      t.append(b); wl.append(t);
    });
  }
  async function tauschen(liste, a, b) {
    const neu = liste.slice(); [neu[a], neu[b]] = [neu[b], neu[a]];
    await rpc('sf_l_produkte_ordnen', { p_firma: firma.id, p_liste: neu.map((p, i) => ({ id: p.id, seite: p.seite, position: i + 1 })) });
    produkteLaden();
  }

  function vorschau() {
    const p = { name: $('pName').value, preis_cent: preisCent() || 0, farbe: $('pFarbe').value,
                bild: bildNeu === undefined ? (bearbeitet && bearbeitet.bild) : bildNeu };
    const v = $('pVorschau'); v.replaceWith(Object.assign(kachel(p), { id: 'pVorschau' }));
  }
  function preisCent() {
    const t = $('pPreis').value.replace(/\s|€/g, '').replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    return Math.round(parseFloat(t) * 100);
  }
  function bearbeiten(p) {
    bearbeitet = p || null; bildNeu = undefined;
    $('pTitel').textContent = p ? 'Produkt bearbeiten' : 'Neues Produkt';
    $('pName').value = p ? p.name : '';
    $('pPreis').value = p ? (p.preis_cent / 100).toFixed(2).replace('.', ',') : '';
    $('pFarbe').value = (p && p.farbe) || '#e0a030';
    $('pSeite').value = String(p ? p.seite : 1);
    $('pUst').value = String(p ? p.ust : 0);
    $('pBild').value = '';
    $('pEntfernen').hidden = !p;
    $('pFehler').textContent = '';
    vorschau();
    $('produktDialog').showModal();
  }
  $('produktNeu').onclick = () => bearbeiten(null);
  $('pAbbrechen').onclick = () => $('produktDialog').close();
  ['pName', 'pPreis', 'pFarbe'].forEach((id) => { $(id).oninput = vorschau; });
  $('pBildWeg').onclick = () => { bildNeu = ''; $('pBild').value = ''; vorschau(); };

  // Bild verkleinern und als JPEG speichern (kein SVG, max. ~60 KB)
  $('pBild').onchange = () => {
    const f = $('pBild').files[0];
    if (!f) return;
    const img = new Image();
    const url = URL.createObjectURL(f);
    img.onload = () => {
      const max = 320;
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.round(img.width * s), h = Math.round(img.height * s);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
      bildNeu = c.toDataURL('image/jpeg', 0.82);
      URL.revokeObjectURL(url); vorschau();
    };
    img.onerror = () => { $('pFehler').textContent = 'Dieses Bild kann der Browser nicht lesen (PNG, JPEG oder WebP verwenden).'; URL.revokeObjectURL(url); };
    img.src = url;
  };

  $('produktForm').onsubmit = async (e) => {
    e.preventDefault();
    const preis = preisCent();
    if (preis == null || preis > 100000) { $('pFehler').textContent = 'Preis bitte so eingeben: 1,20'; return; }
    const d = {
      id: bearbeitet ? bearbeitet.id : null, name: $('pName').value.trim(), preis_cent: preis,
      ust: +$('pUst').value, farbe: $('pFarbe').value, seite: +$('pSeite').value,
      bild: bildNeu === undefined ? ((bearbeitet && bearbeitet.bild) || '') : bildNeu
    };
    if (bearbeitet && d.seite !== bearbeitet.seite) d.position = 999;
    try {
      await rpc('sf_l_produkt_speichern', { p_firma: firma.id, p_daten: d });
      $('produktDialog').close(); produkteLaden();
    } catch (err) { $('pFehler').textContent = err.message; }
  };
  $('pEntfernen').onclick = async () => {
    if (!bearbeitet || !confirm('„' + bearbeitet.name + '“ entfernen?')) return;
    try {
      const r = await rpc('sf_l_produkt_entfernen', { p_firma: firma.id, p_id: bearbeitet.id });
      $('produktDialog').close();
      if (r === 'ausgeblendet') alert('Das Produkt wurde schon verkauft. Es wird nur ausgeblendet, damit die Belege vollständig bleiben.');
      produkteLaden();
    } catch (err) { $('pFehler').textContent = err.message; }
  };

  // ---------- Kassen ----------
  async function kassenLaden() {
    const t = $('kassenTabelle'); t.textContent = '';
    let liste;
    try { liste = await rpc('sf_l_kassen', { p_firma: firma.id }); } catch (e) { t.textContent = e.message; return; }
    const kopf = t.createTHead().insertRow();
    ['Kasse', 'Code', 'Letzter Abgleich', 'Heute'].forEach((x) => kopf.append(el('th', '', x)));
    const tb = t.createTBody();
    liste.forEach((k) => {
      const r = tb.insertRow();
      r.insertCell().textContent = k.name;
      r.insertCell().textContent = !k.code ? 'noch kein Code' : (k.aktiv ? 'aktiv' : 'gesperrt');
      r.insertCell().textContent = k.letzter_eingang ? new Date(k.letzter_eingang).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '–';
      const c = r.insertCell(); c.className = 'z'; c.textContent = euro(k.heute_cent);
    });
  }
  $('kasseNeu').onclick = async () => {
    try {
      const n = (await rpc('sf_l_kassen', { p_firma: firma.id })).length + 1;
      await Lehrkram.mitgliederHinzufuegen(firma.lerngruppe, [{ alias: 'Kasse ' + n }]);
      kassenLaden();
    } catch (e) { alert(e.message); }
  };

  // ---------- Auswertung ----------
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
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
  async function auswerten() {
    if (!$('von').value) { const h = iso(new Date()); $('von').value = h; $('bis').value = h; }
    const box = $('auswertungInhalt'); box.textContent = 'Lade …';
    let a;
    try { a = await rpc('sf_l_auswertung', { p_firma: firma.id, p_von: $('von').value, p_bis: $('bis').value }); }
    catch (e) { box.textContent = e.message; return; }
    box.textContent = '';
    const z = el('div', 'zahlen');
    [['Einnahmen', euro(a.umsatz_cent)], ['Verkäufe', a.belege], ['Stornos', a.stornos + ' (' + euro(a.storno_cent) + ')'],
     ['Ø je Verkauf', a.belege ? euro(Math.round((a.umsatz_cent) / a.belege)) : '–']].forEach(([t, w]) => {
      const d = el('div', 'zahl'); d.append(el('span', 'leise', t), el('b', '', String(w))); z.append(d);
    });
    box.append(z);
    const tabelle = (titel, kopf, zeilen) => {
      const w = el('div'); w.append(el('h3', '', titel));
      const t = el('table', 'tabelle'); const k = t.createTHead().insertRow();
      kopf.forEach((x, i) => k.append(el('th', i ? 'z' : '', x)));
      const tb = t.createTBody();
      zeilen.forEach((r) => { const tr = tb.insertRow(); r.forEach((x, i) => { const c = tr.insertCell(); c.textContent = x; if (i) c.className = 'z'; }); });
      if (!zeilen.length) { const c = tb.insertRow().insertCell(); c.colSpan = kopf.length; c.textContent = 'keine Verkäufe'; c.className = 'leise'; }
      w.append(t); return w;
    };
    const zwei = el('div', 'zwei');
    zwei.append(tabelle('Je Produkt', ['Produkt', 'Menge', 'Einnahmen'], a.je_produkt.filter((p) => p.menge).map((p) => [p.name, p.menge, euro(p.umsatz_cent)])));
    const rechts = el('div');
    rechts.append(tabelle('Je Tag', ['Tag', 'Verkäufe', 'Einnahmen'], a.je_tag.map((t) => [new Date(t.tag + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }), t.belege, euro(t.umsatz_cent)])));
    rechts.append(tabelle('Je Kasse', ['Kasse', 'Verkäufe', 'Einnahmen'], a.je_kasse.map((k) => [k.kasse, k.belege, euro(k.umsatz_cent)])));
    zwei.append(rechts);
    box.append(zwei);
    box.append(el('p', 'leise', 'Stornos sind eigene Gegenbuchungen; Belege werden nie gelöscht. Gezählt wird nach der Uhrzeit an der Kasse.'));
  }
  $('csv').onclick = async () => {
    try {
      const rows = await rpc('sf_l_buchungen', { p_firma: firma.id, p_von: $('von').value, p_bis: $('bis').value });
      const zahl = (c) => (c / 100).toFixed(2).replace('.', ',');
      const feld = (v) => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      const kopf = ['Datum', 'Uhrzeit', 'Beleg', 'Art', 'Storno von', 'Kasse', 'Pos', 'Produkt', 'Menge', 'Einzelpreis', 'Betrag', 'USt %', 'Abgleich'];
      const zeilen = rows.map((r) => {
        const d = new Date(r.zeit);
        return [d.toLocaleDateString('de-DE'), d.toLocaleTimeString('de-DE'), r.beleg, r.art, r.bezug || '', r.kasse, r.nr, r.name,
                r.menge, zahl(r.preis_cent), zahl(r.betrag_cent), r.ust, new Date(r.eingang).toLocaleString('de-DE')].map(feld).join(';');
      });
      const blob = new Blob(['﻿' + [kopf.join(';')].concat(zeilen).join('\r\n')], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = 'schuelerfirma_' + $('von').value + '_bis_' + $('bis').value + '.csv';
      document.body.append(a); a.click(); a.remove();
    } catch (e) { alert(e.message); }
  };

  // ---------- Einstellungen ----------
  async function kollegenLaden() {
    const ul = $('kollegen'); ul.textContent = '';
    let liste;
    try { liste = await rpc('sf_l_kollegen', { p_firma: firma.id }); } catch (e) { ul.textContent = e.message; return; }
    liste.forEach((k) => {
      const li = el('li', '', k.email + (k.besitzer ? ' (Kassen-Gruppe)' : '') + (k.ich ? ' – du' : ''));
      if (firma.besitzer && !k.besitzer) {
        const b = el('button', 'knopf klein', 'Entfernen');
        b.onclick = async () => { await rpc('sf_l_kollege', { p_firma: firma.id, p_email: k.email, p_an: false }); kollegenLaden(); };
        li.append(b);
      }
      ul.append(li);
    });
  }
  $('kollegeForm').onsubmit = async (e) => {
    e.preventDefault(); $('kollegeFehler').textContent = '';
    try {
      await rpc('sf_l_kollege', { p_firma: firma.id, p_email: $('kollegeMail').value, p_an: true });
      $('kollegeMail').value = ''; kollegenLaden();
    } catch (err) { $('kollegeFehler').textContent = err.message; }
  };
  $('umbenennenForm').onsubmit = async (e) => {
    e.preventDefault();
    try { await rpc('sf_l_firma_umbenennen', { p_firma: firma.id, p_name: $('firmaName').value }); laden(firma.id); }
    catch (err) { alert(err.message); }
  };

  laden();
})();
