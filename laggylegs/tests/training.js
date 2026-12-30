const fs = require('fs'), path = require('path'), A = require('assert'); for (const f of ['regeln', 'training']) eval(fs.readFileSync(path.join(__dirname, `../${f}.js`), 'utf8'));
const T = Training, e = (n, x) => Array(n).fill(x);
let s = T.stand('uhr', 'alle', [0, ...e(20, 1)]); A(!s.ende && s.ziel === 25); s = T.stand('uhr', 'alle', [0, ...e(21, 1)]); A(s.ende && s.wert === 22);
A.equal(T.stand('doppel', '', e(21, 3)).wert, 1437, 'Höchstwert Bob’s 27'); s = T.stand('doppel', '', [0, 0, 0, 0]); A.equal(s.wert, 7); s = T.stand('doppel', '', e(5, 0)); A(s.ende && s.aus && s.wert === -3);
for (const o of ['leicht', 'mittel', 'schwer']) for (let i = 0; i < 50; i++) { const l = T.aufgaben(o, i); A.equal(new Set(l).size, 10); A(l.every(r => Regeln.weg(r, 3))); A.deepEqual(l, T.aufgaben(o, i)); }
let w = null; for (const x of [40, 35, 50]) w = T.ablegen('uhr', w, x, 0); A(w.best === 35 && !w.rekord); w = T.ablegen('scoring', T.ablegen('scoring', null, 400), 500); A(w.best === 500 && w.rekord);
const c = Regeln.spiele(T.MODI.scoring.zaehler, e(10, { summe: 60 })); A(c.ende && c.rest[0] === 99400); A(!Regeln.spiele(T.MODI.scoring.zaehler, e(9, { summe: 60 })).ende);
console.log('Training: alles ok');
