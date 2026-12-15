/* Prüfwerk – Lehrerbereich: Arbeiten anlegen, live verfolgen, korrigieren, Noten und Export (nur KGS-Konten) */
(function () {
  'use strict';
  const TOOL = 'pruefwerk';
  const B = window.PruefwerkBewertung;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const L = Lehrkram.lehrkraft;
  const rpc = (fn, args) => L.rpc(fn, args || {}, 'public');
  const zahl = (x) => (x == null || isNaN(x) ? '–' : String(Math.round(x * 2) / 2).replace('.', ','));
  const datum = (iso) => (iso ? new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–');
  const uhr = (iso) => (iso ? new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '');
  const STATUS = { vorbereitet: ['vorbereitet', ''], laeuft: ['läuft', 'ok'], beendet: ['beendet', 'blau'] };

  let A = null;            // aktuelle Arbeit (vollständig)
  let F = null;            // Fortschritt (leicht)
  let reiter = 'live';
  let liveTimer = null;
  let korrigiertGerade = false;
  let gewaehlt = null;     // Mitglied in der Korrektur
  let vorlagenListe = [];

  /* ---------------- Hilfen ---------------- */
  function frage(titel, inhalt, ja, nein) {
    return new Promise((fertig) => {
      $('fTitel').textContent = titel;
      $('fText').replaceChildren(...inhalt.map((x) => (typeof x === 'string' ? el('p', '', x) : x)));
      $('fJa').textContent = ja || 'OK';
      $('fNein').hidden = nein === null; $('fNein').textContent = nein || 'Abbrechen';
      const d = $('frageDialog');
      const zu = (w) => { d.close(); fertig(w); };
      $('fJa').onclick = () => zu(true);
      $('fNein').onclick = () => zu(false);
      d.oncancel = (e) => { e.preventDefault(); zu(false); };
      d.showModal();
    });
  }
  const meldung = (titel, text) => frage(titel, [text], 'OK', null);
  function herunterladen(name, inhalt, typ) {
    const blob = inhalt instanceof Blob ? inhalt : new Blob([inhalt], { type: typ || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = el('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  const dateiname = (s) => String(s).replace(/[^A-Za-z0-9ÄÖÜäöüß _.-]+/g, '').replace(/\s+/g, ' ').trim() || 'pruefwerk';
  function seite(id) { ['hinweis', 'uebersicht', 'vorlagen', 'arbeit'].forEach((x) => { $(x).hidden = x !== id; }); }
  function hinweis(teile) { seite('hinweis'); $('hinweis').replaceChildren(...teile); }

  /* Prüf-Rahmen (unsichtbar) */
  function pruefer() {
    return new Promise((fertig, fehler) => {
      const w = $('pruefer').contentWindow;
      const los = Date.now();
      (function warte() {
        if (w && w.prueferBereit) return fertig(w);
        if (Date.now() - los > 30000) return fehler(new Error('Die Auswertung ließ sich nicht laden.'));
        setTimeout(warte, 100);
      })();
    });
  }

  /* Gesamtwertung einer Teilnahme */
  const schluessel = () => (A.einstellungen && A.einstellungen.notenschluessel && A.einstellungen.notenschluessel.length
    ? A.einstellungen.notenschluessel : A.loesung.notenschluessel || []);
  function wertung(t) {
    const v = A.inhalt.versionen[t.version];
    return B.gesamt(v, t.auto, { aufgaben: (t.korrektur || {}).aufgaben, max: (A.einstellungen || {}).max }, schluessel());
  }

  /* ---------------- Start ---------------- */
  async function start() {
    if (!L.get()) {
      const a = el('a', 'knopf haupt', 'Anmelden'); a.href = '/konto/?zurueck=' + encodeURIComponent(location.pathname);
      hinweis([el('h1', '', 'Prüfwerk'), el('p', '', 'Bitte mit deinem lehrkram-Konto (@kgsschwarmstedt.de) anmelden.'), a]);
      return;
    }
    $('adresse').textContent = location.origin + location.pathname.replace(/lehrer\/?$/, '');
    routen();
  }
  async function routen() {
    clearInterval(liveTimer);
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.has('arbeit')) return arbeitOeffnen(h.get('arbeit'), h.get('reiter'));
    if (h.has('vorlagen')) return vorlagenZeigen();
    return uebersicht();
  }
  window.addEventListener('hashchange', routen);

  async function uebersicht() {
    let liste;
    try { liste = await rpc('pw_l_arbeiten'); } catch (e) { return fehlerSeite(e); }
    seite('uebersicht');
    const box = $('arbeitenListe'); box.textContent = '';
    if (!liste.length) box.append(el('p', 'leer leise', 'Noch keine Arbeit angelegt. Mit „+ Neue Arbeit“ wählst du eine Vorlage und eine Lerngruppe.'));
    liste.forEach((a) => {
      const k = el('div', 'karte');
      const st = STATUS[a.status];
      const kopf = el('div', 'knoepfe'); kopf.append(el('span', 'schild ' + st[1], st[0]), el('span', 'leise klein', datum(a.erstellt)));
      k.append(kopf, el('h3', '', a.titel), el('div', 'leise', a.lerngruppe.name),
        el('div', 'klein', a.abgegeben + ' von ' + a.teilnehmer + ' abgegeben'));
      k.onclick = () => { location.hash = 'arbeit=' + a.id; };
      box.append(k);
    });
  }
  function fehlerSeite(e) {
    if (/nur für Lehrkräfte der KGS/.test(e.message)) {
      hinweis([el('h1', '', 'Nur für die KGS Schwarmstedt'), el('p', '', 'Prüfwerk steht nur freigeschalteten Konten mit einer Adresse @kgsschwarmstedt.de zur Verfügung.')]);
    } else hinweis([el('h1', '', 'Fehler'), el('p', 'fehler', e instanceof TypeError ? 'Keine Verbindung zum Server.' : e.message)]);
  }

  /* ---------------- Neue Arbeit ---------------- */
  $('neuKnopf').onclick = async () => {
    $('nFehler').textContent = '';
    try {
      const [vorl, gruppen] = await Promise.all([rpc('pw_l_vorlagen'), Lehrkram.lerngruppen({ bereiche: ['schule'] })]);
      const sv = $('nVorlage'); sv.textContent = '';
      vorl.forEach((v) => sv.append(new Option(v.titel + (v.eigene ? ' (eigene)' : ''), v.id)));
      const sg = $('nGruppe'); sg.textContent = '';
      gruppen.forEach((g) => sg.append(new Option(g.name + ' (' + g.mitglieder.length + ')', g.id)));
      if (!vorl.length) $('nFehler').textContent = 'Noch keine Vorlage: Lade sie zuerst unter „Vorlagen“ als Datei hoch.';
      else if (!gruppen.length) $('nFehler').textContent = 'Du hast noch keine Lerngruppe. Lege sie unter Mein Konto › Gruppen an (nur Aliasnamen) oder nutze in den Vorlagen „Testgruppe anlegen“.';
      $('neuDialog').showModal();
    } catch (e) { meldung('Fehler', e.message); }
  };
  $('nAbbrechen').onclick = () => $('neuDialog').close();
  $('neuForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const id = await rpc('pw_l_arbeit_anlegen', { p_vorlage: $('nVorlage').value, p_lerngruppe: $('nGruppe').value, p_titel: $('nTitel').value, p_verteilung: $('nVerteilung').value });
      $('neuDialog').close();
      location.hash = 'arbeit=' + id;
    } catch (err) { $('nFehler').textContent = err.message; }
  };

  /* ---------------- Vorlagen ---------------- */
  $('vorlagenKnopf').onclick = () => { location.hash = 'vorlagen'; };
  $('vorlagenZurueck').onclick = () => { location.hash = ''; };
  async function vorlagenZeigen() {
    try { vorlagenListe = await rpc('pw_l_vorlagen'); } catch (e) { return fehlerSeite(e); }
    seite('vorlagen');
    const box = $('vorlagenListe'); box.textContent = '';
    if (!vorlagenListe.length) box.append(el('p', 'leer leise', 'Noch keine Vorlage. Lade eine Vorlage-Datei (.json) hoch.'));
    vorlagenListe.forEach((v) => {
      const k = el('div', 'karte ohneKlick');
      k.append(el('span', 'schild ' + (v.eigene ? 'blau' : ''), v.eigene ? 'eigene' : 'gemeinsam'), el('h3', '', v.titel),
        el('div', 'leise klein', [v.fach, v.klasse ? 'Kl. ' + v.klasse : '', v.dauer ? v.dauer + ' min' : '', 'Gruppen ' + (v.versionen || []).join('/')].filter(Boolean).join(' · ')));
      const r = el('div', 'knoepfe');
      const dl = el('button', 'knopf mini', 'Herunterladen'); dl.type = 'button';
      dl.onclick = async () => { const x = await rpc('pw_l_vorlage', { p_id: v.id }); herunterladen(dateiname(x.titel) + '.pruefwerk.json', JSON.stringify(x, null, 1), 'application/json'); };
      r.append(dl);
      if (v.eigene) {
        const lo = el('button', 'knopf mini', 'Löschen'); lo.type = 'button';
        lo.onclick = async () => { if (await frage('Vorlage löschen?', ['„' + v.titel + '“ wird gelöscht. Arbeiten, die schon damit angelegt sind, bleiben erhalten.'], 'Löschen')) { await rpc('pw_l_vorlage_loeschen', { p_id: v.id }); vorlagenZeigen(); } };
        r.append(lo);
      }
      k.append(r);
      box.append(k);
    });
  }
  $('vorlageDatei').onchange = async () => {
    const f = $('vorlageDatei').files[0];
    $('vorlageDatei').value = '';
    if (!f) return;
    try {
      const x = JSON.parse(await f.text());
      if (!x.inhalt || !x.loesung || !x.inhalt.versionen) throw new Error('Das ist keine Prüfwerk-Vorlage.');
      const eigene = vorlagenListe.find((v) => v.eigene && v.id === x.id);
      await rpc('pw_l_vorlage_speichern', { p: { id: eigene ? x.id : null, titel: x.titel || x.inhalt.titel, inhalt: x.inhalt, loesung: x.loesung } });
      vorlagenZeigen();
    } catch (e) { meldung('Vorlage lässt sich nicht laden', e.message); }
  };
  $('testgruppeKnopf').onclick = async () => {
    try {
      const g = await Lehrkram.lerngruppeAnlegen('Prüfwerk-Test', 'schule', [1, 2, 3, 4].map((i) => ({ alias: 'Test ' + i })));
      $('testgruppeMeldung').textContent = 'Lerngruppe „' + g.name + '“ angelegt. Jetzt unter Mein Konto › Gruppen Codes für Prüfwerk erstellen.';
    } catch (e) { $('testgruppeMeldung').textContent = e.message; }
  };

  /* ---------------- Eine Arbeit ---------------- */
  $('zurueckKnopf').onclick = () => { location.hash = ''; };
  async function arbeitOeffnen(id, r) {
    try { A = await rpc('pw_l_arbeit', { p_arbeit: id }); } catch (e) { return fehlerSeite(e); }
    seite('arbeit');
    kopfZeichnen();
    reiterZeigen(r || reiter || 'live');
  }
  function kopfZeichnen() {
    $('aTitel').textContent = A.titel;
    $('aUnter').textContent = A.lerngruppe.name + ' · ' + A.teilnahmen.length + ' Teilnehmer · angelegt ' + datum(A.erstellt)
      + (A.gestartet ? ' · gestartet ' + datum(A.gestartet) : '') + (A.beendet ? ' · beendet ' + datum(A.beendet) : '');
    const st = STATUS[A.status];
    $('aStatus').className = 'schild ' + st[1]; $('aStatus').textContent = st[0];
    $('startKnopf').hidden = A.status !== 'vorbereitet';
    $('endeKnopf').hidden = A.status !== 'laeuft';
    $('oeffnenKnopf').hidden = A.status !== 'beendet';
  }
  async function statusSetzen(neu, text) {
    if (!await frage(text[0], [text[1]], text[2])) return;
    try { await rpc('pw_l_status', { p_arbeit: A.id, p_status: neu }); await arbeitOeffnen(A.id, reiter); }
    catch (e) { meldung('Fehler', e.message); }
  }
  $('startKnopf').onclick = () => statusSetzen('laeuft', ['Arbeit starten?', 'Ab jetzt sehen alle Schülerinnen und Schüler der Lerngruppe die Aufgaben, sobald sie sich mit ihrem Code anmelden.', 'Starten']);
  $('endeKnopf').onclick = () => statusSetzen('beendet', ['Arbeit beenden?', 'Danach kann niemand mehr etwas speichern. Was bis dahin gespeichert ist, gilt als abgegeben. Du kannst die Arbeit später wieder öffnen.', 'Beenden']);
  $('oeffnenKnopf').onclick = () => statusSetzen('laeuft', ['Arbeit wieder öffnen?', 'Alle, die noch nicht abgegeben haben, können dann weiterarbeiten.', 'Öffnen']);

  document.querySelectorAll('[data-reiter]').forEach((b) => { b.onclick = () => { location.hash = 'arbeit=' + A.id + '&reiter=' + b.dataset.reiter; }; });
  function reiterZeigen(r) {
    reiter = r;
    clearInterval(liveTimer);
    document.querySelectorAll('[data-reiter]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.reiter === r)));
    document.querySelectorAll('[data-teil]').forEach((s) => { s.hidden = s.dataset.teil !== r; });
    if (r === 'live') { liveLaden(); liveTimer = setInterval(liveLaden, 5000); }
    if (r === 'korrektur') korrekturZeichnen();
    if (r === 'noten') notenZeichnen();
    if (r === 'einstellungen') einstellungenZeichnen();
  }

  /* ---------------- Live ---------------- */
  const vor = (jetzt, iso) => {
    if (!iso) return '–';
    const s = Math.max(0, Math.round((new Date(jetzt) - new Date(iso)) / 1000));
    return s < 60 ? 'vor ' + s + ' s' : s < 3600 ? 'vor ' + Math.round(s / 60) + ' min' : uhr(iso);
  };
  async function liveLaden() {
    try { F = await rpc('pw_l_fortschritt', { p_arbeit: A.id }); } catch (e) { $('liveHinweis').textContent = 'Aktualisieren gerade nicht möglich: ' + e.message; return; }
    if (F.status !== A.status) { A.status = F.status; kopfZeichnen(); }
    liveZeichnen();
    /* abgegebene, noch nicht (aktuell) korrigierte Arbeiten im Hintergrund korrigieren */
    const neu = F.teilnahmen.filter((t) => t.abgegeben && (!t.auto_zeit || t.auto_zeit < t.aktiv));
    if (neu.length && !korrigiertGerade) korrigieren(false, true);
  }
  function liveZeichnen() {
    const tAnz = A.inhalt.versionen.A.theorie.length;
    const pIds = A.inhalt.versionen.A.praxis.map((p) => p.id);
    const z = { Teilnehmer: F.teilnahmen.length, begonnen: 0, 'im Praxisteil': 0, abgegeben: 0, 'ohne Code': 0 };
    const tb = $('liveTabelle').tBodies[0]; tb.textContent = '';
    F.teilnahmen.forEach((t) => {
      if (t.begonnen) z.begonnen++;
      if (t.theorie_fertig && !t.abgegeben) z['im Praxisteil']++;
      if (t.abgegeben) z.abgegeben++;
      if (!t.code) z['ohne Code']++;
      const tr = el('tr');
      const name = el('td'); name.append(el('b', '', t.alias));
      if (!t.code) { name.append(' '); name.append(el('span', 'schild warn', 'kein Code')); }
      const gr = el('td');
      if (!t.begonnen && F.status !== 'beendet') {
        const s = el('select'); s.append(new Option('A', 'A'), new Option('B', 'B')); s.value = t.version;
        s.onchange = async () => { try { await rpc('pw_l_version', { p_arbeit: A.id, p_mitglied: t.mitglied, p_version: s.value }); } catch (e) { meldung('Fehler', e.message); } liveLaden(); };
        gr.append(s);
      } else gr.textContent = t.version;
      const stand = el('td');
      stand.append(t.abgegeben ? el('span', 'schild ok', 'abgegeben ' + uhr(t.abgegeben))
        : t.theorie_fertig ? el('span', 'schild blau', 'Praxis') : t.begonnen ? el('span', 'schild gelb', 'Theorie') : el('span', 'schild', 'nicht begonnen'));
      if (t.abgegeben && t.auto_zeit && t.auto_zeit >= t.aktiv) { stand.append(' '); stand.append(el('span', 'leise klein', 'korrigiert')); }
      const th = el('td'); const bal = el('span', 'balken'); const i = el('i'); i.style.width = Math.round(t.theorie.length / tAnz * 100) + '%'; bal.append(i); th.append(bal, t.theorie.length + '/' + tAnz);
      const pr = el('td'); pIds.forEach((p) => { const pu = el('span', 'punkte' + (t.praxis[p] ? ' an' : '')); pu.title = p + (t.praxis[p] ? ' gespeichert' : ' noch nicht bearbeitet'); pr.append(pu); });
      const zu = el('td', 'leise klein', vor(F.jetzt, t.aktiv));
      const ak = el('td');
      if (t.abgegeben && F.status !== 'beendet') {
        const b = el('button', 'knopf mini', 'Zurückgeben'); b.type = 'button';
        b.onclick = () => zurueckgeben(t, 'abgabe'); ak.append(b);
      }
      if (t.theorie_fertig && F.status !== 'beendet') {
        const b = el('button', 'knopf mini', 'Theorie öffnen'); b.type = 'button';
        b.onclick = () => zurueckgeben(t, 'theorie'); ak.append(' '); ak.append(b);
      }
      tr.append(name, gr, stand, th, pr, zu, ak);
      tb.append(tr);
    });
    const box = $('liveZahlen'); box.textContent = '';
    Object.entries(z).forEach(([k, v]) => { if (k === 'ohne Code' && !v) return; const d = el('div', 'zahl'); d.append(el('b', '', String(v)), k); box.append(d); });
    $('liveHinweis').textContent = F.status === 'vorbereitet' ? 'Die Arbeit ist noch nicht gestartet. Schülerinnen und Schüler sehen sie erst nach „Arbeit starten“.'
      : 'Aktualisiert sich alle 5 Sekunden. Abgegebene Arbeiten werden automatisch korrigiert, solange diese Seite offen ist.';
  }
  async function zurueckgeben(t, was) {
    const text = was === 'abgabe' ? [t.alias + ' kann danach weiterarbeiten und erneut abgeben.', 'Zurückgeben']
      : [t.alias + ' kann danach die Theorieantworten wieder ändern (und mit Scratchiope prüfen!). Nur bei einem Versehen nutzen.', 'Theorie öffnen'];
    if (!await frage(was === 'abgabe' ? 'Arbeit zurückgeben?' : 'Theorieteil wieder öffnen?', [text[0]], text[1])) return;
    try { await rpc('pw_l_zurueckgeben', { p_arbeit: A.id, p_mitglied: t.mitglied, p_was: was }); } catch (e) { meldung('Fehler', e.message); }
    liveLaden();
  }

  /* ---------------- Automatische Korrektur ---------------- */
  async function korrigieren(alle, still) {
    if (korrigiertGerade) return;
    korrigiertGerade = true;
    const stand = (t) => { $('korrekturStand').textContent = t; };
    try {
      A = await rpc('pw_l_arbeit', { p_arbeit: A.id });
      const ziele = A.teilnahmen.filter((t) => (alle ? t.begonnen : (t.abgegeben || (A.status === 'beendet' && t.begonnen)) && (!t.auto_zeit || t.auto_zeit < t.aktiv)));
      if (!ziele.length) { if (!still) stand('Nichts Neues zu korrigieren.'); return; }
      const w = await pruefer();
      let paket = [];
      for (let i = 0; i < ziele.length; i++) {
        stand('Korrigiere ' + (i + 1) + ' von ' + ziele.length + ': ' + ziele[i].alias + ' …');
        const auto = await w.pruefen(A.inhalt, A.loesung, ziele[i]);
        ziele[i].auto = auto;
        paket.push({ mitglied: ziele[i].mitglied, auto });
        if (paket.length >= 5 || i === ziele.length - 1) { await rpc('pw_l_auto_speichern', { p_arbeit: A.id, p_liste: paket }); paket = []; }
      }
      stand(ziele.length + ' Arbeit(en) korrigiert um ' + uhr(new Date().toISOString()) + '.');
      A = await rpc('pw_l_arbeit', { p_arbeit: A.id });
      if (reiter === 'korrektur') korrekturZeichnen();
      if (reiter === 'noten') notenZeichnen();
    } catch (e) {
      stand('Korrektur unterbrochen: ' + e.message);
    } finally { korrigiertGerade = false; }
  }
  $('korrigierenKnopf').onclick = () => korrigieren($('alleNeu').checked, false);

  /* ---------------- Korrektur ---------------- */
  function korrekturZeichnen(mitDetail) {
    const v = A.inhalt.versionen.A;
    const kopf = ['Alias', 'Gr.', 'Stand', 'Theorie', ...v.praxis.map((p) => p.id), 'Summe', '%', 'Note', ''];
    const thead = $('korrTabelle').tHead; thead.textContent = '';
    const hr = el('tr'); kopf.forEach((k, i) => hr.append(el('th', i >= 3 && i < kopf.length - 1 ? 'zahl-r' : '', k))); thead.append(hr);
    const tb = $('korrTabelle').tBodies[0]; tb.textContent = '';
    A.teilnahmen.forEach((t) => {
      const g = wertung(t);
      const vt = A.inhalt.versionen[t.version];
      const tr = el('tr', t.mitglied === gewaehlt ? 'gewaehlt' : '');
      const tSumme = vt.theorie.reduce((s, a) => s + ((g.liste.find((x) => x.id === a.id) || {}).punkte || 0), 0);
      const tMax = vt.theorie.reduce((s, a) => s + ((g.liste.find((x) => x.id === a.id) || {}).max || 0), 0);
      tr.append(el('td', '', t.alias), el('td', '', t.version),
        el('td', 'klein', t.abgegeben ? 'abgegeben' : t.begonnen ? (A.status === 'beendet' ? 'beendet' : 'arbeitet') : 'nicht begonnen'),
        el('td', 'zahl-r', t.auto ? zahl(tSumme) + '/' + zahl(tMax) : '–'));
      vt.praxis.forEach((p) => { const x = g.liste.find((y) => y.id === p.id) || {}; tr.append(el('td', 'zahl-r', x.punkte == null ? '–' : zahl(x.punkte) + (x.hand ? '*' : ''))); });
      tr.append(el('td', 'zahl-r', t.auto ? zahl(g.summe) + '/' + zahl(g.max) : '–'), el('td', 'zahl-r', t.auto ? String(g.prozent).replace('.', ',') : '–'), el('td', 'zahl-r', t.auto ? g.note : '–'));
      const hin = el('td');
      if (g.pruefen) hin.append(el('span', 'schild gelb', g.pruefen + '× prüfen'));
      if (t.auto && t.auto_zeit < t.aktiv) hin.append(el('span', 'schild warn', 'veraltet'));
      tr.append(hin);
      tr.onclick = () => { gewaehlt = t.mitglied; korrekturZeichnen(); };
      tb.append(tr);
    });
    if (mitDetail === false) return;
    const t = A.teilnahmen.find((x) => x.mitglied === gewaehlt);
    $('detail').hidden = !t;
    document.querySelector('.korrektur').classList.toggle('mitDetail', !!t);
    if (t) detailZeichnen(t);
  }

  let korrTimer = null;
  function korrekturSpeichern(t) {
    clearTimeout(korrTimer);
    korrTimer = setTimeout(async () => {
      try { await rpc('pw_l_korrektur_speichern', { p_arbeit: A.id, p_mitglied: t.mitglied, p_korrektur: t.korrektur }); $('dStand').textContent = 'gespeichert ✓'; }
      catch (e) { $('dStand').textContent = 'Nicht gespeichert: ' + e.message; }
    }, 600);
  }

  function detailZeichnen(t) {
    const box = $('detail'); box.textContent = '';
    const v = A.inhalt.versionen[t.version];
    const l = A.loesung.versionen[t.version];
    t.korrektur = t.korrektur || {};
    t.korrektur.aufgaben = t.korrektur.aufgaben || {};
    const g = wertung(t);
    const kopf = el('div', 'titelzeile');
    const links = el('div'); links.append(el('h2', 'ohneAbstand', t.alias + ' · Gruppe ' + t.version),
      el('div', 'leise klein', 'abgegeben ' + datum(t.abgegeben) + ' · korrigiert ' + datum(t.auto_zeit)));
    const rechts = el('div', 'knoepfe');
    const pdf = el('button', 'knopf mini', 'PDF'); pdf.type = 'button'; pdf.onclick = () => pdfEinzeln(t);
    const zu = el('button', 'knopf mini', '✕'); zu.type = 'button'; zu.title = 'Schließen'; zu.onclick = () => { gewaehlt = null; korrekturZeichnen(); };
    rechts.append(pdf, zu);
    kopf.append(links, rechts);
    const summe = el('div', 'summe', zahl(g.summe) + ' von ' + zahl(g.max) + ' Punkten · ' + String(g.prozent).replace('.', ',') + ' % · Note ' + g.note);
    box.append(kopf, summe, el('div', 'klein leise', 'Eigene Punkte überschreiben die automatische Bewertung. Leer lassen = automatisch.'), el('span', 'klein leise', ''));
    box.lastChild.id = 'dStand';
    if (!t.auto) box.append(el('p', 'fehler', 'Noch nicht automatisch korrigiert.'));
    const gesamtBem = el('textarea'); gesamtBem.placeholder = 'Bemerkung zur ganzen Arbeit (erscheint im PDF)'; gesamtBem.value = t.korrektur.bemerkung || '';
    gesamtBem.oninput = () => { t.korrektur.bemerkung = gesamtBem.value; korrekturSpeichern(t); };
    box.append(gesamtBem);

    const punkteFeld = (a, gi) => {
      const inp = el('input'); inp.type = 'number'; inp.step = '0.5'; inp.min = '0'; inp.max = String(gi.max);
      const k = t.korrektur.aufgaben[a.id] || {};
      inp.value = k.punkte != null && k.punkte !== '' ? k.punkte : '';
      inp.placeholder = gi.punkte == null || gi.hand ? '' : zahl(((t.auto || {})[a.id] || {}).punkte * (gi.max / (a.punkte || 1)));
      inp.setAttribute('aria-label', 'Punkte ' + a.id);
      inp.oninput = () => {
        const x = t.korrektur.aufgaben[a.id] = Object.assign({}, t.korrektur.aufgaben[a.id]);
        if (inp.value === '') delete x.punkte; else x.punkte = Math.max(0, Math.min(gi.max, Number(inp.value)));
        korrekturSpeichern(t);
        const g2 = wertung(t);
        summe.textContent = zahl(g2.summe) + ' von ' + zahl(g2.max) + ' Punkten · ' + String(g2.prozent).replace('.', ',') + ' % · Note ' + g2.note;
        clearTimeout(detailZeichnen.t); detailZeichnen.t = setTimeout(() => korrekturZeichnen(false), 400);
      };
      const w = el('span', 'knoepfe'); w.append(inp, el('span', 'leise', '/ ' + zahl(gi.max)));
      return w;
    };
    const bemerkung = (a) => {
      const ta = el('textarea'); ta.placeholder = 'Bemerkung (erscheint im PDF)';
      ta.value = (t.korrektur.aufgaben[a.id] || {}).bemerkung || '';
      ta.oninput = () => { t.korrektur.aufgaben[a.id] = Object.assign({}, t.korrektur.aufgaben[a.id], { bemerkung: ta.value }); korrekturSpeichern(t); };
      return ta;
    };
    const SCHILD = { richtig: ['richtig', 'ok'], teilweise: ['teilweise', 'gelb'], falsch: ['falsch', 'warn'], leer: ['leer', ''], pruefen: ['prüfen', 'gelb'], erfuellt: ['erfüllt', 'ok'], nicht: ['nicht erfüllt', 'warn'] };
    const schild = (st) => { const s = SCHILD[st] || [st || 'offen', '']; return el('span', 'schild ' + s[1], s[0]); };

    box.append(el('h2', '', 'Teil 1: Theorie'));
    v.theorie.forEach((a, i) => {
      const gi = g.liste.find((x) => x.id === a.id);
      const au = (t.auto || {})[a.id] || {};
      const d = el('div', 'aufg');
      const k = el('div', 'aufg-kopf'); const titel = el('div'); titel.append(el('b', '', (i + 1) + '. ' + a.id + ' '), schild(au.status));
      k.append(titel, punkteFeld(a, gi));
      d.append(k, el('div', 'zeile leise', a.text), el('div', 'zeile', 'Antwort: ' + B.antwortText(a, (t.theorie || {})[a.id])),
        el('div', 'zeile leise', 'Lösung: ' + B.loesungText(a, l[a.id])));
      if ((t.korrektur.aufgaben[a.id] || {}).bemerkung) d.append(bemerkung(a));
      else { const b = el('button', 'knopf mini', '+ Bemerkung'); b.type = 'button'; b.onclick = () => { b.replaceWith(bemerkung(a)); }; d.append(b); }
      box.append(d);
    });
    box.append(el('h2', '', 'Teil 2: Praxis'));
    v.praxis.forEach((a) => {
      const gi = g.liste.find((x) => x.id === a.id);
      const au = (t.auto || {})[a.id] || {};
      const d = el('div', 'aufg');
      const k = el('div', 'aufg-kopf'); const titel = el('div'); titel.append(el('b', '', a.id + ' ' + a.titel + ' '), schild(au.status));
      k.append(titel, punkteFeld(a, gi));
      d.append(k);
      (au.kriterien || []).forEach((kr) => {
        const z = el('div', 'kriterium', (kr.punkte === kr.max ? '✓ ' : kr.punkte > 0 ? '◐ ' : '✗ ') + kr.text + ' (' + zahl(kr.punkte) + '/' + zahl(kr.max) + ')');
        d.append(z);
        if (kr.status === 'pruefen') z.append(' ', schild('pruefen'));
        kr.pruefungen.filter((p) => !p.ok).slice(0, 3).forEach((p) => d.append(el('div', 'pruefung', 'erwartet ' + p.soll + ' – ergab ' + p.ist)));
      });
      const r = el('div', 'knoepfe');
      const projekt = (t.praxis || {})[a.id];
      if (projekt) {
        const b = el('button', 'knopf mini', 'Programm ansehen'); b.type = 'button'; b.onclick = () => programmZeigen(t, a, projekt); r.append(b);
      } else r.append(el('span', 'leise klein', 'nicht bearbeitet'));
      d.append(r, bemerkung(a));
      box.append(d);
    });
    if ((t.verlauf || []).length) {
      box.append(el('h2', '', 'Verlauf'));
      t.verlauf.forEach((x) => box.append(el('div', 'zeile leise', datum(x.zeit) + ': ' + x.art)));
    }
  }

  /* Programm in der Prüfungsfassung ansehen */
  let progAktuell = null;
  let progBereit = false;
  function programmZeigen(t, a, projekt) {
    progAktuell = { t, a, projekt };
    $('progTitel').textContent = t.alias + ' – ' + a.id + ' ' + a.titel;
    $('programmDialog').showModal();
    if ($('progEditor').getAttribute('src') === 'about:blank') $('progEditor').src = '../editor/index.html';
    else if (progBereit) progLaden();
  }
  function progLaden() {
    $('progEditor').contentWindow.postMessage({ pruefwerk: true, typ: 'laden', projekt: progAktuell.projekt, titel: progAktuell.t.alias + ' – ' + progAktuell.a.id, nurAnsicht: true },
      location.origin === 'null' ? '*' : location.origin);
  }
  window.addEventListener('message', (e) => {
    if (e.source !== $('progEditor').contentWindow || !(e.data || {}).pruefwerk) return;
    if (e.data.typ === 'bereit') { progBereit = true; if (progAktuell) progLaden(); }
  });
  $('progZu').onclick = () => $('programmDialog').close();
  $('progLaden').onclick = () => {
    const p = progAktuell;
    herunterladen(dateiname(p.t.alias + ' ' + p.a.id) + '.calliope.json', JSON.stringify(Object.assign({}, p.projekt, { name: p.t.alias + ' ' + p.a.id }), null, 2), 'application/json');
  };

  /* ---------------- Noten & Export ---------------- */
  function notenDaten() {
    return A.teilnahmen.filter((t) => t.begonnen || t.auto).map((t) => ({ t, g: wertung(t) }));
  }
  function spiegelBerechnen(liste) {
    const noten = schluessel().slice().sort((a, b) => b.ab - a.ab).map((x) => x.note);
    const spiegel = Object.fromEntries(noten.slice().sort().map((n) => [n, 0]));
    let summe = 0, n = 0;
    liste.forEach((x) => { if (x.t.auto) { spiegel[x.g.note] = (spiegel[x.g.note] || 0) + 1; const z = parseFloat(x.g.note); if (!isNaN(z)) { summe += z; n++; } } });
    return { spiegel, schnitt: n ? (summe / n).toFixed(2).replace('.', ',') : '–' };
  }
  function notenZeichnen() {
    const liste = notenDaten();
    const { spiegel, schnitt } = spiegelBerechnen(liste);
    const sp = $('spiegel'); sp.textContent = '';
    const raster = el('div', 'spiegel');
    Object.entries(spiegel).forEach(([n, c]) => { const d = el('div'); d.append(el('b', '', String(c)), 'Note ' + n); raster.append(d); });
    sp.append(raster, el('p', '', 'Durchschnitt: ' + schnitt + ' · ' + liste.filter((x) => x.t.auto).length + ' korrigiert, ' + liste.filter((x) => !x.t.auto).length + ' noch nicht korrigiert'));

    const max = liste.length ? liste[0].g.max : 40;
    const tb = $('schluesselTabelle').tBodies[0]; tb.textContent = '';
    schluessel().slice().sort((a, b) => b.ab - a.ab).forEach((s) => {
      const tr = el('tr'); const inp = el('input'); inp.type = 'number'; inp.min = '0'; inp.max = '100'; inp.step = '0.5'; inp.value = s.ab; inp.dataset.note = s.note;
      const pkt = el('td', 'zahl-r', zahl(Math.ceil(max * s.ab / 100 * 2) / 2));
      inp.oninput = () => { pkt.textContent = zahl(Math.ceil(max * Number(inp.value) / 100 * 2) / 2); };
      const td = el('td'); td.append(inp);
      tr.append(el('td', '', s.note), td, pkt); tb.append(tr);
    });

    const thead = $('notenTabelle').tHead; thead.textContent = '';
    const hr = el('tr'); ['Alias', 'Gruppe', 'Punkte', 'Prozent', 'Note', 'Hinweis', ''].forEach((k) => hr.append(el('th', '', k))); thead.append(hr);
    const body = $('notenTabelle').tBodies[0]; body.textContent = '';
    A.teilnahmen.forEach((t) => {
      const x = liste.find((y) => y.t === t);
      const tr = el('tr');
      if (!x) { tr.append(el('td', '', t.alias), el('td', '', t.version), el('td', 'leise', 'nicht teilgenommen'), el('td'), el('td'), el('td'), el('td')); body.append(tr); return; }
      const pdf = el('button', 'knopf mini', 'PDF'); pdf.type = 'button'; pdf.onclick = () => pdfEinzeln(t);
      const td = el('td'); td.append(pdf);
      tr.append(el('td', '', t.alias), el('td', '', t.version), el('td', 'zahl-r', zahl(x.g.summe) + '/' + zahl(x.g.max)), el('td', 'zahl-r', String(x.g.prozent).replace('.', ',') + ' %'),
        el('td', '', t.auto ? x.g.note : '–'), el('td', 'klein', !t.auto ? 'noch nicht korrigiert' : x.g.pruefen ? x.g.pruefen + '× prüfen' : ''), td);
      body.append(tr);
    });
  }
  $('schluesselSpeichern').onclick = async () => {
    const neu = [...$('schluesselTabelle').querySelectorAll('input')].map((i) => ({ note: i.dataset.note, ab: Number(i.value) }));
    try {
      await rpc('pw_l_einstellungen', { p_arbeit: A.id, p_titel: null, p_einstellungen: { notenschluessel: neu } });
      A.einstellungen = Object.assign({}, A.einstellungen, { notenschluessel: neu });
      $('schluesselMeldung').textContent = 'gespeichert ✓';
      notenZeichnen();
    } catch (e) { $('schluesselMeldung').textContent = e.message; }
  };
  $('csvKnopf').onclick = () => {
    const v = A.inhalt.versionen.A;
    const ids = [...v.theorie, ...v.praxis].map((a) => a.id);
    const zeilen = [['Alias', 'Gruppe', ...ids, 'Summe', 'Max', 'Prozent', 'Note'].join(';')];
    notenDaten().forEach(({ t, g }) => {
      zeilen.push([t.alias.replace(/[;"\n]/g, ' '), t.version, ...ids.map((id) => zahl((g.liste.find((x) => x.id === id) || {}).punkte)),
        zahl(g.summe), zahl(g.max), String(g.prozent).replace('.', ','), t.auto ? g.note : ''].join(';'));
    });
    herunterladen(dateiname(A.titel) + ' Noten.csv', '﻿' + zeilen.join('\r\n'), 'text/csv');
  };
  $('spiegelPdfKnopf').onclick = () => {
    const liste = notenDaten();
    const { spiegel, schnitt } = spiegelBerechnen(liste);
    PruefwerkPdf.notenspiegel(A, liste, schluessel(), spiegel, schnitt).save(dateiname(A.titel) + ' Notenspiegel.pdf');
  };
  async function pdfEinzeln(t) {
    const w = await pruefer();
    PruefwerkPdf.einzeln(A, t, wertung(t), w.programmText).save(dateiname(A.titel + ' ' + t.alias) + '.pdf');
  }
  $('allePdfKnopf').onclick = async () => {
    const w = await pruefer();
    const liste = notenDaten();
    if (!liste.length) return meldung('Noch nichts', 'Es gibt noch keine bearbeiteten Arbeiten.');
    PruefwerkPdf.alle(A, liste, w.programmText).save(dateiname(A.titel) + ' alle Arbeiten.pdf');
  };

  /* ---------------- Einstellungen ---------------- */
  function einstellungenZeichnen() {
    $('eTitel').value = A.titel;
    const box = $('eMax'); box.textContent = '';
    const max = (A.einstellungen || {}).max || {};
    const v = A.inhalt.versionen.A;
    [...v.theorie, ...v.praxis].forEach((a) => {
      const lab = el('label', '', a.id); const inp = el('input'); inp.type = 'number'; inp.min = '0'; inp.step = '0.5';
      inp.value = max[a.id] != null ? max[a.id] : a.punkte; inp.dataset.id = a.id; inp.dataset.standard = a.punkte;
      lab.append(inp); box.append(lab);
    });
    $('eMeldung').textContent = '';
  }
  $('eSpeichern').onclick = async () => {
    const max = {};
    $('eMax').querySelectorAll('input').forEach((i) => { if (Number(i.value) !== Number(i.dataset.standard)) max[i.dataset.id] = Number(i.value); });
    try {
      await rpc('pw_l_einstellungen', { p_arbeit: A.id, p_titel: $('eTitel').value, p_einstellungen: { max } });
      A = await rpc('pw_l_arbeit', { p_arbeit: A.id });
      kopfZeichnen();
      $('eMeldung').textContent = 'gespeichert ✓';
    } catch (e) { $('eMeldung').textContent = e.message; }
  };
  $('loeschenKnopf').onclick = async () => {
    if (!await frage('Arbeit löschen?', ['„' + A.titel + '“ wird mit allen Antworten, Programmen und Korrekturen gelöscht. Das lässt sich nicht rückgängig machen. Exportiere vorher die PDFs, falls du sie brauchst.'], 'Endgültig löschen')) return;
    try { await rpc('pw_l_arbeit_loeschen', { p_arbeit: A.id }); location.hash = ''; } catch (e) { meldung('Fehler', e.message); }
  };

  Lehrkram.layout.anwenden(TOOL);
  Lehrkram.kopf($('kopf'), { tool: TOOL, titel: 'Prüfwerk', untertitel: 'Arbeiten', welt: 'schule' });
  start();
})();
