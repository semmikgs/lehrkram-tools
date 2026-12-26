/* Simulierte Verbindung: Server laeuft im selben Browser, alle Nachrichten kommen aber verspaetet an.
   Fuer den echten Mehrspieler wird nur diese Datei durch eine WebSocket-Fassung mit denselben Funktionen ersetzt. */
(function (g) {
  const R = g.Regeln;
  g.Netz = function (opt) {
    const w = R.Welt(opt); let uhr = 0, rest = 0, n = 0, hoch = [], runter = [], bytes = 0, seit = 0;
    const N = { hin: w.hin, info: { modus: w.modus, teams: w.teams, plaetze: w.plaetze, ziel: w.ziel }, kbs: 0, beiPaket: null, verzoegerung: opt.verzoegerung || 0,
      weg(l) { const ms = N.verzoegerung / 2000, t = uhr + ms + Math.random() * ms * .3, v = l.length ? l[l.length - 1].t : 0; return Math.max(t, v); },
      eingabe(e) { hoch.push({ t: N.weg(hoch), e }); }, signal(was) { hoch.push({ t: N.weg(hoch), was }); },
      takt(dt) {
        uhr += dt; rest = Math.min(rest + dt, .25);
        while (hoch.length && hoch[0].t <= uhr) { const m = hoch.shift(); if (m.was) w.signal(opt.ich, m.was); else w.eingabe(opt.ich, m.e); }
        while (rest >= R.TICK) { rest -= R.TICK; const vor = w.ende; w.schritt(); n++; if (n % 2 === 0 && !vor || w.ende && !vor) { const s = JSON.stringify(w.paket()); bytes += s.length; runter.push({ t: N.weg(runter), s }); } }
        seit += dt; if (seit > 1) { N.kbs = bytes / seit / 1024; bytes = 0; seit = 0; }
        while (runter.length && runter[0].t <= uhr) N.beiPaket(JSON.parse(runter.shift().s));
      } }; return N;
  };
})(this);
