/* Laggy Legs: Oberfläche. Alle Ansichten zeichnen in #app, Knöpfe tragen data-a="aktion". */
(() => {
  const R = Regeln, app = document.getElementById('app');
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const komma = (x, n = 1) => x.toFixed(n).replace('.', ',');
  const heute = () => Date.now();
  let ich = { name: '', eingabe: 'tasten', avg: 45, punkte: 501, bo: 3 };
  let duelle = {}, spiele = {}, werte = {}, offenesTraining = null, bilanz = {}, tag = Tag.leer();
  let uhr = 0, sicht = null; // laufende Ansicht (Spiel oder Re-Live)

  const design = () => { document.documentElement.dataset.design = ich.design === 'comic' ? 'comic' : 'klassisch'; };
  const merkeIch = () => Speicher.speichern('geraet', 'ich', ich);
  const merke = o => Speicher.speichern(o.art, o.id, o);
  const kennung = () => { const z = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = crypto.getRandomValues(new Uint8Array(6)); return [...a].map(x => z[x % 32]).join(''); };
  const partie = (d, s) => R.spiele({ punkte: d.punkte, bo: d.bo, spieler: 1 }, d[s].ev);
  const fertig = (d, s) => { const p = d[s].ev.length ? partie(d, s) : null; return !!(p && p.ende && d[s].ab); };
  const wer = (d, s) => s === d.ich && d.online ? { name: ich.name, bild: ich.bild } : { name: d[s].name, bild: s === d.ich && !d.beispiel ? ich.bild : d[s].bild };
  const er = d => d.ich === 'a' ? 'b' : 'a';
  const beide = d => fertig(d, 'a') && fertig(d, 'b');
  /* Ergebnis eines Fernduells oder Computerspiels; Seite 0 beginnt Leg 1 */
  function ergebnis(o) {
    if (o.art === 'duell') return { ...R.zusammen(partie(o, 'a').legs.map(l => l.v[0]), partie(o, 'b').legs.map(l => l.v[0]), o.punkte, o.bo), namen: [wer(o, 'a').name, wer(o, 'b').name], bilder: [wer(o, 'a').bild, wer(o, 'b').bild] };
    const s = R.spiele({ punkte: o.punkte, bo: o.bo, spieler: 2 }, o.ev);
    return { ...R.zusammen(s.legs.map(l => l.v[0]), s.legs.map(l => l.v[1]), o.punkte, o.bo), namen: [o.name, o.gegner], bilder: [0, 1].map(i => i === (o.ich || 0) ? ich.bild : o.gbild || null) };
  }

  /* ---------- Start ---------- */
  function meineWerte() {
    const l = Object.values(bilanz); if (!l.length) return null;
    const s = i => l.reduce((x, b) => x + b[i], 0); return { avg: s(1) ? s(0) / s(1) * 3 : 0, dv: s(2), dt: s(3), check: Math.max(...l.map(b => b[4])), h180: s(5) };
  }
  /* Kurzwerte je beendetem Spiel: Punkte, Darts, Doppelversuche, -treffer, höchstes Finish, 180er, Zeit. Sie wandern mit dem Profil */
  function buche(o) {
    if (o.beispiel || bilanz[o.id]) return false; const l = [], dazu = (legs, p) => legs.forEach(L => L.v[p].forEach((a, k) => l.push({ a, k })));
    if (o.art === 'duell') { if (!fertig(o, o.ich)) return false; dazu(partie(o, o.ich).legs, 0); }
    else { const z = R.spiele({ punkte: o.punkte, bo: o.bo, spieler: 2 }, o.ev); if (!z || !z.ende) return false; dazu(z.legs, o.ich || 0); }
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
      if (Netz.online) { await duelleAbgleichen(p, code); for (const o of Object.values(spiele)) if (o.live && !o.weg && !(sicht && sicht.o === o) && (!o.zu || liveOffen(o))) { await liveAustausch(o); if (ich.code !== code) return; } }
      netzText = '';
    } catch (e) { netzText = `${Netz.weg() ? 'Kein Netz.' : 'Der Server antwortet gerade nicht richtig.'} Alles bleibt gespeichert und wird später gesendet.`; }
    finally { laeuft = false; if (ort === 'start') start(true); else if (ort === 'tag') tagSeite(true); if (nochmal) { nochmal = false; abgleich(); } }
  }
  async function duelleAbgleichen(p, code) {
    for (const d of Object.values(duelle).filter(d => d.online)) {
      if (!d.da) {
        const r = await Netz.ruf('duell_anlegen', { ...p, p_code: d.id, p_punkte: d.punkte, p_bo: d.bo }); if (ich.code !== code) return;
        if (r === 'ok') { d.da = true; merke(d); } else if (r === 'belegt') { delete duelle[d.id]; Speicher.loeschen('duell', d.id); d.id = kennung(); duelle[d.id] = d; merke(d); nochmal = true; continue; } else { d.fehler = 'Gerade gibt es zu viele Duelle. Entferne alte oder versuch es später noch einmal.'; continue; }
      }
      if (d[d.ich].ab && !d.hoch) { const r = await Netz.ruf('duell_abgeben', { ...p, p_code: d.id, p_ev: R.evText(d[d.ich].ev) }); if (ich.code !== code) return; if (r === 'ok' || r === 'schon') { d.hoch = true; merke(d); } }
    }
    const zu = Object.values(duelle).filter(d => d.online && d.hoch && beide(d)).map(d => d.id), l = await Netz.ruf('duelle', { ...p, p_fertig: zu }); if (ich.code !== code || !l) return;
    const da = new Set();
    for (const x of l.duelle) {
      da.add(x.code); const g = x.ich === 'a' ? 'b' : 'a', s = l.spieler[x.er];
      const d = duelle[x.code] || (duelle[x.code] = { art: 'duell', id: x.code, punkte: x.punkte, bo: x.bo, ich: x.ich, online: true, freund: true, da: true, a: { name: '', ev: [] }, b: { name: '', ev: [] } });
      if (!d.online) continue;
      if (s) { d[g].name = String(s.name).slice(0, 16); d[g].bild = Profil.sauber(s.bild, d[g].name); }
      if (x.mein && !(sicht && sicht.o === d) && x.mein !== (d[d.ich].ab ? R.evText(d[d.ich].ev) : '')) { const ev = R.evLesen(x.mein, x.punkte, x.bo); if (ev) { d[d.ich].ev = ev; d[d.ich].ab = true; } }
      if (x.meinda) d.hoch = true; d.wartet = x.seinda; d.zeit = Math.max(d.zeit || 0, x.zeit);
      if (x.sein) { const ev = R.evLesen(x.sein, x.punkte, x.bo); if (ev) { d[g].ev = ev; d[g].ab = true; d.fehler = ''; } else d.fehler = 'Das Spiel deines Gegners ist nicht lesbar.'; }
      buche(d) && geaendert(); merke(d);
    }
    for (const d of Object.values(duelle)) if (d.online && d.da && !da.has(d.id) && !beide(d) && !(sicht && sicht.o === d) && l.duelle.length < 200) { delete duelle[d.id]; Speicher.loeschen('duell', d.id); }
  }
  function duellKarte(d) {
    const g = esc(d[er(d)].name || 'Gegner'), meins = fertig(d, d.ich), voll = fertig(d, er(d)), seins = voll || !!d.wartet, los = d[d.ich].ev.length && !meins;
    let text, k = '';
    const b = (a, t, c = '') => `<button data-a="${a}" data-id="${esc(d.id)}" class="${c}">${t}</button>`;
    if (meins && voll) {
      if (d.gesehen) { const e = ergebnis(d), i = d.ich === 'a' ? 0 : 1; text = `${e.stand[i]} : ${e.stand[1 - i]}, ${e.sieger === i ? 'gewonnen' : 'verloren'}`; k = b('relive', 'Re-Live') + b('ergebnis', 'Ergebnis'); }
      else { text = 'Beide haben gespielt. Wie willst du es sehen?'; k = b('relive', 'Re-Live komplett', 'sisal') + b('relivekurz', 'Kurzfassung') + b('ergebnis', 'Nur Ergebnis'); }
      if (d.freund && !d.online) k += b('paket', 'Mein Spielpaket');
    } else if (!meins) { text = seins ? `${g} hat schon gespielt. Du bist dran.` : 'Du bist dran, wann du willst.'; k = b('werfen', los ? 'Weiterspielen' : 'Jetzt spielen', 'sisal') + (d.freund && d.ich === 'a' && !d[er(d)].name ? b('paket', 'Einladen') : ''); }
    else { text = d.online && !d.hoch ? 'Du bist fertig. Dein Spiel wird gesendet, sobald du Netz hast.' : d[er(d)].name ? `Du bist fertig, ${g} fehlt noch.` : 'Du bist fertig. Es fehlt noch ein Gegner.'; k = d.online ? (d[er(d)].name ? '' : b('paket', 'Einladen', 'sisal')) : d.freund ? b('paket', 'Spielpaket senden', 'sisal') : b('testgegner', 'Testgegner jetzt spielen lassen', 'sisal'); }
    return `<article class="duell"><div class="mitbild">${d[er(d)].name ? Profil.kopf(wer(d, er(d)).bild, d[er(d)].name) : ''}<div><h3>${d[er(d)].name ? 'Gegen ' + g : 'Offenes Duell'}</h3><p class="leise">${d.punkte}, Best of ${d.bo}, Code ${esc(d.id)}${d.beispiel ? ', Beispiel' : ''}</p></div></div><p>${d.fehler ? esc(d.fehler) : text}</p><div class="zeile">${k}</div><div><button class="still" data-a="weg" data-id="${esc(d.id)}">Entfernen</button></div></article>`;
  }
  function start(still) {
    halt(); ort = 'start'; const oben = window.scrollY; const w = meineWerte(), live = Object.values(spiele).filter(s => s.live && !s.zu).sort((a, b) => b.zeit - a.zeit), offen = Object.values(spiele).filter(s => s.ev.length && !s.zu && !s.live).sort((a, b) => b.zeit - a.zeit)[0];
    const l = Object.values(duelle).sort((a, b) => b.zeit - a.zeit);
    app.innerHTML = `<header class="held">${Scheibe.svg()}<h1>Laggy Legs</h1><p>Wirf, wann du willst. Das Duell schaut ihr danach.</p></header>
      <div class="inhalt"><button class="ichkarte" data-a="profil">${Profil.kopf(ich.bild, ich.name)}<span><strong>${ich.name ? esc(ich.name) : 'Neu hier?'}</strong><span class="leise">${ich.code ? 'Profil ansehen' : 'Profil anlegen oder mit Code öffnen'}</span></span></button>
      ${netzText ? `<p class="fehler" role="status">${esc(netzText)}</p>` : ''}${tagKarte()}<div class="start"><button class="rot" data-a="neuduell">Fernduell starten</button><button data-a="neuzuzweit">Zu zweit vor Ort</button><button data-a="neucomputer">Gegen den Computer</button><button data-a="training">Training</button>${Netz.online ? '<button data-a="beitreten">Code eingeben</button>' : '<button data-a="einfuegen">Spielpaket einfügen</button>'}</div>
      ${live.map(s => `<article class="duell"><div class="mitbild">${s.dabei ? Profil.kopf(s.gbild, gegnerVon(s)) : ''}<div><h3>${s.dabei ? 'Live gegen ' + esc(gegnerVon(s)) : 'Live-Duell, Gegner fehlt noch'}</h3><p class="leise">${s.punkte}, Best of ${s.bo}, Code ${s.id}</p></div></div><div class="zeile"><button class="sisal" data-a="liveauf" data-id="${s.id}">${s.dabei ? 'Weiterspielen' : 'Einladen und warten'}</button><button data-a="liveweg" data-id="${s.id}">Beenden</button></div></article>`).join('')}
      ${offen ? `<article class="duell"><h3>Offenes Spiel: ${esc(offen.name)} gegen ${esc(offen.gegner)}</h3><div class="zeile"><button class="sisal" data-a="computerweiter" data-id="${offen.id}">Weiterspielen</button><button data-a="computerweg" data-id="${offen.id}">Verwerfen</button></div></article>` : ''}
      ${w ? `<section><h2>Deine Werte</h2><div class="werte leise"><div><b>${komma(w.avg)}</b>Average</div><div><b>${w.dv ? Math.round(w.dt / w.dv * 100) + ' %' : '–'}</b>Doppel</div><div><b>${w.check || '–'}</b>Finish</div><div><b>${w.h180}</b>180er</div></div></section>` : ''}
      <section><h2>Fernduelle</h2><div class="liste">${l.map(duellKarte).join('') || '<p class="leise">Noch keins. Starte eins und lade jemanden ein.</p>'}</div></section>
      <div class="feld">Aussehen${wahl('design', [['klassisch', 'Klassisch'], ['comic', 'Comic']], ich.design || 'klassisch')}</div>
      <p class="leise">${Netz.online ? '<a href="/impressum/">Impressum</a> · <a href="/datenschutz/">Datenschutz</a>' : 'Demo ohne Server: Alles bleibt auf diesem Gerät. Mit Freunden tauschst du Spielpakete per Nachricht.'}</p></div>`;
    window.scrollTo(0, still === true ? oben : 0);
  }

  /* ---------- Einrichten ---------- */
  const wahl = (id, liste, wert) => `<div class="wahl" id="${id}">${liste.map(([w, t]) => `<button type="button" data-a="wahl" data-f="${id}" data-w="${w}" aria-pressed="${String(w) === String(wert)}">${t}</button>`).join('')}</div>`;
  const kopf = t => `<div class="oben"><button class="still" data-a="start">‹ Start</button></div><h1>${t}</h1>`;
  const namensfeld = () => ich.code ? '' : `<label for="name">Dein Name<input type="text" id="name" maxlength="16" autocomplete="nickname" value="${esc(ich.name)}"></label>`;
  let form = {};
  const REGEL = { versetzt: 'Jeder spielt alle Legs bis zum Check. Wer weniger Aufnahmen braucht, gewinnt das Leg, bei Gleichstand wer es begonnen hat. Du beginnst Leg 1, danach im Wechsel.',
    live: 'Ihr werft abwechselnd, jeder an seiner Scheibe, und seht jeden Dart des anderen ein, zwei Sekunden später. Du beginnst Leg 1, danach im Wechsel.' };
  function neuDuell() {
    form = { was: 'duell', gegner: 'freund', wann: 'versetzt' };
    app.innerHTML = `<div class="blatt">${kopf('Fernduell')}${namensfeld()}
      <div class="feld">Gegner${wahl('gegner', [['freund', 'Freund'], ['test', 'Testgegner']], 'freund')}</div>${Netz.online ? `<div class="feld" id="wannfeld">Wann?${wahl('wann', [['versetzt', 'Jeder, wann er will'], ['live', 'Live gleichzeitig']], 'versetzt')}</div>` : ''}${einstellungen()}
      <p class="leise" id="regeltext">${REGEL.versetzt}</p>
      <p class="fehler" role="alert"></p><button class="rot" data-a="anlegen">Duell anlegen</button></div>`; staerke();
  }
  function neuComputer() {
    form = { was: 'computer', gegner: 'test' };
    app.innerHTML = `<div class="blatt">${kopf('Gegen den Computer')}${namensfeld()}${einstellungen()}<p class="fehler" role="alert"></p><button class="rot" data-a="anlegen">Los</button></div>`; staerke();
  }
  function neuZuZweit() {
    form = { was: 'zuzweit', gegner: 'freund', beginnt: 'ich' };
    app.innerHTML = `<div class="blatt">${kopf('Zu zweit vor Ort')}${namensfeld()}<label for="mit">Name Mitspieler<input type="text" id="mit" maxlength="16" autocomplete="off" value="${esc(ich.mit || '')}"></label>
      <div class="feld">Wer beginnt Leg 1?${wahl('beginnt', [['ich', 'Du'], ['mit', 'Mitspieler']], 'ich')}</div>${einstellungen()}
      <p class="leise">Ihr werft abwechselnd und tragt alles auf diesem Gerät ein. Der Beginn wechselt mit jedem Leg.</p><p class="fehler" role="alert"></p><button class="rot" data-a="anlegen">Los</button></div>`; staerke();
  }
  const zweier = (namen, i, punkte, bo) => { const s = { art: 'computer', mensch: true, id: kennung(), name: namen[0], gegner: namen[1], ich: i, punkte, bo, ev: [], zeit: heute() }; spiele[s.id] = s; spielAuf(s); };
  const einstellungen = () => `<label for="avg" id="staerke"><span>Stärke: Average etwa <output>${ich.avg}</output></span><input type="range" id="avg" min="20" max="95" step="5" value="${ich.avg}"></label>
    <div class="feld">Punkte${wahl('punkte', [[301, '301'], [501, '501']], ich.punkte)}</div><div class="feld">Legs${wahl('bo', [[1, '1 Leg'], [3, 'Best of 3'], [5, 'Best of 5']], ich.bo)}</div>`;
  const staerke = () => { const e = document.getElementById('staerke'); if (e) e.hidden = form.gegner !== 'test', e.style.display = e.hidden ? 'none' : ''; const w = document.getElementById('wannfeld'), t = document.getElementById('regeltext'); if (w) w.style.display = form.gegner === 'freund' ? '' : 'none'; if (t) t.textContent = REGEL[form.gegner === 'freund' && form.wann || 'versetzt']; };
  const fehler = t => { const e = app.querySelector('.fehler'); if (e) e.textContent = t; };
  const nameLesen = () => { if (ich.code) return true; const n = document.getElementById('name').value.trim(); if (!n) { fehler('Bitte gib deinen Namen ein.'); return false; } ich.name = n; merkeIch(); return true; };
  function anlegen() {
    if (!nameLesen()) return;
    if (form.was === 'zuzweit') {
      const m = document.getElementById('mit').value.trim(); if (!m) return fehler('Bitte gib den Namen deines Mitspielers ein.');
      if (m.toLowerCase() === ich.name.toLowerCase()) return fehler('Bitte nehmt zwei verschiedene Namen.');
      ich.mit = m; merkeIch(); return form.beginnt === 'ich' ? zweier([ich.name, m], 0, ich.punkte, ich.bo) : zweier([m, ich.name], 1, ich.punkte, ich.bo);
    }
    if (form.was === 'computer') { const s = { art: 'computer', id: kennung(), name: ich.name, gegner: 'Computer ' + ich.avg, avg: ich.avg, punkte: ich.punkte, bo: ich.bo, ev: [], zeit: heute() }; spiele[s.id] = s; return spielAuf(s); }
    const f = form.gegner === 'freund'; if (f && Netz.online && !ich.code) return profil('Für Fernduelle mit Freunden brauchst du ein Profil.');
    if (f && form.wann === 'live') return liveNeu();
    const d = { art: 'duell', id: kennung(), punkte: ich.punkte, bo: ich.bo, ich: 'a', freund: f, online: f && Netz.online, avg: ich.avg, zeit: heute(), a: { name: ich.name, ev: [] }, b: { name: f ? '' : 'Testgegner ' + ich.avg, ev: [] } };
    duelle[d.id] = d; merke(d); if (d.online) abgleich(); f ? paket(d) : start();
  }

  /* ---------- Spielpakete ---------- */
  const link = d => location.origin + location.pathname + '#' + d.id;
  function einladen(d) {
    halt(); app.innerHTML = `<div class="blatt">${kopf('Freund einladen')}<p>Schick deinem Freund diesen Code oder den Link. Wer zuerst beitritt, ist dein Gegner.</p><div class="code zahl">${d.id}</div><p class="leise umbruch">${esc(link(d))}</p>
      <p class="fehler" role="status"></p><button class="rot" data-a="teilen" data-id="${d.id}">${navigator.share ? 'Einladung teilen' : 'Einladung kopieren'}</button>${fertig(d, d.ich) ? '' : `<button data-a="werfen" data-id="${d.id}">Jetzt spielen</button>`}</div>`;
  }
  async function teilen(d) {
    const text = `Ich fordere dich zum Dart-Fernduell heraus: ${d.punkte}, Best of ${d.bo}. Wirf, wann du willst. Code: ${d.id}`;
    try { if (navigator.share) await navigator.share({ title: 'Laggy Legs', text, url: link(d) }); else { await navigator.clipboard.writeText(text + '\n' + link(d)); fehler('Kopiert. Jetzt in WhatsApp oder einen anderen Messenger einfügen.'); } }
    catch (e) { if (e.name !== 'AbortError') fehler('Das ging nicht automatisch. Bitte gib den Code von Hand weiter.'); }
  }
  function beitreten() {
    if (!ich.code) return profil('Leg zuerst ein Profil an, dann kannst du dem Duell beitreten.');
    app.innerHTML = `<div class="blatt">${kopf('Duell beitreten')}<label for="duellcode">Code deines Gegners<input type="text" id="duellcode" maxlength="60" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(einladung)}"></label><p class="fehler" role="alert"></p><button class="rot" data-a="beitritt">Beitreten</button></div>`;
  }
  async function beitritt(b) {
    const m = /([A-HJ-NP-Z2-9]{6})\s*$/.exec(document.getElementById('duellcode').value.toUpperCase()), c = m && m[1]; if (!c) return fehler('Der Code hat sechs Zeichen, zum Beispiel K7M3QX.');
    b.disabled = true; let r;
    try { if (!ich.codeZeit) await abgleich(); r = await Netz.ruf('duell_beitreten', { p_kennung: await Profil.kennung(ich.code), p_code: c }); } catch (e) { r = 'netz'; }
    if (!b.isConnected) return; b.disabled = false;
    if (r === 'live') { einladung = ''; return liveBei(c); }
    if (r !== 'ok') return fehler({ unbekannt: 'Diesen Code gibt es nicht.', eigen: 'Das ist dein eigenes Duell.', voll: 'In diesem Duell sind schon zwei Spieler.', warte: 'Zu viele falsche Codes. Versuch es in einer Stunde noch einmal.', profil: 'Dein Profil ist noch nicht auf dem Server. Versuch es gleich noch einmal.' }[r] || 'Der Server ist gerade nicht erreichbar.');
    einladung = ''; await abgleich(); start();
  }

  /* ---------- Live auf Distanz ----------
     Eigene Würfe gelten sofort im Gerät und werden gesendet; die des Gegners kommen per Abfrage. o.sv = Liste, wie sie der Server zuletzt bestätigt hat.
     Gespeichert wird wie ein Spiel gegen den Computer, Seite 0 (a) beginnt Leg 1. */
  const gegnerVon = o => (o.ich ? o.name : o.gegner) || 'Gegner', evListe = o => o.ev.map(e => 'ab'[e.w] + ':' + R.kurz(e));
  const vorne = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
  let liveUhr = 0;
  async function liveNeu() {
    const b = app.querySelector('[data-a=anlegen]'), k = await Profil.kennung(ich.code); b.disabled = true;
    try {
      if (!ich.codeZeit) await abgleich();
      for (let i = 0; i < 3; i++) {
        const o = { art: 'computer', live: true, id: kennung(), name: ich.name, gegner: '', ich: 0, punkte: ich.punkte, bo: ich.bo, ev: [], sv: [], v: 0, zeit: heute() };
        const r = await Netz.ruf('live_anlegen', { p_kennung: k, p_code: o.id, p_punkte: o.punkte, p_bo: o.bo }); if (r === 'belegt') continue;
        if (r !== 'ok') { fehler(r === 'viele' ? 'Gerade gibt es zu viele Live-Duelle. Versuch es später noch einmal.' : 'Dein Profil ist noch nicht auf dem Server. Versuch es gleich noch einmal.'); break; }
        spiele[o.id] = o; merke(o); return liveAuf(o);
      }
    } catch (e) { fehler(Netz.weg() ? 'Für ein Live-Duell brauchst du Netz.' : 'Der Server antwortet gerade nicht richtig. Versuch es später noch einmal.'); }
    b.disabled = false;
  }
  async function liveBei(code) {
    const o = spiele[code] || { art: 'computer', live: true, id: code, ich: 1, name: '', gegner: ich.name, ev: [], sv: [], v: -1, zeit: heute() };
    try { const s = await Netz.ruf('live_stand', { p_kennung: await Profil.kennung(ich.code), p_code: code, p_version: -1 }); if (!s) throw 0; liveKopf(o, s); if (!liveListe(o, s)) throw 0; } catch (e) { return fehler('Der Server ist gerade nicht erreichbar.'); }
    delete o.zu; spiele[code] = o; merke(o); liveAuf(o);
  }
  function liveKopf(o, s) {
    if (s.punkte) { o.punkte = s.punkte; o.bo = s.bo; o.ich = s.ich === 'a' ? 0 : 1; o[o.ich ? 'gegner' : 'name'] = ich.name; }
    if (s.gegner) { const n = String(s.gegner.name).slice(0, 16); o[o.ich ? 'name' : 'gegner'] = n; o.gbild = Profil.sauber(s.gegner.bild, n); o.dabei = true; }
    o.da = s.da;
  }
  /* Serverliste lesen und prüfen; liefert die Eingaben oder null */
  function liveLesen(o, l) { try { const ev = l.map(t => ({ ...R.lang(t.slice(2)), w: t[0] === 'a' ? 0 : 1 })), st = R.neu({ punkte: o.punkte, bo: o.bo, spieler: 2 }); for (const e of ev) { if (st.p !== e.w || !R.wende(st, e)) return null; } return ev; } catch (e) { return null; } }
  function liveListe(o, s) { if (!s.ev) return true; const ev = liveLesen(o, s.ev); if (!ev) return false; o.ev.splice(0, o.ev.length, ...ev); o.sv = s.ev; o.v = s.version; return true; }
  function liveAuf(o) {
    if (o.dabei) { spielAuf(o); liveTakt(o); return; }
    halt(); sicht = { typ: 'warten', o };
    app.innerHTML = `<div class="blatt">${kopf('Live-Duell')}<p>Schick deinem Freund diesen Code oder den Link. Sobald er beitritt, geht es los.</p><div class="code zahl">${o.id}</div><p class="leise umbruch">${esc(link(o))}</p>
      <p class="fehler" role="status"></p><button class="rot" data-a="teilen" data-id="${o.id}">${navigator.share ? 'Einladung teilen' : 'Einladung kopieren'}</button><p class="wartet" id="wartet" role="status">Warte auf deinen Gegner</p></div>`;
    liveTakt(o);
  }
  function liveTakt(o, in_ = 0) { clearTimeout(liveUhr); liveUhr = setTimeout(() => liveSchritt(o), in_); }
  /* Eine Runde: Eigenes senden, sonst nach Neuem fragen. Läuft nur, solange das Spiel offen ist */
  let liveLaeuft = false;
  async function liveSchritt(o) {
    if (!sicht || sicht.o !== o) return; if (liveLaeuft) return liveTakt(o, 300);
    liveLaeuft = true; let dann = document.hidden ? 8000 : 1500;
    try { await liveAustausch(o); o.netz = true; } catch (e) { o.netz = false; dann = 3000; }
    liveLaeuft = false; if (!sicht || sicht.o !== o || o.weg) return;
    if (sicht.typ === 'warten') { if (o.dabei) return liveAuf(o); document.getElementById('wartet').textContent = o.netz ? 'Warte auf deinen Gegner' : `${Netz.weg() ? 'Kein Netz' : 'Der Server antwortet gerade nicht'}. Ich versuche es weiter.`; }
    else if (sicht.typ === 'spiel') liveZeile();
    liveTakt(o, liveOffen(o) && o.netz ? 0 : dann);
  }
  const liveOffen = o => { const l = evListe(o); return l.length !== o.sv.length || vorne(l, o.sv) !== l.length; };
  async function liveAustausch(o) {
    const k = await Profil.kennung(ich.code), l = evListe(o), n = vorne(l, o.sv), basis = { p_kennung: k, p_code: o.id }; let s;
    if (l.length !== n || o.sv.length !== n) {
      s = await Netz.ruf('live_senden', { ...basis, p_version: o.v, p_behalten: n, p_neu: l.slice(n) });
      if (s && s.ok) { o.sv = l; o.v = s.version; merke(o); return; }
    } else s = await Netz.ruf('live_stand', { ...basis, p_version: o.v });
    if (spiele[o.id] !== o) return;
    if (!s) return liveVorbei(o);
    liveKopf(o, s); if (s.ev) await liveNeues(o, s); merke(o);
  }
  /* Der Server hat einen anderen Stand: Fehlt dort nur Eigenes, wird es noch einmal gesendet, sonst gilt der Server */
  async function liveNeues(o, s) {
    const l = evListe(o), alt = o.sv, n = vorne(l, s.ev); o.v = s.version; o.sv = s.ev;
    /* gleich, oder eigene Würfe sind dort noch nicht angekommen (der Server hat dabei nichts zurückgenommen) */
    if (n === s.ev.length && (l.length === n || s.ev.length >= alt.length && l.slice(n).every(t => t[0] === 'ab'[o.ich]))) return zeigeLive(o);
    const ev = liveLesen(o, s.ev); if (!ev) { if (sicht && sicht.o === o && sicht.typ === 'spiel') sicht.meldung = 'Der Stand ist nicht lesbar'; return zeigeLive(o); }
    const auf = () => sicht && sicht.o === o && sicht.typ === 'spiel';
    if (n < l.length) { o.ev.splice(0, o.ev.length, ...ev); if (auf()) { sicht.meldung = `${gegnerVon(o)} hat korrigiert`; sicht.frage = 0; sicht.tipp = ''; } return zeigeLive(o); }
    for (let i = n; i < ev.length; i++) { o.ev.push(ev[i]); if (auf() && !document.hidden) { zeigeLive(o, true); if (i < ev.length - 1) await new Promise(r => setTimeout(r, 450)); } }
    zeigeLive(o);
  }
  function zeigeLive(o, neu) { if (!sicht || sicht.o !== o || sicht.typ !== 'spiel') return; const m = sicht.meldung; sicht.st = R.spiele(sicht.cfg, o.ev); zeichne(neu); if (neu && m) sicht.meldung = ''; }
  function liveZeile() { const o = sicht.o, e = document.getElementById('livezeile'); if (e) e.textContent = !o.netz ? (Netz.weg() ? 'Kein Netz' : 'Server antwortet nicht') + ', wird nachgesendet' : o.da === null || o.da > 15 ? `${gegnerVon(o)} ist gerade nicht da` : `${gegnerVon(o)} ist dabei`; }
  function liveVorbei(o) {
    if (sicht && sicht.o === o && sicht.typ === 'spiel' && sicht.st.ende) { o.weg = true; merke(o); return; }
    const offen = sicht && sicht.o === o, st = R.spiele({ punkte: o.punkte || 501, bo: o.bo || 1, spieler: 2 }, o.ev); o.weg = true;
    if (st && st.ende) { merke(o); return; }
    delete spiele[o.id]; Speicher.loeschen('computer', o.id); if (!offen) return;
    halt(); app.innerHTML = `<div class="blatt">${kopf('Live-Duell beendet')}<p>${esc(gegnerVon(o))} hat das Duell beendet, oder es ist abgelaufen.</p><button class="rot" data-a="start">Zum Start</button></div>`;
  }

  /* ---------- Profil ---------- */
  let pf = null;
  function profil(grund) {
    halt(); pf = { name: ich.name, bild: ich.bild ? { ...ich.bild } : Profil.zufall(Math.random()), avatar: null, zeigen: !!(typeof grund === 'object' && grund.neu), frage: '', grund: typeof grund === 'string' ? grund : '' }; profilZeichne(); window.scrollTo(0, 0);
  }
  function profilZeichne() {
    const n = document.getElementById('name'); if (n && app.querySelector('.profil')) pf.name = n.value; const c = ich.code, y = window.scrollY;
    app.innerHTML = `<div class="blatt profil">${kopf(c ? 'Dein Profil' : 'Profil anlegen')}${pf.grund ? `<p>${esc(pf.grund)}</p>` : ''}
      <div class="gesicht">${Profil.kopf(pf.bild, pf.name, 'gross')}</div><label for="name">Spielname<input type="text" id="name" maxlength="16" autocomplete="nickname" value="${esc(pf.name)}"></label>
      <div class="merkmale">${Object.entries(Profil.MERKMALE).map(([k, [t]]) => `<div><button data-a="merkmal" data-k="${k}" data-z="-1" aria-label="${t} zurück">‹</button><span>${t}</span><button data-a="merkmal" data-k="${k}" data-z="1" aria-label="${t} weiter">›</button></div>`).join('')}</div><button data-a="zufallsavatar">Zufällig</button>
      <p class="fehler" role="alert"></p><button class="rot" data-a="profilsichern">${c ? 'Speichern' : 'Profil anlegen'}</button><p class="leise">Name und Avatar sehen nur Spieler, mit denen du ein Duell hast. Ein Spitzname reicht.</p>
      ${c ? `<section class="duell"><h2>Dein Spielercode</h2><p>Damit öffnest du dein Profil auf jedem Gerät. Schreib ihn auf und gib ihn niemandem. Ohne ihn kommst du nach dem Leeren des Browsers nicht mehr an dein Profil.</p><div class="code zahl">${pf.zeigen ? c : c.replace(/-.*/, '-••••-••••-••••')}</div>
        <div class="zeile"><button data-a="codezeigen">${pf.zeigen ? 'Verdecken' : 'Code zeigen'}</button><button data-a="codekopieren">Kopieren</button></div>${ich.fort ? '<p>Dieses Profil gibt es auf dem Server nicht mehr.</p><button class="sisal" data-a="profilneu">Unter demselben Code neu anlegen</button>' : ''}</section>
        <div class="zeile"><button data-a="abmelden">${pf.frage === 'ab' ? 'Wirklich abmelden?' : 'Auf diesem Gerät abmelden'}</button><button data-a="profilweg">${pf.frage === 'weg' ? 'Endgültig löschen?' : 'Profil löschen'}</button></div>${pf.frage ? `<p>${pf.frage === 'weg' ? 'Profil, Werte und alle Duelle werden gelöscht, auch für deine Gegner.' : (ich.neu || ungesendet() ? 'Achtung: Es ist noch nicht alles gesendet und ginge verloren. ' : '') + 'Mit deinem Spielercode kommst du wieder hinein. Offene Spiele auf diesem Gerät werden gelöscht.'}</p>` : ''}`
      : `<section class="duell"><h2>Schon ein Profil?</h2><label for="spielercode">Spielercode<input type="text" id="spielercode" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="DART-7K3M-Q9TX-4HDP"></label><p id="codefehler" class="fehler" role="alert"></p><button class="sisal" data-a="profiloeffnen">${pf.frage === 'auf' ? 'Ja, Profil öffnen' : 'Profil öffnen'}</button></section>`}
      ${Netz.online ? '' : '<p class="leise">Demo: Das Profil liegt nur in diesem Browser. Andere Geräte gehen, sobald die App auf lehrkram.de läuft.</p>'}</div>`; window.scrollTo(0, y);
  }
  const ungesendet = () => Object.values(duelle).some(d => d.online && d[d.ich].ab && !d.hoch);
  async function leeren() {
    for (const [art, l] of [['duell', duelle], ['computer', spiele], ['trainingswerte', werte]]) for (const id of Object.keys(l)) { delete l[id]; await Speicher.loeschen(art, id); }
    for (const id of Object.keys(bilanz)) delete bilanz[id]; await Speicher.loeschen('geraet', 'bilanz'); offenesTraining = null; await Speicher.loeschen('training', 'offen'); tag = Tag.leer(); await Speicher.loeschen('geraet', 'tag');
    for (const k of ['code', 'codeZeit', 'neu', 'profilNeu', 'fort', 'bild']) delete ich[k]; ich.name = ''; geholt = false; netzText = ''; clearTimeout(warteUhr);
  }
  async function profilSichern() {
    const n = document.getElementById('name').value.trim().replace(/\s+/g, ' '); if (!n) return fehler('Bitte gib einen Spielnamen ein.');
    ich.name = n; ich.bild = Profil.sauber(pf.bild, n); ich.profilNeu = true; const neu = !ich.code; if (neu) { ich.code = Profil.codeNeu(); ich.codeZeit = 0; }
    geaendert(); clearTimeout(warteUhr); abgleich(); if (!neu) return einladung ? beitreten() : start();
    profil({ neu: true }); pf.grund = 'Dein Profil ist angelegt. Schreib dir jetzt den Spielercode auf.'; profilZeichne(); app.querySelector('section.duell').scrollIntoView({ block: 'center' });
    if (einladung) app.querySelector('section.duell').insertAdjacentHTML('beforeend', '<button class="rot" data-a="beitreten">Weiter zum Duell</button>');
  }
  async function profilOeffnen(b) {
    const e = document.getElementById('codefehler'), i = document.getElementById('spielercode'), c = Profil.codeLies(i.value), t = i.value; if (!c) { e.textContent = 'Der Code ist nicht vollständig. Er sieht so aus: DART-7K3M-Q9TX-4HDP'; return; }
    const daten = Object.keys(bilanz).length || Object.keys(tag.tage).length || Object.keys(werte).length || Object.values(duelle).some(d => !d.beispiel) || Object.keys(spiele).length;
    if (daten && pf.frage !== 'auf') { pf.frage = 'auf'; profilZeichne(); document.getElementById('spielercode').value = t; document.getElementById('codefehler').textContent = 'Spiele und Werte, die ohne Profil auf diesem Gerät liegen, werden dabei gelöscht.'; return; }
    b.disabled = true; let s; try { s = await Netz.ruf('profil_holen', { p_kennung: await Profil.kennung(c) }); } catch (x) { e.textContent = 'Der Server ist gerade nicht erreichbar.'; b.disabled = false; return; }
    if (!s) { e.textContent = 'Zu diesem Code gibt es kein Profil.'; b.disabled = false; return; }
    await leeren(); ich.code = c; uebernimm(s, true); geholt = true; if (einladung) beitreten(); else start(); abgleich();
  }

  function paket(d) {
    if (d.online) return einladen(d);
    halt(); const f = fertig(d, d.ich), t = R.packen({ code: d.id, seite: d.ich, punkte: d.punkte, bo: d.bo, name: d[d.ich].name, ev: f ? d[d.ich].ev : [] });
    const text = `${f ? 'Laggy Legs: Ich habe unser Duell gespielt.' : 'Laggy Legs: Ich fordere dich zum Fernduell!'} Kopiere diese Nachricht und füge sie in der App unter „Spielpaket einfügen“ ein.\n${t}`;
    app.innerHTML = `<div class="blatt">${kopf(f ? 'Spielpaket senden' : 'Freund einladen')}<p>${f ? 'Schick diese Nachricht deinem Gegner. Dein Ergebnis zeigt ihm die App erst, wenn er selbst fertig ist.' : 'Schick diese Einladung ab. Du kannst auch erst spielen und dann alles zusammen schicken.'}</p>
      <label for="pakettext">Nachricht<textarea id="pakettext" readonly rows="6">${esc(text)}</textarea></label><p class="fehler" role="status"></p><button class="rot" data-a="kopieren">Nachricht kopieren</button>${f ? '' : `<button data-a="werfen" data-id="${d.id}">Jetzt spielen</button>`}</div>`;
  }
  function einfuegen() {
    app.innerHTML = `<div class="blatt">${kopf('Spielpaket einfügen')}${namensfeld()}<label for="pakettext">Nachricht deines Gegners<textarea id="pakettext" rows="6" placeholder="LAGGY1:…"></textarea></label><p class="fehler" role="alert"></p><button class="rot" data-a="annehmen">Übernehmen</button></div>`;
  }
  function annehmen() {
    if (!nameLesen()) return;
    const o = R.auspacken(document.getElementById('pakettext').value); if (!o) return fehler('Das ist kein vollständiges Spielpaket. Kopiere die ganze Nachricht.');
    let d = duelle[o.code];
    if (d && d.ich === o.seite) return fehler('Das ist dein eigenes Paket. Du brauchst das von deinem Gegner.');
    if (d && (d.punkte !== o.punkte || d.bo !== o.bo)) return fehler('Das Paket passt nicht zu diesem Duell.');
    if (d && fertig(d, o.seite)) return fehler('Dieses Spiel hast du schon übernommen.');
    if (!d) { const i = o.seite === 'a' ? 'b' : 'a'; d = { art: 'duell', id: o.code, punkte: o.punkte, bo: o.bo, ich: i, freund: true, a: { name: '', ev: [] }, b: { name: '', ev: [] } }; d[i].name = ich.name; duelle[d.id] = d; }
    d[o.seite] = { name: o.name, ev: o.ev, ab: o.ev.length > 0 }; d.zeit = heute(); merke(d); start();
  }

  /* ---------- Spiel ---------- */
  function halt() { document.querySelectorAll('.knall').forEach(e => e.remove()); clearTimeout(uhr); clearTimeout(liveUhr); sicht = null; ort = ''; }
  function spielAuf(o) {
    halt(); const allein = o.art !== 'computer', ev = o.art === 'duell' ? o[o.ich].ev : o.ev;
    const cfg = o.art === 'training' ? Training.MODI[o.modus].zaehler : { punkte: o.punkte, bo: o.bo, spieler: allein ? 1 : 2 };
    sicht = { typ: 'spiel', o, allein, ev, cfg, st: R.spiele(cfg, ev), m: 1, tipp: '', frage: 0, meldung: '' };
    if (!sicht.st) { ev.length = 0; sicht.st = R.neu(cfg); }
    app.innerHTML = `<div class="spiel ${allein ? 'allein' : ''}"><div class="oben"><button class="still" data-a="start">‹ Start</button><span class="leise"><span id="legzeile"></span>${o.live ? '<br><span id="livezeile">Verbinde …</span>' : ''}</span></div>
      <div class="tafel" id="tafel"></div><div class="wurf" id="wurf"></div><div class="hinweis" id="hinweis" aria-live="polite"></div><div class="eingabe"><div class="brett">${Scheibe.svg()}</div><div class="pult"></div></div></div>`;
    zeichne(); computer();
  }
  const seite = (p, name, rest, legs, dran, extra, bild) => `<div class="seite p${p} ${dran ? 'dran' : ''}"><div class="wer"><span>${bild === undefined ? '' : Profil.kopf(bild, name, 'klein')}${esc(name)}</span><span>${legs}</span></div><div class="rest">${rest}</div><div class="leise">${extra}</div></div>`;
  const felder = (d, summe) => [0, 1, 2].map(i => `<span class="${d && d[i] ? '' : 'leer'}">${d && d[i] ? R.name(d[i]) : '·'}</span>`).join('') + `<span>${summe}</span>`;
  const avgVon = (legs, p) => { const l = []; legs.forEach(L => L.v[p].forEach((a, k) => l.push({ a, k }))); return 'Ø ' + komma(R.statistik(l).avg); };
  const saat = (leg, k, i) => leg * 1000 + k * 3 + i;

  function zeichne(neu) {
    const S = sicht, st = S.st, o = S.o, leg = st.legs.length - 1, wurzel = app.querySelector('.spiel'), bot = !S.allein && !o.mensch && !st.ende && st.p === (o.live ? 1 - o.ich : 1), dran = o.mensch ? `${st.p ? o.gegner : o.name} ist dran` : 'Du bist dran';
    const offen = st.d.reduce((x, d) => x + R.wert(d), 0), rest = p => st.rest[p] - (p === st.p ? offen : 0);
    wurzel.className = `spiel ${S.allein ? 'allein' : ''} m-${ich.eingabe} ${bot ? 'nurbrett' : ''}`;
    document.getElementById('legzeile').textContent = o.art === 'training' ? Training.MODI[o.modus].name : S.allein ? `${o[er(o)].name ? 'Gegen ' + o[er(o)].name : 'Fernduell'}, Leg ${leg + 1} von ${o.bo}` : `Leg ${leg + 1}, Best of ${o.bo}`;
    const darts = p => st.legs[leg].v[p].reduce((x, a) => x + a.n, 0) + (st.p === p ? st.d.length : 0);
    document.getElementById('tafel').innerHTML = S.allein
      ? seite(0, o.modus === 'scoring' ? 'Punkte' : o.modus ? 'Rest' : wer(o, o.ich).name, S.cfg.aufnahmen ? S.cfg.punkte - rest(0) : rest(0), '', false, `${avgVon(st.legs, 0)}<br>Aufnahme ${st.legs[leg].v[0].length + (st.ende ? 0 : 1)}${S.cfg.aufnahmen ? ' von ' + S.cfg.aufnahmen : ''}<br>${darts(0)} Darts im Leg`)
      : [0, 1].map(p => seite(p, p ? o.gegner : o.name, rest(p), `Legs ${st.stand[p]}`, !st.ende && st.p === p, `${avgVon(st.legs, p)}, ${darts(p)} Darts`)).join('');
    /* laufende Aufnahme oder, solange nichts geworfen ist, die letzte */
    const L = st.letzte, zeig = st.d.length ? { d: st.d, p: st.p, leg, k: st.legs[leg].v[st.p].length, t: offen } : L ? { d: L.a.d, p: L.p, leg: L.leg, k: st.legs[L.leg].v[L.p].length - 1, t: L.a.b ? 'Über' : L.a.p } : { d: null, t: 0, p: 0, leg: 0, k: 0 };
    document.getElementById('wurf').innerHTML = felder(zeig.d, zeig.t);
    Scheibe.pfeile(app.querySelector('.brett svg'), (zeig.d || []).map((d, i) => ({ d, p: zeig.p, saat: saat(zeig.leg, zeig.k, i) })), neu);
    const w = !st.ende && R.weg(rest(st.p), 3 - st.d.length), h = document.getElementById('hinweis');
    h.textContent = S.meldung || (st.ende ? '' : o.live && L && L.a.c && !st.d.length && !st.legs[leg].v[st.p].length ? `Leg für ${L.p ? o.gegner : o.name}! ${st.p === o.ich ? 'Du bist dran' : gegnerVon(o) + ' wirft'}` : bot ? `${o.live ? gegnerVon(o) : o.gegner} wirft` : w ? (o.mensch ? (st.p ? o.gegner : o.name) + ': ' : 'Checkout: ') + w.map(R.name).join(', ') : L && L.a.c && !st.d.length && !st.legs[leg].v[st.p].length ? `Leg beendet. ${dran}` : !st.d.length && L && L.a.b ? (o.mensch ? `Überworfen. ${dran}` : 'Überworfen') : dran);
    pult(bot);
  }
  const meinLetzter = o => o.ev.length > 0 && o.ev[o.ev.length - 1].w === o.ich;
  function pult(bot) {
    const S = sicht, st = S.st, e = app.querySelector('.pult'), modus = ich.eingabe, zu = st.d.length > 0;
    const kn = (a, t, c = '', x = '') => `<button data-a="${a}" class="${c}" ${x}>${t}</button>`;
    if (st.ende) {
      app.querySelector('.spiel').classList.add('m-tasten'); app.querySelector('.spiel').classList.remove('m-scheibe', 'nurbrett');
      const t = S.o.modus ? 'Fertig' : S.allein ? 'Alle Legs gespielt' : S.o.mensch || S.o.live ? esc(st.stand[0] > st.stand[1] ? S.o.name : S.o.gegner) + ' gewinnt!' : st.stand[0] > st.stand[1] ? 'Gewonnen!' : 'Verloren';
      e.innerHTML = `<div class="fertig"><h2>${t}</h2><p>${S.o.modus ? 'Stimmt alles?' : S.allein ? 'Nach dem Abgeben kannst du nichts mehr ändern.' : `${st.stand[0]} : ${st.stand[1]} Legs`}</p>${kn('abgeben', S.allein && !S.o.modus ? 'Spiel abgeben' : 'Zum Ergebnis', 'rot')}${S.o.live && !meinLetzter(S.o) ? '' : kn('zurueck', 'Letzten Wurf ändern')}</div>`; return;
    }
    if (S.o.live && bot) { e.innerHTML = meinLetzter(S.o) ? `<div class="zeile">${kn('zurueck', 'Meinen letzten Wurf ändern')}</div>` : ''; return; }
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
    if (S.o.live) { e = { ...e, w: S.o.ich }; liveTakt(S.o, 0); } S.ev.push(e); S.m = 1; S.tipp = ''; S.frage = 0; S.meldung = ''; sichern(); zeichne(!('summe' in e) && !e.auf); return true;
  }
  const dart = e => { if (sicht.typ === 'tag') return tagDart(e); if (sicht.o.live ? sicht.st.p !== sicht.o.ich : !sicht.allein && !sicht.o.mensch && sicht.st.p === 1) return; if (gib(e)) computer(); };
  function computer() {
    const S = sicht; clearTimeout(uhr); if (!S || S.allein || S.o.mensch || S.o.live || S.st.ende || S.st.p !== 1) return;
    uhr = setTimeout(() => { if (sicht !== S) return; gib({ ...R.wurf(S.st, R.streuung(S.o.avg), Math.random), c: 1 }); computer(); }, S.st.d.length ? 750 : 1100);
  }
  function zurueck() {
    if (sicht.typ === 'tag') return tagZurueck();
    const S = sicht; clearTimeout(uhr); if (S.o.live) { if (!meinLetzter(S.o)) return; liveTakt(S.o, 0); }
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
    halt(); const e = ergebnis(o); sicht = { typ: 'relive', o, e, kurz: !!kurz, tempo: 1, lauf: true, i: 0 };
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
    const bis = [[], []]; S.e.folge.slice(0, b.n + (b.voll ? 1 : 0)).forEach(x => bis[x.p].push(x));
    document.getElementById('tafel').innerHTML = [0, 1].map(p => seite(p, S.e.namen[p], rest[p], `Legs ${stand[p]}`, p === f.p, 'Ø ' + komma(R.statistik(bis[p]).avg), S.e.bilder[p] || null)).join('');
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
    const b = S.b[S.i], f = S.e.folge[b.n]; if (S.i >= S.b.length - 1) { S.lauf = false; S.o.gesehen = true; merke(S.o); return steuer(); }
    uhr = setTimeout(() => { if (sicht !== S) return; S.i++; zeigBild(true); weiter(); }, (b.voll ? f.nachher ? 2800 : f.a.p >= 100 ? 1900 : 1300 : 700) / S.tempo);
  }
  function springe(z) { const S = sicht; let i = S.i; do i += z; while (i > 0 && i < S.b.length - 1 && !S.b[i].voll); S.i = Math.max(0, Math.min(S.b.length - 1, i)); zeigBild(); weiter(); }

  /* ---------- Ergebnis ---------- */
  function ergebnisAuf(o) {
    halt(); const e = ergebnis(o), s = [0, 1].map(p => R.statistik(e.folge.filter(f => f.p === p)));
    o.gesehen = true; o.zu = true; merke(o); if (buche(o)) geaendert();
    const q = x => x.dv ? x.dt / x.dv * 100 : NaN, z = [['Average', 'avg', 1], ['Erste 9 Darts', 'erste9', 1], ['Doppelquote', q, 0, ' %'], ['Höchstes Finish', 'check', 0], ['Beste Aufnahme', 'best', 0], ['180er', 'h180', 0], ['140 bis 179', 'h140', 0], ['100 bis 139', 'h100', 0]];
    const wert = (x, f) => typeof f === 'function' ? f(x) : x[f], txt = (x, n, t = '') => Number.isNaN(x) ? '–' : komma(x, n) + t;
    app.innerHTML = `<div class="sieg">${Profil.kopf(e.bilder[e.sieger], e.namen[e.sieger], 'gross')}<h1>${esc(e.namen[e.sieger])} gewinnt</h1><div class="stand">${e.stand[0]} : ${e.stand[1]}</div></div><div class="blatt">
      <div class="vergleich"><div><strong>${esc(e.namen[0])}</strong><span></span><strong style="text-align:right">${esc(e.namen[1])}</strong></div>${z.map(([t, f, n, u]) => { const [a, b] = s.map(x => wert(x, f)); return `<div><b class="${a > b ? 'plus' : ''}">${txt(a, n, u)}</b><span class="leise">${t}</span><b class="${b > a ? 'plus' : ''}">${txt(b, n, u)}</b></div>`; }).join('')}</div>
      <div class="legs"><h2>Legs</h2>${e.legs.map((l, i) => { const f = e.folge.filter(x => x.leg === i), g = f.filter(x => x.p === l.sieger), c = g[g.length - 1]; return `<div><span>Leg ${i + 1}: ${esc(e.namen[l.sieger])}</span><span>${g.reduce((x, y) => x + y.a.n, 0)} Darts${c && c.a.c ? `, ${c.a.p} aus` : ''}</span></div>`; }).join('')}</div>
      <p class="leise">Gezählt sind nur die Aufnahmen bis zur Entscheidung. Die Doppelquote braucht Eingaben pro Dart.</p>
      <div class="zeile"><button class="sisal" data-a="relive" data-id="${esc(o.id)}">Re-Live</button>${o.art === 'computer' && !o.live ? `<button data-a="revanche" data-id="${esc(o.id)}">Revanche</button>` : ''}<button data-a="start">Zum Start</button></div></div>`;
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
    start, neuduell: neuDuell, neucomputer: neuComputer, neuzuzweit: neuZuZweit, training, tag: () => tagSeite(), tagauf: () => tagAuf(false), tagretten: () => tagAuf(true), tagweiter: tagWeiter,
    tagneu(b) { if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = `Wirklich bei 0 beginnen?`; return; } Tag.rettungEnde(tag, heuteTag(), false, Date.now()); tagMerke(); geaendert(); tagSeite(true); },
    monat(b) { kal += +b.dataset.z; tagSeite(true); }, beitreten, beitritt, profil: () => profil(), profilsichern: profilSichern, profiloeffnen: profilOeffnen, teilen: b => teilen(finde(b.dataset.id)),
    merkmal(b) { const k = b.dataset.k, n = Profil.MERKMALE[k][1]; pf.bild[k] = (pf.bild[k] + +b.dataset.z + n) % n; app.querySelector('.gesicht').innerHTML = Profil.kopf(pf.bild, '', 'gross'); },
    zufallsavatar() { pf.bild = Profil.zufall(Math.random()); app.querySelector('.gesicht').innerHTML = Profil.kopf(pf.bild, '', 'gross'); },
    codezeigen() { pf.zeigen = !pf.zeigen; profilZeichne(); }, async codekopieren(b) { try { await navigator.clipboard.writeText(ich.code); b.textContent = 'Kopiert'; } catch (e) { pf.zeigen = true; profilZeichne(); } },
    profilneu() { delete ich.fort; ich.codeZeit = 0; Object.values(duelle).forEach(d => { if (d.online && !beide(d)) { delete duelle[d.id]; Speicher.loeschen('duell', d.id); } }); geaendert(); start(); },
    async abmelden() { if (pf.frage !== 'ab') { pf.frage = 'ab'; return profilZeichne(); } await leeren(); await merkeIch(); start(); },
    async profilweg(b) { if (pf.frage !== 'weg') { pf.frage = 'weg'; return profilZeichne(); } b.disabled = true; try { await Netz.ruf('profil_loeschen', { p_kennung: await Profil.kennung(ich.code) }); } catch (e) { b.disabled = false; return fehler('Der Server ist gerade nicht erreichbar. Es wurde nichts gelöscht.'); } await leeren(); await merkeIch(); start(); },
    trainieren: b => trainieren(b.dataset.id, optVon(b.dataset.id)), trainingweiter: () => trainingAuf(offenesTraining), trainingweg() { offenesTraining = null; Speicher.loeschen('training', 'offen'); training(); },
    tgib(b) { const o = sicht.o; if (Training.stand(o.modus, o.opt, o.ev, o.saat).ende) return; o.ev.push(+b.dataset.n); sichern(); trainingZeichne(); },
    tzurueck() { sicht.o.ev.pop(); sichern(); trainingZeichne(); }, tweg() { ich.weg = !ich.weg; merkeIch(); trainingZeichne(); }, tfertig: () => trainingFertig(sicht.o), einfuegen, anlegen, annehmen,
    wahl(b) {
      const f = b.dataset.f, w = b.dataset.w;
      if (f === 'eingabe') { ich.eingabe = w; merkeIch(); if (sicht.typ === 'tag') return tagZeichne(); sicht.tipp = ''; sicht.meldung = ''; return zeichne(); }
      if (f.startsWith('opt-')) { ich.tr = { ...ich.tr, [f.slice(4)]: w }; merkeIch(); return training(); }
      if (f === 'design') { ich.design = w; merkeIch(); design(); return start(true); }
      if (f === 'gegner' || f === 'beginnt' || f === 'wann') form[f] = w; else { ich[f] = +w; merkeIch(); }
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); staerke();
    },
    revanche(b) { /* zu zweit beginnt diesmal der andere */
      const o = finde(b.dataset.id); if (o.mensch) return zweier([o.gegner, o.name], 1 - o.ich, o.punkte, o.bo);
      const s = { ...o, id: kennung(), ev: [], zu: false, gesehen: false, zeit: heute() }; spiele[s.id] = s; spielAuf(s);
    },
    werfen: b => spielAuf(finde(b.dataset.id)), computerweiter: b => spielAuf(finde(b.dataset.id)),
    liveauf: b => liveAuf(finde(b.dataset.id)),
    async liveweg(b) {
      const o = finde(b.dataset.id); if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = o.dabei ? 'Für beide beenden?' : 'Wirklich?'; return; }
      b.disabled = true; try { await Netz.ruf('live_weg', { p_kennung: await Profil.kennung(ich.code), p_code: o.id }); } catch (e) { b.disabled = false; b.textContent = Netz.weg() ? 'Geht nur mit Netz' : 'Server antwortet nicht'; return; } delete spiele[o.id]; await Speicher.loeschen('computer', o.id); start();
    },
    computerweg(b) { delete spiele[b.dataset.id]; Speicher.loeschen('computer', b.dataset.id); start(); },
    weg(b) { if (!b.dataset.sicher) { b.dataset.sicher = 1; b.textContent = 'Wirklich entfernen?'; return; } const d = duelle[b.dataset.id]; if (d.online && d.da) { b.disabled = true; Profil.kennung(ich.code).then(k => Netz.ruf('duell_weg', { p_kennung: k, p_code: d.id })).then(() => { delete duelle[d.id]; Speicher.loeschen('duell', d.id); start(); }).catch(() => { b.textContent = Netz.weg() ? 'Geht nur mit Netz' : 'Server antwortet nicht'; }); return; }
      delete duelle[b.dataset.id]; Speicher.loeschen('duell', b.dataset.id); Speicher.speichern('geraet', 'beispiele', 1); start(); },
    paket: b => paket(finde(b.dataset.id)),
    async kopieren() { const t = document.getElementById('pakettext'), e = app.querySelector('.fehler'); try { await navigator.clipboard.writeText(t.value); e.textContent = 'Kopiert. Jetzt in WhatsApp oder einen anderen Messenger einfügen.'; } catch (x) { t.focus(); t.select(); e.textContent = 'Kopieren ging nicht automatisch. Der Text ist markiert, bitte von Hand kopieren.'; } },
    testgegner(b) { const d = finde(b.dataset.id); d[er(d)].ev = R.botAllein(d.avg, d.punkte, d.bo, Math.random); d[er(d)].ab = true; d.zeit = heute(); merke(d); start(); },
    relive: b => relive(finde(b.dataset.id)), relivekurz: b => relive(finde(b.dataset.id), true), ergebnis: b => ergebnisAuf(finde(b.dataset.id)),
    zahl: b => dart({ s: +b.dataset.s, m: sicht.m }), daneben: () => dart({ s: 0, m: 1 }), mal(b) { sicht.m = sicht.m === +b.dataset.m ? 1 : +b.dataset.m; sicht.typ === 'tag' ? tagZeichne() : pult(); },
    zurueck, ziffer(b) { const S = sicht, t = (S.tipp + b.dataset.z).replace(/^0+(?=\d)/, ''); S.meldung = ''; if (+t <= 180) S.tipp = t; pult(); }, loesch() { sicht.tipp = ''; pult(); }, summe: summeOk, ueber: () => dart({ summe: 0, b: 1 }),
    check: b => dart({ summe: sicht.frage, n: +b.dataset.n }), nein() { sicht.frage = 0; sicht.tipp = ''; pult(); }, aufgeben: () => gib({ auf: 1 }),
    abgeben() { const S = sicht, o = S.o; if (o.modus) return trainingFertig(o); if (!S.allein) return ergebnisAuf(o); o[o.ich].ab = true; sichern(); if (buche(o)) geaendert(); if (o.online) { halt(); abgleich(); return o[er(o)].name ? start() : einladen(o); } o.freund && !fertig(o, er(o)) ? paket(o) : start(); },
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
  document.addEventListener('keydown', e => { /* Tastatur am Rechner: Summe tippen */
    if (!sicht || sicht.typ !== 'spiel' || ich.eingabe !== 'summe' || sicht.st.ende || sicht.frage || sicht.st.d.length) return;
    if (/^\d$/.test(e.key)) tu.ziffer({ dataset: { z: e.key } }); else if (e.key === 'Enter') { e.preventDefault(); summeOk(); } else if (e.key === 'Backspace') { sicht.tipp = sicht.tipp.slice(0, -1); pult(); }
  });

  /* ---------- Beispiele beim ersten Öffnen ---------- */
  function beispiele() {
    const s = (n, avg, saat) => ({ name: n, ev: R.botAllein(avg, 501, 3, R.zufall(saat)), ab: true }), t = heute();
    for (const d of [
      { id: 'MAXMTN', a: s('Du', 58, 11), b: s('Mia', 56, 23), zeit: t - 1 }, { id: 'KAFFEE', a: s('Jonas', 45, 5), b: { name: 'Du', ev: [] }, zeit: t - 2, ich: 'b' }
    ]) { const x = { art: 'duell', punkte: 501, bo: 3, ich: 'a', beispiel: true, avg: 45, ...d }; duelle[x.id] = x; merke(x); }
    Speicher.speichern('geraet', 'beispiele', 1);
  }
  (async () => {
    Object.assign(ich, await Speicher.laden('geraet', 'ich') || {}); design(); Object.assign(bilanz, await Speicher.laden('geraet', 'bilanz') || {}); if (ich.bild) ich.bild = Profil.sauber(ich.bild, ich.name);
    const h = /^#([A-HJ-NP-Z2-9]{6})$/i.exec(location.hash); if (h && Netz.online) { einladung = h[1].toUpperCase(); history.replaceState(null, '', location.pathname); }
    for (const { id } of await Speicher.liste('duell')) { const d = await Speicher.laden('duell', id); if (d && d.a && d.b && partie(d, 'a') && partie(d, 'b')) duelle[id] = d; }
    for (const { id } of await Speicher.liste('computer')) { const s = await Speicher.laden('computer', id); if (s && Array.isArray(s.ev)) spiele[id] = s; }
    for (const { id } of await Speicher.liste('trainingswerte')) { const w = await Speicher.laden('trainingswerte', id); if (w && Array.isArray(w.letzte)) werte[id] = w; }
    { const g = await Speicher.laden('geraet', 'tag'); if (g && g.tage && g.gerettet) tag = { ...Tag.leer(), ...g }; }
    const t = await Speicher.laden('training', 'offen'); if (t && Training.MODI[t.modus] && Array.isArray(t.ev) && t.ev.length) offenesTraining = t;
    if (!await Speicher.laden('geraet', 'beispiele')) beispiele();
    for (const o of [...Object.values(duelle), ...Object.values(spiele)]) buche(o);
    if (einladung) beitreten(); else start();
    abgleich(); addEventListener('online', abgleich); document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (ort === 'start') start(true); else if (ort === 'tag') tagSeite(true); abgleich(); });
    setInterval(() => { if (Netz.online && ort === 'start' && !document.hidden) abgleich(); }, 60000);
    if (Netz.online && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* dann eben ohne Offline-Start */ });
  })();
})();
