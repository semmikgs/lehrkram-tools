/* Spielablauf im Browser: Eingabe, Vorhersage, Glaettung, Bedienoberflaeche, Ton. */
(function () {
  const R = Regeln, $ = i => document.getElementById(i), TF = Modelle.TEAMF;
  const F = i => Modelle.uiFarbe(spieler[i]).f, SIGNALE = { ahoi: 'Ahoi!', frieden: 'Frieden?', hilfe: 'Hilfe!', angriff: 'Angriff!', sammeln: 'Zu mir!', ja: 'Frieden!', nein: 'Niemals!', komme: 'Ich komme!', wut: 'Na warte!', verrat: 'Verräter!' };
  const ANIM = !matchMedia('(prefers-reduced-motion:reduce)').matches;
  let opt = { ich: { name: '', farbe: 0, wappen: 'schaedel', muster: 'streifen' }, r: {}, grafik: 'auto', lat: 80, ton: true, kugelblick: ANIM }; try { opt = Object.assign(opt, JSON.parse(localStorage.getItem('kanonenbucht') || '{}')); } catch (e) { /* Speicher gesperrt */ }
  const merken = () => { try { localStorage.setItem('kanonenbucht', JSON.stringify(opt)); } catch (e) { /* egal */ } };
  let A; try { A = Anzeige($('bild')); } catch (e) { $('fehler').hidden = false; return; }

  /* ---------- Ton: alles erzeugt, keine Dateien ---------- */
  let ac = null, rausch;
  const ton = { an() { if (ac || !opt.ton) return; try { ac = new (window.AudioContext || window.webkitAudioContext)(); rausch = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = rausch.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { ac = null; } },
    r(l, f1, f2, dauer, q) { if (!ac || !opt.ton || l < .01) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime; s.buffer = rausch; f.type = 'lowpass'; f.Q.value = q || 1; f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dauer); v.gain.setValueAtTime(l, t); v.gain.exponentialRampToValueAtTime(.001, t + dauer); s.connect(f); f.connect(v); v.connect(ac.destination); s.start(t, Math.random() * .3, dauer); },
    p(l, a, b, dauer, typ, spaet) { if (!ac || !opt.ton || l < .01) return; const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + (spaet || 0); o.type = typ || 'sine'; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dauer); v.gain.setValueAtTime(0, ac.currentTime); v.gain.setValueAtTime(l, t); v.gain.exponentialRampToValueAtTime(.001, t + dauer); o.connect(v); v.connect(ac.destination); o.start(t); o.stop(t + dauer); },
    schuss(l) { ton.r(.5 * l, 1400, 90, .45); ton.p(.5 * l, 130, 38, .35); }, platsch(l) { ton.r(.12 * l, 2600, 500, .3); }, treffer(l) { ton.r(.35 * l, 3200, 200, .22, 4); ton.p(.25 * l, 210, 70, .16, 'triangle'); }, muenze() { ton.p(.12, 990, 990, .08, 'square'); ton.p(.12, 1320, 1320, .22, 'square', .08); }, jubel() { [523, 659, 784, 1047].forEach((f, i) => ton.p(.16, f, f, .25, 'triangle', i * .1)); }, ruf() { ton.p(.12, 520, 700, .12, 'triangle'); } };

  /* ---------- Zustand ---------- */
  let netz, ich = -1, pakete = [], rt = 0, vor = null, offen = [], seq = 0, rest = 0, versatz = { x: 0, z: 0, k: 0 }, kugeln = [], ereignisse = [], hilfe = [null, null], letzt = null, spieler = [], laeuft = false, blasen = {}, uhr = 0, schwarz = {}, info = {};
  const freund = i => i === ich || info.teams && spieler[i].team === spieler[ich].team || letzt.fr.indexOf(Math.min(i, ich) + '-' + Math.max(i, ich)) >= 0;
  const ein = { ruder: 0, segel: 1, feuer: 0 }, tasten = {}; let taste = false;
  /* st = Startdaten aus der Lobby; ohne st laeuft hinter dem Menue eine Partie nur mit Computergegnern */
  function szene(st) {
    const mit = !!st; ich = mit ? st.ich : -1; spieler = mit ? st.spieler : [Object.assign({}, opt.ich, { team: -1, bot: 'mutig' })].concat([1, 2, 3].map(i => ({ name: '', farbe: (opt.ich.farbe + i) % 8, wappen: Modelle.WAPPEN[i * 2 - 1], muster: Modelle.MUSTER[i], team: -1, bot: 'mutig' })));
    netz = st && st.netz ? st.netz : Netz(Object.assign({ modus: 'schatz', laenge: 'lang' }, st, { spieler, ich, verzoegerung: mit ? opt.lat : 0 })); info = netz.info; netz.beiPaket = paket; pakete = []; rt = 0; vor = null; offen = []; seq = 0; rest = 0; versatz = { x: 0, z: 0, k: 0 }; kugeln = []; ereignisse = []; blasen = {}; letzt = null; schwarz = {}; ein.segel = 1; ein.ruder = 0; ein.feuer = 0; pAlt = '';
    A.neu(spieler, info); schilder(); segelZeigen(); laeuft = mit; $('hud').hidden = !mit; $('ende').hidden = true; $('mehr').hidden = true; $('signale').hidden = true; $('ruf').setAttribute('aria-expanded', false); $('windkasten').hidden = !(mit && st.wind); $('meldung').textContent = '';
    $('laderaum').hidden = info.modus !== 'schatz'; $('inseln').hidden = info.modus !== 'insel'; document.querySelector('[data-w=frieden]').hidden = info.teams; document.querySelector('[data-w=sammeln]').hidden = !info.teams;
    if (mit) melden({ schatz: 'Sammle Truhen und bring sie zum Ring in deinen Hafen', death: 'Jeder gegen jeden: Feuer frei!', team: 'Team ' + (TF[spieler[ich].team] || TF[0]).n + ': Versenkt die anderen!', insel: 'Fahr in die Ringe und erobere Inseln für dein Team' }[info.modus], 5);
  }
  /* Neues Paket vom Server: eigenes Schiff zuruecksetzen und noch unbestaetigte Eingaben nachspielen. */
  function paket(p) {
    pakete.push(p); if (pakete.length > 40) pakete.shift(); if (!rt) rt = p.t - .1; for (const e of p.ev) ereignisse.push(e); letzt = p;
    if (ich < 0) return; const s = Object.assign({}, p.s[ich]), alt = vor;
    offen = offen.filter(e => e.seq > s.ack); for (const e of offen) R.schiffSchritt(s, e, p.wind, netz.hin); vor = s;
    if (alt) { const dx = alt.x - s.x, dz = alt.z - s.z; if (Math.hypot(dx, dz) < 9) { versatz.x += dx; versatz.z += dz; versatz.k += R.diff(alt.kurs, s.kurs); } else versatz = { x: 0, z: 0, k: 0 }; } punkte(p);
  }
  function andere() { /* fremde Schiffe leicht in der Vergangenheit, zwischen zwei Paketen gemittelt */
    let a = pakete[0], b = a; for (let i = 1; i < pakete.length; i++) { b = pakete[i]; if (b.t >= rt) break; a = b; }
    const u = b.t > a.t ? R.klemm((rt - a.t) / (b.t - a.t), 0, 1.5) : 0;
    return b.s.map((s, i) => { const q = a.s[i], sp = Math.hypot(s.x - q.x, s.z - q.z) > 9, v = sp ? 1 : u; return Object.assign({}, s, { x: q.x + (s.x - q.x) * v, z: q.z + (s.z - q.z) * v, kurs: q.kurs + R.diff(s.kurs, q.kurs) * v }); });
  }
  const laut = (x, z) => { if (ich < 0) return 0; const d = Math.hypot(x - vor.x, z - vor.z); return R.klemm(1 - d / 90, 0, 1); };
  function eigenerSchuss(s, seite, w) { const d = letzt ? 0 : 0; if (opt.kugelblick) A.schwenken(seite); for (const k of R.breitseite(s, seite, w)) kugeln.push(Object.assign(k, { alter: -k.t + d, laut: 1 })); }
  function ereignis(e) {
    const mein = ich >= 0 && e.wer === ich;
    if (e.art === 'schuss' && !mein) for (const k of e.kugeln) kugeln.push(Object.assign(k, { alter: rt - k.t0, laut: laut(k.x, k.z) }));
    if (e.art === 'treffer') { kugeln = kugeln.filter(k => k.id !== e.kugel); if (!schwarz[e.kugel]) { A.splitter(e.x, e.y, e.z, mein); ton.treffer(laut(e.x, e.z)); } delete schwarz[e.kugel]; if (mein && navigator.vibrate) try { navigator.vibrate(40); } catch (x) { /* egal */ } }
    if (e.art === 'versenkt') { A.explosion(e.x, e.z); ton.schuss(laut(e.x, e.z)); if (mein) melden('Versenkt! Neues Schiff in 5 Sekunden', 4); else if (ich >= 0 && e.von === ich) melden(spieler[e.wer].name + ' versenkt! Hol dir die Beute', 3); }
    if (e.art === 'truhe') { A.gold(e.x, e.z, 10); if (mein) { ton.muenze(); melden(letzt.s[ich].truhen >= R.MAXTRUHEN ? 'Laderaum voll, ab nach Hause!' : 'Truhe an Bord', 2); } }
    if (e.art === 'abgabe') { A.gold(e.x, e.z, 14 * e.n); if (mein) { ton.jubel(); melden(e.n + (e.n > 1 ? ' Truhen' : ' Truhe') + ' in Sicherheit', 2.5); } }
    if (e.art === 'signal') { blasen[e.wer] = { t: uhr + 3, was: e.was }; if (ich >= 0 && !mein && schild[e.wer].d.style.display === 'none' && (!spieler[e.wer].bot || info.teams && freund(e.wer))) melden(spieler[e.wer].name + ': ' + SIGNALE[e.was], 2.5); if (ich >= 0 && laut(...(o => [o.x, o.z])(letzt.s[e.wer])) > .25) ton.ruf(); }
    if (e.art === 'vertrag' && ich >= 0 && (e.a === ich || e.b === ich)) melden('Frieden mit ' + spieler[e.a === ich ? e.b : e.a].name + ' für 45 Sekunden', 3);
    if (e.art === 'verrat' && mein) melden('Du hast den Frieden gebrochen!', 3);
    if (e.art === 'zurueck' && mein) { ein.segel = 1; segelZeigen(); }
    if (e.art === 'ende') { if (ich >= 0) ende(e); else szene(null); return; }
    if (ich >= 0 && (e.art === 'erobert' || e.art === 'verloren')) { const wir = e.team === spieler[ich].team, erob = e.art === 'erobert', n = ['Vulkan', 'Dorfinsel', 'Leuchtturm', 'Totenkopfinsel', 'Palmeninsel'][e.insel]; if (erob || wir) melden(n + (erob ? wir ? ' erobert!' : ' geht an Team ' + TF[e.team].n : ' verloren!'), 2.5); if (erob && wir) ton.jubel(); }
  }
  function kugelTakt(dt, schiffe) {
    const a = {}, b = {}; kugeln = kugeln.filter(k => {
      const alt = k.alter; k.alter += dt; if (k.alter < 0) return true; if (alt < 0 || !k.los) { k.los = 1; A.schussrauch(k, k.von === ich); ton.schuss(k.laut * (k.von === ich ? .6 : .45)); }
      R.kugelOrt(k, Math.max(0, alt), a); R.kugelOrt(k, k.alter, b); k.spur = (k.spur || 0) + dt; if (k.spur > (A.grad ? .035 : .07)) { k.spur = 0; A.spur(b.x, b.y, b.z, k.von === ich); } if (b.y <= 0) { A.platsch(b.x, b.z); ton.platsch(laut(b.x, b.z)); return false; }
      if (R.trifftInsel(b, netz.hin)) { A.staub(b.x, b.y, b.z); return false; }
      if (k.von === ich) for (const s of schiffe) if (s.id !== ich && !(s.tot > 0) && !(info.teams && freund(s.id)) && R.trifftSchiff(a, b, s)) { schwarz[k.id] = 1; A.splitter(b.x, Math.max(1, b.y), b.z); ton.treffer(laut(b.x, b.z)); return false; }
      return true;
    });
  }

  /* ---------- Hauptschleife ---------- */
  let vorher = 0, bilder = 0, zeitB = 0, langsam = 0;
  function takt(dt) {
    uhr += dt; netz.verzoegerung = ich >= 0 ? opt.lat : 0; netz.takt(dt); if (!pakete.length) return;
    if (ich >= 0 && vor && laeuft) { rest += dt; while (rest >= R.TICK) { rest -= R.TICK; const e = { seq: ++seq, ruder: Math.round(ein.ruder * 100) / 100, segel: ein.segel, feuer: 0, ziel: 0 };
      if (ein.feuer) { const f = ein.feuer; if (!(f > 0 ? vor.bb : vor.sb) && !(vor.tot > 0)) { e.feuer = f; const h = hilfe[f > 0 ? 0 : 1]; e.ziel = h ? h.w : 0; } ein.feuer = 0; }
      offen.push(e); netz.eingabe(e); const s = R.schiffSchritt(vor, e, letzt.wind, netz.hin); if (s) eigenerSchuss(vor, s, e.ziel); } }
    const soll = pakete[pakete.length - 1].t - .1; rt += dt; rt += (soll - rt) * Math.min(1, dt * 3); if (Math.abs(soll - rt) > .6) rt = soll;
    while (ereignisse.length && ereignisse[0].t <= rt + .03) { ereignis(ereignisse.shift()); if (!letzt) return; }
    const schiffe = andere(); let zh = null;
    if (ich >= 0 && vor) { const f = Math.exp(-dt * 9); versatz.x *= f; versatz.z *= f; versatz.k *= f; const u = rest, s = schiffe[ich]; Object.assign(s, { x: vor.x + Math.sin(vor.kurs) * vor.v * u + versatz.x, z: vor.z + Math.cos(vor.kurs) * vor.v * u + versatz.z, kurs: vor.kurs + vor.dreh * u + versatz.k, v: vor.v, dreh: vor.dreh, bb: vor.bb, sb: vor.sb, tot: letzt.s[ich].tot, segel: ein.segel });
      const feinde = schiffe.filter(o => !freund(o.id)); hilfe = [R.zielen(s, 1, feinde), R.zielen(s, -1, feinde)]; zh = s.tot > 0 ? null : [s.bb ? null : hilfe[0], s.sb ? null : hilfe[1]]; }
    kugelTakt(dt, schiffe); const not = ich >= 0 && (letzt.s[ich].truhen > 0 || letzt.s[ich].rumpf < 40); A.bild({ inseln: letzt.ins, haefen: not ? spieler.map((_, i) => i).filter(i => i === ich || info.teams && freund(i)) : null, schiffe, truhen: letzt.tr, kugeln, ich, zielhilfe: zh, ruhig: !ANIM }, dt); if (ich >= 0) hud(schiffe, zh);
  }
  function schleife(t) {
    requestAnimationFrame(schleife); const dt = Math.min(.1, (t - vorher) / 1000 || .016); vorher = t; if (document.hidden) return; takt(dt);
    bilder++; zeitB += dt; if (zeitB > 1) { const f = bilder / zeitB; if (ich >= 0) $('messung').textContent = Math.round(f) + ' Bilder/s, ' + (netz.ping !== undefined ? netz.ping + ' ms' : opt.lat + ' ms, ' + netz.kbs.toFixed(0) + ' kB/s'); if (opt.grafik === 'auto' && uhr > 3) { langsam = f < 38 ? langsam + 1 : 0; if (langsam > 2 && A.grad > 0) { A.stufe(A.grad - 1); langsam = -2; } } bilder = 0; zeitB = 0; }
  }

  /* ---------- Anzeige ueber dem Bild ---------- */
  let schild = []; const karte = $('karte'), kc = karte.getContext('2d');
  function schilder() { $('schilder').textContent = ''; schild = spieler.map((p, i) => { const d = document.createElement('div'); d.className = 'schild'; d.innerHTML = '<b class="blase" hidden></b><span></span><i><u></u></i>'; d.children[1].textContent = i === ich ? '' : p.name; d.children[2].hidden = i === ich || ich < 0; d.children[2].firstChild.style.background = ich < 0 ? '#fff' : F(i); $('schilder').appendChild(d); return { d, b: d.children[0], n: d.children[1], u: d.children[2].firstChild }; }); }
  function hud(l, zh) {
    l.forEach((s, i) => { const o = schild[i], p = A.projektion(s.x, i === ich ? 4.5 : 11, s.z), bl = blasen[i], da = p.da && s.tot <= 0 && p.x > -60 && p.x < innerWidth + 60 && (i !== ich || bl && bl.t > uhr) && Math.hypot(s.x - l[ich].x, s.z - l[ich].z) < 110; o.d.style.display = da ? '' : 'none'; if (!da) return; o.d.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + Math.max(60, p.y).toFixed(1) + 'px) translate(-50%,-100%)'; o.u.style.width = s.rumpf + '%'; const an = bl && bl.t > uhr; o.b.hidden = !an; if (an) o.b.textContent = SIGNALE[bl.was]; o.n.className = freund(i) ? info.teams ? 'team' : 'freund' : ''; });
    const s = l[ich], r = letzt.s[ich].rumpf; $('rumpf').style.width = r + '%'; $('rumpf').style.background = r < 30 ? '#ff5a3c' : r < 60 ? '#ffb52e' : '#4fd07a'; $('rumpftext').textContent = 'Rumpf ' + r; const tr = $('laderaum').children; for (let i = 0; i < 3; i++) tr[i].className = i < letzt.s[ich].truhen ? 'voll' : '';
    [['bb', 0], ['sb', 1]].forEach(([k, i]) => { const b = $(k), v = s[k]; b.style.setProperty('--l', (1 - v / R.LADEZEIT) * 100 + '%'); b.className = 'kanone' + (v ? ' laedt' : zh && zh[i] ? ' ziel' : ''); });
    if (letzt.rest !== null) { $('uhr').hidden = false; $('uhr').textContent = Math.floor(letzt.rest / 60) + ':' + String(letzt.rest % 60).padStart(2, '0'); } else $('uhr').hidden = true;
    let drin = null; if (letzt.ins) letzt.ins.forEach((q, i) => { const o = R.INSELN[i], c = $('inseln').children[i]; c.style.background = q.b >= 0 ? TF[q.b].f : '#dfe9ee'; c.className = q.a === 2 ? 'streit' : ''; if (Math.hypot(s.x - o.x, s.z - o.z) < o.r + R.RING) drin = q; });
    $('erobern').hidden = !drin || s.tot > 0; if (drin) { const wir = spieler[ich].team; $('erobern').textContent = drin.a === 2 ? 'Umkämpft! Vertreibt den Gegner' : drin.b === wir ? 'Gesichert' : drin.b >= 0 ? 'Gegner verdrängen ' + Math.round((1 - drin.f) * 100) + ' %' : 'Erobern ' + Math.round(drin.f * 100) + ' %'; }
    $('meldung').className = meldT > uhr ? 'an' : ''; if (s.tot > 0) { melden('Neues Schiff in ' + Math.ceil(s.tot), .4); }
    /* Karte: vorn ist oben */
    const D = karte.width, m = D / 2, k = m / 95, a = A.blick, ca = Math.cos(a), sa = Math.sin(a), P = (x, z) => { const dx = x - s.x, dz = z - s.z; return [m - (dx * ca - dz * sa) * k, m - (dx * sa + dz * ca) * k]; }, punkt = (x, z, r2, f, rand) => { let [u, v] = P(x, z); if (rand) { const e = Math.hypot(u - m, v - m), g = m - r2 - 3; if (e > g) { u = m + (u - m) * g / e; v = m + (v - m) * g / e; } } kc.fillStyle = f; kc.beginPath(); kc.arc(u, v, r2, 0, 7); kc.fill(); return [u, v]; };
    kc.save(); kc.clearRect(0, 0, D, D); kc.beginPath(); kc.arc(m, m, m - 1, 0, 7); kc.clip(); kc.fillStyle = '#1684b8'; kc.fillRect(0, 0, D, D); for (const h of netz.hin) { punkt(h.x, h.z, (h.r + 4) * k, '#4cc9d2'); punkt(h.x, h.z, h.r * k, h.art === 'sand' ? '#ffe2a0' : '#8ed65c'); }
    if (letzt.ins) letzt.ins.forEach((q, i) => { const o = R.INSELN[i]; const [u, v] = P(o.x, o.z); kc.strokeStyle = q.b >= 0 ? TF[q.b].f : '#fff'; kc.lineWidth = D * .025; kc.beginPath(); kc.arc(u, v, (o.r + R.RING) * k, 0, 7); kc.stroke(); });
    for (const t of letzt.tr) punkt(t.x, t.z, D * .024, '#ffd23f'); const h = R.hafen(info.plaetze[ich]), hp = punkt(h.x, h.z, D * .05, '#fff', true); kc.fillStyle = F(ich); kc.beginPath(); kc.arc(hp[0], hp[1], D * .034, 0, 7); kc.fill();
    l.forEach((o, i) => { if (o.tot > 0) return; const [u, v] = P(o.x, o.z); kc.save(); kc.translate(u, v); kc.rotate(-R.diff(o.kurs, a)); kc.fillStyle = F(i); kc.strokeStyle = i === ich ? '#fff' : 'rgba(255,255,255,.75)'; kc.lineWidth = D * .012; kc.beginPath(); const g = D * .05; kc.moveTo(0, -g * 1.3); kc.lineTo(g * .75, g * .9); kc.lineTo(-g * .75, g * .9); kc.closePath(); kc.fill(); kc.stroke(); kc.restore(); }); kc.restore();
    if (letzt.wind) $('windpfeil').style.transform = 'rotate(' + (-R.diff(letzt.wind.w, a) * 57.3).toFixed(0) + 'deg)';
  }
  let meldT = 0; function melden(t, d) { $('meldung').textContent = t; meldT = uhr + d; }
  const zeile = (farbe, text, wert, ich2) => { const d = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); d.style.setProperty('--f', farbe); a.textContent = text; b.textContent = wert; d.append(a, b); if (ich2) d.className = 'ich'; return d; };
  let pAlt = ''; function punkte(p) { /* Teams: zwei Zeilen, sonst die besten drei und du */
    const k = p.s.map(s => s.punkte).join() + (p.tp || ''); if (k === pAlt) return; pAlt = k; const u = $('punkte'), z = info.ziel ? ' / ' + info.ziel : ''; u.textContent = '';
    if (info.teams) { for (const t of [0, 1]) u.appendChild(zeile(TF[t].f, TF[t].n, p.tp[t] + z, spieler[ich].team === t)); return; }
    const l = p.s.slice().sort((a, b) => b.punkte - a.punkte || a.id - b.id); l.filter((s, i) => i < 3 || s.id === ich).slice(0, 4).forEach(s => u.appendChild(zeile(F(s.id), s.id === ich ? 'Du' : spieler[s.id].name, s.punkte + z, s.id === ich))); }
  function ende(e) { laeuft = false; $('ende').hidden = false; $('hud').hidden = true; const l = e.sieger, sieg = l.indexOf(info.teams ? spieler[ich].team : ich) >= 0;
    $('endetitel').textContent = l.length > 1 ? 'Unentschieden!' : info.teams ? 'Team ' + TF[l[0]].n + ' gewinnt!' : sieg ? 'Du gewinnst!' : spieler[l[0]].name + ' gewinnt'; if (sieg) ton.jubel();
    const was = { schatz: 'Truhen', death: 'Versenkungen', team: 'Versenkungen', insel: 'Eroberungen' }[info.modus]; $('endeinfo').textContent = (info.teams ? 'Rot ' + letzt.tp[0] + ' zu Blau ' + letzt.tp[1] + '. ' : '') + 'Eigene ' + was + ':';
    const u = $('endliste'); u.textContent = ''; letzt.s.slice().sort((a, b) => b.punkte - a.punkte).forEach(s => u.appendChild(zeile(F(s.id), s.id === ich ? 'Du' : spieler[s.id].name, s.punkte, s.id === ich))); if (SPIEL.beiEnde) SPIEL.beiEnde(); }

  /* ---------- Bedienung ---------- */
  function segelZeigen() { document.querySelectorAll('#segel button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.s === ein.segel)); }
  document.querySelectorAll('#segel button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); ein.segel = +b.dataset.s; segelZeigen(); }));
  const rad = $('rad'), radb = $('radbild'); let rid = null, rx = 0; const radDreh = () => { radb.style.transform = 'rotate(' + ein.ruder * 100 + 'deg)'; };
  /* ruder > 0 dreht nach backbord (links); Finger nach rechts heisst also negativ */
  rad.addEventListener('pointerdown', e => { e.preventDefault(); rid = e.pointerId; const q = rad.getBoundingClientRect(); rx = q.left + q.width / 2; if (Math.abs(e.clientX - rx) < q.width * .22) rx = e.clientX; try { rad.setPointerCapture(rid); } catch (x) { /* egal */ } zieh(e); });
  const zieh = e => { if (e.pointerId !== rid) return; ein.ruder = -R.klemm((e.clientX - rx) / 58, -1, 1); radb.style.transform = 'rotate(' + -ein.ruder * 100 + 'deg)'; }, los = e => { if (e.pointerId !== rid) return; rid = null; ein.ruder = 0; radDreh(); }; rad.addEventListener('pointermove', zieh); rad.addEventListener('pointerup', los); rad.addEventListener('pointercancel', los);
  /* Umsehen: irgendwo ins Bild tippen und ziehen */
  const bild = $('bild'); let uid = null, ux = 0; const uLos = e => { if (e.pointerId !== uid) return; uid = null; A.umsehenAn(false); };
  bild.addEventListener('pointerdown', e => { if (ich < 0 || uid !== null) return; uid = e.pointerId; ux = e.clientX; A.umsehenAn(true); try { bild.setPointerCapture(uid); } catch (x) { /* egal */ } });
  bild.addEventListener('pointermove', e => { if (e.pointerId !== uid) return; A.umsehen(e.clientX - ux); ux = e.clientX; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) bild.addEventListener(n, uLos);
  for (const [i, s] of [['bb', 1], ['sb', -1]]) $(i).addEventListener('pointerdown', e => { e.preventDefault(); ein.feuer = s; });
  $('ruf').addEventListener('click', () => { const o = $('signale').hidden; $('signale').hidden = !o; $('ruf').setAttribute('aria-expanded', o); });
  const rufen = w => { netz.signal(w); $('signale').hidden = true; $('ruf').setAttribute('aria-expanded', false); }; document.querySelectorAll('#signale button').forEach(b => b.addEventListener('click', () => rufen(b.dataset.w)));
  addEventListener('keydown', e => { if (!laeuft || e.target.matches && e.target.matches('input,select')) return; const k = e.key.toLowerCase(); if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault(); if (e.repeat) return; tasten[k] = 1; if (k === 'w' || k === 'arrowup') { ein.segel = Math.min(2, ein.segel + 1); segelZeigen(); } if (k === 's' || k === 'arrowdown') { ein.segel = Math.max(0, ein.segel - 1); segelZeigen(); } if (k === 'q') ein.feuer = 1; if (k === 'e') ein.feuer = -1; if (k === ' ') { const h = hilfe; ein.feuer = h[0] && (!h[1] || h[0].d < h[1].d) ? 1 : -1; } const z = ['ahoi', info.teams ? 'sammeln' : 'frieden', 'hilfe', 'angriff'][+k - 1]; if (z) rufen(z); lenk(); });
  addEventListener('keyup', e => { delete tasten[e.key.toLowerCase()]; lenk(); }); addEventListener('blur', () => { for (const k in tasten) delete tasten[k]; lenk(); });
  function lenk() { if (rid !== null) return; ein.ruder = (tasten.a || tasten.arrowleft ? 1 : 0) - (tasten.d || tasten.arrowright ? 1 : 0); radb.style.transform = 'rotate(' + -ein.ruder * 100 + 'deg)'; }
  document.addEventListener('contextmenu', e => e.preventDefault()); $('hud').addEventListener('touchmove', e => e.preventDefault(), { passive: false });

  function grafik() { A.stufe(opt.grafik === 'spar' ? 0 : 2); langsam = 0; }
  $('zahnrad').addEventListener('click', () => { $('mehr').hidden = !$('mehr').hidden; $('zahnrad').setAttribute('aria-expanded', !$('mehr').hidden); });
  addEventListener('resize', () => A.groesse());
  window.SPIEL = { takt, get vor() { return vor; }, get letzt() { return letzt; }, ein, opt, A, szene, grafik, merken, ton, umbauen(p) { Object.assign(opt.ich, p); if (ich < 0) A.umbauen(0, Object.assign({}, opt.ich, { team: -1 })); }, versatz: () => versatz }; szene(null); grafik(); if (!window.OHNE_SCHLEIFE) requestAnimationFrame(schleife);
})();
