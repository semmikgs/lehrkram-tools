/* Menue, Schiffsgestaltung und Lobby-Oberflaeche. */
(function () {
  const S = window.SPIEL, M = Modelle, R = Regeln, $ = i => document.getElementById(i); if (!S) return;
  const opt = S.opt, ONLINE = window.DEMO === undefined ? /(^|\.)lehrkram\.de$|^localhost$|^127\.|^192\.168\.|^10\./.test(location.hostname) : !window.DEMO, ADRESSE = ONLINE ? location.origin + location.pathname : 'https://lehrkram.de/kanonenbucht/', SEITEN = ['start', 'schiff', 'beitritt', 'lobby', 'einstell'];
  let von = 'start', L;
  const sicht = s => !$(s).hidden, adr = c => { if (ONLINE) try { history.replaceState(null, '', c ? '#' + c : location.pathname); } catch (e) { /* egal */ } };
  const zeig = s => { $('kopf').hidden = s !== 'start' || !window.Lehrkram; $('startfehler').textContent = ''; for (const x of SEITEN) $(x).hidden = x !== s; $('ende').hidden = true; if (s) $(s).scrollTop = 0; };
  const el = (t, k, text) => { const e = document.createElement(t); if (k) e.className = k; if (text !== undefined) e.textContent = text; return e; };
  const bildchen = (p, g) => { const c = el('canvas'); c.width = c.height = g || 88; const x = c.getContext('2d'); M.segelbild(x, c.width, c.height, p.muster, M.uiFarbe(p).f); const e = el('canvas'); e.width = e.height = c.width; M.emblem(e.getContext('2d'), p.wappen, c.width / 2, c.width * .49, c.width / 122, M.uiFarbe(p).d); x.drawImage(e, 0, 0); return c; };
  /* Auswahlleiste: Knoepfe mit data-v */
  const wahl = (id, lies, setz) => { const l = [...document.querySelectorAll('#' + id + ' button')], z = () => l.forEach(b => b.setAttribute('aria-pressed', String(lies()) === b.dataset.v)); l.forEach(b => b.addEventListener('click', () => { setz(b.dataset.v); z(); })); z(); return z; };

  /* ----- Start ----- */
  $('b-neu').addEventListener('click', () => { S.ton.an(); if (ONLINE) $('startfehler').textContent = 'Verbinde …'; L.erstellen(opt.ich, opt.r); if (!ONLINE) zeig('lobby'); });
  $('b-code').addEventListener('click', () => { S.ton.an(); beiAuf(); $('code').focus(); });
  $('b-schiff').addEventListener('click', () => schiffAuf('start')); $('b-einst').addEventListener('click', () => { von = 'start'; zeig('einstell'); });
  document.querySelectorAll('[data-zurueck]').forEach(b => b.addEventListener('click', () => { if (sicht('lobby')) { L.verlassen(); adr(''); } zeig('start'); startZeig(); }));
  const startZeig = () => { const b = $('meinbild'); b.textContent = ''; b.appendChild(bildchen(Object.assign({ team: -1 }, opt.ich))); $('meinname').textContent = opt.ich.name || 'Mein Schiff'; };

  /* ----- Schiff gestalten ----- */
  const speichern = () => { S.merken(); S.umbauen({}); };
  function schiffAuf(w) { von = w; $('name').value = opt.ich.name; schiffZeig(); zeig('schiff'); }
  function schiffZeig() {
    const weg = von === 'lobby' ? L.belegt() : [], mach = (id, l, k, f) => { const u = $(id); u.textContent = ''; l.forEach((v, i) => { const wert = k === 'farbe' ? i : v, b = el('button'); b.setAttribute('aria-pressed', opt.ich[k] === wert); f(b, v, i); b.addEventListener('click', () => { opt.ich[k] = wert; speichern(); schiffZeig(); }); u.appendChild(b); }); };
    mach('s-farbe', M.FARBEN, 'farbe', (b, v, i) => { b.style.background = v.f; b.setAttribute('aria-label', v.n); b.disabled = weg.indexOf(i) >= 0; });
    mach('s-muster', M.MUSTER, 'muster', (b, v) => { b.setAttribute('aria-label', 'Muster ' + v); const c = el('canvas'); c.width = c.height = 80; M.segelbild(c.getContext('2d'), 80, 80, v, M.FARBEN[opt.ich.farbe].f); b.appendChild(c); });
    mach('s-wappen', M.WAPPEN, 'wappen', (b, v) => { b.setAttribute('aria-label', 'Wappen ' + v); const c = el('canvas'); c.width = c.height = 80; M.emblem(c.getContext('2d'), v, 40, 40, .9, M.FARBEN[opt.ich.farbe].d); b.appendChild(c); });
  }
  $('name').addEventListener('input', e => { opt.ich.name = e.target.value.slice(0, 14); S.merken(); });
  $('schiff-ok').addEventListener('click', () => { opt.ich.name = $('name').value.trim(); if (von === 'lobby') { opt.ich.farbe = L.aendern(opt.ich); speichern(); zeig('lobby'); } else { S.merken(); zeig('start'); } startZeig(); });

  /* ----- Beitreten ----- */
  const beiAuf = () => { $('codefehler').textContent = ''; $('name2').value = opt.ich.name; zeig('beitritt'); };
  const bei = () => { opt.ich.name = $('name2').value.trim(); S.merken(); const f = L.beitreten($('code').value, opt.ich); $('codefehler').textContent = f; if (!f) { $('code').blur(); if (ONLINE) $('codefehler').textContent = 'Verbinde …'; else zeig('lobby'); } };
  $('code').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); $('codefehler').textContent = ''; }); $('code').addEventListener('keydown', e => { if (e.key === 'Enter') bei(); }); $('code-ok').addEventListener('click', bei);

  /* ----- Lobby ----- */
  const r = () => L.z ? L.z.r : opt.r, regel = (k, f) => v => { L.regeln({ [k]: f ? f(v) : v }); Object.assign(opt.r, L.z.r); S.merken(); }, ja = v => v === 'true';
  const start = st => { zeig(''); S.szene(st); };
  /* Meldungen vom Server: ende = Platz ist weg, zurueck zum Anfang */
  const fehlerVomNetz = (t, ende) => { if (sicht('beitritt')) { $('codefehler').textContent = t; return; } if (ende || !L.z) { if (!$('hud').hidden || sicht('ende')) S.szene(null); adr(''); zeig('start'); startZeig(); $('startfehler').textContent = t; } else $('lobbyfehler').textContent = t; };
  const netzVomNetz = w => { $('netzinfo').hidden = w !== 'sucht'; if (w === 'weg') fehlerVomNetz('Verbindung verloren. Mit dem Code kannst du wieder beitreten.', true); };
  L = ONLINE ? LobbyOnline(lobbyZeig, start, fehlerVomNetz, netzVomNetz) : Lobby(lobbyZeig, start);
  const leisten = [wahl('r-modus', () => r().modus, regel('modus')), wahl('r-teams', () => r().teams, regel('teams', ja)), wahl('r-laenge', () => r().laenge, regel('laenge')), wahl('r-plaetze', () => r().plaetze, regel('plaetze', Number)), wahl('r-staerke', () => r().staerke, regel('staerke')), wahl('r-wind', () => r().wind, regel('wind', ja))];
  function lobbyZeig(z) {
    if (ONLINE) { adr(z.code); if (sicht('start') || sicht('beitritt')) zeig('lobby'); if (sicht('ende')) $('nochmal').hidden = !L.istMaster(); }
    const m = L.istMaster(), teams = R.mitTeams(z.r), u = $('leute'); $('lcode').textContent = z.code; leisten.forEach(f => f()); $('lobbyfehler').textContent = '';
    $('regeln').className = m ? '' : 'fest'; document.querySelectorAll('#regeln .wahl button').forEach(b => { b.disabled = !m; }); $('z-teams').hidden = R.MODI[z.r.modus].teams !== 'wahl'; $('moduskurz').textContent = R.MODI[z.r.modus].kurz;
    const mast = z.spieler.find(p => p.id === z.master) || { name: 'Der Master' }, drin = z.laeuft && z.dabei.indexOf(z.ich) >= 0; $('b-start').hidden = !m || !!z.laeuft; $('b-rein').hidden = !drin; $('warten').hidden = m && !z.laeuft; $('warten').textContent = drin ? 'Die Runde läuft noch, der Computer steuert dein Schiff.' : z.laeuft ? 'Es läuft gerade eine Runde. Bei der nächsten bist du dabei.' : mast.name + ' startet gleich die Runde.';
    $('anzahl').textContent = z.spieler.length + ' von 8 an Bord' + (z.r.plaetze > z.spieler.length ? ', Computer füllen bis ' + z.r.plaetze + ' auf' : ''); u.textContent = '';
    for (const p of z.spieler) { const li = el('li', p.id === z.ich ? 'ich' : ''), n = el('span', 'n', p.name); li.appendChild(bildchen(Object.assign({}, p, { team: teams ? p.team : -1 }), 60)); const t = []; if (p.id === z.master) t.push('Master'); if (p.id === z.ich) t.push('du'); if (p.sim) t.push('simuliert'); if (p.weg) t.push('getrennt'); if (t.length) n.appendChild(el('small', '', t.join(', '))); li.appendChild(n);
      if (teams) { const b = el('button', 'team', M.TEAMF[p.team].n); b.style.background = M.TEAMF[p.team].f; b.disabled = !(m || p.id === z.ich); b.setAttribute('aria-label', p.name + ': Team ' + M.TEAMF[p.team].n + ', wechseln'); b.addEventListener('click', () => L.team(p.id)); li.appendChild(b); } u.appendChild(li); }
    const text = 'Komm in die Kanonenbucht! Code: ' + z.code + '\n' + ADRESSE + '#' + z.code; $('whatsapp').href = 'https://wa.me/?text=' + encodeURIComponent(text); $('kopieren').dataset.t = text; $('teilen').hidden = !ONLINE || !navigator.share;
  }
  $('kopieren').addEventListener('click', e => { const b = e.currentTarget, t = b.dataset.t, gut = () => { b.textContent = 'Kopiert'; setTimeout(() => { b.textContent = 'Kopieren'; }, 1600); }, alt = () => { const f = el('textarea'); f.value = t; f.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(f); f.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) { /* egal */ } f.remove(); if (ok) gut(); else $('lobbyfehler').textContent = 'Kopieren geht hier nicht. Code: ' + L.z.code; }; try { navigator.clipboard.writeText(t).then(gut, alt); } catch (x) { alt(); } });
  $('teilen').addEventListener('click', () => { navigator.share({ title: 'Kanonenbucht', text: 'Komm in die Kanonenbucht! Code: ' + L.z.code, url: ADRESSE + '#' + L.z.code }).catch(() => {}); });
  $('b-rein').addEventListener('click', () => { S.ton.an(); L.rein(); });
  $('l-schiff').addEventListener('click', () => schiffAuf('lobby')); $('b-start').addEventListener('click', () => { S.ton.an(); $('lobbyfehler').textContent = L.start() || ''; });

  /* ----- Einstellungen und Rundenende ----- */
  wahl('w-grafik', () => opt.grafik, v => { opt.grafik = v; S.merken(); S.grafik(); });
  const latenz = v => { opt.lat = +v; for (const i of ['lat', 'lat2']) $(i).value = v; for (const i of ['latw', 'latw2']) $(i).textContent = v + ' ms'; S.merken(); }; for (const i of ['lat', 'lat2']) $(i).addEventListener('input', e => latenz(e.target.value)); latenz(opt.lat);
  const tonZeig = () => { $('ton').textContent = opt.ton ? 'Ton aus' : 'Ton an'; }; $('ton').addEventListener('click', () => { opt.ton = !opt.ton; S.ton.an(); S.merken(); tonZeig(); }); tonZeig();
  const kbZeig = () => { $('kugelblick').textContent = opt.kugelblick ? 'Kugelblick aus' : 'Kugelblick an'; }; $('kugelblick').addEventListener('click', () => { opt.kugelblick = !opt.kugelblick; S.merken(); kbZeig(); }); kbZeig();
  const heim = () => { S.szene(null); if (L.z) { zeig('lobby'); L.zurueck(); } else { zeig('start'); startZeig(); } };
  S.beiEnde = () => { $('nochmal').hidden = !L.istMaster(); $('naechste').hidden = L.istMaster(); }; $('nochmal').addEventListener('click', () => L.start()); $('inslobby').addEventListener('click', heim); $('verlassen').addEventListener('click', heim);
  $('demohinweis').hidden = $('linkhinweis').hidden = ONLINE; for (const e of document.querySelectorAll('.nurdemo')) e.hidden = ONLINE; $('recht').hidden = !ONLINE; startZeig(); zeig('start');
  if (ONLINE && /lehrkram\.de$/.test(location.hostname)) { const s = el('script'); s.src = '/lib/lehrkram.js'; s.onload = () => { try { Lehrkram.kopf($('kopf'), { tool: 'kanonenbucht', titel: 'Kanonenbucht', welt: 'schule', ohneAnmelden: true, ohneModus: true }); $('kopf').hidden = !sicht('start'); } catch (e) { /* ohne Kopfzeile spielbar */ } }; document.head.appendChild(s); }
  const ausAdresse = () => { const h = location.hash.slice(1).toUpperCase(); if (!/^[A-Z]{4}$/.test(h) || L.z || !$('hud').hidden) return; $('code').value = h; beiAuf(); };
  if (ONLINE && L.hatPlatz()) L.wieder(); else ausAdresse(); addEventListener('hashchange', ausAdresse);
  window.LOBBY = L;
})();
