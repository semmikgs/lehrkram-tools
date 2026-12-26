/* Echter Mehrspieler: Lobby und Spielverbindung ueber einen WebSocket zum Spielprogramm (server/spielserver.js). */
(function (g) {
  const R = g.Regeln, Q = g.Raeume, STAND = 2;
  const merk = { lies() { try { return JSON.parse(sessionStorage.getItem('kanonenbucht-platz')); } catch (e) { return null; } }, setz(v) { try { if (v) sessionStorage.setItem('kanonenbucht-platz', JSON.stringify(v)); else sessionStorage.removeItem('kanonenbucht-platz'); } catch (e) { /* gesperrt */ } } };
  /* Zufallskennung je Geraet: ein Geraet belegt nur einen Platz */
  let geraet = ''; try { geraet = localStorage.getItem('kanonenbucht-geraet') || ''; } catch (e) { /* gesperrt */ }
  if (!/^[0-9a-f]{24}$/.test(geraet)) { geraet = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b + 256).toString(16).slice(1)).join(''); try { localStorage.setItem('kanonenbucht-geraet', geraet); } catch (e) { /* gesperrt */ } }
  g.LobbyOnline = function (melde, start, fehler, netzwerk) {
    let ws = null, z = null, platz = merk.lies(), warte = [], versuch = 0, netz = null, ende = false, pingT = 0, ping = 0, uhr = null;
    const adresse = () => { const u = new URL('ws', location.href); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.hash = u.search = ''; return u.href; };
    const sende = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }, auftrag = m => { if (ws && ws.readyState === 1) sende(m); else { warte = [m]; verbinde(); } };
    function verbinde() {
      if (ws && ws.readyState < 2) return; ende = false; const w = ws = new WebSocket(adresse());
      w.onopen = () => { if (w !== ws) return; versuch = 0; const l = warte; warte = []; if (l.length) l.forEach(sende); else if (platz) sende({ a: 'wieder', v: STAND, code: platz.code, id: platz.id, marke: platz.marke }); clearInterval(uhr); uhr = setInterval(() => { pingT = performance.now(); sende({ a: 'p' }); }, 4000); };
      w.onmessage = e => { if (w !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } nimm(m); };
      w.onclose = e => { if (w !== ws) return; clearInterval(uhr); if (ende) return; if (e.code === 4001) { ende = true; z = null; fehler('Das Spiel ist in einem anderen Fenster offen.', true); return; } if (!z) { if (warte.length || !platz) { warte = []; fehler('Keine Verbindung zum Spielserver. Bitte später noch einmal versuchen.'); } return; }
        if (++versuch > 12) { z = null; platz = null; merk.setz(null); netzwerk('weg'); return; } netzwerk('sucht'); setTimeout(() => { if (w === ws && !ende) verbinde(); }, Math.min(4000, 400 * versuch)); };
    }
    function nimm(m) {
      if (m.a === 'w') { if (netz && m.nr === netz.nr) netz.post.push(g.Packen.entpacken(m.p, netz.stand)); }
      else if (m.a === 'platz') { platz = { code: m.code, id: m.id, marke: m.marke }; merk.setz(platz); }
      else if (m.a === 'lobby') { z = m.z; if (platz) z.ich = platz.id; netzwerk('da'); melde(z); }
      else if (m.a === 'start') { netz = NetzOnline(m.st, m.nr); netzwerk('da'); start(Object.assign(m.st, { netz })); }
      else if (m.a === 'fehler') { if (m.ende) { z = null; platz = null; merk.setz(null); ende = true; ws.close(); } fehler(m.t, !!m.ende); }
      else if (m.a === 'p') { const d = performance.now() - pingT; ping = ping ? ping * .6 + d * .4 : d; }
    }
    /* Gleiche Funktionen wie die simulierte Verbindung in netz.js */
    function NetzOnline(st, nr) {
      const pl = R.plaetze(st.spieler, st.teams); let ein = [], n = 0, bytes = 0, seit = 0;
      return { nr, post: [], stand: {}, hin: R.hindernisse(pl), info: { modus: st.modus, teams: st.teams, plaetze: pl, ziel: st.ziel }, kbs: 0, beiPaket: null, get ping() { return Math.round(ping); },
        eingabe(e) { ein.push([e.seq, e.ruder, e.segel, e.feuer, Math.round(e.ziel * 1000) / 1000]); if (e.feuer || ein.length >= 2) { sende({ a: 'e', nr, l: ein }); ein = []; } }, signal(was) { sende({ a: 's', was }); },
        takt() { while (this.post.length) this.beiPaket(this.post.shift()); } };
    }
    const L = { online: true, get z() { return z; }, istMaster: () => !!z && z.master === z.ich, belegt: () => z ? z.spieler.filter(p => p.id !== z.ich).map(p => p.farbe) : [], hatPlatz: () => !!platz,
      erstellen(p, r) { platz = null; auftrag({ a: 'neu', v: STAND, g: geraet, p, r }); }, beitreten(c, p) { if (!Q.codeOk(c)) return 'Der Code hat 4 Buchstaben, ohne A, E, I, O, U und Y.'; platz = null; auftrag({ a: 'bei', v: STAND, g: geraet, code: c, p }); return ''; },
      wieder() { verbinde(); }, aendern(p) { sende({ a: 'ich', p }); return p.farbe; }, regeln(r) { sende({ a: 'regeln', r }); }, team(id) { sende({ a: 'team', id }); }, start() { sende({ a: 'start' }); return ''; }, rein() { sende({ a: 'rein' }); },
      zurueck() { netz = null; sende({ a: 'pause' }); if (z) melde(z); }, verlassen() { ende = true; sende({ a: 'raus' }); netz = null; z = null; platz = null; merk.setz(null); if (ws) ws.close(); } };
    /* Handy war im Hintergrund: sofort neu verbinden statt auf den naechsten Versuch zu warten */
    document.addEventListener('visibilitychange', () => { if (!document.hidden && z && !ende) { if (ws.readyState > 1) { versuch = 0; verbinde(); } } });
    return L;
  };
})(this);
