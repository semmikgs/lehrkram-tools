const fs = require('fs'), path = require('path'), A = require('assert'); for (const f of ['regeln', 'tag']) eval(fs.readFileSync(path.join(__dirname, `../${f}.js`), 'utf8'));
const R = Regeln, T = Tag, d = (...x) => x.map(t => t === 0 ? { s: 0, m: 1 } : R.lang(t)), p = (a, ...x) => T.pruefe(a, d(...x));
// Aufgabenarten
const z8 = { art: 'treffer', felder: [{ s: 8, m: 0 }], k: 1 }; A.equal(p(z8, 's1', 't8', 0), 'ok'); A.equal(p(z8, 's8'), null, 'immer drei Darts'); A.equal(p(z8, 's1', 's2', 0), 'nein');
A.equal(p({ art: 'summe', von: 3, bis: 10 }, 's1', 's1', 's8'), 'ok'); A.equal(p({ art: 'summe', von: 3, bis: 10 }, 's1', 's2', 's8'), 'nein');
const c = { art: 'checkout', rest: 32 }; A.equal(p(c, 'd16'), 'ok'); A.equal(p(c, 's16', 'd8'), 'ok'); A.equal(p(c, 's16', 's16'), 'nein', 'nicht mit Einfach aus'); A.equal(p(c, 's20', 's11'), 'nein', 'Rest 1'); A.equal(p(c, 0, 0), null); A.equal(p(c, 0, 0, 0), 'nein');
A.equal(p({ art: 'steigend' }, 's1', 's2', 't1'), 'ok'); A.equal(p({ art: 'steigend' }, 0, 's2', 's3'), 'nein'); A.equal(p({ art: 'fallend' }, 's20', 's5', 0), 'nein'); A.equal(p({ art: 'gleich' }, 's5', 't5', 'd5'), 'ok'); A.equal(p({ art: 'gleich' }, 0, 0, 0), 'nein');
A.equal(p({ art: 'mix' }, 's5', 't1', 'd9'), 'ok'); A.equal(p({ art: 'folge', zahlen: [3, 2, 1] }, 's3', 'd2', 's1'), 'ok'); A.equal(p({ art: 'teilbar', n: 5 }, 's5', 's5', 0), 'nein');
const s20 = { art: 'treffer', felder: [{ s: 20, m: 0 }], k: 1, ohne: [1, 5] }; A.equal(p(s20, 's20', 's3', 0), 'ok'); A.equal(p(s20, 's20', 's1', 't20'), 'nein'); A.equal(p(s20, 's3', 's3', 's3'), 'nein');
const zwei = { art: 'alle', felder: [{ s: 16, m: 0 }, { s: 8, m: 2 }] }; A.equal(p(zwei, 'd8', 0, 't16'), 'ok'); A.equal(p(zwei, 's8', 's16', 's16'), 'nein');
{ const t = T.leer(); t.heute = { datum: '2026-12-31', aufgaben: [], ev: [[], [], []], nr: 0 }; A.equal(T.stelle(t, '2026-12-31').aufgaben.length, 3, 'alte, nicht begonnene Aufgaben werden ersetzt'); const h = t.heute; h.v = 1; h.ev[0].push(d('s1')[0]); A.equal(T.stelle(t, '2026-12-31'), h, 'begonnene bleiben'); }
// Datum
A.equal(T.plus('2026-12-31', 1), '2027-01-01'); A.equal(T.plus('2027-03-28', 1), '2027-03-29'); A.equal(T.nr('2028-03-01') - T.nr('2028-02-28'), 2);
// Jeden Tag passende, abwechslungsreiche, wiederholbare Aufgaben auf jedem Niveau
let zeitMax = 0; const alleGruppen = new Set();
for (const k of [14, 18, 25, 35, 45, 60, 75, 98]) { const m = [0, 0, 0]; let vor = [], gleich = 0; for (let i = 0; i < 40; i++) { const t0 = performance.now(), x = T.aufgaben(T.plus('2026-12-31', i), k, vor); zeitMax = Math.max(zeitMax, performance.now() - t0);
    A.equal(new Set(x.map(a => a.gruppe)).size, 3); A.equal(T.GENAU[x[2].gruppe], 2, 'schwer = gezielt'); A(T.GENAU[x[1].gruppe] >= 1); x.forEach((a, j) => { m[j] += a.p / 40; alleGruppen.add(a.gruppe); if (a.gruppe === vor[j]) gleich++; A(a.text.length < 110); }); vor = x.map(a => a.gruppe); }
  console.log('Können', k, 'Chancen', m.map(x => x.toFixed(2)).join(' / '), 'Wiederholung', gleich); A(m[0] > .6 && m[1] > .25 && m[1] < .62 && m[2] < .3 && m[2] > .04); }
A.deepEqual(T.aufgaben('2026-12-31', 18), T.aufgaben('2026-12-31', 18));
// Anpassung: Spieler mit festem Können, Start immer leicht
for (const echt of [16, 30, 45, 65]) { const t = T.leer(), rnd = R.zufall(echt), s = R.streuung(echt); let ok = 0; for (let i = 0; i < 80; i++) { const h = T.stelle(t, T.plus('2027-01-01', i)); h.aufgaben.forEach((a, j) => { while (!T.pruefe(a.a, h.ev[j])) h.ev[j].push(R.aufZiel(T.ziel(a.a, h.ev[j]), s, rnd)); }); ok += T.abschluss(t, i + 1); }
  console.log('echter Average', echt, 'geschätzt nach 80 Tagen', t.koennen, 'gelungen je Tag', (ok / 80).toFixed(2), 'Pfeile', t.zaehler); A(Math.abs(t.koennen - echt) < 22); A.equal(t.serie, 80); A(t.zaehler > 80 * 7 && t.zaehler <= 720); }
// Auslassen und Retten
const neu = (n) => { const t = T.leer(); for (let i = 0; i < n; i++) { const h = T.stelle(t, T.plus('2027-01-01', i)); h.ev = [d(0, 0, 0), d(0, 0, 0), d(0, 0, 0)]; T.abschluss(t, i + 1); } return t; };
let t = neu(3); A.equal(t.zaehler, 27); T.abschluss(t, 9); A.equal(t.zaehler, 27, 'nicht doppelt'); A.equal(T.lage(t, '2027-01-03'), 'fertig'); A.equal(T.lage(t, '2027-01-04'), 'offen'); A.equal(T.lage(t, '2027-01-05'), 'retten'); A.equal(T.fehlt(t, '2027-01-06'), 2);
let r = T.rettung(t, '2027-01-06'); A.equal(r.darts, 9); r.ev.push({ ...r.feld }); A.equal(T.rettungStand(r), 'ok'); T.rettungEnde(t, '2027-01-06', true, 20); A.equal(T.lage(t, '2027-01-06'), 'offen'); A.equal(t.zaehler, 27); A.deepEqual(Object.keys(t.gerettet).sort(), ['2027-01-04', '2027-01-05']);
const alt = T.senden(neu(3)); T.rettungEnde(t, '2027-01-09', false, 30); A.equal(t.zaehler, 0); A.equal(T.lage(t, '2027-01-09'), 'offen'); A.equal(t.rekord, 27);
T.mische(t, alt); A.equal(t.zaehler, 0, 'älterer Stand holt den Zähler nicht zurück'); const n = T.leer(); T.mische(n, JSON.parse(JSON.stringify(T.senden(neu(3))))); A.equal(n.zaehler, 27); A.equal(Object.keys(n.tage).length, 3); T.mische(n, { zeit: 1e9, zaehler: 'x' }); T.mische(n, null); A.equal(n.zaehler, 27);
{ const g = T.leer(); for (let i = 0; i < 900; i++) { g.tage[T.plus('2027-01-01', i)] = 3; g.gerettet[T.plus('2027-01-01', i)] = 1; } T.mische(g, T.senden(g)); A.equal(Object.keys(g.tage).length, 800); console.log('Größe bei 800 Tagen', JSON.stringify(T.senden(g)).length); }
console.log('Tageschallenge: alles ok; Gruppen', alleGruppen.size, 'Erzeugen höchstens', Math.round(zeitMax), 'ms');
for (const k of [18, 30, 50, 80]) for (let i = 0; i < 4; i++) console.log(k, T.aufgaben(T.plus('2026-12-31', i), k, [], !i).slice(1).map(a => `${a.text} (${Math.round(a.p * 100)} %)`).join(' | '));
