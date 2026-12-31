const fs = require('fs'), path = require('path'), A = require('assert'); eval(fs.readFileSync(path.join(__dirname, '../regeln.js'), 'utf8')); const R = Regeln;
const w = (r, n = 3) => (R.weg(r, n) || []).map(R.name).join(' ');
A.equal(w(170), 'T20 T20 Bull'); A.equal(w(40), 'D20'); A.equal(w(100), 'T20 D20'); A.equal(w(60, 2), '20 D20');
for (const r of [159, 162, 163, 165, 166, 168, 169, 171, 1]) A.equal(w(r), '', r);
for (let r = 2; r <= 170; r++) { const x = R.weg(r, 3); if (x) { A.equal(x.reduce((a, d) => a + R.wert(d), 0), r); A.equal(x.at(-1).m, 2); } else A([159, 162, 163, 165, 166, 168, 169].includes(r), r); }
const D = t => t.split(' ').map(x => x === 'B' ? { s: 25, m: 2 } : /^[DT]/.test(x) ? { s: +x.slice(1), m: x[0] === 'D' ? 2 : 3 } : { s: +x, m: 1 });
const c = { punkte: 301, bo: 1, spieler: 1 };
let st = R.spiele(c, D('T20 T20 T20 T20 T20 1')); A.equal(st.rest[0], 121); A.equal(st.d.length, 1); A(st.legs[0].v[0][1].b, 'nach zwei Darts Rest 1 = überworfen');
st = R.spiele(c, [{ summe: 180 }, { summe: 81 }, ...D('20 20')]); A(st.legs[0].v[0][2].b && st.rest[0] === 40, 'ohne Doppel aus = überworfen');
st = R.spiele(c, [{ summe: 180 }, { summe: 81 }, ...D('1 D19')]); A(st.legs[0].v[0][2].b, 'Rest 1 = überworfen');
st = R.spiele(c, [{ summe: 180 }, { summe: 81 }, ...D('D20')]); A(st.ende);
A.equal(R.spiele(c, [{ summe: 179 }]), null);
// Leg-Wertung
const leg = n => { const v = []; let r = 501; for (let i = 1; i < n; i++) { v.push({ d: null, p: 20, n: 3, vor: r, r: r -= 20 }); } v.push({ d: null, p: r, c: true, n: 3, vor: r, r: 0 }); return v; };
A.equal(R.zusammen([[leg(8)], [leg(8)]], 501, 1).sieger, 0, 'Gleichstand: Beginner'); A.equal(R.zusammen([[leg(8)], [leg(7)]], 501, 1).sieger, 1);
let z = R.zusammen([[leg(8), leg(8), leg(8)], [leg(8), leg(8), leg(9)]], 501, 3); A.deepEqual(z.legs.map(l => l.sieger), [0, 1, 0]);
z = R.zusammen([[leg(5), leg(5), leg(5)], [leg(8), leg(8), leg(2)]], 501, 3); A.equal(z.legs.length, 2, 'endet, wenn entschieden'); A.equal(z.folge.filter(f => f.p === 1).length, 4 + 5);
// Mehrere Spieler
z = R.zusammen([[leg(8), leg(9), leg(9)], [leg(8), leg(8), leg(9)], [leg(8), leg(8), leg(8)]], 501, 3); A.deepEqual(z.legs.map(l => l.sieger), [0, 1, 2], 'früher dran gewinnt, alle Legs zählen'); A.deepEqual(z.rang, [2, 1, 0], 'Gleichstand: weniger Darts');
z = R.zusammen([[leg(5), leg(5), leg(5)], [leg(8), leg(8), leg(2)], [leg(9), leg(9), leg(9)]], 501, 3); A.equal(z.legs.length, 3); A.equal(z.sieger, 0);
{ const ev = R.botAllein(50, 501, 3, R.zufall(3)); A.deepEqual(R.evLesen(R.evText(ev), 501, 3), ev); A.equal(R.evLesen('t20.t20', 501, 3), null); A.equal(R.evLesen('<b>', 501, 3), null); A.equal(R.evLesen('t20.x', 501, 3), null); A('raus' in R.lang(R.kurz({ raus: 2 }))); }
for (let n = 2; n <= 6; n++) for (let i = 0; i < 12; i++) { const c = { punkte: 501, bo: 3, spieler: n }, s = R.neu(c), q = R.zufall(i * 7 + n), ev = []; let k = 0; while (!s.ende && k++ < 9000) { const e = k === 40 && n > 2 ? { raus: 1 } : R.wurf(s, R.streuung(45 + s.p * 5), q); A(R.wende(s, e)); ev.push(e); }
  A(s.ende); A(Math.max(...s.stand) === 2); if (n > 2) A.equal(s.legs.at(-1).v[1].length === 0 || s.legs.length === 1, true, 'Ausgestiegene werfen nicht mehr'); const r = R.spiele(c, ev); A.deepEqual(r.stand, s.stand);
  const y = R.zusammen(s.stand.map((_, p) => s.legs.map(l => l.v[p])), 501, 3, { starter: s.legs.map(l => l.starter), sieger: s.uebrig }); A.deepEqual(y.stand, s.stand); A.equal(y.sieger, s.stand.indexOf(2)); }
{ const s = R.spiele({ punkte: 501, bo: 3, spieler: 3 }, [{ s: 20, m: 3 }, { raus: 0 }]); A.equal(s.p, 1); A.equal(s.d.length, 0); A(R.wende(s, { raus: 2 })); A(s.ende && s.uebrig === 1); }
// Gegen Computer endet
for (let i = 0; i < 40; i++) { const s = R.neu({ punkte: 501, bo: 5, spieler: 2 }), q = R.zufall(i); let n = 0; while (!s.ende && n++ < 9000) R.wende(s, R.wurf(s, R.streuung(s.p ? 60 : 50), q)); A(s.ende); const y = R.zusammen([0, 1].map(p => s.legs.map(l => l.v[p])), 501, 5); A.deepEqual(y.stand, s.stand); }
{ const s = R.neu({ punkte: 501, bo: 3, spieler: 2 }), q = R.zufall(4), ev = []; while (!s.ende) { const e = R.wurf(s, R.streuung(50), q); R.wende(s, e); ev.push(e); } const r = R.evLesen(R.evText(ev), 501, 3, 2); A(r); A.deepEqual(R.spiele({ punkte: 501, bo: 3, spieler: 2 }, r).stand, s.stand); A.equal(R.evLesen(R.evText(ev.slice(0, -1)), 501, 3, 2), null); }
console.log('Regeln: alles ok');
for (const r of [167, 121, 81, 61, 50, 36, 45]) console.log(r, w(r));
