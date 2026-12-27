/* Erfundene Sponsoren: Name, Logo und Farbe. Gezeichnet auf Trikots, Banden und in der Sponsorenwahl.
   Je Vertragsart (fest, sieg, voll) gibt es drei: fuer Liga 1 und 2, 3 und 4 sowie die oberste Liga. */
(function (g) {
  /* Zeichen im Feld 100 x 100: f gefuellt, s als Strich, l Strichstaerke */
  const L = {
    krume: { name: 'Bäckerei Krume', wort: 'KRUME', f1: '#8a4b1c', f2: '#ffe2ad', f: 'M10 60Q10 28 50 28T90 60Q90 76 78 76H22Q10 76 10 60Z', loch: 'M30 40l10 18M47 36l10 18M64 38l10 18' },
    treffer: { name: 'Sporthaus Volltreffer', wort: 'VOLLTREFFER', f1: '#c4161c', f2: '#ffffff', s: 'M50 12a38 38 0 1 0 .1 0M50 30a20 20 0 1 0 .1 0', l: 9, f: 'M50 43a7 7 0 1 0 .1 0Z' },
    welle: { name: 'Radio Hallenwelle', wort: 'HALLENWELLE', f1: '#0f5fa8', f2: '#ffffff', f: 'M50 62a9 9 0 1 0 .1 0Z', s: 'M30 58a24 24 0 0 1 40 0M17 45a40 40 0 0 1 66 0M5 32a56 56 0 0 1 90 0', l: 9 },
    wolke: { name: 'Möbelhaus Sofawolke', wort: 'SOFAWOLKE', f1: '#6c3fa0', f2: '#ffffff', f: 'M24 78a20 20 0 0 1 0-40 26 26 0 0 1 48-6 23 23 0 0 1 6 46Z' },
    zisch: { name: 'Zischbär Limo', wort: 'ZISCHBÄR', f1: '#f29100', f2: '#17191d', f: 'M42 8h16v18l10 14v44q0 8-8 8H40q-8 0-8-8V40l10-14Z', loch: 'M34 56h32M34 72h32' },
    popcorn: { name: 'Popcorn-Palast', wort: 'POPCORN PALAST', f1: '#b3123a', f2: '#ffe08a', f: 'M20 44H80L72 92H28ZM24 40a13 13 0 0 1 10-20 16 16 0 0 1 32 0 13 13 0 0 1 10 20Z', loch: 'M40 48l3 40M60 48l-3 40' },
    blitz: { name: 'Blitzstrom', wort: 'BLITZSTROM', f1: '#ffd200', f2: '#17191d', f: 'M60 6L20 56h24L36 94l44-54H54Z' },
    flitz: { name: 'Flitzefuß Schuhe', wort: 'FLITZEFUSS', f1: '#17191d', f2: '#5dff9a', f: 'M8 34q12 10 26 2l8-10q16 26 46 30 8 4 8 16H8Z', s: 'M8 82h88', l: 8 },
    funkel: { name: 'Funkelfon', wort: 'FUNKELFON', f1: '#0a7d74', f2: '#ffffff', f: 'M50 4l11 32 33 2-26 20 9 32-27-19-27 19 9-32L6 38l33-2Z' }
  };
  const REIHE = { fest: ['krume', 'wolke', 'blitz'], sieg: ['treffer', 'zisch', 'flitz'], voll: ['welle', 'popcorn', 'funkel'] }, stufe = k => k < 2 ? 0 : k < 4 ? 1 : 2, vertrag = (art, klasse) => (REIHE[art] || REIHE.fest)[stufe(klasse)], ALLE = Object.keys(L);
  /* Gegner bekommen einen festen Sponsor nach ihrem Kuerzel */
  const fuer = (kurz, klasse) => { let n = 7; for (const c of String(kurz)) n = (n * 31 + c.charCodeAt(0)) % 9973; return REIHE[['fest', 'sieg', 'voll'][n % 3]][stufe(klasse || 0)]; };
  const partner = (id, klasse) => ALLE.filter(n => n !== id).slice(0, 8).sort((a, b) => (a.charCodeAt(1) * 7 + klasse * 5) % 11 - (b.charCodeAt(1) * 7 + klasse * 5) % 11).slice(0, 1 + Math.min(4, klasse));
  const schrift = n => 'italic 800 ' + n + 'px Barlow Fett, Arial Narrow, sans-serif';
  function zeichen(x, id, cx, cy, gr, farbe, grund) { const q = L[id]; if (!q) return; x.save(); x.translate(cx - gr / 2, cy - gr / 2); x.scale(gr / 100, gr / 100); x.lineCap = x.lineJoin = 'round'; if (q.f) { x.fillStyle = farbe; x.fill(new Path2D(q.f)); } if (q.s) { x.strokeStyle = farbe; x.lineWidth = q.l; x.stroke(new Path2D(q.s)); } if (q.loch) { x.strokeStyle = grund; x.lineWidth = 6; x.stroke(new Path2D(q.loch)); } x.restore(); }
  /* Schild: Zeichen links, Name rechts, in ein Feld b x h eingepasst */
  function schild(x, id, x0, y0, b, h) { const q = L[id]; x.fillStyle = q.f1; x.fillRect(x0, y0, b, h); let n = Math.round(h * .74); x.font = schrift(n); const i = h * .8; while (n > 8 && x.measureText(q.wort).width + i + h * .5 > b) { n--; x.font = schrift(n); } const w = x.measureText(q.wort).width, s = x0 + (b - w - i - h * .16) / 2; zeichen(x, id, s + i / 2, y0 + h / 2, i, q.f2, q.f1); x.fillStyle = q.f2; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(q.wort, s + i + h * .16, y0 + h * .54); }
  /* Aufdruck fuers Trikot in einer Farbe: hoch = Zeichen ueber dem Namen, sonst nebeneinander */
  function druck(x, id, cx, cy, b, h, farbe, grund, hoch) { const q = L[id]; if (!q) return; const zeile = (t, mx, my, mb, mh) => { let n = Math.round(mh); x.font = schrift(n); while (n > 6 && x.measureText(t).width > mb) { n--; x.font = schrift(n); } x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = n * .16; x.strokeStyle = grund; x.strokeText(t, mx, my); x.fillStyle = farbe; x.fillText(t, mx, my); return n; };
    if (hoch) { zeichen(x, id, cx, cy - h * .2, h * .56, farbe, grund); zeile(q.wort, cx, cy + h * .3, b, h * .36); } else { const i = h * .95; zeichen(x, id, cx - b / 2 + i / 2, cy, i, farbe, grund); zeile(q.wort, cx + i * .55, cy + h * .04, b - i * 1.15, h * .82); } }
  g.Sponsoren = { L, ALLE, REIHE, vertrag, fuer, partner, zeichen, schild, druck }; if (typeof module !== 'undefined' && module.exports) module.exports = g.Sponsoren;
})(typeof window !== 'undefined' ? window : globalThis);
