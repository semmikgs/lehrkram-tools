/* =========================================================
   trainerwerk – gemeinsamer Speicher aller Module (TOOL-VORGABEN Abschnitt 8)
   Alle Zugriffe auf gespeicherte Daten laufen über diese Datei.

   - Angemeldet (Konto von lehrkram.de, /konto/): Lehrkram.speicher('trainerwerk') – offline zuerst,
     Abgleich mit dem Konto im Hintergrund. Mannschaft = Lerngruppe (Welt handball), Namen nur als Alias.
   - Ohne Anmeldung: alles nur auf diesem Gerät. Beim späteren Anmelden werden
     die lokalen Stände ins Konto übernommen, wenn dort noch nichts liegt.

   Schnittstelle (wie das frühere shared/cloud.js, damit die Module gleich bleiben):
     Cloud.load(schluessel, ersatz) · Cloud.save(schluessel, daten) · Cloud.flush()
     Cloud.requireLogin(beiBereit, { title, back, logo }) · Cloud.user() · Cloud.logout() · Cloud.on(f)
     Cloud.lokal.get(name, ersatz) / Cloud.lokal.set(name, wert)   – Geräte-Einstellungen, nie auf dem Server
   Form wie Lehrkram.speicher (Abschnitt 9), für die spätere Umstellung:
     Cloud.speicher.liste() · .laden(art, id) · .speichern(art, id, daten) · .loeschen(art, id)
   Dokumente (Schlüssel): kader, wurf, technik, todo, verein, heimtraining
   Benötigt /lib/lehrkram.js (Anmeldung von lehrkram.de). Fehlt es, läuft alles nur lokal.
   ========================================================= */
(function () {
  'use strict';
  const P_DOK = 'trainerwerk:dok:', P_GERAET = 'trainerwerk:geraet:', LOKAL_MODUS = 'trainerwerk:nur-lokal';
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const L = () => window.Lehrkram || null;
  const angemeldet = () => !!(L() && L().angemeldet());
  const listeners = new Set();
  const emit = (s) => listeners.forEach((f) => { try { f(s); } catch (e) {} });

  function user() {
    if (angemeldet()) { const s = L().lehrkraft.get() || {}; return { id: s.id, email: s.email || '', lokal: false }; }
    if (ls.get(LOKAL_MODUS)) return { id: 'lokal', email: '', lokal: true };
    return null;
  }

  /* ---------- Aliasnamen: vor dem ersten Hochladen eines Kaders Namen kürzen lassen ----------
     Vorschlag „Vorname N.“ (letztes Wort = Nachname); Einträge mit Nummer oder einem Wort bleiben. */
  function aliasVorschlag(name) {
    const t = String(name || '').trim().replace(/\s+/g, ' ').split(' ');
    if (t.length < 2) return t[0] || '';
    const nn = t.pop(); return t.join(' ') + ' ' + nn[0].toUpperCase() + '.';
  }
  // Zeigt die Spieler mit Alias-Vorschlag; ändert p.name in der Liste; löst nach „Übernehmen“ auf
  function aliasPruefen(spieler) {
    const liste = (spieler || []).filter((p) => p && !p.mid);
    if (!liste.length) return Promise.resolve();
    return new Promise((fertig) => {
      const farbe = (window.Verein && Verein.get().farbe) || '#c8102e';
      const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const ov = document.createElement('div');
      ov.id = 'alias-pruefen';
      ov.innerHTML = `<style>
        #alias-pruefen{position:fixed;inset:0;z-index:10000;background:rgba(10,10,12,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:15px/1.4 -apple-system,system-ui,sans-serif}
        #alias-pruefen form{background:#fff;color:#1a1a1a;border-radius:16px;padding:20px;width:100%;max-width:460px;max-height:90vh;overflow:auto;border-top:4px solid ${farbe}}
        #alias-pruefen h2{margin:0 0 6px;font-size:18px}#alias-pruefen p{margin:0 0 12px;color:#555;font-size:13.5px}
        #alias-pruefen label{display:flex;gap:8px;align-items:center;margin:0 0 6px;font-size:13px;color:#666}
        #alias-pruefen label span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        #alias-pruefen input{flex:1;padding:8px 10px;border:1px solid #ccc;border-radius:8px;font-size:15px}
        #alias-pruefen button{width:100%;padding:12px;border:0;border-radius:10px;background:${farbe};color:#fff;font-weight:700;font-size:16px;margin-top:10px}</style>
        <form><h2>Nur Aliasnamen ins Konto</h2>
        <p>Im lehrkram-Konto werden Spieler nur mit Alias gespeichert (Vorname + Initial, Spitzname oder Nummer), keine vollen Namen. Bitte prüfen und bei Bedarf ändern.</p>
        ${liste.map((p, i) => `<label><span>${esc(p.name)}</span><input data-i="${i}" maxlength="30" value="${esc(aliasVorschlag(p.name))}"></label>`).join('')}
        <button type="submit">Übernehmen</button></form>`;
      document.body.appendChild(ov);
      ov.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        ov.querySelectorAll('input[data-i]').forEach((inp) => { const p = liste[+inp.dataset.i]; p.name = inp.value.trim() || aliasVorschlag(p.name) || '?'; });
        ov.remove(); fertig();
      });
    });
  }

  /* ---------- Konto: Lehrkram.speicher('trainerwerk') (TOOL-VORGABEN Abschnitt 9) ----------
     Dokument → Eintrag: art = Dokumentname, id = 'standard'.
     technik → ein Eintrag je Wurf (art 'technik-wurf', id = Wurf-id) + 'technik'/'standard' mit den Einstellungen
               (ein Eintrag darf höchstens 1 MB groß sein).
     kader   → die Mannschaft ist eine Lerngruppe der Welt 'handball' (/konto/); Spielernamen stehen dort als Alias.
               Im Eintrag stehen nur id, mid (= mitglied.id), Nummer, Positionen … ; Namen nur, solange noch kein Mitglied angelegt ist.
     wurf    → Namen nur bei Gästen; bei Spielern genügt pid (Name kommt aus dem Kader). */
  const STD = 'standard';
  let sp = null, ersterAbgleich = null;
  const mitZeit = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(null), ms))]);
  const artVon = (key) => { const i = key.indexOf(':'); return i < 0 ? [key, STD] : [key.slice(0, i), key.slice(i + 1)]; };
  function zusammenfuehren(art, id, lokal, server) {
    // Listen mit ids vereinigen (lokale Fassung gewinnt bei gleicher id); sonst gilt die lokale Fassung
    const vereinen = (a, b) => { const m = new Map(); (a || []).forEach((x) => x && m.set(x.id, x)); (b || []).forEach((x) => x && m.set(x.id, x)); return [...m.values()]; };
    if (art === 'wurf' && server && lokal) return Object.assign({}, server, lokal, { wuerfe: vereinen(server.wuerfe, lokal.wuerfe),
      gaeste: [...new Set([...(server.gaeste || []), ...(lokal.gaeste || [])])] });
    if (art === 'todo' && server && lokal) return Object.assign({}, server, lokal, { items: vereinen(server.items, lokal.items) });
    return lokal;
  }
  function spx() {
    if (!sp && angemeldet()) sp = L().speicher('trainerwerk', { zusammenfuehren, beiAenderung: () => emit('aenderung') });
    return sp;
  }
  function abgleich() {
    if (!ersterAbgleich) ersterAbgleich = mitZeit(spx().abgleichen().catch(() => { emit('offline'); return null; }), 5000);
    return ersterAbgleich;
  }
  let statusTimer = null;
  function statusMelden() {
    clearTimeout(statusTimer);
    statusTimer = setTimeout(async () => {
      if (!sp) return;
      // Änderungen, die während eines laufenden Abgleichs kamen, gleich hinterherschicken
      if (sp.status().offen && navigator.onLine !== false) { try { await sp.abgleichen(); } catch (e) {} }
      emit(sp && sp.status().offen ? 'offline' : 'saved');
    }, 1500);
  }

  /* Mannschaft = Lerngruppe (handball) */
  const GRUPPEN = () => 'trainerwerk:gruppen:' + (user() || {}).id;
  async function gruppen() {
    try { const g = await L().lerngruppen({ bereiche: ['handball'] }); ls.set(GRUPPEN(), g); return g; }   // nur Handball-Gruppen
    catch (e) { return ls.get(GRUPPEN()) || []; }
  }
  function kaderMitNamen(d, gs) {
    if (!d || !Array.isArray(d.kader)) return d;
    const g = gs.find((x) => x.id === d.gruppe), alias = {};
    ((g && g.mitglieder) || []).forEach((m) => { alias[m.id] = m.alias; });
    d.kader.forEach((p) => { if (p.mid && alias[p.mid] != null) { p.name = alias[p.mid]; delete p.weg; } else if (!p.name) p.name = p.nr ? '#' + p.nr : '?'; });
    return d;
  }
  let kaderKette = Promise.resolve();
  // Beim Speichern: Spieler OHNE Mitglied anlegen, Umbenennungen übertragen; schreibt mid/gruppe zurück.
  // Nur mit frischer Liste vom Server (sonst später). Spieler, deren Mitglied unter Gruppen & Teams entfernt wurde,
  // werden NICHT neu angelegt, sondern als „weg“ markiert – der Trainer entfernt sie im Kader selbst.
  async function mannschaftAbgleichen(d) {
    if (!d || !Array.isArray(d.kader)) return;
    let gs;
    try { gs = await L().lerngruppen({ bereiche: ['handball'] }); ls.set(GRUPPEN(), gs); } catch (e) { return; }
    let g = d.gruppe && gs.find((x) => x.id === d.gruppe);
    if (!g && navigator.onLine !== false) {
      const v = (await sp.laden('verein', STD)) || {};
      const name = String((window.Verein && Verein.eingerichtet() && Verein.get().mannschaft) || v.mannschaft || v.name || 'Mannschaft').trim() || 'Mannschaft';
      const neu = d.kader.filter((p) => !p.mid);
      const angelegt = await L().lerngruppeAnlegen(name, 'handball', neu.map((p) => ({ alias: String(p.name || '').trim() || '?' })));
      d.gruppe = angelegt.id;
      const m = [...(angelegt.mitglieder || [])].sort((a, b) => a.position - b.position);
      neu.forEach((p, i) => { if (m[i]) p.mid = m[i].id; });
      ls.set(GRUPPEN(), gs.concat([angelegt]));
      return;
    }
    if (!g) return;
    const alias = {}; (g.mitglieder || []).forEach((m) => { alias[m.id] = m; });
    d.kader.forEach((p) => { if (p.mid && !alias[p.mid]) p.weg = true; else delete p.weg; });
    const neu = d.kader.filter((p) => !p.mid);
    if (neu.length) {
      const m = await L().mitgliederHinzufuegen(g.id, neu.map((p) => ({ alias: String(p.name || '').trim() || '?' })));
      [...m].sort((a, b) => a.position - b.position).forEach((x, i) => { if (neu[i]) { neu[i].mid = x.id; (g.mitglieder = g.mitglieder || []).push(x); } });
    }
    for (const p of d.kader) {
      const m = alias[p.mid];
      if (m && p.name && m.alias !== p.name) { await L().mitgliedAendern(p.mid, { alias: p.name }); m.alias = p.name; }
    }
    ls.set(GRUPPEN(), gs);
  }
  function kaderOhneNamen(d) {
    const x = JSON.parse(JSON.stringify(d));
    (x.kader || []).forEach((p) => { if (p.mid && !p.weg) delete p.name; });   // Name bleibt nur bei „weg“ (sonst ginge er verloren)
    return x;
  }
  const wurfOhneNamen = (d) => {
    const x = JSON.parse(JSON.stringify(d));
    (x.wuerfe || []).forEach((w) => { if (w.pid) delete w.name; });
    return x;
  };

  /* technik: Würfe einzeln speichern (je Eintrag höchstens 1 MB) */
  let technikStand = {};   // Wurf-id -> JSON zuletzt gespeichert
  async function technikLaden() {
    const kopf = await sp.laden('technik', STD);
    if (!kopf) return null;
    const d = { daten: {}, e: kopf.e || {} };
    (kopf.arten || []).forEach((a) => { d.daten[a] = []; });
    technikStand = {};
    for (const x of await sp.liste('technik-wurf')) {
      const w = await sp.laden('technik-wurf', x.id); if (!w || !w.wurf) continue;
      (d.daten[w.art] = d.daten[w.art] || []).push(w.wurf);
      technikStand[x.id] = JSON.stringify(w);
    }
    for (const a in d.daten) d.daten[a].sort((a1, b1) => (a1.ts || 0) - (b1.ts || 0));
    return d;
  }
  async function technikSpeichern(d) {
    const jetzt = {};
    for (const art in (d.daten || {})) for (const w of d.daten[art] || []) if (w && w.id) jetzt[w.id] = JSON.stringify({ art, wurf: w });
    for (const id in jetzt) if (technikStand[id] !== jetzt[id]) await sp.speichern('technik-wurf', id, JSON.parse(jetzt[id]));
    for (const id in technikStand) if (!(id in jetzt)) await sp.loeschen('technik-wurf', id);
    technikStand = jetzt;
    await sp.speichern('technik', STD, { e: d.e || {}, arten: Object.keys(d.daten || {}) }, { titel: 'Wurftechnik' });
  }

  async function kontoLaden(key) {
    await abgleich();
    const [art, id] = artVon(key);
    if (art === 'technik' && id === STD) return technikLaden();
    const d = await sp.laden(art, id);
    if (art === 'kader' && d) return kaderMitNamen(d, await mitZeit(gruppen(), 4000) || ls.get(GRUPPEN()) || []);
    return d;
  }
  async function kontoSpeichern(key, data) {
    const [art, id] = artVon(key);
    if (art === 'technik' && id === STD) return technikSpeichern(data);
    if (art === 'kader') {
      kaderKette = kaderKette.then(() => mannschaftAbgleichen(data)).catch((e) => { console.warn('Mannschaft später abgleichen', e); });
      await kaderKette;
      return sp.speichern(art, id, kaderOhneNamen(data), { titel: 'Kader' });
    }
    if (art === 'wurf') return sp.speichern(art, id, wurfOhneNamen(data));
    return sp.speichern(art, id, data);
  }

  /* ---------- Beispieldaten (shared/beispiel.js) ----------
     Je Modul zuschaltbar (Assistent / Einrichtung), aber nur, solange das Modul leer ist:
     auf dem Gerät UND (falls angemeldet) im Konto liegt dafür noch nichts. Nie in vorhandene Daten mischen.
     Sie bleiben nur auf dem Gerät (trainerwerk:geraet:…), gehen nie ins Konto, legen keine Lerngruppe an.
     Die erste eigene Änderung in einem Modul fragt: Beispiel dort löschen und eigene Daten speichern – oder weiter ausprobieren. */
  const B_FLAG = P_GERAET + 'beispiel', B_DATEN = P_GERAET + 'beispiel-daten';
  const B_DOKS = ['verein', 'kader', 'wurf', 'technik', 'todo'];
  const B_NAMEN = { verein: 'Verein (SV Musterstadt)', kader: 'Kader', wurf: 'Wurfmessung', technik: 'Wurftechnik', todo: 'Fürs Training' };
  let beispielPruefung = null;
  const gefragt = {}, aufSeite = new Set();
  function bStatus() {
    const f = ls.get(B_FLAG);
    if (f === 'an') return Object.fromEntries(B_DOKS.map((k) => [k, true]));   // ältere Form: alles
    return f && typeof f === 'object' ? f : {};
  }
  const istBeispiel = (key) => !!window.TW_BEISPIEL && !!bStatus()[key];
  function bSetzen(keys, an) {
    const st = bStatus(), daten = ls.get(B_DATEN) || {};
    keys.forEach((k) => { if (an) st[k] = true; else { delete st[k]; delete daten[k]; } });
    ls.set(B_FLAG, st); ls.set(B_DATEN, daten);
  }
  // Ist ein Modul leer (Gerät und, angemeldet, Konto)? null = Konto gerade nicht erreichbar.
  // Ein gespeichertes, aber inhaltsloses Dokument (z. B. leerer Kader) zählt als leer.
  function inhaltLeer(key, d) {
    if (!d) return true;
    if (key === 'kader') return !(d.kader || []).length && !(d.spiele || []).length && !(d.bew || []).length;
    if (key === 'wurf') return !(d.wuerfe || []).length;
    if (key === 'technik') return !Object.values(d.daten || {}).some((a) => Array.isArray(a) && a.length);
    if (key === 'todo') return !(d.items || []).length;
    return false;
  }
  async function leer(key) {
    const l = ls.get(P_DOK + key);
    if (l && !inhaltLeer(key, l.data)) return false;
    if (angemeldet() && spx()) {
      const r = await abgleich();
      let d; try { d = await kontoLaden(key); } catch (e) { return null; }
      if (!inhaltLeer(key, d)) return false;
      if (r === null) return null;
    }
    return true;
  }
  async function beispielStarten(keys) {
    if (!window.TW_BEISPIEL) return [];
    const an = [];
    for (const k of keys) if (B_DOKS.includes(k) && (await leer(k)) === true) an.push(k);
    bSetzen(an, true);
    return an;
  }
  function beispielLoeschen(keys) { bSetzen(keys || B_DOKS, false); }
  // Beim ersten Laden je Seite: hat ein Modul inzwischen eigene Daten (z. B. von einem anderen Gerät), Beispiel dort beenden
  async function beispielPruefen() {
    const an = Object.keys(bStatus()).filter((k) => B_DOKS.includes(k));
    for (const k of an) if ((await leer(k)) === false) bSetzen([k], false);
  }
  // alles mit beispiel: true entfernen (Listen in jeder Tiefe); Verein: Kennzeichen und Beispiel-Tabelle weg
  function ohneBeispiel(key, d) {
    // Absicherung: auch alles, was auf Beispiel-Datensätze verweist (id/sid/pid/auf „bsp-…“), etwa eine eigene
    // Bewertung eines Beispielspielers, fällt weg; Verweise in Zuordnungen (Position → Spieler) werden geleert.
    const bsp = (v) => typeof v === 'string' && v.startsWith('bsp-');
    const markiert = (y) => y && typeof y === 'object' && !Array.isArray(y) &&
      (y.beispiel === true || bsp(y.id) || bsp(y.sid) || bsp(y.pid) || bsp(y.auf));
    const weg = (x) => {
      if (Array.isArray(x)) return x.filter((y) => !markiert(y) && !bsp(y)).map(weg);
      if (x && typeof x === 'object') {
        const o = {};
        for (const k in x) { if (k === 'beispiel' || bsp(k)) continue; o[k] = bsp(x[k]) ? null : weg(x[k]); }
        return o;
      }
      return x;
    };
    const r = weg(JSON.parse(JSON.stringify(d)));
    if (key === 'verein' && r.spielplan === 'beispiel') r.spielplan = '';
    if (key === 'verein' && r.nuligaTeam === 'SV Musterstadt') r.nuligaTeam = '';
    if (key === 'technik' && r.e && r.e.sid == null) r.e.sid = '';
    if (key === 'kader' && r.cur == null) delete r.cur;
    return r;
  }
  function beispielHinweis() {
    const zeigen = () => {
      if (!document.body) return;
      const keys = [...aufSeite].filter(istBeispiel);
      let b = document.getElementById('tw-beispiel');
      if (!keys.length) { if (b) b.remove(); return; }
      if (!b) {
        b = document.createElement('div');
        b.id = 'tw-beispiel';
        b.setAttribute('style', 'position:relative;z-index:50;background:#fff3c4;color:#5b3a00;border-bottom:2px solid #e0a800;padding:8px 12px;font:14px/1.35 -apple-system,system-ui,sans-serif;display:flex;gap:10px;align-items:center;flex-wrap:wrap');
        document.body.insertBefore(b, document.body.firstChild);
      }
      const namen = keys.map((k) => B_NAMEN[k]).join(', ');
      b.innerHTML = '<b>🧪 Beispieldaten</b><span style="flex:1;min-width:200px">Erfunden, zum Ausprobieren: <b class="tw-bsp-namen"></b>. Davon wird nichts gespeichert oder hochgeladen.</span>' +
        '<button type="button" style="font:inherit;font-weight:700;border:0;border-radius:8px;padding:6px 12px;background:#5b3a00;color:#fff;cursor:pointer">Beispiel löschen</button>';
      b.querySelector('.tw-bsp-namen').textContent = namen;
      b.querySelector('button').onclick = () => {
        if (!confirm('Beispieldaten löschen (' + namen + ')? Deine eigenen Daten bleiben unberührt.')) return;
        beispielLoeschen(keys); location.reload();
      };
    };
    if (document.body) zeigen(); else document.addEventListener('DOMContentLoaded', zeigen);
  }

  /* Dokument laden: angemeldet aus dem Konto (sofort aus dem Gerät, abgeglichen im Hintergrund), sonst lokal */
  // opt.stumm: nur nebenbei gelesen (z. B. Würfe im Kader) – dafür keinen Beispiel-Hinweis zeigen
  async function load(key, ersatz, opt) {
    if (B_DOKS.includes(key) && window.TW_BEISPIEL && Object.keys(bStatus()).length) {
      if (!beispielPruefung) beispielPruefung = beispielPruefen().catch(() => {});
      await beispielPruefung;
      if (istBeispiel(key)) {
        if (!(opt && opt.stumm)) { aufSeite.add(key); beispielHinweis(); }
        const st = ls.get(B_DATEN) || {};
        return key in st ? st[key] : JSON.parse(JSON.stringify(window.TW_BEISPIEL[key]));
      }
    }
    const lokal = ls.get(P_DOK + key);
    if (!angemeldet() || !spx()) return lokal ? lokal.data : ersatz;
    try { const d = await kontoLaden(key); return d == null ? ersatz : d; }
    catch (e) { console.warn(e); emit('offline'); return ersatz; }
  }
  const timers = {}, letzte = {};
  function save(key, data) {
    if (istBeispiel(key)) {
      if (!gefragt[key]) {
        gefragt[key] = true;
        if (confirm('In „' + B_NAMEN[key] + '“ siehst du gerade Beispieldaten.\n\n' +
                    'OK: Beispiel hier löschen und ab jetzt mit deinen eigenen Daten arbeiten. Deine Änderung wird gespeichert, alles Beispielhafte entfernt.\n\n' +
                    'Abbrechen: weiter ausprobieren. Änderungen bleiben nur auf diesem Gerät und werden nicht gespeichert.')) {
          const rein = ohneBeispiel(key, data);
          bSetzen([key], false);
          // erst wirklich speichern (im Konto ohne Verzögerung), dann neu laden – jetzt mit den eigenen Daten
          const fertig = angemeldet() && spx() ? kontoSpeichern(key, rein).catch((e) => console.warn(e)) : Promise.resolve(speichernEcht(key, rein));
          fertig.then(() => setTimeout(() => location.reload(), 300));
          return;
        }
      }
      const st = ls.get(B_DATEN) || {}; st[key] = data;
      if (!ls.set(B_DATEN, st)) emit('voll');
      emit('saved'); return;
    }
    speichernEcht(key, data);
  }
  function speichernEcht(key, data) {
    if (!angemeldet() || !spx()) {
      if (!ls.set(P_DOK + key, { data, ts: Date.now(), dirty: true })) emit('voll');
      emit('saved'); return;
    }
    emit('saving');
    letzte[key] = data;
    clearTimeout(timers[key]);
    timers[key] = setTimeout(() => {
      kontoSpeichern(key, data).then(statusMelden).catch((e) => { console.warn(e); emit(/voll/i.test(e.message) ? 'voll' : 'offline'); });
    }, 700);
  }
  /* Nach dem Anmelden: Dokumente, die bisher nur auf dem Gerät lagen, ins Konto übernehmen (wenn dort noch keins liegt) */
  async function flush() {
    if (!angemeldet() || !spx()) return;
    await abgleich();
    const reihe = (k) => (k.endsWith(':verein') ? 0 : k.endsWith(':kader') ? 1 : 2);   // Verein zuerst (Mannschaftsname)
    for (const k of Object.keys(localStorage).filter((k) => k.startsWith(P_DOK)).sort((a, b) => reihe(a) - reihe(b))) {
      const key = k.slice(P_DOK.length), [art, id] = artVon(key), d = ls.get(k);
      if (!d || d.data == null) { ls.del(k); continue; }
      const vorhanden = (await sp.liste(art)).some((x) => x.id === id);
      try {
        if (!vorhanden) {
          if (art === 'kader' && d.data && Array.isArray(d.data.kader)) await aliasPruefen(d.data.kader);
          await kontoSpeichern(key, d.data);
        }
        ls.del(k);
      }
      catch (e) { console.warn('Übernahme später', key, e); }
    }
    for (const key in letzte) { try { await kontoSpeichern(key, letzte[key]); } catch (e) {} }
    try { await sp.abgleichen(); } catch (e) { emit('offline'); }
    statusMelden();
  }
  window.addEventListener('online', () => { if (angemeldet()) flush(); });

  /* Abmelden: lokale Kopien des Kontos vom Gerät entfernen (die Daten bleiben im Konto) */
  function logout() {
    if (!angemeldet()) return;
    const u = user(), offen = sp ? sp.status().offen : 0;
    L().abmelden();
    // Gerätekopie des Kontos entfernen – nur wenn alles hochgeladen ist (sonst bleibt sie bis zum nächsten Anmelden)
    if (!offen && u) { ls.del('lehrkram.speicher.trainerwerk.' + u.id); ls.del('trainerwerk:gruppen:' + u.id); }
    sp = null; ersterAbgleich = null;
    emit('logout');
  }
  /* „Nur dieses Gerät“ beenden: Daten bleiben, beim nächsten Öffnen erscheint die Anmeldung */
  function zurAnmeldung() { ls.del(LOKAL_MODUS); }

  /* Anmeldemaske: ruft beiBereit(user) auf, sobald angemeldet oder „nur auf diesem Gerät“ gewählt */
  function requireLogin(beiBereit, opts) {
    opts = opts || {};
    const u = user();
    if (u) { if (!u.lokal) flush(); beiBereit(u); return; }
    const farbe = (window.Verein && Verein.get().farbe) || '#c8102e';
    const logo = opts.logo || (window.Verein && Verein.get().logo) || '';
    const ov = document.createElement('div');
    ov.id = 'cloud-login';
    ov.innerHTML = `<style>
      #cloud-login{position:fixed;inset:0;z-index:9999;background:rgba(10,10,12,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:15px/1.4 -apple-system,system-ui,sans-serif}
      #cloud-login form{background:#fff;color:#1a1a1a;border-radius:16px;padding:22px;width:100%;max-width:380px;box-shadow:0 20px 50px rgba(0,0,0,.4);border-top:4px solid ${farbe}}
      #cloud-login h2{margin:0 0 4px;font-size:19px}#cloud-login p{margin:0 0 14px;color:#666;font-size:13px}
      #cloud-login input{width:100%;box-sizing:border-box;margin:0 0 10px;padding:11px 12px;border:1px solid #ccc;border-radius:10px;font-size:16px}
      #cloud-login button{width:100%;padding:12px;border:0;border-radius:10px;background:${farbe};color:#fff;font-weight:700;font-size:16px}
      #cloud-login button.hell{background:#eef0f5;color:#1a1a1a;margin-top:8px;font-weight:600}
      #cloud-login .err{color:#b00020;font-size:13px;min-height:18px;margin-top:8px}
      #cloud-login a{display:block;text-align:center;margin-top:10px;color:#666;font-size:13px}</style>
      <form>${logo ? `<img src="${logo}" alt="" style="display:block;height:64px;max-width:200px;object-fit:contain;margin:0 auto 10px">` : ''}
      <h2>${opts.title || 'trainerwerk'}</h2>
      <p>Mit deinem Konto von lehrkram.de anmelden, um die Daten auf allen Geräten zu nutzen.</p>
      <input type="email" name="e" placeholder="E-Mail" autocomplete="username" required>
      <input type="password" name="p" placeholder="Passwort" autocomplete="current-password" required>
      <button type="submit">Anmelden</button>
      <button type="button" class="hell" data-lokal>Ohne Anmeldung auf diesem Gerät nutzen</button>
      <div class="err"></div>
      <a href="/konto/">Noch kein Konto? Unter lehrkram.de/konto registrieren</a>
      ${opts.back ? `<a href="${opts.back}">← zurück</a>` : ''}</form>`;
    document.body.appendChild(ov);
    const fm = ov.querySelector('form'), err = ov.querySelector('.err'), last = ls.get('trainerwerk:email');
    if (last) { fm.e.value = last; setTimeout(() => fm.p.focus(), 50); }
    if (!L()) { fm.e.disabled = fm.p.disabled = true; fm.querySelector('[type=submit]').disabled = true; err.textContent = 'Anmeldung hier nicht verfügbar – nur auf diesem Gerät nutzbar.'; }
    ov.querySelector('[data-lokal]').onclick = () => { ls.set(LOKAL_MODUS, true); ov.remove(); beiBereit(user()); };
    fm.addEventListener('submit', async (e) => {
      e.preventDefault(); err.textContent = '…';
      try {
        await L().anmelden(fm.e.value.trim(), fm.p.value);
        ls.set('trainerwerk:email', fm.e.value.trim()); ls.del(LOKAL_MODUS);
        ov.remove(); emit('login'); await flush(); beiBereit(user());
      } catch (x) { err.textContent = x.message; }
    });
  }

  /* Geräte-Einstellungen (Kamera, Richtung, letzte Auswahl …): bleiben immer nur auf dem Gerät */
  const lokal = {
    get(name, ersatz) { const v = ls.get(P_GERAET + name); return v == null ? ersatz : v; },
    set(name, wert) { ls.set(P_GERAET + name, wert); },
    /* einmalig alte Schlüssel des Trainer-Cockpits übernehmen */
    alt(name, alterSchluessel) {
      if (localStorage.getItem(P_GERAET + name) == null && localStorage.getItem(alterSchluessel) != null) {
        try { localStorage.setItem(P_GERAET + name, localStorage.getItem(alterSchluessel)); } catch (e) {}
      }
      return lokal.get(name, null);
    }
  };

  /* Form wie Lehrkram.speicher: art = Dokument, id = 'standard' */
  const DOKUMENTE = ['kader', 'wurf', 'technik', 'todo', 'verein'];
  const dokName = (art, id) => (id && id !== STD ? art + ':' + id : art);
  const speicher = {
    async liste() {
      if (angemeldet() && spx()) {
        await abgleich(); const out = [];
        for (const d of DOKUMENTE) if ((await sp.liste(d)).length) out.push({ schluessel: d });
        return out;
      }
      return Object.keys(localStorage).filter((k) => k.startsWith(P_DOK)).map((k) => ({ schluessel: k.slice(P_DOK.length), geaendert: new Date((ls.get(k) || {}).ts || 0).toISOString() }));
    },
    laden: (art, id) => load(dokName(art, id), null),
    async speichern(art, id, daten) { save(dokName(art, id), daten); return id || STD; },
    async loeschen(art, id) {
      const k = dokName(art, id); ls.del(P_DOK + k);
      if (angemeldet() && spx()) { const [a, i] = artVon(k); await sp.loeschen(a, i); }
    },
    /* alle Dokumente als ein Objekt (Sicherung / Umzug) */
    async alles() {
      const out = {};
      for (const e of await speicher.liste()) out[e.schluessel] = await load(e.schluessel, null);
      return out;
    }
  };

  /* Mannschaft wählen: Gruppen aus Konto › Gruppen & Teams (gleiche Gruppen wie Anwesenheit und andere Tools) */
  async function mannschaften() { return angemeldet() ? gruppen() : []; }
  // Kader auf eine Gruppe umstellen: Spieler der Gruppe übernehmen (ohne doppelte), Spieler anderer Gruppen entfernen,
  // eigene Spieler ohne Gruppe bleiben und werden beim Speichern in die Gruppe eingetragen. → { neu, weg }
  async function mannschaftWaehlen(d, gruppeId) {
    const g = (await gruppen()).find((x) => x.id === gruppeId);
    if (!g || !d) throw new Error('Gruppe nicht gefunden');
    const mids = new Set((g.mitglieder || []).map((m) => m.id));
    const vorher = (d.kader || []).length;
    d.kader = (d.kader || []).filter((p) => !p.mid || mids.has(p.mid));
    const weg = vorher - d.kader.length, da = new Set(d.kader.map((p) => p.mid).filter(Boolean));
    let neu = 0;
    [...(g.mitglieder || [])].sort((a, b) => a.position - b.position).forEach((m) => {
      if (da.has(m.id)) return;
      d.kader.push({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: m.alias || '?', nr: '', pos: [], mid: m.id });
      neu++;
    });
    d.gruppe = g.id;
    return { neu, weg, name: g.name };
  }
  // Automatischer Abgleich beim Öffnen: nur mit einer FRISCHEN Liste vom Server (kein Rückgriff auf den Cache)
  // und nur ergänzen, nie entfernen – sonst gingen bei veralteter Liste Spieler samt Bewertungen verloren. → { neu, name } | null
  async function mannschaftErgaenzen(d, gruppeId) {
    if (!d || !gruppeId || !angemeldet()) return null;
    let gs;
    try { gs = await L().lerngruppen({ bereiche: ['handball'] }); ls.set(GRUPPEN(), gs); } catch (e) { return null; }
    const g = gs.find((x) => x.id === gruppeId);
    if (!g) return null;
    d.kader = d.kader || [];
    const mids = new Set((g.mitglieder || []).map((m) => m.id));
    d.kader.forEach((p) => { if (p.mid && !mids.has(p.mid)) p.weg = true; else delete p.weg; });   // nur markieren
    const da = new Set(d.kader.map((p) => p.mid).filter(Boolean));
    let neu = 0;
    [...(g.mitglieder || [])].sort((a, b) => a.position - b.position).forEach((m) => {
      if (da.has(m.id)) return;
      d.kader.push({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: m.alias || '?', nr: '', pos: [], mid: m.id });
      neu++;
    });
    return { neu, name: g.name };
  }
  const gruppenUrl = () => '/konto/?zurueck=' + encodeURIComponent(location.pathname) + '#gruppen';

  window.Cloud = {
    load, save, flush, logout, zurAnmeldung, requireLogin, user, lokal, speicher,
    mannschaften, mannschaftWaehlen, mannschaftErgaenzen, gruppenUrl,
    on: (f) => listeners.add(f),
    beispiel: {
      DOKS: B_DOKS, NAMEN: B_NAMEN,
      an: istBeispiel,                       // (key) → zeigt dieses Modul Beispieldaten?
      liste: () => B_DOKS.filter(istBeispiel),
      leer,                                  // async (key) → true / false / null (Konto nicht erreichbar)
      starten: beispielStarten,              // async ([keys]) → gestartete keys (nur leere Module)
      loeschen: beispielLoeschen             // ([keys]) – ohne keys: alle
    },
    aliasPruefen,
    angemeldet,
    configured: () => true
  };
})();
