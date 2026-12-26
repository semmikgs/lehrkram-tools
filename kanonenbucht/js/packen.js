/* Kompaktes Format fuer Spielpakete: Zahlenlisten statt benannter Felder, Truhen und Inseln nur bei Aenderung,
   Breitseiten als ein Eintrag (die vier Kugeln rechnet der Browser selbst aus). */
(function (g) {
  const R = typeof module !== 'undefined' && module.exports ? require('./regeln.js') : g.Regeln;
  const h = v => Math.round(v * 100), S = ['id', 'x', 'z', 'kurs', 'v', 'dreh', 'rumpf', 'truhen', 'punkte', 'tot', 'schutz', 'k', 'bb', 'sb', 'nr', 'ack'], FEIN = { x: 100, z: 100, kurs: 1000, v: 100, dreh: 100, tot: 100, bb: 100, sb: 100 };
  /* merk = zuletzt an alle verschickter Stand; voll = alles mitschicken (Start, Wiedereinstieg, sonst einmal je Sekunde) */
  function packen(p, merk, voll) {
    const o = { t: Math.round(p.t * 1000), s: p.s.map(s => S.map(k => Math.round(s[k] * (FEIN[k] || 1)))) };
    const nur = (k, v) => { const t = JSON.stringify(v); if (voll || merk[k] !== t) { merk[k] = t; o[k] = v; } };
    nur('tr', p.tr.map(t => [t.id, h(t.x), h(t.z)])); nur('ins', p.ins && p.ins.map(q => [q.b, q.a, h(q.f)])); nur('fr', p.fr); nur('tp', p.tp); nur('rest', p.rest); if (p.wind) nur('wind', Math.round(p.wind.w * 100));
    if (p.ev.length) o.ev = p.ev.map(e => { const q = Object.assign({}, e, { t: Math.round(e.t * 1000) }); if (e.art === 'schuss') { delete q.kugeln; q.von = e.von; } for (const k of ['x', 'y', 'z']) if (typeof q[k] === 'number') q[k] = h(q[k]); return q; });
    return o;
  }
  /* Gegenstueck im Browser; stand merkt sich die nur bei Aenderung geschickten Teile */
  function entpacken(o, stand) {
    for (const k of ['tr', 'ins', 'fr', 'tp', 'rest', 'wind']) if (k in o) stand[k] = o[k];
    const p = { t: o.t / 1000, s: o.s.map(l => { const s = {}; S.forEach((k, i) => { s[k] = l[i] / (FEIN[k] || 1); }); return s; }), tr: (stand.tr || []).map(t => ({ id: t[0], x: t[1] / 100, z: t[2] / 100 })), ins: stand.ins ? stand.ins.map(q => ({ b: q[0], a: q[1], f: q[2] / 100 })) : null, fr: stand.fr || [], tp: stand.tp || null, rest: stand.rest === undefined ? null : stand.rest, wind: stand.wind === undefined ? null : { w: stand.wind / 100 } };
    p.ev = (o.ev || []).map(e => { e.t /= 1000; for (const k of ['x', 'y', 'z']) if (typeof e[k] === 'number') e[k] /= 100; if (e.art === 'schuss') { const v = e.von; e.kugeln = R.breitseite({ id: e.wer, x: v[0] / 100, z: v[1] / 100, kurs: v[2] / 1000, v: v[3] / 100, nr: v[4] }, e.seite, v[5] / 1000); for (const k of e.kugeln) k.t0 = e.t + k.t; } return e; });
    return p;
  }
  const M = { packen, entpacken }; if (typeof module !== 'undefined' && module.exports) module.exports = M; else g.Packen = M;
})(this);
