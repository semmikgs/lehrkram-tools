/* Laggy Legs: Tageschallenge, reine Regeln ohne Anzeige.
   Drei Aufgaben mit je drei Darts. Wie schwer eine Aufgabe für den Spieler ist, wird durch Simulation auf seinem Niveau (koennen = geschätzter Average) bestimmt. */
(function (g) {
  const R = g.Regeln, F = R.FELDER, START = 18;
  const leer = () => ({ koennen: START, zaehler: 0, rekord: 0, serie: 0, letzter: '', tage: {}, gerettet: {}, zeit: 0, heute: null, rettung: null });

  /* ---------- Datum: 'JJJJ-MM-TT' in Ortszeit ---------- */
  const text = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const nr = t => { const [j, m, d] = t.split('-').map(Number); return Math.round(Date.UTC(j, m - 1, d) / 864e5); };
  const plus = (t, n) => new Date((nr(t) + n) * 864e5).toISOString().slice(0, 10);
  const istDatum = t => typeof t === 'string' && /^20\d\d-[01]\d-[0-3]\d$/.test(t);

  /* ---------- Aufgaben ----------
     art treffer: mindestens k Darts in felder (m = 0: jedes Feld der Zahl), keiner auf eine Zahl aus ohne · alle: jedes der felder einmal · summe: von..bis · teilbar · folge: Zahlen der Reihe nach
     steigend / fallend: jeder Dart mehr / weniger als der davor · gleich: dreimal dieselbe Zahl · mix: Einfach, Doppel, Triple · checkout: rest mit Doppel aus */
  const drin = (l, d) => l.some(f => f.s === d.s && (!f.m || f.m === d.m)), summe = d => d.reduce((x, y) => x + R.wert(y), 0);
  /* noch nicht getroffene Felder; jeder Dart zählt nur für eins */
  const offen = (a, d) => { const l = [...a.felder]; for (const x of d) { const i = l.findIndex(f => drin([f], x)); if (i >= 0) l.splice(i, 1); } return l; };
  function pruefe(a, d) {
    if (a.art === 'checkout') {
      let r = a.rest; for (const x of d) { r -= R.wert(x); if (r === 0 && x.m === 2) return 'ok'; if (r < 2) return 'nein'; }
      return d.length >= 3 ? 'nein' : null;
    }
    if (d.length < 3) return null; let ok;
    const w = d.map(R.wert), t = summe(d);
    if (a.art === 'treffer') ok = d.filter(x => drin(a.felder, x)).length >= a.k && !(a.ohne && d.some(x => a.ohne.includes(x.s)));
    else if (a.art === 'alle') ok = !offen(a, d).length;
    else if (a.art === 'summe') ok = t >= a.von && t <= a.bis;
    else if (a.art === 'teilbar') ok = t > 0 && t % a.n === 0 && d.every(x => x.s);
    else if (a.art === 'folge') ok = d.every((x, i) => x.s === a.zahlen[i]);
    else if (a.art === 'steigend') ok = w[0] > 0 && w[0] < w[1] && w[1] < w[2];
    else if (a.art === 'fallend') ok = w[0] > w[1] && w[1] > w[2] && w[2] > 0;
    else if (a.art === 'gleich') ok = d[0].s > 0 && d.every(x => x.s === d[0].s);
    else if (a.art === 'mix') ok = [1, 2, 3].every(m => d.some(x => x.s && x.m === m));
    return ok ? 'ok' : 'nein';
  }
  /* Feld, auf das man jetzt am besten zielt */
  const E = (s, m = 1) => ({ s, m }), nach = (z, n) => F[(F.indexOf(z) + n + 20) % 20];
  function mitte(zahlen) { let b = zahlen[0], p = -1; for (const z of zahlen) { let q = 0; for (const n of [1, 2, 3]) for (const v of [n, -n]) if (zahlen.includes(nach(z, v))) q += 4 - n; if (q > p) { p = q; b = z; } } return b; }
  function ziel(a, d) {
    const i = d.length, t = summe(d);
    if (a.art === 'treffer') return a.ziel;
    if (a.art === 'alle') { const f = offen(a, d)[0] || a.felder[0]; return E(f.s, f.m || 1); }
    if (a.art === 'checkout') return (R.weg(a.rest - t, 3 - i) || R.weg(a.rest - t, 3) || [E(20, 3)])[0];
    if (a.art === 'summe') {
      if (a.bis >= 180 && a.von >= 75) return E(20, 3); if (a.bis >= 180) return E(20);
      const r = (a.von + a.bis) / 2 - t, x = r / (3 - i); return r < 1 ? E(1) : x > 20 ? E(Math.min(20, Math.max(15, Math.round(x / 3))), 3) : E(Math.max(1, Math.round(x)));
    }
    if (a.art === 'teilbar') { const l = a.n === 5 ? [5, 20, 15, 10] : [18, 12, 6, 9, 15, 3]; return E(i < 2 ? l[0] : l.concat(F).find(z => (t + z) % a.n === 0) || 20); }
    if (a.art === 'folge') return E(a.zahlen[i]);
    if (a.art === 'steigend') return i ? E(Math.min(20, R.wert(d[i - 1]) + (i === 1 ? 7 : 4)), R.wert(d[i - 1]) >= 20 ? 3 : 1) : E(3);
    if (a.art === 'fallend') return i ? E(Math.max(1, Math.min(20, R.wert(d[i - 1]) - (i === 1 ? 7 : 5)))) : E(20);
    if (a.art === 'gleich') return E(i && d[0].s && d[0].s < 25 ? d[0].s : 20);
    return E(20, [2, 3, 1].find(m => !d.some(x => x.m === m)) || 1);
  }
  /* Felder, die auf der Scheibe leuchten sollen; leer = keine Vorgabe */
  function leuchtet(a, d) {
    if (a.art === 'treffer') return a.felder; if (a.art === 'alle') { const l = offen(a, d); return l.length ? l : a.felder; } if (a.art === 'folge') return [{ s: a.zahlen[Math.min(2, d.length)], m: 0 }];
    if (a.art === 'gleich') return d.length && d[0].s ? [{ s: d[0].s, m: 0 }] : [];
    if (a.art === 'checkout' && pruefe(a, d) === null) return [ziel(a, d)];
    return [];
  }
  function chance(a, sigma, rnd, n = 220) { let k = 0; for (let i = 0; i < n; i++) { const d = []; let e = null; while (!(e = pruefe(a, d))) d.push(R.aufZiel(ziel(a, d), sigma, rnd)); if (e === 'ok') k++; } return k / n; }

  const MAL = ['', 'mindestens einmal', 'mindestens zweimal', 'dreimal'];
  /* Vorrat für einen Tag: [Gruppe, Titel, Text, Aufgabe] */
  function vorrat(rnd) {
    const w = (a, b) => a + Math.floor(rnd() * (b - a + 1)), aus = l => l[Math.floor(rnd() * l.length)], l = [];
    const t = (gr, titel, satz, felder, k, zielfeld) => l.push([gr, titel, satz, { art: 'treffer', felder, k, ziel: zielfeld }]);
    const zahlen = (gr, titel, satz, z, k) => t(gr, titel, satz, z.map(s => ({ s, m: 0 })), k, E(mitte(z)));
    for (const k of [1, 1, 2, 3]) { const z = w(1, 20); zahlen('zahl', aus(['Zielwasser', 'Lieblingszahl', 'Zahl des Tages']), `Triff ${MAL[k]} die ${z}.`, [z], k); }
    for (const k of [1, 2, 3]) { const z = w(1, 20), n = [nach(z, -1), z, nach(z, 1)]; zahlen('nachbarn', 'Nachbarschaft', `Triff ${MAL[k]} die ${n[0]}, ${n[1]} oder ${n[2]}. Sie liegen nebeneinander.`, n, k); }
    for (const k of [2, 3]) { const [n, v] = aus([['obere', -4], ['rechte', 1], ['untere', 6], ['linke', 11]]); zahlen('haelfte', 'Halbe Scheibe', `Triff ${k === 3 ? 'mit allen drei Darts' : 'mindestens zweimal'} die ${n} Hälfte.`, Array.from({ length: 9 }, (_, i) => F[(v + i + 20) % 20]), k); }
    for (const k of [2, 3]) { const g = rnd() < .5; zahlen('parität', g ? 'Gerade Sache' : 'Ungerade Sache', `Triff ${MAL[k]} eine ${g ? 'gerade' : 'ungerade'} Zahl.`, F.filter(z => z % 2 === (g ? 0 : 1)), k); }
    zahlen('ohne', 'Kein Pech', 'Drei Darts auf die Scheibe, aber keine 1, keine 5 und kein Bull.', F.filter(z => z !== 1 && z !== 5), 3);
    { const a = w(10, 15); zahlen('gross', 'Nur die Großen', `Triff mit allen drei Darts Zahlen ab ${a}.`, F.filter(z => z >= a), 3); }
    { const D = aus([20, 16, 18, 12, 10, 8, 14]), T = aus([20, 19, 18, 17]);
      t('doppel', 'Schmaler Ring', 'Triff mindestens ein Doppel, egal welches.', F.map(s => E(s, 2)), 1, E(D, 2));
      t('triple', 'Triple-Jagd', 'Triff mindestens ein Triple, egal welches.', F.map(s => E(s, 3)), 1, E(T, 3));
      t('triple', 'Triple-Jagd', 'Triff mindestens zwei Triple, egal welche.', F.map(s => E(s, 3)), 2, E(T, 3));
      for (const k of [1, 2]) { t('doppel', 'Doppelpack', `Triff ${MAL[k]} die Doppel-${D}.`, [E(D, 2)], k, E(D, 2)); t('triple', 'Triple-Chef', `Triff ${MAL[k]} die Triple-${T}.`, [E(T, 3)], k, E(T, 3)); } }
    for (const k of [1, 2]) t('bull', 'Bullenritt', `Triff ${MAL[k]} das Bull, innen oder außen.`, [{ s: 25, m: 0 }], k, E(25, 2));
    t('bull', 'Volltreffer', 'Triff mindestens einmal das innere Bull.', [E(25, 2)], 1, E(25, 2));
    for (const b of [28, 18, 12, 7, 4]) { const a = w(3, 58 - b); l.push([b > 18 ? 'weit' : 'summe', aus(['Punktlandung', 'Genau dazwischen', 'Maßarbeit']), `Wirf mit drei Darts zusammen zwischen ${a} und ${a + b} Punkte.`, { art: 'summe', von: a, bis: a + b }]); }
    for (const v of [15, 26, 35, 41, 50, 60, 81, 100, 121, 140]) l.push([v < 41 ? 'weit' : 'mindestens', v >= 100 ? 'Große Aufnahme' : 'Punkte sammeln', `Wirf mit drei Darts mindestens ${v} Punkte.`, { art: 'summe', von: v, bis: 180 }]);
    for (const k of [1, 1, 2, 2, 3]) { const z = k === 1 && rnd() < .4 ? 20 : w(1, 20), [a, b] = [nach(z, -1), nach(z, 1)].sort((x, y) => x - y);
      l.push(['sauber', aus(['Saubere Sache', 'Bleib in der Spur', 'Links und rechts verboten']), k === 3 ? `Triff dreimal die ${z}, ohne Ausrutscher.` : `Triff ${MAL[k]} die ${z}, aber kein einziges Mal die ${a} oder die ${b}.`, { art: 'treffer', felder: [{ s: z, m: 0 }], k, ohne: [a, b], ziel: E(z) }]); }
    for (let i = 0; i < 4; i++) { const z = w(1, 20), y = nach(z, w(3, 17)), m = [0, 0, 2, 3][i]; l.push(['paar', aus(['Doppelter Auftrag', 'Hin und her', 'Zwei Ziele']), `Triff die ${z} und ${m ? `die ${m === 2 ? 'Doppel' : 'Triple'}-${y}` : `die ${y}`}, Reihenfolge egal.`, { art: 'alle', felder: [{ s: z, m: 0 }, { s: y, m }] }]); }
    { const z = w(1, 20), y = aus([20, 19, 18, 17, 16]); t('ring', 'Nur der Ring zählt', `Triff ein Doppel oder Triple der ${z}.`, [E(z, 3), E(z, 2)], 1, E(z, 3)); t('ring', 'Nur der Ring zählt', `Triff mindestens zweimal ein Doppel oder Triple der ${y}.`, [E(y, 3), E(y, 2)], 2, E(y, 3));
      l.push(['ring', 'Dreimal anders', `Triff die ${y} einmal einfach und einmal als Triple.`, { art: 'alle', felder: [E(y, 1), E(y, 3)] }]); }
    { const n = aus([3, 5]); l.push(['teilbar', 'Rechenkünstler', `Die Summe deiner drei Darts muss durch ${n} teilbar sein. Alle Darts müssen zählen.`, { art: 'teilbar', n }]); }
    { const z = w(1, 18), z3 = rnd() < .5 ? [z, z + 1, z + 2] : [z + 2, z + 1, z]; l.push(['folge', 'Der Reihe nach', `Triff nacheinander die ${z3[0]}, die ${z3[1]} und die ${z3[2]}.`, { art: 'folge', zahlen: z3 }]); }
    l.push(['treppe', 'Treppe hoch', 'Jeder Dart muss mehr Punkte bringen als der davor.', { art: 'steigend' }], ['treppe', 'Treppe runter', 'Jeder Dart muss weniger Punkte bringen als der davor, aber keiner darf daneben.', { art: 'fallend' }]);
    l.push(['gleich', 'Drillinge', 'Triff dreimal dieselbe Zahl. Welche, entscheidet dein erster Dart.', { art: 'gleich' }], ['mix', 'Bunte Tüte', 'Triff ein einfaches Feld, ein Doppel und ein Triple, Reihenfolge egal.', { art: 'mix' }]);
    for (const r of [aus([40, 32, 36, 24, 20, 16]), 2 * w(2, 20), 2 * w(2, 20), 50, w(41, 60), w(61, 100), w(101, 160)]) if (R.weg(r, 3)) l.push(['checkout', aus(['Feierabend', 'Mach das Licht aus', 'Matchdart']), `Checke ${r} mit Doppel aus. Du hast drei Darts.`, { art: 'checkout', rest: r }]);
    return l;
  }
  /* Wie genau muss man zielen? 0 = große Fläche (nur Warmup), 1 = enger Bereich, 2 = ein bestimmtes Feld. Schwer verlangt immer 2 */
  const GENAU = { haelfte: 0, 'parität': 0, ohne: 0, gross: 0, weit: 0, mindestens: 1, nachbarn: 1, treppe: 1, teilbar: 1, summe: 1, gleich: 1, zahl: 2, sauber: 2, paar: 2, ring: 2, doppel: 2, triple: 2, bull: 2, folge: 2, mix: 2, checkout: 2 };
  const SLOT = [['Warmup', .62, .97, .8], ['Mittel', .3, .58, .44], ['Schwer', .07, .27, .17]];
  /* Drei Aufgaben für ein Datum; gleiche Eingaben ergeben gleiche Aufgaben. gestern: Gruppen, die heute nicht im selben Schritt wiederkommen sollen */
  function aufgaben(datum, koennen, gestern = [], sanft = false) {
    const rnd = R.zufall(nr(datum) * 131 + 17), sigma = R.streuung(koennen), l = vorrat(rnd).map(([gruppe, titel, satz, a]) => ({ gruppe, titel, text: satz, a, p: chance(a, sigma, rnd) })), weg = [];
    return SLOT.map(([stufe, von, bis, soll], i) => {
      if (sanft && i === 1) { von += .1; bis += .12; soll += .1; } // die ersten drei Tage
      let k = l.filter(x => !weg.includes(x.gruppe) && GENAU[x.gruppe] >= i && x.p >= von && x.p <= bis);
      const frisch = k.filter(x => x.gruppe !== gestern[i]); if (frisch.length) k = frisch;
      if (i === 2 && rnd() < .35) { const c = k.filter(x => x.gruppe === 'checkout'); if (c.length) k = c; }
      if (!k.length) k = l.filter(x => !weg.includes(x.gruppe) && GENAU[x.gruppe] >= i).sort((x, y) => Math.abs(x.p - soll) - Math.abs(y.p - soll)).slice(0, 2);
      const gr = [...new Set(k.map(x => x.gruppe))], w = gr[Math.floor(rnd() * gr.length)]; k = k.filter(x => x.gruppe === w); weg.push(w);
      return { stufe, ...k[Math.floor(rnd() * k.length)] };
    });
  }

  /* ---------- Ablauf ---------- */
  const FASSUNG = 2;
  /* 'retten': Tage ausgelassen und Pfeile auf dem Zähler · 'fertig' · 'offen' */
  function lage(t, heute) {
    if (t.tage[heute] !== undefined) return 'fertig';
    return t.zaehler > 0 && t.letzter && nr(heute) - nr(t.letzter) > 1 ? 'retten' : 'offen';
  }
  const fehlt = (t, heute) => Math.max(0, nr(heute) - nr(t.letzter) - 1);
  /* legt die Aufgaben für heute an, falls es sie noch nicht gibt */
  function stelle(t, heute) {
    /* v: Fassung des Aufgabenvorrats; noch nicht begonnene Tage bekommen nach einer Änderung neue Aufgaben */
    if (!t.heute || t.heute.datum !== heute || t.heute.v !== FASSUNG && t.tage[heute] === undefined && !pfeile(t.heute)) t.heute = { v: FASSUNG, datum: heute, aufgaben: aufgaben(heute, t.koennen, t.heute ? t.heute.aufgaben.map(a => a.gruppe) : [], Object.keys(t.tage).length < 3), ev: [[], [], []], nr: 0 };
    return t.heute;
  }
  const pfeile = h => h.ev.reduce((x, d) => x + d.length, 0);
  /* Tag abschließen: zählt auch, wenn Aufgaben misslungen sind. Liefert die Zahl der gelungenen */
  function abschluss(t, zeit) {
    const h = t.heute; if (t.tage[h.datum] !== undefined) return t.tage[h.datum];
    const ok = h.aufgaben.filter((a, i) => pruefe(a.a, h.ev[i]) === 'ok').length, soll = h.aufgaben.reduce((x, a) => x + a.p, 0);
    t.koennen = Math.round(Math.max(14, Math.min(98, t.koennen + (ok - soll) * (Object.keys(t.tage).length < 7 ? 5 : 3))) * 10) / 10;
    t.zaehler += pfeile(h); t.serie++; t.rekord = Math.max(t.rekord, t.zaehler); t.letzter = h.datum; t.tage[h.datum] = ok; t.zeit = zeit; kappe(t); return ok;
  }
  const kappe = t => { for (const f of ['tage', 'gerettet']) { const k = Object.keys(t[f]).sort(); for (const x of k.slice(0, Math.max(0, k.length - 800))) delete t[f][x]; } };
  /* Rettung: ein bestimmtes Feld einmal treffen, je nach Können mit 9, 6 oder 3 Darts */
  function rettung(t, heute) {
    if (!t.rettung) { const f = [E(20, 3), E(19, 3), E(25, 2), E(16, 2), E(18, 3), E(20, 2)]; t.rettung = { feld: f[nr(heute) % f.length], darts: t.koennen < 40 ? 9 : t.koennen < 60 ? 6 : 3, ev: [] }; }
    return t.rettung;
  }
  const rettungStand = r => r.ev.some(d => d.s === r.feld.s && d.m === r.feld.m) ? 'ok' : r.ev.length >= r.darts ? 'nein' : null;
  function rettungEnde(t, heute, ok, zeit) {
    if (ok) { const n = Math.min(60, fehlt(t, heute)); for (let i = 1; i <= n; i++) t.gerettet[plus(heute, -i)] = 1; t.letzter = plus(heute, -1); }
    else { t.zaehler = 0; t.serie = 0; t.letzter = ''; }
    t.rettung = null; t.zeit = zeit; kappe(t);
  }
  /* Stand für den Server (ohne angefangene Aufgaben) und Zusammenführen: der zuletzt geänderte Zähler gilt, Kalendertage werden vereinigt */
  const senden = t => { const { heute, rettung: _, ...x } = t; return x; };
  function mische(t, s) {
    const z = x => Number.isFinite(x) && x >= 0 && x < 1e13; if (!s || typeof s !== 'object' || !['koennen', 'zaehler', 'rekord', 'serie', 'zeit'].every(k => z(s[k])) || s.letzter !== '' && !istDatum(s.letzter)) return t;
    const tage = (a, b, max) => { const o = { ...a }; for (const k in b || {}) if (istDatum(k) && Number.isInteger(b[k]) && b[k] >= 0 && b[k] <= max) o[k] = Math.max(o[k] || 0, b[k]); return o; };
    if (s.zeit > t.zeit) { for (const k of ['koennen', 'zaehler', 'serie', 'letzter', 'zeit']) t[k] = s[k]; t.rettung = null; }
    t.rekord = Math.max(t.rekord, s.rekord); t.tage = tage(t.tage, s.tage, 3); t.gerettet = tage(t.gerettet, s.gerettet, 1); kappe(t); return t;
  }
  const MARKEN = [27, 50, 100, 180, 301, 501, 1001, 1800, 2700, 5010, 10000];
  g.Tag = { GENAU, leer, text, nr, plus, pruefe, ziel, leuchtet, chance, aufgaben, lage, fehlt, stelle, pfeile, abschluss, rettung, rettungStand, rettungEnde, senden, mische, summe,
    stufe: t => Math.max(1, Math.min(10, Math.floor((t.koennen - 14) / 8) + 1)), marke: n => MARKEN.find(m => m > n) || 0, geschafft: (a, b) => MARKEN.find(m => m > a && m <= b) || 0 };
})(typeof window === 'undefined' ? globalThis : window);
