/* Demo ohne Server: haelt einen Raum (raum.js) in einem Worker des Fensters, das eroeffnet hat. Andere Fenster desselben Browsers
   sprechen ueber einen BroadcastChannel mit ihm. Auf lehrkram.de ersetzt das Spielprogramm (WebSocket) genau diese Datei. */
(function (g) {
  g.Raumwerk = function (code, fertig) {
    const kanal = new BroadcastChannel('handballschule-' + code), wer = [null, null], zuletzt = [0, 0], jetzt = () => performance.now(), an = (k, m) => kanal.postMessage({ an: k, m });
    const R = g.Raum.Raum({ code, sende: (t, m) => { if (wer[t]) an(wer[t], m); }, frei: t => { wer[t] = null; }, umzug: () => { wer[0] = wer[1]; zuletzt[0] = zuletzt[1]; wer[1] = null; } });
    function post(d) { if (!d || typeof d.von !== 'string' || !d.m) return; const m = d.m, t = wer.indexOf(d.von); if (m.a === 'hallo') { if (t >= 0) { zuletzt[t] = jetzt(); R.da(t); return; } if (R.plaetze[0] && R.plaetze[1] || R.stand === 'spiel') return an(d.von, { a: 'fehler', t: 'In diesem Spiel sind schon zwei Teams.' }); const p = R.plaetze[0] ? 1 : 0; wer[p] = d.von; zuletzt[p] = jetzt(); R.dazu(m.p); return; }
      if (t < 0) return m.a === 'p' && an(d.von, { a: 'fehler', t: 'Das Spiel gibt es nicht mehr.' }); if (m.a === 'raus') { R.raus(t); if (R.leer()) ende(); return; } if (m.a === 'weg') return R.weg(t); zuletzt[t] = jetzt(); if (R.plaetze[t] && !R.plaetze[t].da) R.da(t); if (m.a === 'p') return an(d.von, { a: 'p' }); R.nachricht(t, m); }
    kanal.onmessage = e => post(e.data); let vor = jetzt(); const uhr = setInterval(() => { const n = jetzt(), dt = (n - vor) / 1000; vor = n; R.takt(dt); const grenze = R.stand === 'spiel' ? 4500 : 75000; for (const t of [0, 1]) if (wer[t] && R.plaetze[t] && R.plaetze[t].da && n - zuletzt[t] > grenze) R.weg(t); if (R.leer() && wer.some(Boolean)) ende(); }, 1000 / 60);
    function ende() { clearInterval(uhr); kanal.close(); if (fertig) fertig(); } return { post, ende };
  };
  if (typeof window === 'undefined' && typeof importScripts === 'function') { importScripts('regeln.js', 'training.js', 'vollspiel.js', 'sponsoren.js', 'team.js', 'raum.js'); let w = null; onmessage = e => { if (e.data.code) { w = g.Raumwerk(e.data.code, () => close()); postMessage({ bereit: 1 }); } else if (w) w.post(e.data); }; }
})(self);
