/* Laggy Legs: Trainingsmodi, reine Regeln ohne Anzeige. "zaehler: true" läuft über den normalen Punktezähler. */
(function (g) {
  const MODI = {
    uhr: { name: 'Around the Clock', text: 'Triff 1 bis 20 der Reihe nach, zum Schluss Bull.', opt: { alle: 'Alle Felder', doppel: 'Doppel', triple: 'Triple' }, einheit: 'Darts', wenig: true },
    doppel: { name: 'Doppeltraining', text: 'Bob’s 27: je drei Darts auf D1 bis D20 und Bull. Jeder Treffer bringt den Wert des Doppels, drei Fehlwürfe kosten ihn. Unter 1 ist Schluss.', einheit: 'Punkte' },
    checkout: { name: 'Checkout-Training', text: 'Zehn zufällige Reste, je drei Darts zum Auschecken.', opt: { leicht: 'Bis 40', mittel: '41 bis 100', schwer: '101 bis 170' }, einheit: 'von 10 Checks' },
    scoring: { name: 'Scoring', text: 'Zehn Aufnahmen, so viele Punkte wie möglich.', einheit: 'Punkte', zaehler: { punkte: 100000, bo: 1, spieler: 1, aufnahmen: 10 } },
    solo: { name: '501 allein', text: 'Ein Leg ohne Gegner mit so wenig Darts wie möglich.', einheit: 'Darts', wenig: true, zaehler: { punkte: 501, bo: 1, spieler: 1 } }
  };
  const ZIELE = [...Array.from({ length: 20 }, (_, i) => i + 1), 25];
  const BEREICH = { leicht: [2, 40], mittel: [41, 100], schwer: [101, 170] };
  function aufgaben(opt, saat) {
    const z = g.Regeln.zufall(saat), [a, b] = BEREICH[opt], topf = []; for (let r = a; r <= b; r++) if (g.Regeln.weg(r, 3)) topf.push(r);
    return Array.from({ length: 10 }, () => topf.splice(Math.floor(z() * topf.length), 1)[0]);
  }
  /* ev: Zahlen. uhr und checkout: 1 Treffer, 0 daneben. doppel: Treffer der Aufnahme (0 bis 3) */
  function stand(modus, opt, ev, saat) {
    if (modus === 'uhr') { const t = ev.filter(Boolean).length; return { ende: t >= 21, nr: t, ziel: ZIELE[t], wert: ev.length, treffer: t, wuerfe: ev.length }; }
    if (modus === 'doppel') {
      let p = 27, t = 0; ev.forEach((n, i) => { const w = ZIELE[i] * 2; p += n ? n * w : -w; t += n; });
      return { ende: p < 1 || ev.length >= 21, nr: ev.length, ziel: ZIELE[ev.length], wert: p, treffer: t, wuerfe: ev.length * 3, aus: p < 1 };
    }
    const l = aufgaben(opt, saat), t = ev.filter(Boolean).length;
    return { ende: ev.length >= 10, nr: ev.length, rest: l[ev.length], wert: t, treffer: t, wuerfe: ev.length, hoechstes: Math.max(0, ...l.filter((_, i) => ev[i])) };
  }
  /* Wertung ablegen: Bestwert und die letzten 10 Durchgänge */
  function ablegen(modus, alt, wert, zeit) {
    const w = alt || { best: null, letzte: [] }, neu = w.best === null || (MODI[modus].wenig ? wert < w.best : wert > w.best);
    return { best: neu ? wert : w.best, letzte: [...w.letzte, { wert, zeit }].slice(-10), rekord: neu && w.best !== null };
  }
  g.Training = { MODI, stand, ablegen, aufgaben };
})(typeof window === 'undefined' ? globalThis : window);
