/* Prüfwerk – Seite für Schülerinnen und Schüler (Anmeldung mit Code) */
(function () {
  'use strict';
  const TOOL = 'pruefwerk';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const z = Lehrkram.zugang(TOOL);
  const rpc = (fn, args) => z.rpc(fn, args || {}, 'public');
  const zeit = (iso) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

  let d = null;              // Daten aus pw_s_start
  let ansicht = 'theorie';
  let tNr = 0;               // aktuelle Theorieaufgabe
  let pNr = 0;               // aktuelle Praxisaufgabe
  let editorBereit = false;
  let wartenTimer = null;
  let standTimer = null;

  /* ---------------- Speichern mit Warteschlange im Gerät ---------------- */
  const qSchluessel = () => 'pw.warte.' + d.arbeit.id + '.' + d.mitglied;
  let q = { theorie: {}, praxis: {} };
  let sendet = false;
  let nochmal = false;
  let fehlerText = '';
  function qLaden() { try { q = JSON.parse(localStorage.getItem(qSchluessel())) || { theorie: {}, praxis: {} }; } catch (e) { q = { theorie: {}, praxis: {} }; } }
  function qSichern() { try { localStorage.setItem(qSchluessel(), JSON.stringify(q)); } catch (e) { /* voll oder privat */ } }
  const offen = () => Object.keys(q.theorie).length + Object.keys(q.praxis).length;

  function speicherstand(text, warn) {
    const s = $('speicherstand'); s.textContent = text; s.classList.toggle('warn', !!warn);
  }
  function speichern(teil, id, wert) {
    d[teil][id] = wert;
    q[teil][id] = wert;
    qSichern();
    speicherstand('wird gespeichert …');
    clearTimeout(speichern.t);
    speichern.t = setTimeout(senden, 350);
    if (teil === 'theorie') nummernZeichnen();
  }
  async function senden() {
    if (sendet) { nochmal = true; return; }
    sendet = true;
    try {
      for (const teil of ['theorie', 'praxis']) {
        for (const id of Object.keys(q[teil])) {
          const wert = q[teil][id];
          await rpc('pw_s_speichern', { p_arbeit: d.arbeit.id, p_teil: teil, p_aufgabe: id, p_wert: wert });
          if (q[teil][id] === wert) delete q[teil][id];
          qSichern();
        }
      }
      fehlerText = '';
      speicherstand('gespeichert ✓ ' + zeit(new Date().toISOString()));
    } catch (e) {
      if (e instanceof TypeError) {
        speicherstand('keine Verbindung – Antworten bleiben auf dem Gerät', true);
        setTimeout(senden, 5000);
      } else {
        fehlerText = e.message;
        speicherstand(e.message, true);
        standPruefen();
      }
    } finally {
      sendet = false;
      if (nochmal) { nochmal = false; senden(); }
    }
  }
  async function allesGesendet() {
    clearTimeout(speichern.t);
    await praxisHolen();
    await senden();
    if (offen()) {
      await frage('Noch nicht gespeichert', [el('p', '', fehlerText || 'Es besteht gerade keine Verbindung. Deine Antworten sind auf diesem Gerät gesichert. Bitte versuche es gleich noch einmal.')], 'OK', null);
      return false;
    }
    return true;
  }

  /* ---------------- Dialog ---------------- */
  function frage(titel, inhalt, ja, nein) {
    return new Promise((fertig) => {
      $('dTitel').textContent = titel;
      $('dText').replaceChildren(...inhalt);
      $('dJa').textContent = ja || 'OK';
      $('dNein').hidden = !nein; $('dNein').textContent = nein || '';
      const dlg = $('dialog');
      const zu = (w) => { dlg.close(); fertig(w); };
      $('dJa').onclick = () => zu(true);
      $('dNein').onclick = () => zu(false);
      dlg.oncancel = (e) => { e.preventDefault(); if (nein) zu(false); };
      dlg.showModal();
    });
  }

  /* ---------------- Ansichten ---------------- */
  function zeige(id) {
    ['anmeldung', 'warten', 'arbeit', 'fertig'].forEach((x) => { $(x).hidden = x !== id; });
  }
  function anmeldungZeigen() { zeige('anmeldung'); $('codeFeld').focus(); }

  async function starten() {
    clearTimeout(wartenTimer);
    try {
      d = await rpc('pw_s_start');
    } catch (e) {
      if (e instanceof TypeError) { wartenZeigen('Keine Verbindung', 'Bitte prüfe das WLAN. Es wird gleich noch einmal versucht.'); wartenTimer = setTimeout(starten, 6000); return; }
      if (!z.get()) { anmeldungZeigen(); return; }
      wartenZeigen('Anmeldung nicht möglich', e.message);
      return;
    }
    kopfZeichnen();
    if (!d.arbeit) { wartenZeigen(); wartenTimer = setTimeout(starten, 8000); return; }
    qLaden();
    Object.entries(q.theorie).forEach(([k, v]) => { d.theorie[k] = v; });
    Object.entries(q.praxis).forEach(([k, v]) => { d.praxis[k] = v; });
    if (offen()) senden();
    if (d.abgegeben) { fertigZeigen(); return; }
    arbeitZeigen();
  }

  function wartenZeigen(titel, text) {
    zeige('warten');
    $('wartenTitel').textContent = titel || 'Gerade läuft keine Arbeit';
    $('wartenText').textContent = text || 'Sobald deine Lehrkraft die Arbeit startet, geht es hier los. Die Seite prüft das alle paar Sekunden.';
    $('wartenAlias').textContent = (d && d.alias) || '';
  }

  function fertigZeigen(beendet) {
    zeige('fertig');
    $('fertigTitel').textContent = beendet ? 'Die Arbeit ist beendet' : 'Arbeit abgegeben';
    $('fertigText').textContent = beendet ? 'Deine Lehrkraft hat die Arbeit beendet. Deine gespeicherten Antworten und Programme sind abgegeben.'
      : 'Abgegeben um ' + zeit(d.abgegeben) + ' Uhr. Deine Antworten und Programme sind gespeichert.';
    standTimerStarten();
  }

  function arbeitZeigen() {
    zeige('arbeit');
    $('aTitel').textContent = d.arbeit.titel;
    $('aVersion').textContent = 'Gruppe ' + d.version;
    speicherstand(offen() ? 'wird gespeichert …' : '');
    ansichtWechseln(d.theorie_fertig ? 'praxis' : 'theorie');
    standTimerStarten();
  }

  function ansichtWechseln(was) {
    ansicht = was;
    $('reiterTheorie').setAttribute('aria-selected', String(was === 'theorie'));
    $('reiterPraxis').setAttribute('aria-selected', String(was === 'praxis'));
    $('teilTheorie').hidden = !(was === 'theorie' && !d.theorie_fertig);
    $('teilTheorieZu').hidden = !(was === 'theorie' && d.theorie_fertig);
    $('teilPraxis').hidden = !(was === 'praxis' && d.theorie_fertig);
    $('teilPraxisZu').hidden = !(was === 'praxis' && !d.theorie_fertig);
    if (was === 'theorie' && !d.theorie_fertig) { nummernZeichnen(); aufgabeZeichnen(); }
    if (was === 'praxis' && d.theorie_fertig) praxisZeigen();
  }

  /* ---------------- Theorie ---------------- */
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function gemischt(liste, salz) {
    const r = liste.slice();
    let a = hash(d.mitglied + salz);
    const zz = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(zz() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }
  const T = () => d.aufgaben.theorie;
  const beantwortet = (a) => {
    const w = d.theorie[a.id];
    if (w == null || w === '') return false;
    if (Array.isArray(w)) return w.length > 0;
    if (typeof w === 'object') return Object.values(w).some((x) => x);
    return true;
  };

  function nummernZeichnen() {
    const n = $('nummern'); n.textContent = '';
    T().forEach((a, i) => {
      const b = el('button', beantwortet(a) ? 'beantwortet' : '', String(i + 1));
      b.type = 'button';
      b.title = 'Aufgabe ' + (i + 1) + (beantwortet(a) ? ' (beantwortet)' : '');
      if (i === tNr) b.setAttribute('aria-current', 'true');
      b.onclick = () => { tNr = i; nummernZeichnen(); aufgabeZeichnen(); };
      n.append(b);
    });
    const fertig = T().filter(beantwortet).length;
    $('theorieZaehler').textContent = fertig + ' von ' + T().length + ' beantwortet';
  }

  function aufgabeZeichnen() {
    const a = T()[tNr];
    const box = $('aufgabe'); box.textContent = '';
    const kopf = el('div', 'kopfzeile');
    kopf.append(el('h2', 'ohneAbstand', 'Aufgabe ' + (tNr + 1)), el('span', 'schild', a.punkte + (a.punkte === 1 ? ' Punkt' : ' Punkte')));
    box.append(kopf, el('p', 'frage', a.text));
    if (a.code) box.append(el('div', 'code', a.code.join('\n')));
    const w = d.theorie[a.id];
    const setze = (wert) => speichern('theorie', a.id, wert);

    if (a.typ === 'einfach' || a.typ === 'mehrfach') {
      const liste = el('div', 'wahl');
      const mehr = a.typ === 'mehrfach';
      if (mehr) box.append(el('p', 'leise klein', 'Mehrere Antworten können richtig sein. Falsche Kreuze geben Abzug.'));
      gemischt(a.optionen, a.id).forEach((o) => {
        const lab = el('label');
        const inp = el('input'); inp.type = mehr ? 'checkbox' : 'radio'; inp.name = 'antwort'; inp.value = o.id;
        inp.checked = mehr ? (w || []).includes(o.id) : w === o.id;
        inp.onchange = () => {
          if (mehr) setze([...liste.querySelectorAll('input:checked')].map((x) => x.value));
          else setze(o.id);
        };
        lab.append(inp, el('span', '', o.text));
        liste.append(lab);
      });
      box.append(liste);
    } else if (a.typ === 'zuordnen') {
      const g = el('div', 'zuordnung');
      const wert = Object.assign({}, w || {});
      a.elemente.forEach((e) => {
        const sel = el('select'); sel.setAttribute('aria-label', 'Kategorie für ' + e.text);
        sel.append(new Option('– wählen –', ''));
        a.ziele.forEach((zz) => sel.append(new Option(zz, zz)));
        sel.value = wert[e.id] || '';
        sel.onchange = () => { wert[e.id] = sel.value; setze(Object.assign({}, wert)); };
        g.append(el('span', 'block', e.text), sel);
      });
      box.append(g);
    } else if (a.typ === 'reihenfolge') {
      let reihe = Array.isArray(w) && w.length === a.elemente.length ? w.slice() : gemischt(a.elemente.map((e) => e.id), a.id + 'r');
      const ul = el('ol', 'reihe');
      const text = (id) => a.elemente.find((e) => e.id === id).text;
      const zeichnen = () => {
        ul.textContent = '';
        reihe.forEach((id, i) => {
          const li = el('li');
          const hoch = el('button', 'knopf mini', '↑'); hoch.type = 'button'; hoch.disabled = i === 0; hoch.setAttribute('aria-label', 'nach oben');
          const runter = el('button', 'knopf mini', '↓'); runter.type = 'button'; runter.disabled = i === reihe.length - 1; runter.setAttribute('aria-label', 'nach unten');
          hoch.onclick = () => { [reihe[i - 1], reihe[i]] = [reihe[i], reihe[i - 1]]; setze(reihe.slice()); zeichnen(); };
          runter.onclick = () => { [reihe[i + 1], reihe[i]] = [reihe[i], reihe[i + 1]]; setze(reihe.slice()); zeichnen(); };
          li.append(el('span', 'nr', (i + 1) + '.'), el('span', 'txt', text(id)), hoch, runter);
          ul.append(li);
        });
      };
      zeichnen();
      box.append(el('p', 'leise klein', 'Sortiere mit ↑ und ↓. Die Reihenfolge zählt, sobald du etwas verschoben oder „So übernehmen“ getippt hast.'), ul);
      const ueb = el('button', 'knopf mini', beantwortet(a) ? 'übernommen ✓' : 'So übernehmen'); ueb.type = 'button';
      ueb.onclick = () => { setze(reihe.slice()); ueb.textContent = 'übernommen ✓'; };
      box.append(el('p', '', null)); box.lastChild.append(ueb);
    } else if (a.typ === 'luecken') {
      const p = el('p', 'luecken');
      const wert = Array.isArray(w) ? w.slice() : a.auswahl.map(() => '');
      a.luecken.split(/(\{\d+\})/).forEach((teil) => {
        const m = /^\{(\d+)\}$/.exec(teil);
        if (!m) { p.append(document.createTextNode(teil)); return; }
        const i = Number(m[1]);
        const sel = el('select'); sel.setAttribute('aria-label', 'Lücke ' + (i + 1));
        sel.append(new Option('…', ''));
        a.auswahl[i].forEach((o) => sel.append(new Option(o, o)));
        sel.value = wert[i] || '';
        sel.onchange = () => { wert[i] = sel.value; setze(wert.slice()); };
        p.append(sel);
      });
      box.append(p);
    } else if (a.typ === 'wert') {
      const lab = el('label', 'wert');
      const inp = el('input'); inp.type = 'text'; inp.inputMode = 'decimal'; inp.autocomplete = 'off';
      inp.value = w == null ? '' : w; inp.setAttribute('aria-label', 'Deine Antwort');
      inp.oninput = () => setze(inp.value.trim());
      lab.append(el('span', '', 'Antwort: '), inp);
      box.append(lab);
    }

    const weiter = el('div', 'weiter');
    const zurueck = el('button', 'knopf', '← Zurück'); zurueck.type = 'button'; zurueck.disabled = tNr === 0;
    zurueck.onclick = () => { tNr--; nummernZeichnen(); aufgabeZeichnen(); };
    const vor = el('button', 'knopf haupt', tNr === T().length - 1 ? 'Theorie abschließen' : 'Weiter →'); vor.type = 'button';
    vor.onclick = () => { if (tNr === T().length - 1) theorieAbschliessen(); else { tNr++; nummernZeichnen(); aufgabeZeichnen(); } };
    weiter.append(zurueck, vor);
    box.append(weiter);
  }

  async function theorieAbschliessen() {
    const leer = T().filter((a) => !beantwortet(a)).map((a, i) => T().indexOf(a) + 1);
    const inhalt = [el('p', '', 'Danach kannst du die Antworten im Theorieteil nicht mehr ändern. Weiter geht es mit dem Praxisteil in Scratchiope.')];
    if (leer.length) inhalt.push(el('p', 'fehler', 'Noch ohne Antwort: Aufgabe ' + leer.join(', ')));
    if (!await frage('Theorie abschließen?', inhalt, 'Abschließen', 'Weiter bearbeiten')) return;
    if (!await allesGesendet()) return;
    try {
      const r = await rpc('pw_s_theorie_fertig', { p_arbeit: d.arbeit.id });
      d.theorie_fertig = r.zeit;
      ansichtWechseln('praxis');
    } catch (e) {
      await frage('Das hat nicht geklappt', [el('p', '', e instanceof TypeError ? 'Keine Verbindung. Bitte gleich noch einmal versuchen.' : e.message)], 'OK');
      standPruefen();
    }
  }

  /* ---------------- Praxis ---------------- */
  const P = () => d.aufgaben.praxis;
  const editor = () => $('editor').contentWindow;
  let warteAufStand = null;

  function praxisZeigen() {
    const wahl = $('aufgabenwahl'); wahl.textContent = '';
    P().forEach((a, i) => {
      const b = el('button', 'knopf', a.id); b.type = 'button';
      b.title = a.titel;
      if (i === pNr) b.setAttribute('aria-current', 'true');
      b.onclick = async () => { if (i === pNr) return; await praxisHolen(); pNr = i; praxisZeigen(); };
      wahl.append(b);
    });
    const a = P()[pNr];
    $('pTitel').textContent = a.id + ' ' + a.titel;
    $('pText').textContent = a.text;
    $('pPunkte').textContent = a.punkte + ' Punkte';
    const ol = $('pAnforderungen'); ol.textContent = '';
    (a.anforderungen || []).forEach((x) => { const li = el('li', '', x.text + ' '); li.append(el('span', 'leise klein', '(' + x.punkte + ' P)')); ol.append(li); });
    if ($('editor').getAttribute('src') === 'about:blank') { editorBereit = false; $('editor').src = 'editor/index.html'; }
    else if (editorBereit) editorLaden();
  }
  function editorLaden() {
    const a = P()[pNr];
    editor().postMessage({ pruefwerk: true, typ: 'laden', projekt: d.praxis[a.id] || a.start, titel: a.id + ' ' + a.titel }, location.origin === 'null' ? '*' : location.origin);
  }
  /* aktuellen Stand aus dem Editor holen (vor Wechsel und Abgabe) */
  function praxisHolen() {
    if (!editorBereit || $('teilPraxis').hidden) return Promise.resolve();
    return new Promise((fertig) => {
      const id = Math.random().toString(36).slice(2);
      warteAufStand = { id, fertig };
      editor().postMessage({ pruefwerk: true, typ: 'holen', id }, location.origin === 'null' ? '*' : location.origin);
      setTimeout(() => { if (warteAufStand && warteAufStand.id === id) { warteAufStand = null; fertig(); } }, 1500);
    });
  }
  window.addEventListener('message', (e) => {
    if (!$('editor').contentWindow || e.source !== $('editor').contentWindow) return;
    const m = e.data || {};
    if (!m.pruefwerk) return;
    if (m.typ === 'bereit') { editorBereit = true; editorLaden(); }
    if (m.typ === 'stand' && d && d.theorie_fertig && !d.abgegeben) {
      const a = P()[pNr];
      if (JSON.stringify((d.praxis[a.id] || {}).workspace) !== JSON.stringify(m.projekt.workspace)) speichern('praxis', a.id, m.projekt);
      if (warteAufStand && m.antwortAuf === warteAufStand.id) { const f = warteAufStand.fertig; warteAufStand = null; f(); }
    }
  });
  $('pNeu').onclick = async () => {
    const a = P()[pNr];
    if (!await frage('Aufgabe neu beginnen?', [el('p', '', 'Dein Programm für ' + a.id + ' wird durch die Startdatei ersetzt. Das lässt sich nicht rückgängig machen.')], 'Neu beginnen', 'Abbrechen')) return;
    speichern('praxis', a.id, a.start);
    editorLaden();
  };

  /* ---------------- Abgabe ---------------- */
  async function abgeben() {
    await praxisHolen();
    const leer = T().filter((a) => !beantwortet(a)).length;
    const ohne = P().filter((a) => !d.praxis[a.id]).map((a) => a.id);
    const inhalt = [el('p', '', 'Nach der Abgabe kannst du nichts mehr ändern.')];
    if (!d.theorie_fertig) inhalt.push(el('p', 'fehler', 'Du hast den Praxisteil noch nicht bearbeitet.'));
    if (leer) inhalt.push(el('p', 'fehler', leer + ' Theorieaufgabe(n) ohne Antwort.'));
    if (ohne.length && d.theorie_fertig) inhalt.push(el('p', 'fehler', 'Noch nicht bearbeitet: ' + ohne.join(', ')));
    if (!await frage('Arbeit wirklich abgeben?', inhalt, 'Jetzt abgeben', 'Weiter bearbeiten')) return;
    if (!await allesGesendet()) return;
    try {
      const r = await rpc('pw_s_abgeben', { p_arbeit: d.arbeit.id });
      d.abgegeben = r.zeit;
      fertigZeigen();
    } catch (e) {
      await frage('Das hat nicht geklappt', [el('p', '', e instanceof TypeError ? 'Keine Verbindung. Bitte gleich noch einmal versuchen.' : e.message)], 'OK');
      standPruefen();
    }
  }

  /* ---------------- Stand prüfen (Rückgabe, Ende) ---------------- */
  function standTimerStarten() { clearInterval(standTimer); standTimer = setInterval(standPruefen, 15000); }
  async function standPruefen() {
    if (!d || !d.arbeit) return;
    let s;
    try { s = await rpc('pw_s_stand', { p_arbeit: d.arbeit.id }); } catch (e) { return; }
    if (!s) return;
    if (s.status !== 'laeuft') {
      clearInterval(standTimer);
      if (offen()) await senden();
      fertigZeigen(true);
      return;
    }
    const zurueck = (d.abgegeben && !s.abgegeben) || (d.theorie_fertig && !s.theorie_fertig);
    if (zurueck) {
      const war = d.abgegeben ? 'Abgabe' : 'Theorie';
      await starten();
      frage('Weiterarbeiten', [el('p', '', war === 'Abgabe' ? 'Deine Lehrkraft hat dir die Arbeit zurückgegeben. Du kannst weiterarbeiten und danach erneut abgeben.'
        : 'Deine Lehrkraft hat den Theorieteil wieder geöffnet.')], 'OK');
    } else if (s.abgegeben && !d.abgegeben) { d.abgegeben = s.abgegeben; fertigZeigen(); }
  }

  /* ---------------- Anmeldung und Kopf ---------------- */
  async function mitCode(code) {
    $('codeFehler').textContent = '';
    try {
      await Lehrkram.mitCode(TOOL, code);
      history.replaceState(null, '', location.pathname);
      starten();
    } catch (e) {
      $('codeFehler').textContent = e instanceof TypeError ? 'Keine Verbindung. Bitte prüfe das WLAN.' : e.message;
    }
  }
  function kopfZeichnen() {
    Lehrkram.kopf($('kopf'), {
      tool: TOOL, titel: 'Prüfwerk', untertitel: 'Arbeit', welt: 'schule', zugang: TOOL,
      zugangName: () => (d && d.alias) || 'Schüler',
      abmelden: () => { if (d && d.arbeit && offen()) alert('Es sind noch nicht alle Antworten gespeichert. Sie bleiben auf diesem Gerät und werden gesendet, sobald du dich wieder mit deinem Code anmeldest.'); }
    });
  }

  $('codeForm').onsubmit = (e) => { e.preventDefault(); mitCode($('codeFeld').value); };
  $('wartenNeu').onclick = starten;
  $('reiterTheorie').onclick = async () => { await praxisHolen(); ansichtWechseln('theorie'); };
  $('reiterPraxis').onclick = () => ansichtWechseln('praxis');
  $('theorieFertigKnopf').onclick = theorieAbschliessen;
  $('theorieFertigKnopf2').onclick = theorieAbschliessen;
  $('zurPraxis').onclick = () => ansichtWechseln('praxis');
  $('abgebenKnopf').onclick = abgeben;
  window.addEventListener('online', () => { if (d && d.arbeit && offen()) senden(); });
  window.addEventListener('beforeunload', (e) => { if (d && d.arbeit && offen()) { e.preventDefault(); e.returnValue = ''; } });

  Lehrkram.layout.anwenden(TOOL);
  kopfZeichnen();
  const code = new URLSearchParams(location.search).get('code');
  if (code) mitCode(code);
  else if (z.get()) starten();
  else anmeldungZeigen();
})();
