/* Prüfwerk – Bewertung von Theorie und Praxis.
 * Läuft im Browser (Lehrerseite, im Prüf-Rahmen pruefer.html) und in Node (server/korrektur.js).
 * Praxis: Das Programm läuft im Simulator von Scratchiope ohne Bildschirm und mit virtueller Zeit.
 */
(function (root) {
  'use strict';

  const halb = (x) => Math.round(x * 2) / 2;
  const zahl = (s) => {
    if (typeof s === 'number') return s;
    const t = String(s == null ? '' : s).trim().replace(',', '.');
    return t === '' || isNaN(Number(t)) ? NaN : Number(t);
  };

  /* ================= Theorie ================= */
  function theorieAufgabe(a, l, antwort) {
    const max = a.punkte;
    const leer = antwort == null || antwort === '' || (Array.isArray(antwort) && antwort.length === 0)
      || (typeof antwort === 'object' && !Array.isArray(antwort) && Object.keys(antwort).length === 0);
    if (leer) return { punkte: 0, max, status: 'leer' };
    let p = 0;
    switch (a.typ) {
      case 'einfach':
        p = antwort === l.richtig ? max : 0;
        break;
      case 'mehrfach': {
        const r = new Set(l.richtig);
        const gew = new Set(antwort);
        let richtig = 0, falsch = 0;
        gew.forEach((x) => (r.has(x) ? richtig++ : falsch++));
        p = Math.max(0, halb(max * (richtig - falsch) / r.size));
        break;
      }
      case 'zuordnen': {
        const ids = Object.keys(l.zuordnung);
        const ok = ids.filter((id) => antwort[id] === l.zuordnung[id]).length;
        p = halb(max * ok / ids.length);
        break;
      }
      case 'reihenfolge': {
        const text = (id) => (a.elemente.find((e) => e.id === id) || {}).text;
        const soll = l.reihenfolge.map(text);
        const ist = (Array.isArray(antwort) ? antwort : []).map(text);
        if (ist.length !== soll.length) { p = 0; break; }
        const gleich = (x, y) => x.every((v, i) => v === y[i]);
        if (gleich(ist, soll)) { p = max; break; }
        /* genau zwei benachbarte Blöcke vertauscht → halbe Punkte */
        let halbePunkte = false;
        for (let i = 0; i < ist.length - 1; i++) {
          const k = ist.slice(); [k[i], k[i + 1]] = [k[i + 1], k[i]];
          if (gleich(k, soll)) halbePunkte = true;
        }
        p = halbePunkte ? halb(max / 2) : 0;
        break;
      }
      case 'luecken': {
        const ok = l.luecken.filter((w, i) => (antwort[i] || '') === w).length;
        p = halb(max * ok / l.luecken.length);
        break;
      }
      case 'wert':
        p = zahl(antwort) === Number(l.wert) ? max : 0;
        break;
    }
    return { punkte: p, max, status: p === max ? 'richtig' : p > 0 ? 'teilweise' : 'falsch' };
  }

  function theorie(aufgaben, loesung, antworten) {
    const erg = {};
    aufgaben.forEach((a) => { erg[a.id] = theorieAufgabe(a, loesung[a.id], (antworten || {})[a.id]); });
    return erg;
  }

  /* Musterlösung als lesbarer Text (für PDF und Korrekturansicht) */
  function loesungText(a, l) {
    const opt = (id) => ((a.optionen || []).find((o) => o.id === id) || {}).text || id;
    switch (a.typ) {
      case 'einfach': return opt(l.richtig);
      case 'mehrfach': return l.richtig.map(opt).join('; ');
      case 'zuordnen': return a.elemente.map((e) => e.text + ' → ' + l.zuordnung[e.id]).join('; ');
      case 'reihenfolge': return l.reihenfolge.map((id) => (a.elemente.find((e) => e.id === id) || {}).text).join(' → ');
      case 'luecken': return l.luecken.join(' | ');
      case 'wert': return String(l.wert);
    }
    return '';
  }
  function antwortText(a, antwort) {
    if (antwort == null || antwort === '') return '(keine Antwort)';
    const opt = (id) => ((a.optionen || []).find((o) => o.id === id) || {}).text || id;
    switch (a.typ) {
      case 'einfach': return opt(antwort);
      case 'mehrfach': return antwort.length ? antwort.map(opt).join('; ') : '(keine Antwort)';
      case 'zuordnen': return a.elemente.map((e) => e.text + ' → ' + (antwort[e.id] || '–')).join('; ');
      case 'reihenfolge': return antwort.map((id) => (a.elemente.find((e) => e.id === id) || {}).text).join(' → ');
      case 'luecken': return a.auswahl.map((_, i) => antwort[i] || '–').join(' | ');
      case 'wert': return String(antwort);
    }
    return JSON.stringify(antwort);
  }

  /* ================= Farben der RGB-LED ================= */
  function farbFamilie(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return 'aus';
    const r = parseInt(m[1], 16), g = parseInt(m[2], 16), b = parseInt(m[3], 16);
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max < 40) return 'aus';
    if (min > 170) return 'weiss';
    const d = max - min || 1;
    let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
    if (h < 20 || h >= 335) return 'rot';
    if (h < 45) return 'orange';
    if (h < 72) return 'gelb';
    if (h < 165) return 'gruen';
    if (h < 195) return 'tuerkis';
    if (h < 255) return 'blau';
    return 'violett';
  }
  const FARBNAME = { rot: 'rot', orange: 'orange', gelb: 'gelb', gruen: 'grün', tuerkis: 'türkis', blau: 'blau', violett: 'violett', weiss: 'weiß', aus: 'aus' };

  /* ================= Praxis: Simulator mit virtueller Zeit ================= */
  /* realm: globales Objekt, in dem Blockly, CalFont, CalSounds, CalBlocks und CalRuntime geladen sind.
     makro: Funktion, die eine Promise liefert, die nach einer echten Makroaufgabe erfüllt ist. */
  function sandbox(realm, makro) {
    const R = realm;
    const Blockly = R.Blockly;
    const MIN_MS = 4;          // wie Browser: verschachtelte setTimeout(0) dauern mindestens 4 ms

    /* Lautsprecher, der nur mitschreibt */
    class Aufnahme {
      constructor() { this.volume = 100; this.log = []; this.jetzt = () => 0; }
      onChange() {}
      ensure() { return null; }
      setVolume(v) { this.volume = Math.max(0, Math.min(100, v)); }
      tone(freq, ms) { this.log.push({ t: this.jetzt(), freq, ms }); }
      playTune(id) { this.log.push({ t: this.jetzt(), melodie: id }); return 600; }
      stopTone() {}
      stop() {}
    }

    function uhrInstallieren() {
      let jetzt = 0, nr = 0, folge = 0;
      const wecker = new Map();
      const neu = (fn, ms, wdh) => {
        const id = ++nr;
        const d = Math.max(MIN_MS, Number(ms) || 0);
        wecker.set(id, { id, fn, faellig: jetzt + d, wdh: wdh ? d : 0, nr: ++folge });
        return id;
      };
      R.setTimeout = (fn, ms) => neu(fn, ms, false);
      R.setInterval = (fn, ms) => neu(fn, ms, true);
      R.clearTimeout = R.clearInterval = (id) => { wecker.delete(id); };
      R.performance = { now: () => jetzt };
      R.requestAnimationFrame = () => 0;
      return {
        jetzt: () => jetzt,
        async bis(ziel) {
          for (let schutz = 0; schutz < 2e6; schutz++) {
            let naechster = null;
            wecker.forEach((w) => { if (!naechster || w.faellig < naechster.faellig || (w.faellig === naechster.faellig && w.nr < naechster.nr)) naechster = w; });
            if (!naechster || naechster.faellig > ziel) break;
            jetzt = naechster.faellig;
            if (naechster.wdh) { naechster.faellig += naechster.wdh; naechster.nr = ++folge; } else wecker.delete(naechster.id);
            try { naechster.fn(); } catch (e) { /* Fehler im Skript ignorieren */ }
            await makro();
            if (R.__abbruch && R.__abbruch()) throw new Error('Zeitlimit');
          }
          jetzt = Math.max(jetzt, ziel);
          await makro();
        },
        alleLoeschen() { wecker.clear(); }
      };
    }

    /* Zufall mit festem Startwert (mulberry32) */
    function zufall(seed) {
      let a = seed >>> 0;
      return () => {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

    class KopfloseSim extends R.CalRuntime.CalliopeSim {
      buildBoard() {
        const leer = { add() {}, remove() {}, toggle() {} };
        this.btnEls = { A: { classList: leer }, B: { classList: leer } };
        this.speakerEl = { classList: leer };
      }
      renderLoop() {}
    }

    function bloeckeImProjekt(projekt) {
      const typen = new Set();
      const geh = (b) => {
        if (!b || typeof b !== 'object') return;
        if (b.type) typen.add(b.type);
        if (b.next) geh(b.next.block);
        if (b.inputs) Object.values(b.inputs).forEach((i) => { geh(i.block); });
      };
      ((projekt && projekt.workspace && projekt.workspace.blocks && projekt.workspace.blocks.blocks) || []).forEach(geh);
      return typen;
    }

    /* Ein Kriterium ausführen */
    async function kriteriumLaufen(projekt, k, opt) {
      opt = opt || {};
      const uhr = uhrInstallieren();
      const echtStart = Date.now();
      R.__abbruch = () => Date.now() - echtStart > (opt.limitMs || 15000);
      const altRandom = R.Math.random;
      R.Math.random = zufall(hash((opt.seed || '') + k.id));
      const altSpeaker = R.CalSounds.Speaker;
      R.CalSounds.Speaker = Aufnahme;
      const ws = new Blockly.Workspace();
      let sim, rt;
      const pruefungen = [];
      const merk = [];
      let fall = false;
      try {
        Blockly.serialization.workspaces.load(projekt.workspace, ws);
        sim = new KopfloseSim(null);
        sim.speaker.jetzt = uhr.jetzt;
        rt = new R.CalRuntime.Runtime(ws, sim, { name: 'Prüfung' });
        const anzeigen = [];
        const alt = rt.scrollText.bind(rt);
        const variablen = () => Object.fromEntries(ws.getVariableMap().getAllVariables().map((x) => [x.getName().trim().toLowerCase(), R.CalRuntime.toText(rt.getVar(x.getId()))]));
        rt.scrollText = (text, t) => { anzeigen.push({ t: uhr.jetzt(), text: String(text), vars: variablen() }); return alt(text, t); };
        let marke = { anz: 0, ton: 0 };
        const aktion = () => { marke = { anz: anzeigen.length, ton: sim.speaker.log.length }; };
        const varWert = (name) => {
          const v = ws.getVariableMap().getAllVariables().find((x) => x.getName().trim().toLowerCase() === String(name).toLowerCase());
          return v ? rt.getVar(v.getId()) : undefined;
        };
        const neueAnzeige = () => (anzeigen.length > marke.anz ? anzeigen[anzeigen.length - 1].text : null);
        const tz = R.CalRuntime.toText;

        /* eine Prüfung auswerten → { ok, soll, ist } */
        function bewerte(p) {
          const teile = [];
          if ('anzeige' in p) { const ist = anzeigen.length ? anzeigen[anzeigen.length - 1].text : '(nichts)'; teile.push({ ok: ist === p.anzeige, soll: 'Anzeige „' + p.anzeige + '“', ist: 'Anzeige „' + ist + '“' }); }
          if ('anzeigeNeu' in p) { const ist = neueAnzeige(); teile.push({ ok: ist === p.anzeigeNeu, soll: 'zeigt „' + p.anzeigeNeu + '“', ist: ist == null ? 'zeigt nichts Neues' : 'zeigt „' + ist + '“' }); }
          if ('anzeigeNeuIn' in p) { const ist = neueAnzeige(); teile.push({ ok: p.anzeigeNeuIn.includes(ist), soll: 'zeigt ' + p.anzeigeNeuIn.join(' oder '), ist: ist == null ? 'nichts Neues' : '„' + ist + '“' }); }
          if ('anzeigeGleichVariable' in p) {
            /* verglichen mit dem Wert der Variable in dem Moment, in dem die Anzeige begann */
            const ist = neueAnzeige();
            const e = anzeigen.length > marke.anz ? anzeigen[anzeigen.length - 1] : null;
            const name = String(p.anzeigeGleichVariable).toLowerCase();
            const w = e ? e.vars[name] : (varWert(name) === undefined ? undefined : tz(varWert(name)));
            teile.push({ ok: ist != null && w !== undefined && ist === w, soll: 'zeigt den Wert von ' + p.anzeigeGleichVariable + ' (' + (w === undefined ? '?' : w) + ')', ist: ist == null ? 'zeigt nichts Neues' : 'zeigt „' + ist + '“' });
          }
          if ('anzeigeLeer' in p) { const an = sim.leds.reduce((s, v) => s + (v ? 1 : 0), 0); teile.push({ ok: (an === 0) === p.anzeigeLeer, soll: 'Anzeige leer', ist: an ? an + ' LEDs an' : 'Anzeige leer' }); }
          if ('variable' in p) {
            const w = varWert(p.variable); const z = zahl(w);
            let ok = w !== undefined; let soll = p.variable;
            if ('gleich' in p) { ok = ok && z === p.gleich; soll += ' = ' + p.gleich; }
            if ('mindestens' in p) { ok = ok && z >= p.mindestens; soll += ' ≥ ' + p.mindestens; }
            teile.push({ ok, soll, ist: w === undefined ? 'Variable fehlt' : p.variable + ' = ' + tz(w) });
          }
          if ('rgb' in p) {
            const fam = sim.rgb.map(farbFamilie);
            const an = fam.filter((f) => f !== 'aus');
            const ok = p.rgb === 'aus' ? an.length === 0 : an.length > 0 && an.every((f) => f === p.rgb);
            teile.push({ ok, soll: 'RGB-LED ' + FARBNAME[p.rgb], ist: 'RGB-LED ' + (an.length ? [...new Set(an)].map((f) => FARBNAME[f]).join('/') : 'aus') });
          }
          if ('ton' in p) { const n = sim.speaker.log.length - marke.ton; teile.push({ ok: (n > 0) === p.ton, soll: p.ton ? 'Ton erklingt' : 'kein Ton', ist: n > 0 ? 'Ton erklingt' : 'kein Ton' }); }
          if ('laeuft' in p) { const l = rt.threads.size > 0; teile.push({ ok: l === p.laeuft, soll: p.laeuft ? 'Programm läuft noch' : 'Programm beendet', ist: l ? 'Programm läuft noch' : 'Programm beendet' }); }
          if ('gemerkt' in p) {
            const g = p.gemerkt; const werte = merk.map(zahl);
            let ok = merk.length > 0 && merk.every((x) => x != null);
            if (g.ganzzahlZwischen) ok = ok && werte.every((x) => Number.isInteger(x) && x >= g.ganzzahlZwischen[0] && x <= g.ganzzahlZwischen[1]);
            const versch = new Set(werte.filter((x) => !isNaN(x))).size;
            if (g.verschieden) ok = ok && versch >= g.verschieden;
            const ohne = merk.filter((x) => x == null).length;
            teile.push({ ok, soll: (g.ganzzahlZwischen ? 'nur ganze Zahlen von ' + g.ganzzahlZwischen.join(' bis ') : '') + (g.verschieden ? ', mindestens ' + g.verschieden + ' verschiedene' : ''),
              ist: (ohne ? ohne + '× keine neue Anzeige, ' : '') + 'gezeigt: ' + [...new Set(merk.filter((x) => x != null))].slice(0, 12).join(', ') });
          }
          if ('fallEingetreten' in p) teile.push({ ok: fall === p.fallEingetreten, soll: 'Fall kam vor', ist: fall ? 'Fall kam vor' : 'Fall kam im Test nicht vor' });
          return teile;
        }

        function pruefe(p) {
          if (p.wenn) {
            const bed = bewerte(p.wenn).every((x) => x.ok);
            if (bed) fall = true;
            const t = bewerte(bed ? p.dann : p.sonst).map((x) => Object.assign(x, { soll: (bed ? 'bei ' : 'sonst: ') + x.soll }));
            t.forEach((x) => pruefungen.push(x));
            return;
          }
          bewerte(p).forEach((x) => pruefungen.push(x));
        }

        async function schritte(liste) {
          for (const s of liste) {
            if ('warte' in s) await uhr.bis(uhr.jetzt() + s.warte * 1000);
            else if ('knopf' in s) { aktion(); sim.press(s.knopf); await uhr.bis(uhr.jetzt() + 100); sim.release(s.knopf); }
            else if ('schuetteln' in s) { aktion(); sim.gesture('shake', 500); await uhr.bis(uhr.jetzt() + 10); }
            else if ('sensor' in s) { aktion(); sim.setSensor(s.sensor, s.wert); await uhr.bis(uhr.jetzt() + 1); }
            else if ('merke' in s) merk.push(neueAnzeige());
            else if ('setzeVariable' in s) {
              const v = ws.getVariableMap().getAllVariables().find((x) => x.getName().trim().toLowerCase() === String(s.setzeVariable).toLowerCase());
              if (v) rt.setVar(v.getId(), s.wert);
            } else if ('testbild' in s) sim.showBits('1'.repeat(25));
            else if ('pruefe' in s) pruefe(s.pruefe);
            else if ('wiederhole' in s) { for (let i = 0; i < s.wiederhole; i++) await schritte(s.schritte); }
          }
        }

        Object.entries(k.sensorenVorStart || {}).forEach(([n, w]) => sim.setSensor(n, w));
        rt.greenFlag();
        aktion();
        await uhr.bis(1);
        await schritte(k.schritte);
      } catch (e) {
        pruefungen.push({ ok: false, soll: 'Programm läuft im Test', ist: e && e.message === 'Zeitlimit' ? 'Test abgebrochen (Zeitlimit)' : 'Fehler: ' + (e && e.message || e), fehler: true });
      } finally {
        try { if (rt) rt.stopAll(); } catch (e) { /* egal */ }
        uhr.alleLoeschen();
        if (rt && R.CalRuntime.RUNTIMES) R.CalRuntime.RUNTIMES.delete(rt);
        try { ws.dispose(); } catch (e) { /* egal */ }
        R.Math.random = altRandom;
        R.CalSounds.Speaker = altSpeaker;
      }
      const ok = pruefungen.filter((x) => x.ok).length;
      const alleOk = pruefungen.length > 0 && ok === pruefungen.length;
      let punkte = alleOk ? k.punkte : 0;
      if (!alleOk && k.teilpunkte && pruefungen.length) punkte = halb(k.punkte * ok / pruefungen.length);
      return { pruefungen, punkte, alleOk };
    }

    /* Alle Kriterien einer Praxisaufgabe */
    async function praxisAufgabe(aufgabe, l, projekt, opt) {
      const max = aufgabe.punkte;
      if (!projekt || !projekt.workspace) return { punkte: 0, max, status: 'leer', kriterien: [] };
      const typen = bloeckeImProjekt(projekt);
      const kriterien = [];
      for (const k of l.kriterien) {
        const anf = (aufgabe.anforderungen || []).find((a) => a.id === k.id) || {};
        const r = await kriteriumLaufen(projekt, k, opt);
        let status = r.alleOk ? 'erfuellt' : r.punkte > 0 ? 'teilweise' : 'nicht';
        if (!r.alleOk && ((k.hinweis && (k.hinweis.bloecke || []).some((t) => typen.has(t))) || r.pruefungen.some((p) => p.fehler))) status = 'pruefen';
        kriterien.push({ id: k.id, text: anf.text || k.id, max: k.punkte, punkte: r.punkte, status, pruefungen: r.pruefungen });
      }
      const punkte = kriterien.reduce((s, k) => s + k.punkte, 0);
      return { punkte, max, status: kriterien.some((k) => k.status === 'pruefen') ? 'pruefen' : punkte === max ? 'richtig' : punkte > 0 ? 'teilweise' : 'falsch', kriterien };
    }

    return { praxisAufgabe, kriteriumLaufen, bloeckeImProjekt };
  }

  /* ================= Gesamtwertung ================= */
  /* inhalt: Inhalt einer Version {theorie:[], praxis:[]}, auto: {T1:{punkte,max}}, korrektur: {aufgaben:{T1:{punkte}}}, schluessel: [{note, ab}] */
  function gesamt(inhalt, auto, korrektur, schluessel) {
    const aufgaben = [...inhalt.theorie, ...inhalt.praxis];
    const kor = (korrektur && korrektur.aufgaben) || {};
    const max = (korrektur && korrektur.max) || {};
    let summe = 0, gesamtMax = 0, offen = 0, pruefen = 0;
    const liste = aufgaben.map((a) => {
      const m = max[a.id] != null ? Number(max[a.id]) : a.punkte;
      const au = (auto || {})[a.id];
      const hand = kor[a.id] && kor[a.id].punkte != null && kor[a.id].punkte !== '' ? Number(kor[a.id].punkte) : null;
      let p = hand != null ? hand : au ? au.punkte * (m / (au.max || a.punkte || 1)) : null;
      if (p == null) offen++;
      if (hand == null && au && au.status === 'pruefen') pruefen++;
      summe += p || 0; gesamtMax += m;
      return { id: a.id, max: m, punkte: p, hand: hand != null, status: au ? au.status : 'offen' };
    });
    summe = halb(summe);
    const prozent = gesamtMax ? Math.round(summe / gesamtMax * 1000) / 10 : 0;
    const s = (schluessel || []).slice().sort((x, y) => y.ab - x.ab);
    const note = (s.find((x) => prozent >= x.ab) || s[s.length - 1] || { note: '–' }).note;
    return { liste, summe, max: gesamtMax, prozent, note, offen, pruefen };
  }

  const api = { theorie, theorieAufgabe, loesungText, antwortText, farbFamilie, FARBNAME, sandbox, gesamt, halb };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PruefwerkBewertung = api;
})(typeof window !== 'undefined' ? window : globalThis);
