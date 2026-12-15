/* Prüfwerk-Demo: Ersatz für /lib/lehrkram.js mit simuliertem Server (wie server/setup.sql).
 * Der Zustand liegt im obersten Fenster der Demo (window.top), damit Lehrer- und Schüleransicht ihn teilen.
 * Nur für die Demo (Option "Development"), nicht auf lehrkram.de ausliefern. */
(function () {
  'use strict';
  const oben = (() => {
    let w = window;
    for (let i = 0; i < 6; i++) {
      try { if (w.PW_DEMO) return w; } catch (e) { break; }
      if (w === w.parent) break;
      w = w.parent;
    }
    return window;
  })();
  const D = oben.PW_DEMO;                 // { zustand, sichern(), vorlage }
  const S = () => D.zustand;
  const jetzt = () => new Date().toISOString();
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2));
  const kopie = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
  const fehler = (t) => { throw new Error(t); };
  const rolle = new URLSearchParams(location.search).get('demo') || 'lehrer';   // lehrer | s1..s4
  const LEHRER = 'demo-lehrkraft';

  /* ---------- Hilfen wie im SQL ---------- */
  const mitglied = (id) => S().gruppen.flatMap((g) => g.mitglieder.map((m) => Object.assign({ gruppe: g.id }, m))).find((m) => m.id === id);
  function ergaenzen(a) {
    const g = S().gruppen.find((x) => x.id === a.lerngruppe);
    let n = S().teilnahmen.filter((t) => t.arbeit === a.id).length;
    g.mitglieder.slice().sort((x, y) => x.position - y.position).forEach((m) => {
      if (S().teilnahmen.some((t) => t.arbeit === a.id && t.mitglied === m.id)) return;
      const vt = a.einstellungen.verteilung || 'abwechselnd';
      S().teilnahmen.push({ arbeit: a.id, mitglied: m.id, version: vt === 'A' || vt === 'B' ? vt : (n % 2 ? 'B' : 'A'), theorie: {}, praxis: {},
        begonnen: null, aktiv: null, theorie_fertig: null, abgegeben: null, auto: null, auto_zeit: null, korrektur: {}, verlauf: [] });
      n++;
    });
  }
  const meineArbeit = (id) => S().arbeiten.find((a) => a.id === id) || fehler('Diese Arbeit gibt es nicht.');
  const teilnahme = (a, m) => S().teilnahmen.find((t) => t.arbeit === a && t.mitglied === m);
  const tZeile = (t, voll) => {
    const m = mitglied(t.mitglied);
    const r = { mitglied: t.mitglied, alias: m.alias, position: m.position, code: true, version: t.version, begonnen: t.begonnen, aktiv: t.aktiv,
      theorie_fertig: t.theorie_fertig, abgegeben: t.abgegeben, auto_zeit: t.auto_zeit };
    if (voll) Object.assign(r, { theorie: t.theorie, praxis: t.praxis, auto: t.auto, korrektur: t.korrektur, verlauf: t.verlauf });
    else Object.assign(r, { theorie: Object.keys(t.theorie), praxis: Object.fromEntries(Object.entries(t.praxis).map(([k, v]) => [k, JSON.stringify(v).length])) });
    return r;
  };

  /* ---------- Schüler ---------- */
  const SCHUELER = {
    pw_s_start(m) {
      const mm = mitglied(m);
      const a = S().arbeiten.filter((x) => x.lerngruppe === mm.gruppe && x.status === 'laeuft').sort((x, y) => (y.gestartet > x.gestartet ? 1 : -1))[0];
      if (!a) return { arbeit: null, alias: mm.alias };
      ergaenzen(a);
      const t = teilnahme(a.id, m);
      t.begonnen = t.begonnen || jetzt();
      return { alias: mm.alias, arbeit: { id: a.id, titel: a.titel, hinweis: a.inhalt.hinweis, teile: a.inhalt.teile, dauer: a.inhalt.dauer },
        mitglied: m, version: t.version, aufgaben: a.inhalt.versionen[t.version], theorie: t.theorie, praxis: t.praxis,
        theorie_fertig: t.theorie_fertig, abgegeben: t.abgegeben, stand: jetzt() };
    },
    pw_s_speichern(m, x) {
      const a = S().arbeiten.find((y) => y.id === x.p_arbeit);
      const t = teilnahme(x.p_arbeit, m) || fehler('Du nimmst an dieser Arbeit nicht teil.');
      if (!a || a.status !== 'laeuft') fehler('Die Arbeit ist beendet. Es kann nichts mehr gespeichert werden.');
      if (t.abgegeben) fehler('Du hast die Arbeit schon abgegeben.');
      if (x.p_teil === 'theorie' && t.theorie_fertig) fehler('Der Theorieteil ist abgeschlossen.');
      t[x.p_teil][x.p_aufgabe] = x.p_wert; t.aktiv = jetzt();
      return { ok: true, zeit: jetzt() };
    },
    pw_s_theorie_fertig(m, x) {
      const t = teilnahme(x.p_arbeit, m); const a = S().arbeiten.find((y) => y.id === x.p_arbeit);
      if (!t || t.abgegeben || a.status !== 'laeuft') fehler('Das geht gerade nicht (Arbeit beendet oder schon abgegeben).');
      t.theorie_fertig = t.theorie_fertig || jetzt(); t.aktiv = jetzt();
      return { ok: true, zeit: t.theorie_fertig };
    },
    pw_s_abgeben(m, x) {
      const t = teilnahme(x.p_arbeit, m); const a = S().arbeiten.find((y) => y.id === x.p_arbeit);
      if (!t || t.abgegeben || a.status !== 'laeuft') fehler('Abgeben ist gerade nicht möglich (Arbeit beendet oder schon abgegeben).');
      t.abgegeben = jetzt(); t.theorie_fertig = t.theorie_fertig || jetzt(); t.aktiv = jetzt();
      return { ok: true, zeit: t.abgegeben };
    },
    pw_s_stand(m, x) {
      const t = teilnahme(x.p_arbeit, m); const a = S().arbeiten.find((y) => y.id === x.p_arbeit);
      return t ? { status: a.status, theorie_fertig: t.theorie_fertig, abgegeben: t.abgegeben } : null;
    }
  };

  /* ---------- Lehrkraft ---------- */
  const LEHRKRAFT = {
    pw_l_vorlagen() {
      return S().vorlagen.map((v) => ({ id: v.id, titel: v.titel, eigene: !!v.besitzer, fach: v.inhalt.fach, klasse: v.inhalt.klasse, dauer: v.inhalt.dauer, versionen: Object.keys(v.inhalt.versionen), geaendert: v.geaendert }));
    },
    pw_l_vorlage(x) { const v = S().vorlagen.find((y) => y.id === x.p_id) || fehler('Diese Vorlage gibt es nicht.'); return { id: v.id, titel: v.titel, eigene: !!v.besitzer, inhalt: v.inhalt, loesung: v.loesung }; },
    pw_l_vorlage_speichern(x) {
      const p = x.p;
      if (!p.inhalt || !p.inhalt.versionen || !p.loesung || !p.loesung.versionen) fehler('Die Vorlage hat kein gültiges Format.');
      const alt = p.id && S().vorlagen.find((v) => v.id === p.id);
      if (alt) { if (!alt.besitzer) fehler('Diese Vorlage darfst du nicht ändern (gemeinsame Vorlage: bitte als Kopie speichern).'); Object.assign(alt, { titel: p.titel, inhalt: p.inhalt, loesung: p.loesung, geaendert: jetzt() }); return alt.id; }
      const id = uuid(); S().vorlagen.push({ id, besitzer: LEHRER, titel: p.titel || 'Neue Vorlage', inhalt: p.inhalt, loesung: p.loesung, geaendert: jetzt() }); return id;
    },
    pw_l_vorlage_loeschen(x) { S().vorlagen = S().vorlagen.filter((v) => !(v.id === x.p_id && v.besitzer)); return null; },
    pw_l_arbeiten() {
      return S().arbeiten.slice().sort((a, b) => (b.erstellt > a.erstellt ? 1 : -1)).map((a) => {
        const tn = S().teilnahmen.filter((t) => t.arbeit === a.id);
        return { id: a.id, titel: a.titel, status: a.status, erstellt: a.erstellt, gestartet: a.gestartet, beendet: a.beendet,
          lerngruppe: { id: a.lerngruppe, name: S().gruppen.find((g) => g.id === a.lerngruppe).name }, teilnehmer: tn.length, abgegeben: tn.filter((t) => t.abgegeben).length };
      });
    },
    pw_l_arbeit_anlegen(x) {
      const v = S().vorlagen.find((y) => y.id === x.p_vorlage) || fehler('Diese Vorlage gibt es nicht.');
      if (!S().gruppen.some((g) => g.id === x.p_lerngruppe)) fehler('Diese Lerngruppe gehört dir nicht.');
      const a = { id: uuid(), lerngruppe: x.p_lerngruppe, vorlage: v.id, titel: (x.p_titel || '').trim() || v.titel, inhalt: kopie(v.inhalt), loesung: kopie(v.loesung),
        einstellungen: { verteilung: ['A', 'B'].includes(x.p_verteilung) ? x.p_verteilung : 'abwechselnd', notenschluessel: kopie(v.loesung.notenschluessel || []) },
        status: 'vorbereitet', erstellt: jetzt(), gestartet: null, beendet: null };
      S().arbeiten.push(a); ergaenzen(a); return a.id;
    },
    pw_l_arbeit(x) {
      const a = meineArbeit(x.p_arbeit); if (a.status !== 'beendet') ergaenzen(a);
      return Object.assign({}, a, { lerngruppe: { id: a.lerngruppe, name: S().gruppen.find((g) => g.id === a.lerngruppe).name },
        teilnahmen: S().teilnahmen.filter((t) => t.arbeit === a.id).map((t) => tZeile(t, true)).sort((p, q) => p.position - q.position) });
    },
    pw_l_fortschritt(x) {
      const a = meineArbeit(x.p_arbeit); if (a.status !== 'beendet') ergaenzen(a);
      return { status: a.status, jetzt: jetzt(), gestartet: a.gestartet, teilnahmen: S().teilnahmen.filter((t) => t.arbeit === a.id).map((t) => tZeile(t, false)).sort((p, q) => p.position - q.position) };
    },
    pw_l_status(x) {
      const a = meineArbeit(x.p_arbeit);
      if (x.p_status === 'vorbereitet' && S().teilnahmen.some((t) => t.arbeit === a.id && t.begonnen)) fehler('Die Arbeit wurde schon begonnen und kann nicht zurück in die Vorbereitung.');
      a.status = x.p_status;
      if (x.p_status === 'laeuft') a.gestartet = a.gestartet || jetzt();
      a.beendet = x.p_status === 'beendet' ? jetzt() : null;
      return { ok: true, status: a.status };
    },
    pw_l_zurueckgeben(x) {
      const t = teilnahme(meineArbeit(x.p_arbeit).id, x.p_mitglied);
      if (x.p_was === 'abgabe') { t.abgegeben = null; t.verlauf.push({ zeit: jetzt(), art: 'Abgabe zurückgegeben' }); }
      else { t.theorie_fertig = null; t.abgegeben = null; t.verlauf.push({ zeit: jetzt(), art: 'Theorie wieder geöffnet' }); }
      return { ok: true };
    },
    pw_l_version(x) {
      const t = teilnahme(meineArbeit(x.p_arbeit).id, x.p_mitglied);
      if (!t || t.begonnen) fehler('Die Version lässt sich nur ändern, solange die Person noch nicht begonnen hat.');
      t.version = x.p_version; return { ok: true };
    },
    pw_l_auto_speichern(x) {
      const a = meineArbeit(x.p_arbeit); let n = 0;
      x.p_liste.forEach((e) => { const t = teilnahme(a.id, e.mitglied); if (t) { t.auto = e.auto; t.auto_zeit = jetzt(); n++; } });
      return n;
    },
    pw_l_korrektur_speichern(x) { teilnahme(meineArbeit(x.p_arbeit).id, x.p_mitglied).korrektur = x.p_korrektur || {}; return { ok: true }; },
    pw_l_einstellungen(x) {
      const a = meineArbeit(x.p_arbeit);
      if (x.p_titel && x.p_titel.trim()) a.titel = x.p_titel.trim();
      a.einstellungen = Object.assign({}, a.einstellungen, x.p_einstellungen || {}); return { ok: true };
    },
    pw_l_arbeit_loeschen(x) { const a = meineArbeit(x.p_arbeit); S().arbeiten = S().arbeiten.filter((y) => y !== a); S().teilnahmen = S().teilnahmen.filter((t) => t.arbeit !== a.id); return null; }
  };

  const verzoegert = (f) => new Promise((ja, nein) => setTimeout(() => {
    if (!D.netz) return nein(new TypeError('Failed to fetch'));
    try { const r = kopie(f()); D.sichern(); ja(r); } catch (e) { nein(e); }
  }, 120));

  /* ---------- Sitzungen ---------- */
  const zugaenge = {};
  const MITGLIED = { s1: 'demo-m1', s2: 'demo-m2', s3: 'demo-m3', s4: 'demo-m4' };
  function zugang(tool) {
    if (zugaenge[tool]) return zugaenge[tool];
    let s = MITGLIED[rolle] && (D.angemeldet[rolle] ? { id: 'code-' + rolle, code: D.angemeldet[rolle] } : null);
    const z = {
      get: () => s,
      set: (v) => { s = v; D.angemeldet[rolle] = v ? v.code : null; D.sichern(); },
      rpc: (fn, args) => verzoegert(() => {
        if (!s) fehler('Nicht angemeldet.');
        const f = SCHUELER[fn] || fehler('Unbekannte Funktion ' + fn);
        return f(MITGLIED[rolle], args || {});
      })
    };
    return (zugaenge[tool] = z);
  }
  const lehrkraft = {
    get: () => (rolle === 'lehrer' ? { id: LEHRER, token: 'demo' } : null),
    set: () => {},
    rpc: (fn, args) => verzoegert(() => { const f = LEHRKRAFT[fn] || fehler('Unbekannte Funktion ' + fn); return f(args || {}); })
  };

  window.Lehrkram = {
    CONFIG: {},
    lehrkraft,
    angemeldet: () => rolle === 'lehrer',
    zugang,
    async mitCode(tool, code) {
      const c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c.length < 6) throw new Error('Der Code ist zu kurz.');
      const soll = S().codes[MITGLIED[rolle]];
      if (c !== soll) throw new Error('Diesen Code gibt es nicht. (Demo: dieser Platz hat den Code ' + soll + ')');
      zugang(tool).set({ id: 'code-' + rolle, code: c });
      return zugang(tool).get();
    },
    codeAbmelden(tool) { zugang(tool).set(null); },
    async lerngruppen() { return kopie(S().gruppen.map((g) => ({ id: g.id, name: g.name, bereich: 'schule', archiviert: false, mitglieder: g.mitglieder }))); },
    async lerngruppeAnlegen(name, bereich, mitglieder) {
      const g = { id: uuid(), name, mitglieder: mitglieder.map((m, i) => ({ id: uuid(), alias: m.alias, position: i + 1 })) };
      S().gruppen.push(g); D.sichern(); return kopie(g);
    },
    layout: { anwenden: () => Promise.resolve(null) },
    kopf(ziel, opt) {
      if (!document.getElementById('demo-kopf-stil')) {
        const st = document.createElement('style'); st.id = 'demo-kopf-stil';
        st.textContent = '.demo-kopf{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 14px;background:var(--lk-haupt);color:var(--lk-auf-haupt);font-size:15px}.demo-kopf .knopf{margin-left:6px}';
        document.head.append(st);
      }
      ziel.className = 'demo-kopf'; ziel.textContent = '';
      const t = document.createElement('b'); t.textContent = opt.titel + (opt.untertitel ? ' · ' + opt.untertitel : '');
      const r = document.createElement('span'); r.className = 'demo-wer';
      if (opt.zugang) {
        const z = zugang(opt.zugang).get();
        r.textContent = z ? 'angemeldet: ' + ((opt.zugangName && opt.zugangName()) || '') + ' ' : 'nicht angemeldet ';
        if (z) { const b = document.createElement('button'); b.className = 'knopf mini'; b.textContent = 'Abmelden'; b.onclick = () => { if (opt.abmelden) opt.abmelden(); zugang(opt.zugang).set(null); location.reload(); }; r.append(b); }
      } else r.textContent = 'Lehrkraft (Demo)';
      ziel.append(t, r);
    }
  };
})();
