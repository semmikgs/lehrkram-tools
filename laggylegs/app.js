/* Laggy Legs: Oberfläche. Alle Ansichten zeichnen in #app, Knöpfe tragen data-a="aktion". */
(() => {
  const R = Regeln, app = document.getElementById('app');
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const komma = (x, n = 1) => x.toFixed(n).replace('.', ',');
  const heute = () => Date.now();
  let ich = { name: '', eingabe: 'tasten', avg: 45, punkte: 501, bo: 3 };
  let duelle = {}, spiele = {}, werte = {}, offenesTraining = null, bilanz = {}, tag = Tag.leer();
  let uhr = 0, sicht = null; // laufende Ansicht (Spiel oder Re-Live)

  const design = () => { document.documentElement.dataset.design = ['comic', 'imperial'].includes(ich.design) ? ich.design : 'klassisch'; };
  const merkeIch = () => Speicher.speichern('geraet', 'ich', ich);
  const merke = o => Speicher.speichern(o.art, o.id, o);
  const kennung = (n = 6) => { const z = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = crypto.getRandomValues(new Uint8Array(n)); return [...a].map(x => z[x % 32]).join(''); };

  /* ---------- Runden ----------
     Ein Duell für 2 bis 6 Spieler. laggy: jeder spielt alle Legs für sich, d.ev sind die eigenen Eingaben, d.sp[i].ev die der anderen als Text.
     live: d.ev ist die gemeinsame Liste (e.w = Platz), d.sv die vom Server bestätigte, d.v deren Version. d.sp ist nach Plätzen sortiert, d.ichId die eigene Kennung darin.
     lokal: Beispiel oder altes Duell ohne Server. */
  const mich = d => d.sp.findIndex(x => x.id === d.ichId);
  const solo = (d, ev) => R.spiele({ punkte: d.punkte, bo: d.bo, spieler: 1 }, ev);
  const spielerVon = (d, i) => i === mich(d) ? { name: ich.name || d.sp[i].name, bild: d.beispiel ? d.sp[i].bild : ich.bild } : d.sp[i];
  const andere = d => d.sp.filter(x => x.id !== d.ichId);
  /* Eingaben eines fertigen Laggy-Spiels oder null */
  const evVon = (d, i) => i === mich(d) ? (d.ab ? d.ev : null) : d.sp[i].ev ? R.evLesen(d.sp[i].ev, d.punkte, d.bo) : null;
  const fertige = d => d.sp.map((_, i) => i).filter(i => evVon(d, i));
  const liveStand = d => d.anzahl ? R.spiele({ punkte: d.punkte, bo: d.bo, spieler: d.anzahl }, d.ev) : null;
  const aufzaehlen = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' und ' + l[l.length - 1];
  /* Ergebnis einer Runde oder eines Computerspiels: folge, stand, rang, namen, bilder, ich = eigener Platz in diesen Listen */
  function ergebnis(o) {
    if (o.art === 'runde' && !o.live) {
      const f = fertige(o), sp = f.map(i => spielerVon(o, i));
      return { ...R.zusammen(f.map(i => solo(o, evVon(o, i)).legs.map(l => l.v[0])), o.punkte, o.bo), namen: sp.map(x => x.name), bilder: sp.map(x => x.bild), ich: f.indexOf(mich(o)) };
    }
    const n = o.art === 'runde' ? o.anzahl : 2, s = R.spiele({ punkte: o.punkte, bo: o.bo, spieler: n }, o.ev), sp = o.art === 'runde' ? o.sp.map((_, i) => spielerVon(o, i)) : [0, 1].map(i => ({ name: i ? o.gegner : o.name, bild: i === (o.ich || 0) ? ich.bild : o.gbild || null }));
    return { ...R.zusammen(s.stand.map((_, p) => s.legs.map(l => l.v[p])), o.punkte, o.bo, { starter: s.legs.map(l => l.starter), sieger: s.uebrig }), uebrig: s.uebrig !== null, namen: sp.map(x => x.name), bilder: sp.map(x => x.bild), ich: o.art === 'runde' ? mich(o) : o.ich || 0 };
  }

  /* ---------- Start ---------- */
  function meineWerte() {
    const l = Object.values(bilanz); if (!l.length) return null;
    const s = i => l.reduce((x, b) => x + b[i], 0); return { avg: s(1) ? s(0) / s(1) * 3 : 0, dv: s(2), dt: s(3), check: Math.max(...l.map(b => b[4])), h180: s(5) };
  }
  /* Kurzwerte je beendetem Spiel: Punkte, Darts, Doppelversuche, -treffer, höchstes Finish, 180er, Zeit. Sie wandern mit dem Profil */
  function buche(o) {
    if (o.beispiel || bilanz[o.id]) return false; const l = [], dazu = (legs, p) => legs.forEach(L => L.v[p].forEach((a, k) => l.push({ a, k })));
    if (o.art === 'runde' && !o.live) { if (!o.ab) return false; dazu(solo(o, o.ev).legs, 0); }
    else { const z = o.art === 'runde' ? liveStand(o) : R.spiele({ punkte: o.punkte, bo: o.bo, spieler: 2 }, o.ev); if (!z || !z.ende) return false; dazu(z.legs, o.art === 'runde' ? mich(o) : o.ich || 0); if (!l.length) return false; }
    const s = R.statistik(l); bilanz[o.id] = [s.summe, s.darts, s.dv, s.dt, s.check, s.h180, o.zeit]; kappen(); Speicher.speichern('geraet', 'bilanz', bilanz); return true;
  }
  const kappen = () => { const k = Object.keys(bilanz); if (k.length > 400) k.sort((a, b) => bilanz[a][6] - bilanz[b][6]).slice(0, k.length - 400).forEach(x => delete bilanz[x]); };

  /* ---------- Abgleich mit dem Server ---------- */
  let ort = '', netzText = '', laeuft = false, nochmal = false, geholt = false, warteUhr = 0, einladung = '';
  function geaendert() { if (!ich.code) return; ich.neu = (ich.neu || 0) + 1; merkeIch(); clearTimeout(warteUhr); warteUhr = setTimeout(abgleich, 1200); }
  const stand = () => ({ bilanz, training: werte, tag: Tag.senden(tag) });
  function mische(s) {
    if (s && s.tag) { Tag.mische(tag, s.tag); tagMerke(); }
    const b = s && s.bilanz || {}, t = s && s.training || {}, z = x => Number.isFinite(x);
    for (const k in b) if (!bilanz[k] && Array.isArray(b[k]) && b[k].length === 7 && b[k].every(z)) bilanz[k] = b[k];
    kappen(); Speicher.speichern('geraet', 'bilanz', bilanz);
    for (const k in t) {
      const m = Training.MODI[k.split('-')[0]], n = t[k]; if (!m || !n || !z(n.best) || !Array.isArray(n.letzte)) continue;
      const a = werte[k], l = [...(a ? a.letzte : []), ...n.letzte.filter(x => x && z(x.wert) && z(x.zeit) && !(a && a.letzte.some(y => y.zeit === x.zeit)))].sort((x, y) => x.zeit - y.zeit).slice(-10);
      werte[k] = { best: a ? (m.wenig ? Math.min : Math.max)(a.best, n.best) : n.best, letzte: l }; Speicher.speichern('trainingswerte', k, werte[k]);
    }
  }
  function uebernimm(s, bildAuch) { if (bildAuch) { ich.name = String(s.name).slice(0, 16); ich.bild = Profil.sauber(s.bild, ich.name); } mische(s.stand); ich.codeZeit = s.zeit; merkeIch(); }
  async function abgleich() {
    if (!ich.code) return; if (laeuft) { nochmal = true; return; }
    laeuft = true; const code = ich.code;
    try {
      const k = await Profil.kennung(code), p = { p_kennung: k };
      if (!geholt && ich.codeZeit) {
        const s = await Netz.ruf('profil_holen', p); if (ich.code !== code) return;
        if (!s) { ich.fort = true; merkeIch(); netzText = 'Dein Profil gibt es auf dem Server nicht mehr.'; return; }
        if (s.zeit > ich.codeZeit) uebernimm(s, !ich.profilNeu);
      }
      geholt = true;
      for (let i = 0; ich.neu && i < 3; i++) {
        const v = ich.neu, z = await Netz.ruf('profil_sichern', { ...p, p_name: ich.name, p_bild: ich.bild, p_stand: stand(), p_basis: ich.codeZeit || 0 }); if (ich.code !== code) return;
        if (z > 0) { ich.codeZeit = z; if (ich.neu === v) { ich.neu = 0; ich.profilNeu = false; } merkeIch(); }
        else if (z === -1) { const s = await Netz.ruf('profil_holen', p); if (ich.code !== code) return; if (s) uebernimm(s, !ich.profilNeu); }
        else { netzText = z === -3 ? 'Gerade werden zu viele Profile angelegt. Versuch es später noch einmal.' : 'Dein Profil konnte nicht gespeichert werden.'; return; }
      }
      await rundenAbgleichen(p, code); if (ich.code !== code) return;
      try { await gastAbgleichen(p, code); } catch (e) { /* beim nächsten Abgleich */ }
      netzText = '';
    } catch (e) { netzText = `${Netz.weg() ? 'Kein Netz.' : 'Der Server antwortet gerade nicht richtig.'} Alles bleibt gespeichert und wird später gesendet.`; }
    finally { laeuft = false; if (ort === 'start') start(true); else if (ort === 'tag') tagSeite(true); else if (sicht && sicht.typ === 'lobby') lobbyZeichne(); if (nochmal) { nochmal = false; abgleich(); } }
  }
  /* Angaben vom Server übernehmen (aus runde_stand oder runden) */
  function rundeKopf(d, s) {
    d.live = !!s.live; d.punkte = s.punkte; d.bo = s.bo; d.gestartet = !!s.gestartet; d.anzahl = s.anzahl || null; d.ichId = s.ich; d.da = true;
    const alt = Object.fromEntries((d.sp || []).map(x => [x.id, x]));
    const l = s.spieler.map(x => { const name = String(x.name).slice(0, 16); return { id: x.id, platz: x.platz, name, bild: Profil.sauber(x.bild, name), bereit: !!x.bereit, leg: x.leg | 0, fertig: !!x.fertig, raus: !!x.raus, da: x.da | 0, ev: x.ev || (alt[x.id] && alt[x.id].ev) || null }; });
    /* im laufenden Live-Duell bleibt die Nummer der Platz, auch wenn jemand sein Profil gelöscht hat */
    d.sp = d.live && d.anzahl ? Array.from({ length: d.anzahl }, (_, i) => l.find(x => x.platz === i) || alt['weg' + i] || { id: 'weg' + i, platz: i, name: (d.sp && d.sp[i] && d.sp[i].name) || 'Weg', bild: null, raus: true, da: 99999 }) : l;
    if (!d.live) { const m = d.sp[mich(d)]; if (m && m.fertig) d.hoch = true; }
  }
  const neueRunde = x => ({ art: 'runde', id: x.id, live: false, punkte: 501, bo: 3, sp: [], ichId: '', ev: [], sv: [], v: -1, chat: [], zeit: heute(), ...x });
  async function rundenAbgleichen(p, code) {
    for (const d of Object.values(duelle).filter(d => !d.lokal)) {
      if (!d.da) {
        const r = await Netz.ruf('runde_anlegen', { ...p, p_code: d.id, p_live: false, p_punkte: d.punkte, p_bo: d.bo }); if (ich.code !== code) return;
        if (r === 'ok') { d.da = true; d.fehler = ''; merke(d); } else if (r === 'belegt') { delete duelle[d.id]; Speicher.loeschen('runde', d.id); d.id = kennung(); duelle[d.id] = d; merke(d); nochmal = true; continue; } else { d.fehler = 'Gerade gibt es zu viele Duelle. Entferne alte oder versuch es später noch einmal.'; continue; }
      }
      if (!d.live && d.ab && !d.hoch) { const r = await Netz.ruf('runde_abgeben', { ...p, p_code: d.id, p_ev: R.evText(d.ev) }); if (ich.code !== code) return; if (r === 'ok' || r === 'schon') { d.hoch = true; merke(d); } }
      if (d.live && d.gestartet && liveOffen(d) && !(sicht && sicht.o === d)) { await austausch(d); if (ich.code !== code) return; }
    }
    const hat = {}; for (const d of Object.values(duelle)) if (!d.lokal && !d.live && d.hoch) hat[d.id] = fertige(d).length;
    const l = await Netz.ruf('runden', { ...p, p_hat: hat }); if (ich.code !== code || !l) return; const da = new Set();
    for (const x of l) {
      da.add(x.code); let d = duelle[x.code]; if (d && d.lokal) continue; if (!d) d = duelle[x.code] = neueRunde({ id: x.code });
      const offen = sicht && sicht.o === d; if (!(offen && d.live)) rundeKopf(d, x); d.zeit = Math.max(d.zeit || 0, x.zeit);
      if (x.mein && !(offen && sicht.typ === 'spiel') && x.mein !== (d.ab ? R.evText(d.ev) : '')) { const ev = R.evLesen(x.mein, x.punkte, x.bo); if (ev) { d.ev = ev; d.ab = true; } }
      if (d.live && d.gestartet && d.v !== x.version && !offen) { await austausch(d); if (ich.code !== code) return; }
      if (buche(d)) geaendert(); merke(d);
    }
    for (const d of Object.values(duelle)) if (!d.lokal && d.da && !da.has(d.id) && !(sicht && sicht.o === d) && l.length < 100 && !beendet(d)) { delete duelle[d.id]; Speicher.loeschen('runde', d.id); }
  }
  /* Zu zweit an einem Gerät: fertige Spiele an den Gast senden (o.gast) und die eigenen holen, die auf fremden Geräten entstanden sind (o.fremd) */
  async function gastAbgleichen(p, code) {
    for (const o of Object.values(spiele)) if (o.gast && o.gast.ab && !o.gast.hoch) {
      const r = await Netz.ruf('gast_abgeben', { ...p, p_code: o.gast.code, p_punkte: o.punkte, p_bo: o.bo, p_platz: 1 - o.ich, p_ev: R.evText(o.ev) }); if (ich.code !== code) return;
      o.gast.hoch = r === 'ok' || r === 'schon' ? 1 : -1; merke(o); const e = document.getElementById('gaststand'); if (e && e.dataset.id === o.id) e.textContent = gastText(o);
    }
    const l = await Netz.ruf('gast_spiele', { ...p, p_code: null, p_hat: Object.values(spiele).filter(o => o.fremd).map(o => o.id) }); if (ich.code !== code || !l) return;
    for (const x of l.spiele) {
      if (spiele[x.code] || !x.ev) continue; const ev = R.evLesen(x.ev, x.punkte, x.bo, 2); if (!ev) continue; const er = String(x.name).slice(0, 16), n = x.platz ? [er, ich.name] : [ich.name, er];
      const o = spiele[x.code] = { art: 'computer', mensch: true, fremd: true, id: x.code, name: n[0], gegner: n[1], ich: x.platz, gbild: Profil.sauber(x.bild, er), punkte: x.punkte, bo: x.bo, ev, zu: true, zeit: x.zeit }; merke(o); if (buche(o)) geaendert();
    }
    const da = new Set(l.spiele.map(x => x.code)); for (const o of Object.values(spiele)) if (o.fremd && !da.has(o.id) && !(sicht && sicht.o === o)) { delete spiele[o.id]; Speicher.loeschen('computer', o.id); }
  }
  const gastText = o => o.gast.hoch === 1 ? `✓ Auch im Profil von ${o.gast.name} gespeichert.` : o.gast.hoch ? `Im Profil von ${o.gast.name} konnte das Spiel nicht gespeichert werden.` : `Wird an das Profil von ${o.gast.name} gesendet, sobald es geht.`;
  /* gibt es ein Ergebnis zu sehen? */
  const beendet = d => d.live ? !!(d.gestartet && (z => z && z.ende)(liveStand(d))) : d.ab && fertige(d).length > 1;
  /* Was macht ein Mitspieler gerade? */
  function lageVon(d, x) {
    const selbst = x.id === d.ichId, da = selbst ? 0 : x.da;
    if (d.live) return x.raus ? 'ist ausgestiegen' : d.gestartet ? (da > 15 ? 'ist gerade nicht da' : 'spielt mit') : x.bereit ? 'ist bereit' : da > 15 ? 'ist gerade nicht da' : 'ist in der Lobby';
    if (selbst ? d.ab : x.fertig || x.ev) return 'ist fertig'; const leg = selbst ? (d.ev.length ? solo(d, d.ev).legs.length : 0) : x.leg;
    return leg ? (da < 90 && !selbst ? `spielt gerade, Leg ${leg} von ${d.bo}` : `ist in Leg ${leg} von ${d.bo}`) : x.bereit ? 'ist bereit' : da < 20 ? 'ist in der Lobby' : 'hat noch nicht angefangen';
  }
  const artText = d => `${d.live ? 'Live' : 'Laggy'}, ${d.punkte}, ${d.bo === 1 ? '1 Leg' : 'Best of ' + d.bo}`;
  function duellKarte(d) {
    const b = (a, t, c = '') => `<button data-a="${a}" data-id="${esc(d.id)}" class="${c}">${t}</button>`, a = andere(d), n = fertige(d).length; let text, k = '';
    const ansehen = () => b('relive', 'Re-Live komplett', 'sisal') + b('relivekurz', 'Kurzfassung') + b('ergebnis', 'Nur Ergebnis'), lob = d.lokal ? '' : b('lobby', 'Lobby');
    const fehlen = d.live ? [] : a.filter(x => !x.ev && !x.fertig).map(x => x.name), warten = fehlen.length ? ` Es ${fehlen.length === 1 ? 'fehlt' : 'fehlen'} noch ${esc(aufzaehlen(fehlen))}.` : '';
    if (beendet(d)) {
      const m = d.live ? d.anzahl : n;
      if (d.gesehen === m) { const e = ergebnis(d); text = (m === 2 ? `${e.stand[e.ich]} : ${e.stand[1 - e.ich]}, ${e.sieger === e.ich ? 'gewonnen' : 'verloren'}.` : `Platz ${e.rang.indexOf(e.ich) + 1} von ${m}.`) + warten; k = b('relive', 'Re-Live') + b('ergebnis', 'Ergebnis') + (fehlen.length ? lob : ''); }
      else { text = `${m === 2 ? 'Beide haben' : m + ' Spieler haben'} gespielt.${warten} Wie willst du es sehen?`; k = ansehen(); }
    } else if (d.live) { text = d.gestartet ? 'Das Spiel läuft.' : a.length ? 'In der Lobby. Es startet, sobald alle bereit sind.' : 'Lade deine Freunde ein.'; k = d.gestartet ? b('lobby', 'Weiterspielen', 'sisal') : b('lobby', 'Zur Lobby', 'sisal'); }
    else if (!d.ab) { text = a.length ? a.map(x => `${esc(x.name)} ${lageVon(d, x)}`).join('. ') + '. Du bist dran, wann du willst.' : 'Du kannst schon spielen, auch bevor jemand dabei ist.'; k = b('werfen', d.ev.length ? 'Weiterspielen' : 'Jetzt spielen', 'sisal') + lob; }
    else { text = !d.hoch && !d.lokal ? 'Du bist fertig. Dein Spiel wird gesendet, sobald es geht.' : a.length ? `Du bist fertig.${warten}` : 'Du bist fertig. Lade jetzt jemanden ein.'; k = lob; }
    return `<article class="duell"><div class="mitbild">${a.length ? `<span class="stapel">${a.map(x => Profil.kopf(x.bild, x.name)).join('')}</span>` : ''}<div><h3>${a.length ? 'Mit ' + esc(aufzaehlen(a.map(x => x.name))) : 'Offenes Duell'}</h3><p class="leise">${artText(d)}${d.beispiel ? ', Beispiel' : `, Code ${esc(d.id)}`}</p></div></div><p>${d.fehler ? esc(d.fehler) : text}</p><div class="zeile">${k}</div><div><button class="still" data-a="weg" data-id="${esc(d.id)}">${d.live && d.gestartet && !beendet(d) ? 'Aussteigen' : 'Entfernen'}</button></div></article>`;
  }
  function fremdKarte(o) {
    const e = ergebnis(o), k = (a, t, c = '') => `<button data-a="${a}" data-id="${o.id}" class="${c}">${t}</button>`, er = o.ich ? o.name : o.gegner;
    return `<article class="duell"><div class="mitbild">${Profil.kopf(o.gbild, er)}<div><h3>Vor Ort gegen ${esc(er)}</h3><p class="leise">${o.punkte}, ${o.bo === 1 ? '1 Leg' : 'Best of ' + o.bo}, ${new Date(o.zeit).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}</p></div></div><p>${e.stand[e.ich]} : ${e.stand[1 - e.ich]}, ${e.sieger === e.ich ? 'gewonnen' : 'verloren'}. Zählt in deinen Werten.</p><div class="zeile">${k('relive', 'Re-Live')}${k('ergebnis', 'Ergebnis')}</div><div>${k('fremdweg', 'Entfernen', 'still')}</div></article>`;
  }
  function start(still) {
    const feld = document.getElementById('duellcode'), tippt = still === true && feld && document.activeElement === feld; if (tippt) { ort = 'start'; return; } // beim Tippen nicht stören
    const code = still === true && feld ? feld.value : '';
    halt(); ort = 'start'; const oben = window.scrollY; const w = meineWerte(), offen = Object.values(spiele).filter(s => s.ev.length && !s.zu).sort((a, b) => b.zeit - a.zeit)[0];
    const l = [...Object.values(duelle), ...Object.values(spiele).filter(o => o.fremd)].sort((a, b) => b.zeit - a.zeit);
    app.innerHTML = `<header class="held">${Scheibe.svg()}<h1>Laggy Legs</h1><p>Wirf, wann du willst. Das Duell schaut ihr danach.</p></header>
      <div class="inhalt"><section class="mitmachen"><label for="duellcode">Du hast einen Code?</label><div class="codezeile"><input type="text" id="duellcode" maxlength="80" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7M3QX" enterkeyhint="go" value="${esc(code)}"><button class="sisal" data-a="mitspielen">Mitspielen</button></div><p id="mitfehler" class="fehler" role="alert"></p>
        <button class="rot" data-a="neuduell">Neues Duell erstellen</button></section>
      ${l.length ? `<section><h2>Deine Duelle</h2><div class="liste">${l.map(o => o.fremd ? fremdKarte(o) : duellKarte(o)).join('')}</div></section>` : ''}<button class="ichkarte" data-a="profil">${Profil.kopf(ich.bild, ich.name)}<span><strong>${ich.name ? esc(ich.name) : 'Neu hier?'}</strong><span class="leise">${ich.code ? 'Profil ansehen' : 'Profil anlegen oder mit Code öffnen'}</span></span></button>
      ${netzText ? `<p class="fehler" role="status">${esc(netzText)}</p>` : ''}${tagKarte()}<div class="start"><button data-a="neuzuzweit">Zu zweit vor Ort</button><button data-a="neucomputer">Gegen den Computer</button><button data-a="training">Training</button></div>
      ${offen ? `<article class="duell"><h3>Offenes Spiel: ${esc(offen.name)} gegen ${esc(offen.gegner)}</h3><div class="zeile"><button class="sisal" data-a="computerweiter" data-id="${offen.id}">Weiterspielen</button><button data-a="computerweg" data-id="${offen.id}">Verwerfen</button></div></article>` : ''}
      ${w ? `<section><h2>Deine Werte</h2><div class="werte leise"><div><b>${komma(w.avg)}</b>Average</div><div><b>${w.dv ? Math.round(w.dt / w.dv * 100) + ' %' : '–'}</b>Doppel</div><div><b>${w.check || '–'}</b>Finish</div><div><b>${w.h180}</b>180er</div></div></section>` : ''}
      <div class="feld">Aussehen${wahl('design', [['klassisch', 'Klassisch'], ['comic', 'Comic'], ['imperial', 'Imperial']], ich.design || 'klassisch')}</div>
      <p class="leise">${Netz.online ? '<a href="/impressum/">Impressum</a> · <a href="/datenschutz/">Datenschutz</a>' : 'Demo ohne Server: Deine Mitspieler Kai und Mia sind simuliert. Probier auch den Code DEMQ22 oder beim Scannen GASTKAY2.'}</p></div>`;
    window.scrollTo(0, still === true ? oben : 0);
  }

  /* ---------- Einrichten ---------- */
  const wahl = (id, liste, wert) => `<div class="wahl" id="${id}">${liste.map(([w, t]) => `<button type="button" data-a="wahl" data-f="${id}" data-w="${w}" aria-pressed="${String(w) === String(wert)}">${t}</button>`).join('')}</div>`;
  const kopf = t => `<div class="oben"><button class="still" data-a="start">‹ Start</button></div><h1>${t}</h1>`;
  const namensfeld = () => ich.code ? '' : `<label for="name">Dein Name<input type="text" id="name" maxlength="16" autocomplete="nickname" value="${esc(ich.name)}"></label>`;
  let form = {};
  const REGEL = { laggy: 'Jeder spielt alle Legs für sich, wann er will. Ein Leg gewinnt, wer am wenigsten Aufnahmen braucht, bei Gleichstand wer in dem Leg früher dran war. Zu zweit gewinnt, wer zuerst die Mehrheit der Legs hat. Ab drei Spielern zählen alle Legs, bei Gleichstand die wenigsten Darts.',
    live: 'Alle werfen reihum, jeder an seiner Scheibe. Die Darts der anderen siehst du ein, zwei Sekunden später. Es gewinnt, wer zuerst genug Legs hat.' };
  function neuDuell() {
    if (!ich.code) return profil('Für Duelle mit Freunden brauchst du ein Profil. Das dauert nur einen Moment.', neuDuell);
    form = { was: 'duell', gegner: 'freund', wann: 'laggy' };
    app.innerHTML = `<div class="blatt">${kopf('Neues Duell')}<div class="feld">Wann spielt ihr?${wahl('wann', [['laggy', 'Laggy: jeder, wann er will'], ['live', 'Live: alle gleichzeitig']], 'laggy')}</div>${einstellungen()}
      <p class="leise" id="regeltext">${REGEL.laggy}</p><p class="fehler" role="alert"></p><button class="rot" data-a="anlegen">Duell erstellen</button><p class="leise">Danach bekommst du einen Code für bis zu fünf Freunde.</p></div>`; staerke();
  }
  function neuComputer() {
    form = { was: 'computer', gegner: 'test' };
    app.innerHTML = `<div class="blatt">${kopf('Gegen den Computer')}${namensfeld()}${einstellungen()}<p class="fehler" role="alert"></p><button class="rot" data-a="anlegen">Los</button></div>`; staerke();
  }
  /* x.gast = { code, name, bild } nach dem Scannen, x.grund = Hinweis oben */
  function neuZuZweit(x) {
    halt(); x = x && !x.dataset ? x : {}; form = { was: 'zuzweit', gegner: 'freund', beginnt: x.beginnt || 'ich', gast: x.gast || null }; const g = form.gast;
    app.innerHTML = `<div class="blatt">${kopf('Zu zweit vor Ort')}${x.grund ? `<p class="lob">${esc(x.grund)}</p>` : ''}${namensfeld()}${g
      ? `<section class="duell"><div class="mitbild">${Profil.kopf(g.bild, g.name)}<div><h3>${esc(g.name)} spielt mit</h3><p class="leise">Das Ergebnis landet auch im Profil von ${esc(g.name)}.</p></div></div><button class="still" data-a="neuzuzweit">Doch jemand anderes</button></section>`
      : `<section class="duell"><h2>Mitspieler</h2><button class="sisal" data-a="gastscan">QR-Code scannen</button><p class="leise">Hat dein Mitspieler ein Profil? Dann zählt das Spiel auch in seiner Statistik.</p><label for="mit">Oder nur der Name<input type="text" id="mit" maxlength="16" autocomplete="off" value="${esc(ich.mit || '')}"></label></section>`}
      <div class="feld">Wer beginnt Leg 1?${wahl('beginnt', [['ich', 'Du'], ['mit', g ? esc(g.name) : 'Mitspieler']], form.beginnt)}</div>${einstellungen()}
      <p class="leise">Ihr werft abwechselnd und tragt alles auf diesem Gerät ein. Der Beginn wechselt mit jedem Leg.</p><p class="fehler" role="alert"></p><button class="rot" data-a="anlegen">Los</button>
      ${g ? '' : '<section class="duell"><h2>Spielst du auf einem anderen Gerät mit?</h2><p>Zeig dort deinen QR-Code, dann zählt das Spiel auch für dich.</p><button data-a="gastzeigen">Meinen QR-Code zeigen</button></section>'}</div>`; staerke(); window.scrollTo(0, 0);
  }

  /* ---------- Gast: QR-Code scannen und zeigen ---------- */
  const gastCode = c => c.slice(0, 4) + ' ' + c.slice(4);
  /* aus = Code, der gerade abgelehnt wurde und nicht gleich noch einmal gelesen werden soll */
  function gastScan(aus) {
    if (!ich.code) return profil('Damit das Ergebnis bei deinem Mitspieler ankommt, brauchst auch du ein Profil.', () => gastScan());
    halt(); sicht = { typ: 'scan' };
    app.innerHTML = `<div class="blatt">${kopf('Mitspieler scannen')}<p>Dein Mitspieler tippt auf seinem Handy auf „Zu zweit vor Ort“ und dann auf „Meinen QR-Code zeigen“.</p><div class="sucher"><video id="sucher" playsinline muted autoplay></video></div><p id="kamera" class="leise" role="status">Kamera startet …</p>
      <label for="gastcode">Oder den Code eintippen</label><div class="codezeile"><input type="text" id="gastcode" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="K7M3 QX9B"><button class="sisal" data-a="gastcode">OK</button></div><p class="fehler" role="alert"></p><button data-a="neuzuzweit">Abbrechen</button></div>`;
    window.scrollTo(0, 0); const S = sicht, sag = t => { const e = document.getElementById('kamera'); if (sicht === S && e) e.textContent = t; };
    Gast.kamera(document.getElementById('sucher'), t => { const c = /#G-/i.test(t) && Gast.lies(t); if (c && c === aus) return false; if (!c) { sag('Das ist kein QR-Code aus Laggy Legs.'); return false; } gastHolen(c); return true; })
      .then(() => sag('Halte die Kamera auf den QR-Code.')).catch(e => { const f = document.querySelector('.sucher'); if (sicht === S && f) f.hidden = true; sag(e.name === 'NotAllowedError' ? 'Die Kamera ist gesperrt. Erlaube sie in den Einstellungen des Browsers oder tipp den Code ein.' : 'Die Kamera geht gerade nicht. Tipp den Code ein.'); });
  }
  async function gastHolen(code) {
    if (!ich.code) return profil('Leg kurz ein Profil an, dann kann das Spiel auch bei deinem Mitspieler zählen.', () => gastHolen(code));
    if (!sicht || sicht.typ !== 'scan') { neuZuZweit(); } const S = sicht, seite = app.firstChild; let g; fehler('Einen Moment …');
    try { if (!ich.codeZeit) await abgleich(); g = await Netz.ruf('gast_holen', { p_kennung: await Profil.kennung(ich.code), p_code: code }); } catch (e) { g = { fehler: 'netz' }; }
    if (sicht !== S || app.firstChild !== seite) return;
    if (!g.fehler) { const name = String(g.name).slice(0, 16); return neuZuZweit({ gast: { code, name, bild: Profil.sauber(g.bild, name) } }); }
    if (S) gastScan(code);
    fehler({ alt: 'Dieser Code ist abgelaufen. Dein Mitspieler tippt auf „Neuen Code zeigen“.', unbekannt: 'Diesen Code gibt es nicht oder er wurde schon benutzt.', selbst: 'Das ist dein eigener Code.', viele: 'Heute sind schon zu viele Spiele zusammengekommen. Spielt einfach nur mit Namen.', warte: 'Zu viele falsche Codes. Versuch es in einer Stunde noch einmal.', profil: 'Dein Profil ist noch nicht auf dem Server. Versuch es gleich noch einmal.' }[g.fehler] || NICHT());
  }
  async function gastZeigen() {
    if (!ich.code) return profil('Leg kurz ein Profil an, dann werden deine Spiele gespeichert.', gastZeigen);
    halt(); const S = sicht = { typ: 'gast' };
    app.innerHTML = `<div class="blatt">${kopf('Dein QR-Code')}<p>Dein Mitspieler scannt ihn unter „Zu zweit vor Ort“. Er gilt nur für dieses eine Spiel, dein Profil bleibt zu.</p><div id="gastqr" class="qr"></div><p id="gastzeit" class="lob" role="status">Einen Moment …</p><p class="fehler" role="alert"></p><button data-a="gastzeigen" id="gastneu" hidden>Neuen Code zeigen</button><button data-a="start">Zum Start</button></div>`; window.scrollTo(0, 0);
    const da = () => sicht === S, neu = t => { document.getElementById('gastneu').hidden = false; document.getElementById('gastqr').innerHTML = ''; document.getElementById('gastzeit').textContent = t; }; let k, code, r, ab;
    try { if (!ich.codeZeit) await abgleich(); k = await Profil.kennung(ich.code); for (let i = 0; i < 3; i++) { code = kennung(8); ab = Date.now(); r = await Netz.ruf('gast_zeigen', { p_kennung: k, p_code: code }); if (r !== 'belegt') break; } } catch (e) { r = 'netz'; }
    if (!da()) return; if (r !== 'ok') return neu(r === 'profil' ? 'Dein Profil ist noch nicht auf dem Server. Versuch es gleich noch einmal.' : NICHT());
    let q = ''; try { q = await Gast.bild(link({ id: 'G-' + code })); } catch (e) { /* dann nur der Code */ } if (!da()) return;
    document.getElementById('gastqr').innerHTML = q + `<div class="code zahl">${gastCode(code)}</div>`; let n = 0, fragt = false;
    const tick = async () => {
      if (!da()) return; const rest = Math.ceil((ab + 120000 - Date.now()) / 1000); clearTimeout(uhr); uhr = setTimeout(tick, 1000);
      if (rest > 0) document.getElementById('gastzeit').textContent = `Gilt noch ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
      if ((n++ % 2 && rest > 0 || rest <= 0) && !fragt) { fragt = true; let x = null; try { x = await Netz.ruf('gast_spiele', { p_kennung: k, p_code: code, p_hat: Object.values(spiele).filter(o => o.fremd).map(o => o.id) }); } catch (e) { /* nächstes Mal */ } fragt = false; if (!da()) return;
        if (x && x.bei) { clearTimeout(uhr); document.getElementById('gastqr').innerHTML = ''; document.getElementById('gastzeit').textContent = `Du bist bei ${x.bei} dabei. Gut Wurf! Nach dem Spiel erscheint das Ergebnis hier auf der Startseite.`; return; }
        if (rest <= 0) { clearTimeout(uhr); neu('Der Code ist abgelaufen.'); } }
    }; tick();
  }
  const zweier = (namen, i, punkte, bo, gast) => { const s = { ...(gast ? { gast: { code: gast.code, name: gast.name }, gbild: gast.bild } : {}), art: 'computer', mensch: true, id: kennung(), name: namen[0], gegner: namen[1], ich: i, punkte, bo, ev: [], zeit: heute() }; spiele[s.id] = s; spielAuf(s); };
  const einstellungen = () => `<label for="avg" id="staerke"><span>Stärke: Average etwa <output>${ich.avg}</output></span><input type="range" id="avg" min="20" max="95" step="5" value="${ich.avg}"></label>
    <div class="feld">Punkte${wahl('punkte', [[301, '301'], [501, '501']], ich.punkte)}</div><div class="feld">Legs${wahl('bo', [[1, '1 Leg'], [3, 'Best of 3'], [5, 'Best of 5']], ich.bo)}</div>`;
  const staerke = () => { const e = document.getElementById('staerke'); if (e) e.hidden = form.gegner !== 'test', e.style.display = e.hidden ? 'none' : ''; const t = document.getElementById('regeltext'); if (t) t.textContent = REGEL[form.wann]; };
  const fehler = t => { const e = app.querySelector('.fehler'); if (e) e.textContent = t; };
  const nameLesen = () => { if (ich.code) return true; const n = document.getElementById('name').value.trim(); if (!n) { fehler('Bitte gib deinen Namen ein.'); return false; } ich.name = n; merkeIch(); return true; };
  function anlegen() {
    if (!nameLesen()) return;
    if (form.was === 'zuzweit') {
      const g = form.gast; if (g) { const n = g.name.toLowerCase() === ich.name.toLowerCase() ? g.name + ' (Gast)' : g.name; return form.beginnt === 'ich' ? zweier([ich.name, n], 0, ich.punkte, ich.bo, g) : zweier([n, ich.name], 1, ich.punkte, ich.bo, g); }
      const m = document.getElementById('mit').value.trim(); if (!m) return fehler('Bitte gib den Namen deines Mitspielers ein.');
      if (m.toLowerCase() === ich.name.toLowerCase()) return fehler('Bitte nehmt zwei verschiedene Namen.');
      ich.mit = m; merkeIch(); return form.beginnt === 'ich' ? zweier([ich.name, m], 0, ich.punkte, ich.bo) : zweier([m, ich.name], 1, ich.punkte, ich.bo);
    }
    if (form.was === 'computer') { const s = { art: 'computer', id: kennung(), name: ich.name, gegner: 'Computer ' + ich.avg, avg: ich.avg, punkte: ich.punkte, bo: ich.bo, ev: [], zeit: heute() }; spiele[s.id] = s; return spielAuf(s); }
    rundeNeu(form.wann === 'live');
  }

  /* ---------- Duell erstellen, Code eingeben ---------- */
  const NICHT = () => Netz.weg() ? 'Dafür brauchst du gerade Netz.' : 'Der Server antwortet gerade nicht richtig. Versuch es später noch einmal.';
  async function rundeNeu(live) {
    const b = app.querySelector('[data-a=anlegen]'), punkte = ich.punkte, bo = ich.bo; b.disabled = true; let r = 'netz', id;
    try { if (!ich.codeZeit) await abgleich(); const k = await Profil.kennung(ich.code); for (let i = 0; i < 3; i++) { id = kennung(); r = await Netz.ruf('runde_anlegen', { p_kennung: k, p_code: id, p_live: live, p_punkte: punkte, p_bo: bo }); if (r !== 'belegt') break; } } catch (e) { r = 'netz'; }
    if (!b.isConnected) return; b.disabled = false;
    if (r !== 'ok' && (live || r !== 'netz')) return fehler(r === 'viele' ? 'Gerade gibt es zu viele Duelle. Entferne alte oder versuch es später noch einmal.' : r === 'profil' ? 'Dein Profil ist noch nicht auf dem Server. Versuch es gleich noch einmal.' : NICHT());
    const d = neueRunde({ id: r === 'ok' ? id : kennung(), live, punkte, bo, da: r === 'ok', ichId: 'ich', sp: [{ id: 'ich', platz: 0, name: ich.name, bild: ich.bild, da: 0, leg: 0 }] }); duelle[d.id] = d; merke(d); lobby(d);
  }
  const link = d => location.origin + location.pathname + '#' + d.id;
  async function teilen(d) {
    const text = `Ich fordere dich zum Dart-Duell heraus: ${artText(d)}. ${d.live ? 'Komm in die Lobby!' : 'Wirf, wann du willst.'} Code: ${d.id}`;
    try { if (navigator.share) await navigator.share({ title: 'Laggy Legs', text, url: link(d) }); else { await navigator.clipboard.writeText(text + '\n' + link(d)); fehler('Einladung kopiert. Jetzt in WhatsApp oder einen anderen Messenger einfügen.'); } }
    catch (e) { if (e.name !== 'AbortError') fehler('Das ging nicht automatisch. Bitte gib den Code von Hand weiter.'); }
  }
  /* Zeigt, was hinter einem Code steckt, bevor man beitritt */
  async function vorschau(code, b) {
    const melde = t => { const e = document.getElementById('mitfehler'); if (e) e.textContent = t; else { start(); document.getElementById('mitfehler').textContent = t; } };
    if (!ich.code) { einladung = code; return profil('Leg kurz ein Profil an, dann bist du beim Duell dabei.'); }
    if (b) b.disabled = true; let v;
    try { if (!ich.codeZeit) await abgleich(); v = await Netz.ruf('runde_vorschau', { p_kennung: await Profil.kennung(ich.code), p_code: code }); } catch (e) { if (b) b.disabled = false; return melde(NICHT()); }
    if (b) { if (!b.isConnected) return; b.disabled = false; } einladung = '';
    if (v.fehler) return melde({ unbekannt: 'Diesen Code gibt es nicht. Schau noch einmal genau hin.', warte: 'Zu viele falsche Codes. Versuch es in einer Stunde noch einmal.', profil: 'Dein Profil ist noch nicht auf dem Server. Versuch es gleich noch einmal.' }[v.fehler] || NICHT());
    if (v.dabei) return dabei(code);
    halt(); const d = neueRunde({ id: code }); rundeKopf(d, { ...v, ich: '' }); const zu = d.gestartet ? 'Dieses Live-Duell läuft schon, du kannst nicht mehr einsteigen.' : d.sp.length >= 6 ? 'Hier sind schon sechs Spieler dabei.' : '';
    app.innerHTML = `<div class="blatt">${kopf('Duell ' + code)}<p>${artText(d)}. ${d.live ? 'Ihr spielt gleichzeitig.' : 'Jeder spielt, wann er will.'}</p><section class="duell"><h2>Schon dabei</h2>${leute(d)}</section><p class="fehler" role="alert">${zu}</p>
      ${zu ? '<button data-a="start">Zum Start</button>' : `<button class="rot" data-a="beitritt" data-id="${code}">Mitspielen</button>`}<p class="leise">${REGEL[d.live ? 'live' : 'laggy']}</p></div>`; window.scrollTo(0, 0);
  }
  async function beitritt(b) {
    b.disabled = true; let r; try { r = await Netz.ruf('runde_beitreten', { p_kennung: await Profil.kennung(ich.code), p_code: b.dataset.id }); } catch (e) { r = 'netz'; }
    if (!b.isConnected) return; b.disabled = false;
    if (r !== 'ok') return fehler({ unbekannt: 'Dieses Duell gibt es nicht mehr.', voll: 'Gerade ist der sechste Spieler beigetreten.', gestartet: 'Das Duell hat gerade begonnen.', warte: 'Zu viele falsche Codes. Versuch es in einer Stunde noch einmal.' }[r] || NICHT());
    dabei(b.dataset.id);
  }
  async function dabei(code) {
    const d = duelle[code] || neueRunde({ id: code }); d.da = true;
    try { const s = await Netz.ruf('runde_stand', { p_kennung: await Profil.kennung(ich.code), p_code: code, p_version: -1, p_chat: 0 }); if (s) rundeKopf(d, s); } catch (e) { /* die Lobby versucht es weiter */ }
    duelle[code] = d; merke(d); lobby(d);
  }

  /* ---------- Lobby: Spieler, Bereitschaft, Chat ---------- */
  const leute = d => `<div class="leute">${d.sp.map((x, i) => { const s = spielerVon(d, i), l = lageVon(d, x), gut = l === 'ist fertig' || l === 'ist bereit'; return `<div class="${gut ? 'gut' : ''}">${Profil.kopf(s.bild, s.name)}<span><strong>${esc(s.name)}${x.id === d.ichId ? ' (du)' : ''}</strong><span class="leise">${l}</span></span>${gut ? '<b>✓</b>' : ''}</div>`; }).join('')}</div>`;
  function lobby(d, gruss) {
    if (d.live && d.gestartet && !beendet(d)) { spielAuf(d); return takt(d); }
    halt(); sicht = { typ: 'lobby', o: d, chat: -1 };
    app.innerHTML = `<div class="blatt lobby">${kopf(d.live ? 'Live-Lobby' : 'Laggy-Lobby')}${gruss ? `<p class="lob">${esc(gruss)}</p>` : ''}
      <section class="duell"><p>${artText(d)}. Mit diesem Code sind bis zu sechs Spieler dabei:</p><div class="code zahl gross">${d.id}</div><div class="zeile"><button class="sisal" data-a="codeweiter" data-id="${d.id}">Code kopieren</button><button data-a="teilen" data-id="${d.id}">${navigator.share ? 'Einladung teilen' : 'Einladung kopieren'}</button></div><p class="fehler" role="status"></p></section>
      <div id="los" class="los"></div><section class="duell"><h2>Spieler <span id="zahl"></span></h2><div id="leute"></div><div id="bereit"></div></section>
      <section class="duell"><h2>Chat</h2><div id="chat" class="chat" role="log" aria-live="polite"></div><div class="codezeile"><input type="text" id="nachricht" maxlength="200" autocomplete="off" enterkeyhint="send" placeholder="Nachricht" aria-label="Nachricht"><button data-a="senden">Senden</button></div><p id="chatfehler" class="leise" role="status"></p></section>
      <button data-a="weg" data-id="${d.id}">Duell verlassen</button></div>`;
    window.scrollTo(0, 0); lobbyZeichne(); takt(d);
  }
  function lobbyZeichne() {
    const S = sicht, d = S.o, m = d.sp[mich(d)], setz = (id, t) => { const e = document.getElementById(id); if (e && e.dataset.t !== t) { e.innerHTML = t; e.dataset.t = t; } }, n = d.sp.length, bereit = d.sp.filter(x => x.bereit).length;
    setz('zahl', `${n} von 6`); setz('leute', leute(d));
    const kn = (a, t, c = '') => `<button data-a="${a}" data-id="${d.id}" class="${c}">${t}</button>`;
    setz('los', d.live && !beendet(d) ? `<p class="wartet">${S.netz === false ? 'Keine Verbindung. Ich versuche es weiter.' : n < 2 ? 'Warte auf Mitspieler' : bereit === n ? 'Es geht los!' : `${bereit} von ${n} sind bereit. Es startet, sobald alle bereit sind.`}</p>`
      : beendet(d) ? `<div class="zeile">${kn('relive', 'Re-Live komplett', 'rot')}${kn('relivekurz', 'Kurzfassung')}${kn('ergebnis', 'Nur Ergebnis')}</div>` : d.ab ? `<p class="lob">Dein Spiel ist ${d.hoch ? 'abgegeben' : 'fertig und wird gesendet, sobald es geht'}. Das Ergebnis gibt es, sobald jemand anderes fertig ist.</p>` : kn('werfen', d.ev.length ? 'Weiterspielen' : 'Direkt spielen', 'rot'));
    setz('bereit', d.ab || !m || !d.da || beendet(d) ? '' : `<button data-a="bereit" class="${m.bereit ? 'sisal' : d.live ? 'rot' : ''}" aria-pressed="${m.bereit}">${m.bereit ? 'Du bist bereit ✓ (antippen zum Zurücknehmen)' : 'Ich bin bereit'}</button>`);
    if (S.chat !== d.chat.length) {
      S.chat = d.chat.length; const c = document.getElementById('chat'), wer = Object.fromEntries(d.sp.map(x => [x.id, x.name]));
      c.innerHTML = d.chat.map(x => `<p class="${x.von === d.ichId ? 'ich' : ''}"><strong>${x.von === d.ichId ? 'Du' : esc(wer[x.von] || 'Weg')}</strong> ${esc(x.text)}</p>`).join('') || '<p class="leise">Noch keine Nachrichten. Sag Hallo!</p>'; c.scrollTop = c.scrollHeight;
    }
  }
  async function chatSenden() {
    const d = sicht.o, i = document.getElementById('nachricht'), t = i.value.trim(), m = x => { const e = document.getElementById('chatfehler'); if (e) e.textContent = x; }; if (!t) return;
    if (!d.da) return m('Das Duell ist noch nicht auf dem Server.'); i.value = ''; m('');
    let r; try { r = await Netz.ruf('runde_chat', { p_kennung: await Profil.kennung(ich.code), p_code: d.id, p_text: t }); } catch (e) { r = 'netz'; }
    if (r !== 'ok') { if (i.isConnected && !i.value) i.value = t; return m(r === 'viele' ? 'Nicht so schnell. Warte kurz.' : NICHT()); } takt(d);
  }
  async function bereitSetzen() {
    const d = sicht.o, m = d.sp[mich(d)], neu = !m.bereit; m.bereit = neu; lobbyZeichne();
    try { await Netz.ruf('runde_bereit', { p_kennung: await Profil.kennung(ich.code), p_code: d.id, p_ja: neu }); } catch (e) { m.bereit = !neu; const f = app.querySelector('.fehler'); if (f) f.textContent = NICHT(); if (sicht && sicht.typ === 'lobby') lobbyZeichne(); } takt(d);
  }

  /* ---------- Verbindung zu einer Runde ----------
     Eigene Würfe gelten sofort im Gerät und werden gesendet; die der anderen kommen per Abfrage. */
  const evListe = o => o.ev.map(e => e.w + ':' + R.kurz(e)), vorne = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
  const liveOffen = o => { const l = evListe(o); return l.length !== o.sv.length || vorne(l, o.sv) !== l.length; };
  let liveUhr = 0, liveLaeuft = false;
  function takt(o, in_ = 0) { clearTimeout(liveUhr); if (!o.lokal) liveUhr = setTimeout(() => schritt(o), in_); }
  async function schritt(o) {
    if (!sicht || sicht.o !== o) return; if (liveLaeuft) return takt(o, 300);
    liveLaeuft = true; const vorher = o.sp.map(x => x.id); let dann = document.hidden ? 8000 : sicht.typ === 'spiel' && !o.live ? 5000 : 1500, ok = true, gibts;
    try { if (!o.da) await abgleich(); gibts = o.da ? await austausch(o) : true; } catch (e) { ok = false; dann = 3000; }
    liveLaeuft = false; const S = sicht; if (!S || S.o !== o) return; S.netz = ok; if (gibts === false) return vorbei(o);
    if (S.typ === 'lobby') { if (o.live && o.gestartet && !beendet(o)) return lobby(o); lobbyZeichne(); }
    else if (S.typ === 'spiel' && o.live) { liveZeile(); if (!S.st.ende && S.st.p !== mich(o)) pult(true); }
    else if (S.typ === 'spiel' && ok) {
      const neu = o.sp.filter(x => x.id !== o.ichId && !vorher.includes(x.id)).map(x => x.name);
      if (neu.length && vorher.length) { const t = `${aufzaehlen(neu)} ${neu.length === 1 ? 'ist' : 'sind'} dabei`; if (!o.ev.length) return lobby(o, t + '!'); S.meldung = t; zeichne(); }
    }
    takt(o, ok && o.live && o.gestartet && liveOffen(o) ? 0 : dann);
  }
  /* Eigenes senden, sonst nach Neuem fragen. false = die Runde gibt es nicht mehr */
  async function austausch(o) {
    const basis = { p_kennung: await Profil.kennung(ich.code), p_code: o.id }, chatNr = o.chat.length ? o.chat[o.chat.length - 1].id : 0; let s = null;
    if (o.live && o.gestartet) {
      const l = evListe(o), n = vorne(l, o.sv);
      if (l.length !== n || o.sv.length !== n) { s = await Netz.ruf('runde_senden', { ...basis, p_version: o.v, p_behalten: n, p_neu: l.slice(n) }); if (s && s.ok) { o.sv = l; o.v = s.version; merke(o); return true; } if (!s) return false; }
    } else if (!o.live && sicht && sicht.o === o && sicht.typ === 'spiel') { const leg = sicht.st.legs.length; if (o.ev.length && o.gemeldet !== leg) { await Netz.ruf('runde_melden', { ...basis, p_leg: leg }); o.gemeldet = leg; } }
    if (!s) s = await Netz.ruf('runde_stand', { ...basis, p_version: o.v, p_chat: chatNr });
    if (duelle[o.id] !== o) return true; if (!s) return false;
    rundeKopf(o, s); for (const c of s.chat || []) if (!o.chat.some(x => x.id === c.id)) o.chat.push({ id: c.id, von: c.von, text: String(c.text).slice(0, 200) }); if (o.chat.length > 200) o.chat.splice(0, o.chat.length - 200);
    if (s.ev) await liveNeues(o, s); merke(o);
    if (!o.live && o.hoch && o.sp.some(x => x.fertig && !x.ev && x.id !== o.ichId)) abgleich();
    return true;
  }
  /* Serverliste lesen und prüfen; liefert die Eingaben oder null */
  function liveLesen(o, l) {
    try {
      const st = R.neu({ punkte: o.punkte, bo: o.bo, spieler: o.anzahl }), ev = l.map(t => { const w = +t.split(':')[0], e = R.lang(t.slice(t.indexOf(':') + 1)); return 'raus' in e ? { raus: w, w } : { ...e, w }; });
      for (const e of ev) { if (st.ende && 'raus' in e) continue; if (!('raus' in e) && st.p !== e.w || !R.wende(st, e)) return null; } return ev;
    } catch (e) { return null; }
  }
  /* Der Server hat einen anderen Stand: Eigenes, das dort noch fehlt, wird angehängt und gesendet, wenn es noch passt. Sonst gilt der Server */
  async function liveNeues(o, s) {
    const l = evListe(o), alt = o.sv, meins = vorne(l, alt) === alt.length ? l.slice(alt.length) : []; o.v = s.version; o.sv = s.ev; if (!o.anzahl) return;
    const ziel = meins.length && vorne(alt, s.ev) === alt.length && vorne(l, s.ev) < s.ev.length && liveLesen(o, [...s.ev, ...meins]) ? [...s.ev, ...meins] : meins.length && vorne(l, s.ev) === s.ev.length && s.ev.length >= alt.length ? l : s.ev;
    const n = vorne(l, ziel), ev = liveLesen(o, ziel), auf = () => sicht && sicht.o === o && sicht.typ === 'spiel'; if (!ev) { if (auf()) sicht.meldung = 'Der Stand ist nicht lesbar'; return zeigeLive(o); }
    if (n < l.length) { o.ev.splice(0, o.ev.length, ...ev); if (auf()) { const x = ev[n]; sicht.meldung = x && 'raus' in x ? `${o.sp[x.raus].name} ist ausgestiegen` : 'Ein Wurf wurde korrigiert'; sicht.frage = 0; sicht.tipp = ''; } return zeigeLive(o); }
    for (let i = n; i < ev.length; i++) { o.ev.push(ev[i]); if (auf() && !document.hidden) { if ('raus' in ev[i]) sicht.meldung = `${o.sp[ev[i].raus].name} ist ausgestiegen`; zeigeLive(o, true); if (i < ev.length - 1) await new Promise(r => setTimeout(r, 450)); } }
    zeigeLive(o);
  }
  function zeigeLive(o, neu) { if (!sicht || sicht.o !== o || sicht.typ !== 'spiel') return; const m = sicht.meldung, st = liveStand(o); if (!st) return; sicht.st = st; zeichne(neu); if (neu && m) sicht.meldung = ''; }
  function liveZeile() {
    const S = sicht, o = S.o, e = document.getElementById('livezeile'); if (!e) return; const weg = andere(o).filter(x => !x.raus && x.da > 15).map(x => x.name);
    e.textContent = S.netz === false ? (Netz.weg() ? 'Kein Netz' : 'Server antwortet nicht') + ', wird nachgesendet' : weg.length ? `Gerade nicht da: ${weg.join(', ')}` : 'Alle sind dabei';
  }
  function vorbei(o) {
    if (beendet(o)) { o.lokal = true; merke(o); return; } delete duelle[o.id]; Speicher.loeschen('runde', o.id);
    halt(); app.innerHTML = `<div class="blatt">${kopf('Duell beendet')}<p>Dieses Duell gibt es nicht mehr.</p><button class="rot" data-a="start">Zum Start</button></div>`;
  }

  /* ---------- Profil ---------- */
  let pf = null;
  function profil(grund, danach) {
    halt(); pf = { danach, name: ich.name, bild: ich.bild ? { ...ich.bild } : Profil.zufall(Math.random()), avatar: null, zeigen: !!(typeof grund === 'object' && grund.neu), frage: '', grund: typeof grund === 'string' ? grund : '' }; profilZeichne(); window.scrollTo(0, 0);
  }
  function profilZeichne() {
    const n = document.getElementById('name'); if (n && app.querySelector('.profil')) pf.name = n.value; const c = ich.code, y = window.scrollY;
    app.innerHTML = `<div class="blatt profil">${kopf(c ? 'Dein Profil' : 'Profil anlegen')}${pf.grund ? `<p>${esc(pf.grund)}</p>` : ''}
      <div class="gesicht">${Profil.kopf(pf.bild, pf.name, 'gross')}</div><label for="name">Spielname<input type="text" id="name" maxlength="16" autocomplete="nickname" value="${esc(pf.name)}"></label>
      <div class="merkmale">${Object.entries(Profil.MERKMALE).map(([k, [t]]) => `<div><button data-a="merkmal" data-k="${k}" data-z="-1" aria-label="${t} zurück">‹</button><span>${t}</span><button data-a="merkmal" data-k="${k}" data-z="1" aria-label="${t} weiter">›</button></div>`).join('')}</div><button data-a="zufallsavatar">Zufällig</button>
      <p class="fehler" role="alert"></p><button class="rot" data-a="profilsichern">${c ? 'Speichern' : 'Profil anlegen'}</button><p class="leise">Name und Avatar sehen nur deine Mitspieler und wer einen Code von euch hat. Ein Spitzname reicht.</p>
      ${c ? `<section class="duell"><h2>Dein Spielercode</h2><p>Damit öffnest du dein Profil auf jedem Gerät. Schreib ihn auf und gib ihn niemandem. Ohne ihn kommst du nach dem Leeren des Browsers nicht mehr an dein Profil.</p><div class="code zahl">${pf.zeigen ? c : c.replace(/-.*/, '-••••-••••-••••')}</div>
        <div class="zeile"><button data-a="codezeigen">${pf.zeigen ? 'Verdecken' : 'Code zeigen'}</button><button data-a="codekopieren">Kopieren</button></div>${ich.fort ? '<p>Dieses Profil gibt es auf dem Server nicht mehr.</p><button class="sisal" data-a="profilneu">Unter demselben Code neu anlegen</button>' : ''}</section>
        <div class="zeile"><button data-a="abmelden">${pf.frage === 'ab' ? 'Wirklich abmelden?' : 'Auf diesem Gerät abmelden'}</button><button data-a="profilweg">${pf.frage === 'weg' ? 'Endgültig löschen?' : 'Profil löschen'}</button></div>${pf.frage ? `<p>${pf.frage === 'weg' ? 'Profil, Werte, Würfe und Nachrichten werden gelöscht, auch bei deinen Mitspielern.' : (ich.neu || ungesendet() ? 'Achtung: Es ist noch nicht alles gesendet und ginge verloren. ' : '') + 'Mit deinem Spielercode kommst du wieder hinein. Offene Spiele auf diesem Gerät werden gelöscht.'}</p>` : ''}`
      : `<section class="duell"><h2>Schon ein Profil?</h2><label for="spielercode">Spielercode<input type="text" id="spielercode" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="DART-7K3M-Q9TX-4HDP"></label><p id="codefehler" class="fehler" role="alert"></p><button class="sisal" data-a="profiloeffnen">${pf.frage === 'auf' ? 'Ja, Profil öffnen' : 'Profil öffnen'}</button></section>`}
      ${Netz.online ? '' : '<p class="leise">Demo: Das Profil liegt nur in diesem Browser. Mehrere Geräte gehen auf lehrkram.de.</p>'}</div>`; window.scrollTo(0, y);
  }
  const ungesendet = () => Object.values(duelle).some(d => !d.lokal && (d.live ? d.gestartet && liveOffen(d) : d.ab && !d.hoch)) || Object.values(spiele).some(o => o.gast && o.gast.ab && !o.gast.hoch);
  async function leeren() {
    for (const [art, l] of [['runde', duelle], ['computer', spiele], ['trainingswerte', werte]]) for (const id of Object.keys(l)) { delete l[id]; await Speicher.loeschen(art, id); }
    for (const id of Object.keys(bilanz)) delete bilanz[id]; await Speicher.loeschen('geraet', 'bilanz'); offenesTraining = null; await Speicher.loeschen('training', 'offen'); tag = Tag.leer(); await Speicher.loeschen('geraet', 'tag');
    for (const k of ['code', 'codeZeit', 'neu', 'profilNeu', 'fort', 'bild']) delete ich[k]; ich.name = ''; geholt = false; netzText = ''; clearTimeout(warteUhr);
  }
  async function profilSichern() {
    const n = document.getElementById('name').value.trim().replace(/\s+/g, ' '); if (!n) return fehler('Bitte gib einen Spielnamen ein.');
    ich.name = n; ich.bild = Profil.sauber(pf.bild, n); ich.profilNeu = true; const neu = !ich.code; if (neu) { ich.code = Profil.codeNeu(); ich.codeZeit = 0; }
    geaendert(); clearTimeout(warteUhr); abgleich(); if (!neu) return einladung ? vorschau(einladung) : start(); const danach = pf.danach;
    profil({ neu: true }, danach); pf.grund = 'Dein Profil ist angelegt. Schreib dir jetzt den Spielercode auf.'; profilZeichne(); app.querySelector('section.duell').scrollIntoView({ block: 'center' });
    if (einladung || danach) app.querySelector('section.duell').insertAdjacentHTML('beforeend', '<button class="rot" data-a="profilfertig">Weiter zum Duell</button>');
  }
  async function profilOeffnen(b) {
    const e = document.getElementById('codefehler'), i = document.getElementById('spielercode'), c = Profil.codeLies(i.value), t = i.value; if (!c) { e.textContent = 'Der Code ist nicht vollständig. Er sieht so aus: DART-7K3M-Q9TX-4HDP'; return; }
    const daten = Object.keys(bilanz).length || Object.keys(tag.tage).length || Object.keys(werte).length || Object.values(duelle).some(d => !d.beispiel) || Object.keys(spiele).length;
    if (daten && pf.frage !== 'auf') { pf.frage = 'auf'; profilZeichne(); document.getElementById('spielercode').value = t; document.getElementById('codefehler').textContent = 'Spiele und Werte, die ohne Profil auf diesem Gerät liegen, werden dabei gelöscht.'; return; }
    b.disabled = true; let s; try { s = await Netz.ruf('profil_holen', { p_kennung: await Profil.kennung(c) }); } catch (x) { e.textContent = 'Der Server ist gerade nicht erreichbar.'; b.disabled = false; return; }
    if (!s) { e.textContent = 'Zu diesem Code gibt es kein Profil.'; b.disabled = false; return; }
    await leeren(); ich.code = c; uebernimm(s, true); geholt = true; if (einladung) vorschau(einladung); else start(); abgleich();
  }

  /* ---------- Spiel ---------- */
  function halt() { Gast.aus(); document.querySelectorAll('.knall').forEach(e => e.remove()); clearTimeout(uhr); clearTimeout(liveUhr); sicht = null; ort = ''; }
  function spielAuf(o) {
    halt(); const allein = o.art === 'training' || o.art === 'runde' && !o.live, ev = o.ev, live = o.art === 'runde' && o.live;
    const cfg = o.art === 'training' ? Training.MODI[o.modus].zaehler : { punkte: o.punkte, bo: o.bo, spieler: allein ? 1 : live ? o.anzahl : 2 };
    sicht = { live, namen: allein ? null : live ? o.sp.map((_, i) => spielerVon(o, i).name) : [o.name, o.gegner], bilder: live ? o.sp.map((_, i) => spielerVon(o, i).bild) : null, ichp: live ? mich(o) : 0, typ: 'spiel', o, allein, ev, cfg, st: R.spiele(cfg, ev), m: 1, tipp: '', frage: 0, meldung: '' };
    if (!sicht.st) { ev.length = 0; sicht.st = R.neu(cfg); }
    app.innerHTML = `<div class="spiel ${allein ? 'allein' : ''}"><div class="oben"><button class="still" data-a="start">‹ Start</button><span class="leise"><span id="legzeile"></span>${live ? '<br><span id="livezeile">Verbinde …</span>' : ''}</span></div>
      <div class="tafel" id="tafel"></div><div class="wurf" id="wurf"></div><div class="hinweis" id="hinweis" aria-live="polite"></div><div class="eingabe"><div class="brett">${Scheibe.svg()}</div><div class="pult"></div></div></div>`;
    zeichne(); computer(); if (o.art === 'runde') takt(o);
  }
  const seite = (p, name, rest, legs, dran, extra, bild, raus) => `<div class="seite p${p} ${dran ? 'dran' : ''} ${raus ? 'raus' : ''}"><div class="wer"><span>${bild === undefined ? '' : Profil.kopf(bild, name, 'klein')}${esc(name)}</span><span>${legs}</span></div><div class="rest">${rest}</div><div class="leise">${extra}</div></div>`;
  const felder = (d, summe) => [0, 1, 2].map(i => `<span class="${d && d[i] ? '' : 'leer'}">${d && d[i] ? R.name(d[i]) : '·'}</span>`).join('') + `<span>${summe}</span>`;
  const avgVon = (legs, p) => { const l = []; legs.forEach(L => L.v[p].forEach((a, k) => l.push({ a, k }))); return 'Ø ' + komma(R.statistik(l).avg); };
  const saat = (leg, k, i) => leg * 1000 + k * 3 + i;

  function zeichne(neu) {
    const S = sicht, st = S.st, o = S.o, leg = st.legs.length - 1, wurzel = app.querySelector('.spiel'), N = S.namen, bot = !S.allein && !o.mensch && !st.ende && st.p !== S.ichp, dran = o.mensch ? `${N[st.p]} ist dran` : 'Du bist dran', vieleSp = N && N.length > 2;
    const offen = st.d.reduce((x, d) => x + R.wert(d), 0), rest = p => st.rest[p] - (p === st.p ? offen : 0);
    wurzel.className = `spiel ${S.allein ? 'allein' : ''} m-${ich.eingabe} ${bot ? 'nurbrett' : ''}`;
    document.getElementById('legzeile').textContent = o.art === 'training' ? Training.MODI[o.modus].name : S.allein ? `${andere(o).length ? 'Mit ' + aufzaehlen(andere(o).map(x => x.name)) : 'Laggy'}, Leg ${leg + 1} von ${o.bo}` : `Leg ${leg + 1}, Best of ${o.bo}`;
    const darts = p => st.legs[leg].v[p].reduce((x, a) => x + a.n, 0) + (st.p === p ? st.d.length : 0);
    document.getElementById('tafel').className = 'tafel' + (vieleSp ? ' viele n' + N.length : ''); document.getElementById('tafel').innerHTML = S.allein
      ? seite(0, o.modus === 'scoring' ? 'Punkte' : o.modus ? 'Rest' : ich.name || 'Du', S.cfg.aufnahmen ? S.cfg.punkte - rest(0) : rest(0), '', false, `${avgVon(st.legs, 0)}<br>Aufnahme ${st.legs[leg].v[0].length + (st.ende ? 0 : 1)}${S.cfg.aufnahmen ? ' von ' + S.cfg.aufnahmen : ''}<br>${darts(0)} Darts im Leg`)
      : N.map((n, p) => seite(p, n, st.raus[p] ? '–' : rest(p), vieleSp ? st.stand[p] : `Legs ${st.stand[p]}`, !st.ende && st.p === p, vieleSp ? avgVon(st.legs, p) : `${avgVon(st.legs, p)}, ${darts(p)} Darts`, S.bilder && !vieleSp ? S.bilder[p] || null : undefined, st.raus[p])).join('');
    /* laufende Aufnahme oder, solange nichts geworfen ist, die letzte */
    const L = st.letzte, zeig = st.d.length ? { d: st.d, p: st.p, leg, k: st.legs[leg].v[st.p].length, t: offen } : L ? { d: L.a.d, p: L.p, leg: L.leg, k: st.legs[L.leg].v[L.p].length - 1, t: L.a.b ? 'Über' : L.a.p } : { d: null, t: 0, p: 0, leg: 0, k: 0 };
    document.getElementById('wurf').innerHTML = felder(zeig.d, zeig.t);
    Scheibe.pfeile(app.querySelector('.brett svg'), (zeig.d || []).map((d, i) => ({ d, p: zeig.p, saat: saat(zeig.leg, zeig.k, i) })), neu);
    const w = !st.ende && R.weg(rest(st.p), 3 - st.d.length), h = document.getElementById('hinweis');
    h.textContent = S.meldung || (st.ende ? '' : S.live && L && L.a.c && !st.d.length && !st.legs[leg].v[st.p].length ? `Leg für ${N[L.p]}! ${st.p === S.ichp ? 'Du bist dran' : N[st.p] + ' wirft'}` : bot ? `${N[st.p]} wirft` : w ? (o.mensch ? N[st.p] + ': ' : 'Checkout: ') + w.map(R.name).join(', ') : L && L.a.c && !st.d.length && !st.legs[leg].v[st.p].length ? `Leg beendet. ${dran}` : !st.d.length && L && L.a.b ? (o.mensch ? `Überworfen. ${dran}` : 'Überworfen') : dran);
    pult(bot);
  }
  const meinLetzter = o => { const e = o.ev[o.ev.length - 1]; return !!e && e.w === mich(o) && !('raus' in e); };
  function pult(bot) {
    const S = sicht, st = S.st, e = app.querySelector('.pult'), modus = ich.eingabe, zu = st.d.length > 0;
    const kn = (a, t, c = '', x = '') => `<button data-a="${a}" class="${c}" ${x}>${t}</button>`;
    if (st.ende) {
      app.querySelector('.spiel').classList.add('m-tasten'); app.querySelector('.spiel').classList.remove('m-scheibe', 'nurbrett');
      const t = S.o.modus ? 'Fertig' : S.allein ? 'Alle Legs gespielt' : S.o.mensch || S.live ? esc(S.namen[st.uebrig ?? st.stand.indexOf(Math.max(...st.stand))]) + ' gewinnt!' : st.stand[0] > st.stand[1] ? 'Gewonnen!' : 'Verloren';
      e.innerHTML = `<div class="fertig"><h2>${t}</h2><p>${S.o.modus ? 'Stimmt alles?' : S.allein ? 'Nach dem Abgeben kannst du nichts mehr ändern.' : st.uebrig !== null ? 'Alle anderen sind ausgestiegen.' : `${st.stand.join(' : ')} Legs`}</p>${kn('abgeben', S.allein && !S.o.modus ? 'Spiel abgeben' : 'Zum Ergebnis', 'rot')}${S.live && !meinLetzter(S.o) ? '' : kn('zurueck', 'Letzten Wurf ändern')}</div>`; return;
    }
    if (S.live && bot) { const x = S.o.sp[st.p], t = (meinLetzter(S.o) ? kn('zurueck', 'Meinen letzten Wurf ändern') : '') + (x.da > 60 ? kn('ohne', `Ohne ${esc(x.name)} weiterspielen`, '', `data-p="${st.p}"`) : ''); e.innerHTML = t ? `<div class="zeile">${t}</div>` : ''; return; }
    const tabs = wahl('eingabe', [['tasten', 'Tasten'], ['scheibe', 'Scheibe'], ['summe', 'Summe']], modus);
    const lang = S.allein && st.legs[st.legs.length - 1].v[0].length >= 25 ? kn('aufgeben', 'Leg aufgeben', 'b3') : '';
    const back = kn('zurueck', 'Zurück', 'b2', S.ev.length ? '' : 'disabled');
    if (modus === 'summe') {
      if (S.frage) { const n = R.minDarts(S.frage); e.innerHTML = `<div class="fertig"><h2>${S.frage} gecheckt!</h2><p>Mit wie vielen Darts?</p><div class="zeile">${[1, 2, 3].filter(i => i >= n).map(i => kn('check', i, 'sisal', `data-n="${i}"`)).join('')}</div>${kn('nein', 'Abbrechen')}</div>`; return; }
      e.innerHTML = tabs + `<div class="summe">${S.tipp || '–'}</div><div class="tasten s">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(z => kn('ziffer', z, '', `data-z="${z}" ${zu ? 'disabled' : ''}`)).join('')}${kn('loesch', 'Löschen')}${kn('ziffer', 0, '', `data-z="0" ${zu ? 'disabled' : ''}`)}${kn('summe', 'OK', 'rot', zu ? 'disabled' : '')}${kn('ueber', 'Überworfen', 'b2', zu ? 'disabled' : '')}${kn('zurueck', 'Zurück', '', S.ev.length ? '' : 'disabled')}${lang}</div>`; return;
    }
    if (modus === 'scheibe') { e.innerHTML = tabs + `<div class="zeile">${kn('daneben', 'Daneben')}${kn('zurueck', 'Zurück', '', S.ev.length ? '' : 'disabled')}${lang}</div>`; return; }
    e.innerHTML = tabs + zahlenfeld(S.m, back + lang);
  }
  function zahlenfeld(m, rest) {
    const kn = (a, t, c = '', x = '') => `<button data-a="${a}" class="${c}" ${x}>${t}</button>`;
    return `<div class="tasten">${Array.from({ length: 20 }, (_, i) => kn('zahl', i + 1, 'sisal', `data-s="${i + 1}"`)).join('')}${kn('mal', 'Doppel', 'm2 b2', `data-m="2" aria-pressed="${m === 2}"`)}${kn('mal', 'Triple', 'm3 b2', `data-m="3" aria-pressed="${m === 3}"`)}${kn('zahl', m === 2 ? 'Bull' : '25', 'sisal', `data-s="25" ${m === 3 ? 'disabled' : ''}`)}${kn('daneben', 'Daneben', 'b3')}${rest}</div>`;
  }
  function sichern() { const S = sicht; S.o.zeit = heute(); if (S.o.art === 'training') offenesTraining = S.o.ev.length ? S.o : null; merke(S.o); }
  function gib(e) {
    const S = sicht; if (!S || S.typ !== 'spiel' || !R.wende(S.st, e)) return false;
    if (S.live) { e = { ...e, w: S.ichp }; takt(S.o); } S.ev.push(e); S.m = 1; S.tipp = ''; S.frage = 0; S.meldung = ''; sichern(); zeichne(!('summe' in e) && !e.auf); return true;
  }
  const dart = e => { if (sicht.typ === 'tag') return tagDart(e); if (sicht.live ? sicht.st.p !== sicht.ichp : !sicht.allein && !sicht.o.mensch && sicht.st.p === 1) return; if (gib(e)) computer(); };
  function computer() {
    const S = sicht; clearTimeout(uhr); if (!S || S.allein || S.o.mensch || S.live || S.st.ende || S.st.p !== 1) return;
    uhr = setTimeout(() => { if (sicht !== S) return; gib({ ...R.wurf(S.st, R.streuung(S.o.avg), Math.random), c: 1 }); computer(); }, S.st.d.length ? 750 : 1100);
  }
  function zurueck() {
    if (sicht.typ === 'tag') return tagZurueck();
    const S = sicht; clearTimeout(uhr); if (S.live) { if (!meinLetzter(S.o)) return; takt(S.o); }
    while (S.ev.length && S.ev[S.ev.length - 1].c) S.ev.pop(); S.ev.pop();
    S.st = R.spiele(S.cfg, S.ev); S.m = 1; S.tipp = ''; S.frage = 0; S.meldung = ''; sichern(); zeichne(); computer();
  }
  function summeOk() {
    const S = sicht, p = S.tipp === '' ? NaN : +S.tipp, r = S.st.rest[S.st.p] - p;
    const nein = t => { S.meldung = t; S.tipp = ''; zeichne(); };
    if (!R.summeOk(p)) return nein(Number.isNaN(p) ? 'Punkte der drei Darts eintippen' : 'Diese Summe gibt es mit drei Darts nicht');
    if (r < 0 || r === 1) return nein('Zu viel: „Überworfen“ tippen');
    if (r === 0) { if (!R.minDarts(p)) return nein('Das geht nicht mit einem Doppel aus'); S.frage = p; return pult(); }
    dart({ summe: p });
  }

  /* ---------- Re-Live ---------- */
  function relive(o, kurz) {
    const e = ergebnis(o); if (!e.folge.length) return ergebnisAuf(o); halt(); sicht = { typ: 'relive', o, e, kurz: !!kurz, tempo: 1, lauf: true, i: 0 };
    const S = sicht;
    app.innerHTML = `<div class="spiel m-scheibe"><div class="oben"><button class="still" data-a="start">‹ Start</button><span class="leise" id="legzeile"></span></div><div class="tafel" id="tafel"></div><div class="wurf" id="wurf"></div><div class="banner" id="banner" aria-live="polite"></div>
      <div class="eingabe"><div class="brett">${Scheibe.svg()}</div><div class="pult regler"><input type="range" id="lauf" min="0" value="0" aria-label="Stelle im Spiel"><div class="zeile" id="steuer"></div><div class="wahl" id="art"></div><button data-a="ergebnis" data-id="${esc(o.id)}">Zum Ergebnis</button></div></div></div>`;
    bilder(); zeigBild(true); weiter();
  }
  /* Einzelbilder: je Dart eins; die Kurzfassung zeigt nur Checks, 100er und die beste Aufnahme je Leg und Spieler */
  function bilder() {
    const S = sicht, best = {};
    S.e.folge.forEach((f, n) => { const k = f.leg + '/' + f.p; if (!(k in best) || S.e.folge[best[k]].a.p < f.a.p) best[k] = n; });
    S.b = []; S.e.folge.forEach((f, n) => { if (S.kurz && !f.a.c && !f.legEnde && f.legEnde !== 0 && f.a.p < 100 && best[f.leg + '/' + f.p] !== n) return; const z = f.a.d ? f.a.d.length : 1; for (let j = 1; j <= z; j++) S.b.push({ n, j, voll: j === z }); });
    const l = document.getElementById('lauf'); l.max = S.b.length - 1;
  }
  function zeigBild(neu) {
    const S = sicht, b = S.b[S.i], f = S.e.folge[b.n], d = f.a.d ? f.a.d.slice(0, b.j) : null, teil = d ? d.reduce((x, y) => x + R.wert(y), 0) : f.a.p;
    const rest = b.voll ? f.rest : f.vor.map((r, p) => p === f.p ? r - teil : r), stand = b.voll && f.nachher || f.stand;
    document.getElementById('legzeile').textContent = `Leg ${f.leg + 1}, Best of ${S.o.bo}, Aufnahme ${f.k + 1}`;
    const N = S.e.namen, vieleSp = N.length > 2, bis = N.map(() => []), T = document.getElementById('tafel'); T.className = 'tafel' + (vieleSp ? ' viele n' + N.length : ''); S.e.folge.slice(0, b.n + (b.voll ? 1 : 0)).forEach(x => bis[x.p].push(x));
    T.innerHTML = N.map((n, p) => seite(p, n, rest[p], vieleSp ? stand[p] : `Legs ${stand[p]}`, p === f.p, 'Ø ' + komma(R.statistik(bis[p]).avg), vieleSp ? undefined : S.e.bilder[p] || null)).join('');
    document.getElementById('wurf').innerHTML = felder(d, b.voll && f.a.b ? 'Über' : teil);
    Scheibe.pfeile(app.querySelector('.brett svg'), (d || []).map((x, i) => ({ d: x, p: f.p, saat: saat(f.leg, f.k, i) + f.p * 500 })), neu);
    const t = !b.voll ? '' : f.nachher ? `Leg für ${S.e.namen[f.legEnde]}${f.a.c ? `, ${f.a.p} Finish` : ''}` : f.a.p === 180 ? '180!' : f.a.p >= 100 ? `${f.a.p} Punkte` : f.a.b ? 'Überworfen' : '';
    const ba = document.getElementById('banner'); ba.textContent = t; ba.classList.toggle('leer', !t);
    document.getElementById('lauf').value = S.i; steuer();
  }
  function steuer() {
    const S = sicht, ende = S.i >= S.b.length - 1, k = (a, t, c = '') => `<button data-a="${a}" class="${c}">${t}</button>`;
    document.getElementById('steuer').innerHTML = k('vorher', 'Zurück') + k('pause', ende ? 'Nochmal' : S.lauf ? 'Pause' : 'Weiter', 'sisal') + k('nachher', 'Vor') + k('tempo', `Tempo ${S.tempo}×`);
    document.getElementById('art').innerHTML = [[0, 'Komplett'], [1, 'Kurzfassung']].map(([w, t]) => `<button data-a="art" data-w="${w}" aria-pressed="${S.kurz === !!w}">${t}</button>`).join('');
  }
  function weiter() {
    const S = sicht; clearTimeout(uhr); if (!S || S.typ !== 'relive' || !S.lauf) return;
    const b = S.b[S.i], f = S.e.folge[b.n]; if (S.i >= S.b.length - 1) { S.lauf = false; S.o.gesehen = S.e.namen.length; merke(S.o); return steuer(); }
    uhr = setTimeout(() => { if (sicht !== S) return; S.i++; zeigBild(true); weiter(); }, (b.voll ? f.nachher ? 2800 : f.a.p >= 100 ? 1900 : 1300 : 700) / S.tempo);
  }
  function springe(z) { const S = sicht; let i = S.i; do i += z; while (i > 0 && i < S.b.length - 1 && !S.b[i].voll); S.i = Math.max(0, Math.min(S.b.length - 1, i)); zeigBild(); weiter(); }

  /* ---------- Ergebnis ---------- */
  function ergebnisAuf(o) {
    halt(); const e = ergebnis(o), s = e.namen.map((_, p) => R.statistik(e.folge.filter(f => f.p === p))), n = e.namen.length;
    o.gesehen = n; o.zu = true; if (o.gast && !o.gast.ab) { o.gast.ab = true; clearTimeout(warteUhr); warteUhr = setTimeout(abgleich, 0); } merke(o); if (buche(o)) geaendert();
    const q = x => x.dv ? x.dt / x.dv * 100 : NaN, z = [['Average', 'avg', 1], ['Erste 9 Darts', 'erste9', 1], ['Doppelquote', q, 0, ' %'], ['Höchstes Finish', 'check', 0], ['Beste Aufnahme', 'best', 0], ['180er', 'h180', 0], ['140 bis 179', 'h140', 0], ['100 bis 139', 'h100', 0]];
    const wert = (x, f) => typeof f === 'function' ? f(x) : x[f], txt = (x, n, t = '') => Number.isNaN(x) ? '–' : komma(x, n) + t;
    app.innerHTML = `<div class="sieg">${Profil.kopf(e.bilder[e.sieger], e.namen[e.sieger], 'gross')}<h1>${esc(e.namen[e.sieger])} gewinnt</h1>${n === 2 ? `<div class="stand">${e.stand[0]} : ${e.stand[1]}</div>` : `<p><strong>${e.stand[e.sieger]} von ${e.legs.length} Legs</strong></p>`}${e.uebrig ? '<p>Alle anderen sind ausgestiegen.</p>' : ''}</div><div class="blatt">
      ${n > 2 ? `<ol class="rang">${e.rang.map((p, i) => `<li><b class="zahl">${i + 1}</b>${Profil.kopf(e.bilder[p], e.namen[p])}<div><strong>${esc(e.namen[p])}</strong><p class="leise">${e.stand[p]} ${e.stand[p] === 1 ? 'Leg' : 'Legs'}, Ø ${komma(s[p].avg)}, Doppel ${txt(q(s[p]), 0, ' %')}<br>Finish ${s[p].check || '–'}, beste Aufnahme ${s[p].best}, 180er ${s[p].h180}</p></div></li>`).join('')}</ol>` : `<div class="vergleich"><div><strong>${esc(e.namen[0])}</strong><span></span><strong style="text-align:right">${esc(e.namen[1])}</strong></div>${z.map(([t, f, n, u]) => { const [a, b] = s.map(x => wert(x, f)); return `<div><b class="${a > b ? 'plus' : ''}">${txt(a, n, u)}</b><span class="leise">${t}</span><b class="${b > a ? 'plus' : ''}">${txt(b, n, u)}</b></div>`; }).join('')}</div>`}
      <div class="legs"><h2>Legs</h2>${e.legs.map((l, i) => { const f = e.folge.filter(x => x.leg === i), g = f.filter(x => x.p === l.sieger), c = g[g.length - 1]; return `<div><span>Leg ${i + 1}: ${esc(e.namen[l.sieger])}</span><span>${g.reduce((x, y) => x + y.a.n, 0)} Darts${c && c.a.c ? `, ${c.a.p} aus` : ''}</span></div>`; }).join('')}</div>
      <p class="leise">Gezählt sind nur die Aufnahmen bis zur Entscheidung. Die Doppelquote braucht Eingaben pro Dart.</p>
      ${o.gast ? `<p class="lob" id="gaststand" data-id="${o.id}" role="status">${esc(gastText(o))}</p>` : ''}<div class="zeile"><button class="sisal" data-a="relive" data-id="${esc(o.id)}">Re-Live</button>${o.art === 'computer' && !o.fremd ? `<button data-a="revanche" data-id="${esc(o.id)}">Revanche</button>` : ''}${o.art === 'runde' && !o.lokal ? `<button data-a="lobby" data-id="${esc(o.id)}">Lobby und Chat</button>` : ''}<button data-a="start">Zum Start</button></div></div>`;
    window.scrollTo(0, 0);
  }

  /* ---------- Tageschallenge ---------- */
  let kal = 0; // gezeigter Monat, 0 = aktueller
  const heuteTag = () => Tag.text(new Date()), tagMerke = () => Speicher.speichern('geraet', 'tag', tag);
  const tausend = n => n.toLocaleString('de-DE'), viele = (n, a, b) => `${tausend(n)} ${n === 1 ? a : b}`;
  /* Pfeile seit Beginn, samt der heute schon geworfenen */
  const tagPfeile = () => tag.zaehler + (tag.heute && tag.heute.datum === heuteTag() && tag.tage[tag.heute.datum] === undefined ? Tag.pfeile(tag.heute) : 0);
  function tagKarte() {
    const l = Tag.lage(tag, heuteTag());
    return `<button class="ichkarte tagkarte" data-a="tag"><span class="datum zahl">${l === 'fertig' ? '✓' : new Date().getDate()}</span><span><strong>Tageschallenge</strong><span class="leise">${l === 'fertig' ? `Heute erledigt, ${tag.tage[heuteTag()]} von 3 geschafft` : l === 'retten' ? `Rette deine ${viele(tag.zaehler, 'Pfeil', 'Pfeile')}!` : 'Drei Aufgaben warten auf dich'}</span></span><span class="pfeilzahl zahl">${tausend(tagPfeile())}<small>Pfeile</small></span></button>`;
  }
  function kalender(heute) {
    const h = new Date(), m = new Date(h.getFullYear(), h.getMonth() + kal, 1), n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), leer = (m.getDay() + 6) % 7; let z = '';
    for (let i = 0; i < leer; i++) z += '<span></span>';
    for (let i = 1; i <= n; i++) {
      const d = Tag.text(new Date(m.getFullYear(), m.getMonth(), i)), s = tag.tage[d], r = tag.gerettet[d];
      z += `<span class="${s !== undefined ? 'erledigt' : r ? 'rettung' : ''} ${s === 3 ? 'voll' : ''} ${d === heute ? 'heute' : ''}" aria-label="${i}.${s !== undefined ? ` erledigt, ${s} von 3 geschafft` : r ? ' gerettet' : ''}"><i>${i}</i>${s !== undefined ? '<b>✓</b>' : r ? '<b>♥</b>' : ''}</span>`;
    }
    const frueh = Object.keys(tag.tage).sort()[0], mehr = frueh && frueh.slice(0, 7) < Tag.text(m).slice(0, 7);
    return `<section class="kalender"><div class="oben"><button data-a="monat" data-z="-1" aria-label="Voriger Monat" ${mehr ? '' : 'disabled'}>‹</button><h2>${m.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</h2><button data-a="monat" data-z="1" aria-label="Nächster Monat" ${kal < 0 ? '' : 'disabled'}>›</button></div>
      <div class="tage">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(t => `<em>${t}</em>`).join('')}${z}</div><p class="leise">✓ erledigt, gelb = alle drei geschafft, ♥ = gerettet</p></section>`;
  }
  const feldName = f => f.s === 25 ? 'das innere Bull' : `die ${['', '', 'Doppel', 'Triple'][f.m]}-${f.s}`;
  function tagSeite(still) {
    halt(); ort = 'tag'; if (still !== true) kal = 0; const heute = heuteTag(), l = Tag.lage(tag, heute), y = window.scrollY, marke = Tag.marke(tagPfeile()); let mitte;
    if (l === 'retten') {
      const f = Tag.fehlt(tag, heute), r = Tag.rettung(tag, heute);
      mitte = `<article class="duell"><h2>Rette deine ${viele(tag.zaehler, 'Pfeil', 'Pfeile')}</h2><p>Du hast ${f === 1 ? 'einen Tag' : f + ' Tage'} ausgelassen. Triff ${feldName(r.feld)}, dann läuft dein Zähler weiter. Du hast ${r.darts} Darts, ein Treffer reicht.</p><button class="rot" data-a="tagretten">${r.ev.length ? 'Weiter retten' : 'Retten'}</button><button data-a="tagneu">Ohne Rettung bei 0 beginnen</button></article>`;
    } else {
      const h = Tag.stelle(tag, heute), fertig = l === 'fertig'; tagMerke();
      mitte = `<article class="duell"><h2>${fertig ? `Heute ${tag.tage[heute]} von 3 geschafft` : 'Heute'}</h2><ol class="aufgaben">${h.aufgaben.map((a, i) => { const e = fertig && !h.ev[i].length ? '' : Tag.pruefe(a.a, h.ev[i]); return `<li class="${e === 'ok' ? 'ok' : e === 'nein' ? 'nein' : ''}"><b>${e === 'ok' ? '✓' : e === 'nein' ? '×' : i + 1}</b><div><strong>${a.stufe}: ${a.titel}</strong><p>${a.text}</p></div></li>`; }).join('')}</ol>
        ${fertig ? '<p>Morgen gibt es drei neue Aufgaben.</p>' : `<button class="rot" data-a="tagauf">${Tag.pfeile(h) ? 'Weiterwerfen' : 'Loslegen'}</button>`}</article>`;
    }
    app.innerHTML = `<div class="blatt">${kopf('Tageschallenge')}${typeof still === 'string' ? `<p class="lob">${still}</p>` : ''}
      <div class="zaehler"><b class="zahl">${tausend(tagPfeile())}</b><span>Challenge-Pfeile seit Beginn</span><p class="leise">${viele(tag.serie, 'Tag', 'Tage')} in Folge · Rekord ${tausend(Math.max(tag.rekord, tagPfeile()))} · Stufe ${Tag.stufe(tag)} von 10${marke ? `<br>Noch ${tausend(marke - tagPfeile())} bis zur ${tausend(marke)}` : ''}</p></div>
      ${mitte}${kalender(heute)}<p class="leise">Ein Tag zählt, sobald du alle drei Aufgaben geworfen hast, auch wenn nicht alles gelingt. Lässt du einen Tag aus, musst du deinen Zähler retten. Die Aufgaben passen sich deinem Können an.</p></div>`;
    window.scrollTo(0, still === true ? y : 0);
  }
  function tagAuf(retten) {
    halt(); const t = heuteTag(), h = retten ? null : Tag.stelle(tag, t); sicht = { typ: 'tag', retten, h, heute: t, m: 1 };
    app.innerHTML = `<div class="spiel allein"><div class="oben"><button class="still" data-a="tag">‹ Tageschallenge</button><span class="leise" id="legzeile"></span></div><div class="tafel" id="tafel"></div><div class="wurf" id="wurf"></div><div class="hinweis" id="hinweis" aria-live="polite"></div>
      <div class="eingabe"><div class="brett">${Scheibe.svg()}</div><div class="pult"></div></div></div>`;
    window.scrollTo(0, 0); tagZeichne();
  }
  /* aktueller Stand der laufenden Aufgabe oder Rettung */
  function tagLage() {
    const S = sicht; if (S.retten) { const r = Tag.rettung(tag, S.heute); return { r, d: r.ev, fertig: Tag.rettungStand(r) }; }
    const a = S.h.aufgaben[S.h.nr], d = S.h.ev[S.h.nr]; return { a, d, fertig: Tag.pruefe(a.a, d) };
  }
  const LOB = ['Sitzt!', 'Stark!', 'Genau so!', 'Sauber!'], TROST = ['Knapp vorbei', 'Diesmal nicht', 'Weiter geht’s'];
  function tagZeichne(neu) {
    const S = sicht, { a, r, d, fertig } = tagLage(), svg = app.querySelector('.brett svg'), kn = (x, t, c = '', y = '') => `<button data-a="${x}" class="${c}" ${y}>${t}</button>`;
    const modus = ich.eingabe === 'tasten' ? 'tasten' : 'scheibe', ab = r ? Math.max(0, Math.ceil(d.length / 3) - 1) * 3 : 0, zeig = d.slice(ab), t = Tag.summe(zeig);
    app.querySelector('.spiel').className = `spiel allein m-${fertig ? 'scheibe' : modus}`;
    document.getElementById('legzeile').textContent = viele(tagPfeile(), 'Pfeil', 'Pfeile');
    document.getElementById('tafel').innerHTML = `<div class="seite aufgabe"><div class="wer"><span>${r ? 'Rettung' : a.stufe}</span><span>${r ? `${d.length} von ${r.darts} Darts` : `Aufgabe ${S.h.nr + 1} von 3`}</span></div><h2>${r ? 'Alles oder nichts' : a.titel}</h2><p>${r ? `Triff ${feldName(r.feld)}. Ein Treffer reicht.` : a.text}</p></div>`;
    document.getElementById('wurf').innerHTML = felder(zeig, t);
    Scheibe.ziel(svg, fertig ? [] : r ? [r.feld] : Tag.leuchtet(a.a, d)); Scheibe.pfeile(svg, zeig.map((x, i) => ({ d: x, p: 0, saat: saat(r ? 9 : S.h.nr, 0, ab + i) })), neu);
    const rest = a && a.a.art === 'checkout' ? a.a.rest - t : 0, w = rest && !fertig ? R.weg(rest, 3 - d.length) : null;
    document.getElementById('hinweis').textContent = fertig ? '' : rest ? `Rest ${rest}${w ? ': ' + w.map(R.name).join(', ') : ''}` : `Noch ${viele((r ? r.darts : 3) - d.length, 'Dart', 'Darts')}`;
    const e = app.querySelector('.pult'), back = kn('zurueck', 'Zurück', modus === 'tasten' ? 'b2' : '', d.length ? '' : 'disabled');
    if (fertig) {
      const ok = fertig === 'ok', x = (d.length + S.heute.length + (S.h ? S.h.nr : 0) + t) % 3;
      e.innerHTML = `<div class="ergebnis ${ok ? 'ok' : ''}"><strong class="zahl">${r ? (ok ? 'Gerettet!' : 'Leider verloren') : ok ? LOB[x] : TROST[x]}</strong><div class="zeile">${kn('zurueck', 'Letzten Wurf ändern')}${kn('tagweiter', r ? 'Weiter' : S.h.nr < 2 ? 'Nächste Aufgabe' : 'Tag abschließen', 'rot')}</div></div>`; return;
    }
    e.innerHTML = wahl('eingabe', [['tasten', 'Tasten'], ['scheibe', 'Scheibe']], modus) + (modus === 'tasten' ? zahlenfeld(S.m, back) : `<div class="zeile">${kn('daneben', 'Daneben')}${back}</div>`);
  }
  function tagDart(e) { const l = tagLage(); if (l.fertig) return; l.d.push(e); sicht.m = 1; tagMerke(); tagZeichne(true); }
  function tagZurueck() { const l = tagLage(); if (!l.d.length) return; l.d.pop(); sicht.m = 1; tagMerke(); tagZeichne(); }
  function tagWeiter() {
    const S = sicht, l = tagLage(); if (!l.fertig) return;
    if (S.retten) { const n = tag.zaehler, ok = l.fertig === 'ok'; Tag.rettungEnde(tag, S.heute, ok, Date.now()); tagMerke(); geaendert(); return tagSeite(ok ? `Gerettet! Deine ${viele(n, 'Pfeil', 'Pfeile')} bleiben.` : 'Der Zähler beginnt wieder bei 0. Dein Rekord bleibt.'); }
    if (S.h.nr < 2) { S.h.nr++; S.m = 1; tagMerke(); return tagZeichne(); }
    const vor = tag.zaehler, p = Tag.pfeile(S.h), ok = Tag.abschluss(tag, Date.now()), m = Tag.geschafft(vor, tag.zaehler); tagMerke(); geaendert();
    tagSeite(`${['Geworfen ist geworfen!', 'Eine sitzt!', 'Zwei von drei, stark!', 'Alle drei geschafft!'][ok]} +${viele(p, 'Pfeil', 'Pfeile')}.${m ? ` Meilenstein erreicht: ${tausend(m)}!` : ''}`);
  }

  /* ---------- Training ---------- */
  const optVon = m => Training.MODI[m].opt ? (ich.tr || {})[m] || Object.keys(Training.MODI[m].opt)[0] : '';
  const wertId = (m, o) => m + (o ? '-' + o : '');
  function training() {
    halt(); const o = offenesTraining, oben = window.scrollY;
    app.innerHTML = `<div class="blatt">${kopf('Training')}
      ${o ? `<article class="duell"><h3>Offen: ${Training.MODI[o.modus].name}</h3><div class="zeile"><button class="sisal" data-a="trainingweiter">Weitermachen</button><button data-a="trainingweg">Verwerfen</button></div></article>` : ''}
      ${Object.entries(Training.MODI).map(([id, m]) => { const w = werte[wertId(id, optVon(id))]; return `<article class="duell"><div><h3>${m.name}</h3><p class="leise">${m.text}</p></div>
        ${m.opt ? wahl('opt-' + id, Object.entries(m.opt), optVon(id)) : ''}<p>${w ? `Bestwert: <strong>${w.best} ${m.einheit}</strong>` : 'Noch kein Bestwert'}</p><button class="sisal" data-a="trainieren" data-id="${id}">Starten</button></article>`; }).join('')}</div>`;
    window.scrollTo(0, oben);
  }
  function trainieren(modus, opt) {
    const o = { art: 'training', id: 'offen', modus, opt, ev: [], saat: Math.floor(Math.random() * 1e9), zeit: heute() };
    trainingAuf(o);
  }
  function trainingAuf(o) {
    if (Training.MODI[o.modus].zaehler) return spielAuf(o);
    halt(); sicht = { typ: 'training', o, ev: o.ev };
    app.innerHTML = `<div class="spiel allein m-scheibe"><div class="oben"><button class="still" data-a="training">‹ Training</button><span class="leise">${Training.MODI[o.modus].name}</span></div><div class="tafel" id="tafel"></div><div class="hinweis" id="hinweis" aria-live="polite"></div>
      <div class="eingabe"><div class="brett">${Scheibe.svg()}</div><div class="pult gross"></div></div></div>`;
    window.scrollTo(0, 0); trainingZeichne();
  }
  function trainingZeichne() {
    const { o } = sicht, s = Training.stand(o.modus, o.opt, o.ev, o.saat), l = o.ev[o.ev.length - 1], z = s.ziel;
    const kn = (a, t, c = '', x = '') => `<button data-a="${a}" class="${c}" ${x}>${t}</button>`, back = kn('tzurueck', 'Zurück', '', o.ev.length ? '' : 'disabled');
    const brett = app.querySelector('.brett svg'), e = app.querySelector('.pult'); let gross, extra, hinweis, knoepfe, felder = [];
    if (o.modus === 'uhr') {
      const m = z === 25 ? (o.opt === 'doppel' ? 2 : 0) : { alle: 0, doppel: 2, triple: 3 }[o.opt];
      gross = z === 25 ? 'Bull' : ['', '', 'D', 'T'][m] + z; felder = [{ s: z, m }]; extra = `Feld ${s.nr + 1} von 21<br>${s.wert} Darts<br>${s.treffer} Treffer`;
      hinweis = z === 25 && !m ? 'Äußeres und inneres Bull zählen' : l === 1 ? 'Getroffen, weiter' : `Wirf auf ${gross}`;
      knoepfe = `<div class="zeile">${kn('tgib', 'Treffer', 'rot', 'data-n="1"')}${kn('tgib', 'Daneben', 'sisal', 'data-n="0"')}</div>`;
    } else if (o.modus === 'doppel') {
      gross = z === 25 ? 'Bull' : 'D' + z; felder = [{ s: z, m: 2 }]; extra = `<strong>${s.wert} Punkte</strong><br>Runde ${s.nr + 1} von 21<br>${s.treffer} Treffer`;
      hinweis = `Wie viele von drei Darts trafen ${gross}?`; knoepfe = `<div class="zeile">${[0, 1, 2, 3].map(n => kn('tgib', n, n ? 'rot' : 'sisal', `data-n="${n}" aria-label="${n} Treffer"`)).join('')}</div>`;
    } else {
      const w = R.weg(s.rest, 3) || []; gross = s.rest; if (ich.weg) felder = w; extra = `Aufgabe ${s.nr + 1} von 10<br>${s.treffer} gecheckt`;
      hinweis = ich.weg ? w.map(R.name).join(', ') : 'Drei Darts, letzter ins Doppel'; knoepfe = `<div class="zeile">${kn('tgib', 'Gecheckt', 'rot', 'data-n="1"')}${kn('tgib', 'Nicht geschafft', 'sisal', 'data-n="0"')}</div>`;
    }
    if (s.ende) {
      document.getElementById('tafel').innerHTML = seite(0, 'Ergebnis', s.wert, '', false, Training.MODI[o.modus].einheit); document.getElementById('hinweis').textContent = ''; Scheibe.ziel(brett, []);
      e.innerHTML = `${kn('tfertig', s.aus ? 'Schluss, zum Ergebnis' : 'Zum Ergebnis', 'rot')}${kn('tzurueck', 'Letzten Wurf ändern')}`; return;
    }
    document.getElementById('tafel').innerHTML = seite(0, o.modus === 'checkout' ? 'Rest' : 'Ziel', gross, '', false, extra);
    document.getElementById('hinweis').textContent = hinweis; Scheibe.ziel(brett, felder);
    e.innerHTML = `${knoepfe}<div class="zeile neben">${o.modus === 'checkout' ? kn('tweg', ich.weg ? 'Weg ausblenden' : 'Weg zeigen') : ''}${back}</div>`;
  }
  function trainingFertig(o) {
    halt(); const m = Training.MODI[o.modus], id = wertId(o.modus, o.opt), z = []; let wert, gueltig = true;
    if (m.zaehler) {
      const st = R.spiele(m.zaehler, o.ev), v = st.legs[0].v[0], s = R.statistik(v.map((a, k) => ({ a, k })));
      gueltig = o.modus === 'scoring' || !st.legs[0].auf; wert = o.modus === 'scoring' ? v.reduce((x, a) => x + a.p, 0) : s.darts;
      z.push(['Average', komma(s.avg)], ['Beste Aufnahme', s.best]); if (o.modus === 'solo') z.push(['Finish', s.check || '–'], ['Erste 9 Darts', komma(s.erste9)]); z.push(['180er', s.h180], ['140 bis 179', s.h140], ['100 bis 139', s.h100]);
    } else {
      const s = Training.stand(o.modus, o.opt, o.ev, o.saat); wert = s.wert;
      z.push(['Trefferquote', s.wuerfe ? Math.round(s.treffer / s.wuerfe * 100) + ' %' : '–']); if (o.modus === 'doppel') z.push(['Treffer', s.treffer], ['Runden', s.nr + ' von 21']); if (o.modus === 'checkout') z.push(['Höchstes Finish', s.hoechstes || '–']);
    }
    let w = werte[id], rekord = false;
    if (gueltig) { w = Training.ablegen(o.modus, w, wert, heute()); rekord = w.rekord; delete w.rekord; werte[id] = w; Speicher.speichern('trainingswerte', id, w); geaendert(); }
    offenesTraining = null; Speicher.loeschen('training', 'offen');
    const l = w ? w.letzte : [], max = Math.max(1, ...l.map(x => x.wert));
    app.innerHTML = `<div class="sieg"><h1>${m.name}</h1><div class="stand">${wert}</div><p>${m.einheit}${m.opt ? ', ' + m.opt[o.opt] : ''}</p><p><strong>${!gueltig ? 'Aufgegeben, zählt nicht' : rekord ? 'Neuer Bestwert!' : 'Bestwert: ' + w.best}</strong></p></div><div class="blatt">
      <div class="legs">${z.map(([t, x]) => `<div><span>${t}</span><strong>${x}</strong></div>`).join('')}</div>
      ${l.length ? `<section><h2>Letzte Durchgänge</h2><p class="leise">${m.wenig ? 'Weniger ist besser.' : 'Mehr ist besser.'} Bestwert in Gelb.</p><div class="verlauf">${l.map(x => `<div><i class="${x.wert === w.best ? 'best' : ''}" style="width:${Math.max(0, x.wert) / max * 100}%"></i><b>${x.wert}</b><span class="leise">${new Date(x.zeit).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}</span></div>`).join('')}</div></section>` : ''}
      <div class="zeile"><button class="rot" data-a="trainieren" data-id="${o.modus}">Nochmal</button><button data-a="training">Andere Übung</button><button data-a="start">Zum Start</button></div></div>`;
    window.scrollTo(0, 0);
  }

  /* ---------- Bedienung ---------- */
  const finde = id => duelle[id] || spiele[id];
  const tu = {
    start, neuduell: neuDuell, neucomputer: neuComputer, neuzuzweit: () => neuZuZweit(), gastscan: () => gastScan(), gastzeigen: gastZeigen, training, tag: () => tagSeite(), tagauf: () => tagAuf(false), tagretten: () => tagAuf(true), tagweiter: tagWeiter,
    tagneu(b) { if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = `Wirklich bei 0 beginnen?`; return; } Tag.rettungEnde(tag, heuteTag(), false, Date.now()); tagMerke(); geaendert(); tagSeite(true); },
    monat(b) { kal += +b.dataset.z; tagSeite(true); }, beitritt, profil: () => profil(), lobby: b => lobby(finde(b.dataset.id)), senden: chatSenden, bereit: bereitSetzen,
    mitspielen(b) { const m = /([A-HJ-NP-Z2-9]{6})\s*$/.exec(document.getElementById('duellcode').value.toUpperCase()); if (!m) { document.getElementById('mitfehler').textContent = 'Der Code hat sechs Zeichen, zum Beispiel K7M3QX.'; return; } vorschau(m[1], b); },
    gastcode() { const c = Gast.lies(document.getElementById('gastcode').value); if (!c) return fehler('Der Code hat acht Zeichen, zum Beispiel K7M3 QX9B.'); Gast.aus(); gastHolen(c); },
    async fremdweg(b) {
      if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = 'Wirklich? Deine Werte bleiben.'; return; } b.disabled = true;
      try { await Netz.ruf('gast_weg', { p_kennung: await Profil.kennung(ich.code), p_code: b.dataset.id }); } catch (e) { b.disabled = false; b.textContent = Netz.weg() ? 'Geht nur mit Netz' : 'Server antwortet nicht'; return; }
      delete spiele[b.dataset.id]; await Speicher.loeschen('computer', b.dataset.id); start();
    },
    profilfertig() { const f = pf.danach; if (einladung) vorschau(einladung); else if (f) f(); else start(); },
    async codeweiter(b) { try { await navigator.clipboard.writeText(b.dataset.id); b.textContent = 'Kopiert ✓'; setTimeout(() => { if (b.isConnected) b.textContent = 'Code kopieren'; }, 1800); } catch (e) { fehler('Kopieren ging nicht. Halte den Code gedrückt und kopiere ihn von Hand.'); } },
    async ohne(b) { const o = sicht.o; b.disabled = true; try { await Netz.ruf('runde_raus', { p_kennung: await Profil.kennung(ich.code), p_code: o.id, p_platz: +b.dataset.p }); } catch (e) { /* der nächste Takt zeigt den Knopf wieder */ } takt(o); }, profilsichern: profilSichern, profiloeffnen: profilOeffnen, teilen: b => teilen(finde(b.dataset.id)),
    merkmal(b) { const k = b.dataset.k, n = Profil.MERKMALE[k][1]; pf.bild[k] = (pf.bild[k] + +b.dataset.z + n) % n; app.querySelector('.gesicht').innerHTML = Profil.kopf(pf.bild, '', 'gross'); },
    zufallsavatar() { pf.bild = Profil.zufall(Math.random()); app.querySelector('.gesicht').innerHTML = Profil.kopf(pf.bild, '', 'gross'); },
    codezeigen() { pf.zeigen = !pf.zeigen; profilZeichne(); }, async codekopieren(b) { try { await navigator.clipboard.writeText(ich.code); b.textContent = 'Kopiert'; } catch (e) { pf.zeigen = true; profilZeichne(); } },
    profilneu() { delete ich.fort; ich.codeZeit = 0; Object.values(duelle).forEach(d => { if (d.lokal) return; if (beendet(d)) { d.lokal = true; merke(d); } else { delete duelle[d.id]; Speicher.loeschen('runde', d.id); } }); geaendert(); start(); },
    async abmelden() { if (pf.frage !== 'ab') { pf.frage = 'ab'; return profilZeichne(); } await leeren(); await merkeIch(); start(); },
    async profilweg(b) { if (pf.frage !== 'weg') { pf.frage = 'weg'; return profilZeichne(); } b.disabled = true; try { await Netz.ruf('profil_loeschen', { p_kennung: await Profil.kennung(ich.code) }); } catch (e) { b.disabled = false; return fehler('Der Server ist gerade nicht erreichbar. Es wurde nichts gelöscht.'); } await leeren(); await merkeIch(); start(); },
    trainieren: b => trainieren(b.dataset.id, optVon(b.dataset.id)), trainingweiter: () => trainingAuf(offenesTraining), trainingweg() { offenesTraining = null; Speicher.loeschen('training', 'offen'); training(); },
    tgib(b) { const o = sicht.o; if (Training.stand(o.modus, o.opt, o.ev, o.saat).ende) return; o.ev.push(+b.dataset.n); sichern(); trainingZeichne(); },
    tzurueck() { sicht.o.ev.pop(); sichern(); trainingZeichne(); }, tweg() { ich.weg = !ich.weg; merkeIch(); trainingZeichne(); }, tfertig: () => trainingFertig(sicht.o), anlegen,
    wahl(b) {
      const f = b.dataset.f, w = b.dataset.w;
      if (f === 'eingabe') { ich.eingabe = w; merkeIch(); if (sicht.typ === 'tag') return tagZeichne(); sicht.tipp = ''; sicht.meldung = ''; return zeichne(); }
      if (f.startsWith('opt-')) { ich.tr = { ...ich.tr, [f.slice(4)]: w }; merkeIch(); return training(); }
      if (f === 'design') { ich.design = w; merkeIch(); design(); return start(true); }
      if (f === 'gegner' || f === 'beginnt' || f === 'wann') form[f] = w; else { ich[f] = +w; merkeIch(); }
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); staerke();
    },
    revanche(b) { /* zu zweit beginnt diesmal der andere */
      const o = finde(b.dataset.id); if (o.gast) return neuZuZweit({ beginnt: o.ich ? 'ich' : 'mit', grund: `Revanche: Lass dir von ${o.gast.name} einen neuen QR-Code zeigen.` }); if (o.mensch) return zweier([o.gegner, o.name], 1 - o.ich, o.punkte, o.bo);
      const s = { ...o, id: kennung(), ev: [], zu: false, gesehen: false, zeit: heute() }; spiele[s.id] = s; spielAuf(s);
    },
    werfen: b => spielAuf(finde(b.dataset.id)), computerweiter: b => spielAuf(finde(b.dataset.id)),
    computerweg(b) { delete spiele[b.dataset.id]; Speicher.loeschen('computer', b.dataset.id); start(); },
    async weg(b) {
      if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = 'Wirklich?'; return; } const d = duelle[b.dataset.id]; b.disabled = true;
      if (!d.lokal && d.da) try { await Netz.ruf('runde_weg', { p_kennung: await Profil.kennung(ich.code), p_code: d.id }); } catch (e) { b.disabled = false; b.textContent = Netz.weg() ? 'Geht nur mit Netz' : 'Server antwortet nicht'; return; }
      delete duelle[d.id]; await Speicher.loeschen('runde', d.id); start();
    },
    relive: b => relive(finde(b.dataset.id)), relivekurz: b => relive(finde(b.dataset.id), true), ergebnis: b => ergebnisAuf(finde(b.dataset.id)),
    zahl: b => dart({ s: +b.dataset.s, m: sicht.m }), daneben: () => dart({ s: 0, m: 1 }), mal(b) { sicht.m = sicht.m === +b.dataset.m ? 1 : +b.dataset.m; sicht.typ === 'tag' ? tagZeichne() : pult(); },
    zurueck, ziffer(b) { const S = sicht, t = (S.tipp + b.dataset.z).replace(/^0+(?=\d)/, ''); S.meldung = ''; if (+t <= 180) S.tipp = t; pult(); }, loesch() { sicht.tipp = ''; pult(); }, summe: summeOk, ueber: () => dart({ summe: 0, b: 1 }),
    check: b => dart({ summe: sicht.frage, n: +b.dataset.n }), nein() { sicht.frage = 0; sicht.tipp = ''; pult(); }, aufgeben: () => gib({ auf: 1 }),
    abgeben() { const S = sicht, o = S.o; if (o.modus) return trainingFertig(o); if (!S.allein) return ergebnisAuf(o); o.ab = true; sichern(); if (buche(o)) geaendert(); if (o.lokal) return start(); halt(); abgleich(); lobby(o); },
    pause() { const S = sicht; if (S.i >= S.b.length - 1) { S.i = 0; S.lauf = true; zeigBild(true); } else S.lauf = !S.lauf; steuer(); weiter(); },
    vorher: () => springe(-1), nachher: () => springe(1), tempo() { sicht.tempo = { 1: 2, 2: 4, 4: 1 }[sicht.tempo]; steuer(); weiter(); },
    art(b) { const S = sicht, n = S.b[S.i].n; S.kurz = !!+b.dataset.w; bilder(); S.i = Math.max(0, S.b.findIndex(x => x.n >= n)); zeigBild(); weiter(); }
  };
  app.addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (b) { ort = ''; return tu[b.dataset.a](b); }
    if (sicht && (sicht.typ === 'tag' ? !tagLage().fertig : sicht.typ === 'spiel' && !sicht.st.ende) && e.target.closest('.brett svg')) {
      const svg = e.target.closest('svg'), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()), f = e.target.dataset;
      const r = Math.hypot(p.x, p.y); if (r > 200) return; dart({ s: +(f.s || 0), m: +(f.m || 1), x: Math.round(p.x), y: Math.round(p.y) });
    }
  });
  app.addEventListener('input', e => {
    if (e.target.id === 'avg') { ich.avg = +e.target.value; app.querySelector('output').textContent = ich.avg; merkeIch(); }
    if (e.target.id === 'lauf' && sicht) { sicht.lauf = false; clearTimeout(uhr); sicht.i = +e.target.value; zeigBild(); }
  });
  document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; const a = { duellcode: 'mitspielen', nachricht: 'senden', gastcode: 'gastcode' }[e.target.id]; if (a) { e.preventDefault(); app.querySelector(`[data-a=${a}]`).click(); } });
  document.addEventListener('keydown', e => { /* Tastatur am Rechner: Summe tippen */
    if (!sicht || sicht.typ !== 'spiel' || ich.eingabe !== 'summe' || sicht.st.ende || sicht.frage || sicht.st.d.length) return;
    if (/^\d$/.test(e.key)) tu.ziffer({ dataset: { z: e.key } }); else if (e.key === 'Enter') { e.preventDefault(); summeOk(); } else if (e.key === 'Backspace') { sicht.tipp = sicht.tipp.slice(0, -1); pult(); }
  });

  /* ---------- Beispiele beim ersten Öffnen ---------- */
  function beispiele() {
    const s = (id, name, avg, saat) => ({ id, name, bild: Profil.zufall(name), ev: R.evText(R.botAllein(avg, 501, 3, R.zufall(saat))), fertig: true }), t = heute(), du = { id: 'ich', name: 'Du', bild: Profil.zufall('Du') };
    for (const d of [
      { id: 'MAXMTN', sp: [du, s('b', 'Mia', 56, 23), s('c', 'Kai', 52, 41)], ev: R.botAllein(58, 501, 3, R.zufall(11)), ab: true, zeit: t - 1 }, { id: 'KAFFEE', sp: [s('b', 'Jonas', 45, 5), du], zeit: t - 2 }
    ]) { const x = neueRunde({ ichId: 'ich', beispiel: true, lokal: true, ...d }); duelle[x.id] = x; merke(x); }
    Speicher.speichern('geraet', 'beispiele', 1);
  }
  /* Duelle der ersten Fassung (genau zwei Spieler) in Runden umwandeln */
  function umziehen(d) {
    if (d.art === 'duell') {
      const x = { a: { ...d.a }, b: { ...d.b } }, er = d.ich === 'a' ? 'b' : 'a'; if (!d.online && !d.freund && !x[er].ev.length) x[er].ev = R.botAllein(d.avg || 45, d.punkte, d.bo, Math.random);
      const sp = ['a', 'b'].filter(k => k === d.ich || x[k].name).map(k => ({ id: k === d.ich ? 'ich' : 'er', name: x[k].name || 'Du', bild: x[k].bild ? Profil.sauber(x[k].bild, x[k].name) : Profil.zufall(x[k].name), ev: k !== d.ich && x[k].ev.length ? R.evText(x[k].ev) : null, fertig: !!x[k].ev.length }));
      return neueRunde({ id: d.id, punkte: d.punkte, bo: d.bo, sp, ichId: 'ich', ev: x[d.ich].ev, ab: !!d[d.ich].ab, hoch: !!d.hoch, da: !!d.da, lokal: !d.online, beispiel: !!d.beispiel, zeit: d.zeit, gesehen: d.gesehen ? 2 : 0 });
    }
    return neueRunde({ id: d.id, live: true, punkte: d.punkte, bo: d.bo, sp: [d.name, d.gegner].map((n, i) => ({ id: i === d.ich ? 'ich' : 'er', platz: i, name: n || 'Gegner', bild: i === d.ich ? null : d.gbild || Profil.zufall(n || 'x'), da: 999 })).slice(0, d.dabei ? 2 : 1), ichId: 'ich', ev: d.ev, sv: (d.sv || []).map(t => (t[0] === 'a' ? 0 : 1) + t.slice(1)), v: d.v,
      gestartet: !!d.dabei, anzahl: d.dabei ? 2 : null, da: true, zeit: d.zeit, gesehen: d.gesehen ? 2 : 0 });
  }
  (async () => {
    Object.assign(ich, await Speicher.laden('geraet', 'ich') || {}); design(); Object.assign(bilanz, await Speicher.laden('geraet', 'bilanz') || {}); if (ich.bild) ich.bild = Profil.sauber(ich.bild, ich.name);
    const gh = /^#G-/i.test(location.hash) && Gast.lies(location.hash); if (gh) history.replaceState(null, '', location.pathname);
    const h = /^#([A-HJ-NP-Z2-9]{6})$/i.exec(location.hash); if (h) { einladung = h[1].toUpperCase(); history.replaceState(null, '', location.pathname); }
    for (const { id } of await Speicher.liste('runde')) { const d = await Speicher.laden('runde', id); if (d && Array.isArray(d.sp) && Array.isArray(d.ev) && (d.live ? !d.anzahl || liveStand(d) : solo(d, d.ev))) duelle[id] = d; }
    for (const art of ['duell', 'computer']) for (const { id } of await Speicher.liste(art)) { const d = await Speicher.laden(art, id); if (!d || art === 'computer' && !d.live) continue; try { if (!duelle[id]) { duelle[id] = umziehen(d); await merke(duelle[id]); } } catch (e) { /* unlesbar */ } await Speicher.loeschen(art, id); }
    for (const { id } of await Speicher.liste('computer')) { const s = await Speicher.laden('computer', id); if (s && Array.isArray(s.ev)) spiele[id] = s; }
    for (const { id } of await Speicher.liste('trainingswerte')) { const w = await Speicher.laden('trainingswerte', id); if (w && Array.isArray(w.letzte)) werte[id] = w; }
    { const g = await Speicher.laden('geraet', 'tag'); if (g && g.tage && g.gerettet) tag = { ...Tag.leer(), ...g }; }
    const t = await Speicher.laden('training', 'offen'); if (t && Training.MODI[t.modus] && Array.isArray(t.ev) && t.ev.length) offenesTraining = t;
    if (!await Speicher.laden('geraet', 'beispiele')) beispiele();
    for (const o of [...Object.values(duelle), ...Object.values(spiele)]) buche(o);
    start(); if (einladung) vorschau(einladung); else if (gh) gastHolen(gh);
    abgleich(); addEventListener('online', abgleich); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (sicht && sicht.typ === 'scan') neuZuZweit(); return; } if (ort === 'start') start(true); else if (ort === 'tag') tagSeite(true); abgleich(); });
    setInterval(() => { if (ort === 'start' && !document.hidden) abgleich(); }, 30000);
    if (Netz.online && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* dann eben ohne Offline-Start */ });
  })();
})();
