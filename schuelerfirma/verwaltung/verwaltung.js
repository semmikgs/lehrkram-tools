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

  let start = null;        // { darf, firmen }
  let firma = null;        // gewählte Firma
  let produkte = [];
  let gruppen = [];
  let lager = null;        // Ergebnis von sf_l_lager
  let bearbeitet = null;   // Produkt im Dialog
  let bildNeu;             // undefined = unverändert, '' = entfernen, sonst Daten-URL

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
  // Kachel wie an der Kasse: Foto mit Schrift im unteren Viertel, sonst Gruppenfarbe mit Schrift in der Mitte
  function kachel(p) {
    const k = el('div', 'kachel ' + (p.bild ? 'mit-bild' : 'ohne-bild'));
    k.style.setProperty('--kachel', p.farbe || STANDARDFARBE);
    if (p.bild) { const i = el('img'); i.alt = ''; i.src = p.bild; k.append(i); }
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
    $('admin').hidden = !start.admin;
    if (start.admin) adminLaden();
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
    const rb = $('meineRollen'); rb.textContent = '';
    ROLLEN.filter(([r]) => firma.rollen.includes(r)).forEach(([, n]) => rb.append(el('span', 'rolle', n)));
    produkte = []; gruppen = []; lager = null;
    reiterZeigen(location.hash.slice(1) || 'produkte');
  }
  $('firmaWahl').onchange = () => laden($('firmaWahl').value);

  // ---------- Seiten-Admin ----------
  async function adminLaden() {
    const box = $('adminListe'); box.textContent = 'Lade …';
    let liste;
    try { liste = await rpc('sf_a_firmen'); } catch (e) { box.textContent = e.message; return; }
    box.textContent = '';
    if (!liste.length) box.append(el('p', 'leise', 'Noch keine Schülerfirma.'));
    liste.forEach((f) => {
      const d = el('div', 'afirma');
      d.append(el('b', '', f.name), el('span', 'leise', ' · ' + f.belege + ' Belege · ' + f.gruppen + ' Team-Gruppe(n)'));
      if (f.ohne_leitung) d.append(el('p', 'fehler', 'Diese Firma hat keine Leitung mehr (z. B. Konto gelöscht) – bitte unten eine Lehrkraft mit Rolle Leitung zuordnen.'));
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
      d.append(form, el('p', 'leise', 'Ohne Häkchen = aus der Firma entfernen.'), f2);
      box.append(d);
    });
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
  const REITER = { produkte: produkteLaden, lager: lagerLaden, einkauf: einkaufReiter, auswertung: auswerten, team: teamLaden, einstellungen: lehrkraefteLaden };
  function reiterZeigen(name) {
    if (!REITER[name]) name = 'produkte';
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
  }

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
                bild: bildNeu === undefined ? (bearbeitet && bearbeitet.bild) : bildNeu };
    const box = $('pVorschauBox'); box.textContent = ''; box.append(kachel(p));
  }
  function bearbeiten(p) {
    bearbeitet = p || null; bildNeu = undefined;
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
      bild: bildNeu === undefined ? ((bearbeitet && bearbeitet.bild) || '') : bildNeu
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
    einkaufslisteZeichnen();
    korrekturenLaden();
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
      ? 'In den letzten ' + lager.tage + ' Tagen wurde an ' + lager.verkaufstage + ' Tag(en) verkauft. „Je Tag“ ist der Schnitt dieser Verkaufstage, „reicht“ zählt Verkaufstage.'
      : 'In den letzten ' + lager.tage + ' Tagen wurde nichts verkauft.';
    const kopf = t.createTHead().insertRow();
    const spalten = inventur ? ['Produkt', 'Bestand laut Liste', 'Gezählt']
      : ['Produkt', 'Bestand', 'Mindest', 'Verkauft', 'Je Tag', 'Reicht', 'EK Ø', 'VK', 'Gewinn/Stk.', ''];
    spalten.forEach((x, i) => kopf.append(el('th', i ? 'z' : '', x)));
    const tb = t.createTBody();
    lager.produkte.forEach((p) => {
      const r = tb.insertRow();
      if (!inventur && knapp(p)) r.className = p.bestand <= 0 ? 'leer' : 'knapp';
      const c0 = r.insertCell(); const dot = el('span', 'punkt'); dot.style.background = p.farbe || STANDARDFARBE;
      c0.append(dot, document.createTextNode(p.name));
      if (p.gruppe_name) c0.append(el('span', 'leise', ' · ' + p.gruppe_name));
      const zelle = (v) => { const c = r.insertCell(); c.className = 'z'; c.textContent = v; return c; };
      if (inventur) {
        zelle(p.bestand == null ? '–' : p.bestand);
        const c = zelle(''); const i = el('input'); i.type = 'number'; i.min = '0'; i.inputMode = 'numeric'; i.dataset.produkt = p.id;
        i.placeholder = p.bestand == null ? '' : String(Math.max(p.bestand, 0)); i.setAttribute('aria-label', 'Gezählt ' + p.name);
        c.append(i);
        return;
      }
      zelle(p.bestand == null ? '–' : p.bestand);
      zelle(p.mindestbestand == null ? '' : p.mindestbestand);
      zelle(p.verkauft);
      zelle(p.je_tag ? String(p.je_tag).replace('.', ',') : '0');
      zelle(reichweite(p));
      zelle(p.ek_cent == null ? '–' : euro(p.ek_cent));
      zelle(euro(p.preis_cent));
      zelle(p.ek_cent == null ? '–' : euro(p.preis_cent - p.ek_cent) + (p.preis_cent ? ' (' + Math.round((p.preis_cent - p.ek_cent) / p.preis_cent * 100) + ' %)' : ''));
      const c = zelle(''); const b = rolle(el('button', 'knopf klein', '±'), 'verkauf'); b.type = 'button'; b.setAttribute('aria-label', 'Bestand von ' + p.name + ' korrigieren');
      b.onclick = () => korrigieren(p); c.append(b);
    });
    if (!lager.produkte.length) { const c = tb.insertRow().insertCell(); c.colSpan = spalten.length; c.className = 'leise'; c.textContent = 'Noch keine Produkte.'; }
    $('inventurKnopf').hidden = inventur; $('inventurSpeichern').hidden = !inventur; $('inventurAbbrechen').hidden = !inventur;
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
      reiterZeigen('einkauf');
      einkaufFormular(zeilen);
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
  // Einkauf
  // =====================================================================
  let ekBild = null;
  async function einkaufReiter() {
    if (!produkte.length) { try { produkte = await rpc('sf_l_produkte', { p_firma: firma.id }); } catch (e) { /* weiter */ } }
    if (!lager) { try { lager = await rpc('sf_l_lager', { p_firma: firma.id, p_tage: 14 }); } catch (e) { /* weiter */ } }
    if (!$('ekZeilen').tBodies[0].rows.length) einkaufFormular([]);
    if (!$('ekVon').value) { const h = new Date(); $('ekVon').value = iso(new Date(h.getFullYear(), 0, 1)); $('ekBis').value = iso(h); }
    einkaeufeLaden();
  }
  function ekPreisVorschlag(pid) {
    const p = lager && lager.produkte.find((x) => x.id === pid);
    return p ? (p.letzter_ek_cent || p.ek_cent || '') : '';
  }
  function einkaufFormular(zeilen) {
    $('ekDatum').value = iso(new Date());
    $('ekLaden').value = ''; $('ekNotiz').value = ''; $('ekBild').value = ''; ekBild = null; $('ekVorschau').hidden = true;
    $('ekFehler').textContent = '';
    const tb = $('ekZeilen').tBodies[0]; tb.textContent = '';
    (zeilen.length ? zeilen : [{}, {}, {}]).forEach(ekZeile);
    ekSumme();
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
  }
  $('ekZeileNeu').onclick = () => ekZeile({});
  $('ekBild').onchange = async () => {
    const f = $('ekBild').files[0]; if (!f) { ekBild = null; $('ekVorschau').hidden = true; return; }
    try { ekBild = await bildLesen(f, 1400, 0.7); $('ekVorschau').src = ekBild; $('ekVorschau').hidden = false; }
    catch (e) { $('ekFehler').textContent = e.message; }
  };
  $('einkaufForm').onsubmit = async (e) => {
    e.preventDefault(); $('ekFehler').textContent = '';
    const pos = ekPositionen().filter((p) => p.produkt || p.menge || p.preis_cent);
    const falsch = pos.find((p) => !p.produkt || !(p.menge > 0) || p.preis_cent == null);
    if (!pos.length) { $('ekFehler').textContent = 'Bitte mindestens ein Produkt mit Menge und Preis eintragen.'; return; }
    if (falsch) { $('ekFehler').textContent = 'Jede Zeile braucht Produkt, Menge und Preis je Stück (z. B. 0,45).'; return; }
    try {
      await rpc('sf_l_einkauf_speichern', { p_firma: firma.id, p_daten: {
        datum: $('ekDatum').value, laden: $('ekLaden').value, notiz: $('ekNotiz').value, bild: ekBild || '',
        positionen: pos.map((p) => ({ produkt: p.produkt, menge: p.menge, preis_cent: p.preis_cent })) } });
      lager = null;
      einkaufFormular([]);
      try { lager = await rpc('sf_l_lager', { p_firma: firma.id, p_tage: 14 }); } catch (err) { /* weiter */ }
      einkaeufeLaden();
      $('ekFehler').textContent = '';
      $('ekSumme').textContent = 'gespeichert ✓';
    } catch (err) { $('ekFehler').textContent = err.message; }
  };
  $('ekVon').onchange = $('ekBis').onchange = () => einkaeufeLaden();
  let einkaeufe = [];
  async function einkaeufeLaden() {
    const box = $('einkaufListe'); box.textContent = 'Lade …';
    try { einkaeufe = await rpc('sf_l_einkaeufe', { p_firma: firma.id, p_von: $('ekVon').value, p_bis: $('ekBis').value }); }
    catch (e) { box.textContent = e.message; return; }
    box.textContent = '';
    if (!einkaeufe.length) { box.append(el('p', 'leise', 'Keine Einkäufe in diesem Zeitraum.')); return; }
    box.append(el('p', '', 'Summe: ' + euro(einkaeufe.reduce((s, x) => s + x.summe_cent, 0)) + ' in ' + einkaeufe.length + ' Einkauf/Einkäufen'));
    einkaeufe.forEach((x) => {
      const d = el('div', 'einkauf'); const k = el('div', 'kopf');
      k.append(el('b', '', datumDe(x.datum)), el('span', '', x.laden || 'ohne Laden'), el('span', 'platz'), el('b', '', euro(x.summe_cent)));
      if (x.hat_bild) { const f = el('button', 'knopf klein', 'Kassenzettel'); f.type = 'button'; f.onclick = () => fotoZeigen(x.id); k.append(f); }
      const w = rolle(el('button', 'knopf klein', 'Löschen'), 'finanzen'); w.type = 'button'; w.onclick = () => einkaufLoeschen(x); k.append(w);
      const ul = el('ul');
      x.positionen.forEach((p) => ul.append(el('li', '', p.menge + '× ' + p.name + ' à ' + euro(p.preis_cent))));
      d.append(k, ul);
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
    if (!await fragen('Einkauf vom ' + datumDe(x.datum) + ' (' + euro(x.summe_cent) + ') löschen? Der Bestand verringert sich entsprechend.')) return;
    try { await rpc('sf_l_einkauf_loeschen', { p_firma: firma.id, p_id: x.id }); lager = null; einkaeufeLaden(); }
    catch (e) { alert(e.message); }
  }
  function csvLaden(name, kopf, zeilen) {
    const feld = (v) => { const s = String(v == null ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const blob = new Blob(['﻿' + [kopf.join(';')].concat(zeilen.map((z) => z.map(feld).join(';'))).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.append(a); a.click(); a.remove();
  }
  $('ekCsv').onclick = () => {
    const z = [];
    einkaeufe.forEach((x) => x.positionen.forEach((p, i) => z.push([datumDe(x.datum), x.laden, x.id, i + 1, p.name, p.menge, centText(p.preis_cent), centText(p.menge * p.preis_cent), x.notiz])));
    csvLaden('schuelerfirma_einkaeufe_' + $('ekVon').value + '_bis_' + $('ekBis').value + '.csv',
      ['Datum', 'Laden', 'Einkauf', 'Pos', 'Produkt', 'Menge', 'Preis je Stück', 'Betrag', 'Notiz'], z);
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
        const c1 = r.insertCell(); c1.className = 'z'; c1.textContent = m.verkaeufe_30;
        const c2 = r.insertCell(); c2.className = 'z'; c2.textContent = euro(m.heute_cent);
      });
      if (!g.mitglieder.length) { const c = tb.insertRow().insertCell(); c.colSpan = 5; c.className = 'leise'; c.textContent = 'Noch keine Mitglieder.'; }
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
  // Auswertung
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
    const rohgewinn = a.je_produkt.reduce((s, p) => s + (ek[p.name] != null ? p.umsatz_cent - p.menge * ek[p.name] : 0), 0);
    const ueberschuss = a.umsatz_cent - (a.einkauf_cent || 0);
    const z = el('div', 'zahlen');
    [['Einnahmen', euro(a.umsatz_cent), ''], ['Einkäufe', euro(a.einkauf_cent || 0), ''],
     ['Einnahmen − Einkäufe', euro(ueberschuss), ueberschuss >= 0 ? 'gut' : 'schlecht'],
     ['Gewinn auf Verkauftes', euro(rohgewinn), rohgewinn >= 0 ? 'gut' : 'schlecht'],
     ['Verkäufe', a.belege, ''], ['Ø je Verkauf', a.belege ? euro(Math.round(a.umsatz_cent / a.belege)) : '–', ''],
     ['Stornos', a.stornos + ' (' + euro(a.storno_cent) + ')', '']].forEach(([t, w, k]) => {
      const d = el('div', 'zahl ' + k); d.append(el('span', 'leise', t), el('b', '', String(w))); z.append(d);
    });
    box.append(z);
    box.append(el('p', 'leise', '„Einnahmen − Einkäufe“ ist der Kassen-Überschuss im Zeitraum (Grundlage für die Steuer). „Gewinn auf Verkauftes“ rechnet je verkauftem Stück Verkaufspreis minus durchschnittlichen Einkaufspreis (nur Produkte mit erfasstem Einkauf).'));

    if (a.je_tag.length) {
      box.append(el('h3', '', 'Einnahmen je Tag'));
      const max = Math.max(...a.je_tag.map((t) => t.umsatz_cent), 1);
      const b = el('div', 'balken');
      a.je_tag.forEach((t) => {
        const r = el('div', 'zeile2');
        const bar = el('div', 'b'); bar.style.width = Math.max(0, t.umsatz_cent / max * 100) + '%';
        const w = el('div'); w.append(bar);
        r.append(el('span', '', new Date(t.tag + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })), w, el('span', 'z', euro(t.umsatz_cent)));
        b.append(r);
      });
      box.append(b);
    }
    const tabelle = (titel, kopf, zeilen) => {
      const w = el('div'); w.append(el('h3', '', titel));
      const t = el('table', 'tabelle'); const k = t.createTHead().insertRow();
      kopf.forEach((x, i) => k.append(el('th', i ? 'z' : '', x)));
      const tb = t.createTBody();
      zeilen.forEach((r) => { const tr = tb.insertRow(); r.forEach((x, i) => { const c = tr.insertCell(); c.textContent = x; if (i) c.className = 'z'; }); });
      if (!zeilen.length) { const c = tb.insertRow().insertCell(); c.colSpan = kopf.length; c.textContent = 'keine Verkäufe'; c.className = 'leise'; }
      const s = el('div', 'scroll'); s.append(t); w.append(s); return w;
    };
    const zwei = el('div', 'zwei');
    zwei.append(tabelle('Je Produkt', ['Produkt', 'Menge', 'Einnahmen', 'Gewinn'], a.je_produkt.filter((p) => p.menge).map((p) =>
      [p.name, p.menge, euro(p.umsatz_cent), ek[p.name] != null ? euro(p.umsatz_cent - p.menge * ek[p.name]) : '–'])));
    zwei.append(tabelle('Je Verkäufer:in', ['Name', 'Verkäufe', 'Einnahmen'], a.je_kasse.map((k) => [k.kasse, k.belege, euro(k.umsatz_cent)])));
    box.append(zwei);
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
  async function lehrkraefteLaden() {
    const t = $('lehrkraefte'); t.textContent = ''; $('kollegeFehler').textContent = '';
    let liste;
    try { liste = await rpc('sf_l_lehrkraefte', { p_firma: firma.id }); } catch (e) { t.textContent = e.message; return; }
    const k = t.createTHead().insertRow();
    ['Lehrkraft'].concat(ROLLEN.map((r) => r[1])).concat(['']).forEach((x, i) => k.append(el('th', i ? 'z' : '', x)));
    const tb = t.createTBody();
    const leitung = darf('leitung');
    liste.forEach((l) => {
      const r = tb.insertRow();
      r.insertCell().textContent = (l.anzeigename ? l.anzeigename + ' · ' : '') + l.email + (l.ich ? ' (du)' : '');
      const boxen = ROLLEN.map(([ro, n]) => {
        const c = r.insertCell(); c.className = 'z';
        const i = el('input'); i.type = 'checkbox'; i.checked = l.rollen.includes(ro); i.disabled = !leitung; i.value = ro;
        i.setAttribute('aria-label', n + ' für ' + l.email); c.append(i); return i;
      });
      const c = r.insertCell();
      if (leitung) {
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
      await rpc('sf_l_lehrkraft_setzen', { p_firma: firma.id, p_email: $('kollegeMail').value, p_rollen: ['verkauf'] });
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
