/* =========================================================
   trainerwerk – Beispieldatensatz für neue Nutzer
   Frei erfunden: Verein „SV Musterstadt“, Spieler nur als Alias. Keine echten Personen, keine echten Vereinsdaten.
   Jeder Datensatz trägt beispiel: true. Verwendet nur von shared/speicher.js (Beispielmodus):
   Die Daten bleiben auf dem Gerät und werden nie ins Konto hochgeladen.
   ========================================================= */
(function () {
  'use strict';
  const tag = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const iso = (n, h) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h || 18, 30, 0, 0); return d.toISOString(); };

  const spieler = [
    ['b1', 'Tom T.', '1', ['TW'], [], false],
    ['b2', 'Max B.', '7', ['RL', 'RM'], ['HL'], false],
    ['b3', 'Lena K.', '9', ['RM'], ['IN'], false],
    ['b4', 'Ben S.', '11', ['RR'], ['HR'], true],
    ['b5', 'Mia F.', '4', ['LA'], ['AL'], false],
    ['b6', 'Jonas P.', '5', ['RA'], ['AR'], true],
    ['b7', 'Emil R.', '13', ['KM'], ['VOR'], false],
    ['b8', 'Spieler 8', '8', ['RL', 'LA'], ['AL', 'HL'], false],
    ['b9', 'Spieler 10', '10', ['KM', 'RM'], ['IN'], false],
    ['b10', 'Ella W.', '16', ['TW'], [], false]
  ].map(([id, name, nr, pos, dpos, lh]) => ({ id: 'bsp-' + id, name, nr, pos, lh, fav: pos.length > 1 ? pos[0] : null, dpos, dfav: dpos.length > 1 ? dpos[0] : null, beispiel: true }));
  const P = (k) => 'bsp-' + k;

  const bew = (sid, w) => ({ id: 'bsp-bew-' + sid, sid: P(sid), datum: tag(-7), w, notiz: 'Beispiel-Bewertung', beispiel: true });

  const KADER = {
    v: 1, beispiel: true,
    kader: spieler,
    auf: [{
      id: 'bsp-auf-1', name: 'Beispiel: Startaufstellung', datum: tag(5), gegner: 'TSV Beispielhausen', fehlt: [P('b9')], beispiel: true,
      angriff: { TW: P('b1'), LA: P('b5'), RL: P('b2'), RM: P('b3'), RR: P('b4'), RA: P('b6'), KM: P('b7') },
      abwehr: { TW: P('b1'), AL: P('b5'), HL: P('b2'), IN: P('b3'), HR: P('b4'), AR: P('b6'), VOR: P('b7') },
      plan: [
        { TW: P('b1'), LA: P('b5'), RL: P('b2'), RM: P('b3'), RR: P('b4'), RA: P('b6'), KM: P('b7') },
        { TW: P('b1'), LA: P('b8'), RL: P('b2'), RM: P('b3'), RR: P('b4'), RA: P('b6'), KM: P('b7') },
        { TW: P('b10'), LA: P('b5'), RL: P('b8'), RM: P('b3'), RR: P('b4'), RA: P('b6'), KM: P('b7') },
        { TW: P('b10'), LA: P('b5'), RL: P('b2'), RM: P('b3'), RR: P('b4'), RA: P('b6'), KM: P('b7') }
      ]
    }],
    cur: 'bsp-auf-1',
    cfg: { hz: 20, blk: 5 },
    bew: [
      bew('b2', { 'ang.wurf': 4, 'ang.pass': 3, 'ang.1v1': 4, 'abw.bein': 3, 'abw.1v1': 3, 'spv.ueber': 3, 'lf.schn': 4, 'lw.eins': 5 }),
      bew('b3', { 'ang.wurf': 3, 'ang.pass': 5, 'ang.zus': 5, 'abw.help': 4, 'spv.ueber': 5, 'spv.ents': 4, 'lf.ausd': 4, 'lw.team': 5 }),
      bew('b7', { 'ang.frei': 4, 'ang.wurf': 3, 'abw.ball': 4, 'abw.1v1': 4, 'lf.sprung': 3, 'lw.eins': 4 }),
      bew('b1', { 'tw.tech': 4, 'tw.reak': 4, 'tw.gegen': 3, 'lw.selbst': 3 })
    ],
    spiele: [{
      id: 'bsp-spiel-1', datum: tag(-6), gegner: 'HSG Probedorf', ort: 'H', e1: '19', e2: '16', auf: 'bsp-auf-1', beispiel: true,
      teil: spieler.map((p) => p.id),
      sp: {
        [P('b2')]: { k: {}, pos: { RL: 1 }, st: { t: 4, w: 6, f: 1, z: 0 }, n: 'Starke erste Halbzeit' },
        [P('b3')]: { k: {}, pos: { RM: 1 }, st: { t: 3, w: 4, f: 0, z: 0 }, n: '' },
        [P('b6')]: { k: {}, pos: { RA: 1 }, st: { t: 2, w: 3, f: 1, z: 1 }, n: '' }
      }
    }]
  };

  const wurf = (id, pid, kmh, art, tage) => ({ id: 'bsp-w-' + id, pid: P(pid), name: '', v: Math.round(kmh / 3.6 * 1000) / 1000, dt: 0.1, n: 6, ts: iso(-tage, 18), art, hand: 'R', beispiel: true });
  const WURF = {
    beispiel: true, gaeste: [],
    wuerfe: [
      wurf(1, 'b2', 58.4, 'sprung', 9), wurf(2, 'b2', 61.0, 'sprung', 2), wurf(3, 'b4', 55.2, 'stand', 9), wurf(4, 'b4', 57.9, 'sprung', 2),
      wurf(5, 'b3', 52.1, 'stand', 2), wurf(6, 'b7', 49.8, 'stand', 9), wurf(7, 'b5', 47.3, 'sprung', 2), wurf(8, 'b6', 50.6, 'sprung', 2),
      wurf(9, 'b8', 45.0, 'stand', 2), wurf(10, 'b2', 59.7, 'schlag', 2)
    ]
  };

  // Wurftechnik: nur Messwerte (Winkel und Bewertung je Phase), kein Video
  const m = (v, t, tol, st) => ({ v, t, tol, st });
  const TECHNIK = {
    beispiel: true,
    e: { klasse: '', sid: P('b2') },
    daten: {
      sprung: [
        { id: 'bsp-t1', sid: P('b2'), klasse: '', datum: tag(-14), ts: Date.now() - 14 * 864e5, disz: 'sprung', flug: 0.42, weite: 56, toa: null, score: 62, video: '', beispiel: true,
          werte: { 'anlauf.aufsatz': m(14, 18, 10, 1), 'anlauf.knieSt': m(160, 165, 12, 2), 'absprung.schwungOS': m(52, 80, 12, 0), 'absprung.knieSt': m(171, 174, 12, 2),
                   'ausholen.armRueck': m(78, 80, 25, 2), 'ausholen.ellbogen': m(70, 95, 25, 1), 'abwurf.armVor': m(120, 150, 25, 1), 'landung.knieSt': m(150, 145, 12, 2) } },
        { id: 'bsp-t2', sid: P('b2'), klasse: '', datum: tag(-3), ts: Date.now() - 3 * 864e5, disz: 'sprung', flug: 0.47, weite: 60, toa: null, score: 78, video: '', beispiel: true,
          werte: { 'anlauf.aufsatz': m(17, 18, 10, 2), 'anlauf.knieSt': m(163, 165, 12, 2), 'absprung.schwungOS': m(71, 80, 12, 2), 'absprung.knieSt': m(173, 174, 12, 2),
                   'ausholen.armRueck': m(82, 80, 25, 2), 'ausholen.ellbogen': m(88, 95, 25, 2), 'abwurf.armVor': m(132, 150, 25, 1), 'landung.knieSt': m(147, 145, 12, 2) } }
      ]
    }
  };

  const TODO = {
    beispiel: true,
    items: [
      { id: 'bsp-todo-1', t: 'Beispiel: Leibchen für Samstag einpacken', done: false, beispiel: true },
      { id: 'bsp-todo-2', t: 'Beispiel: Aufstellung für das Heimspiel prüfen', done: true, beispiel: true }
    ]
  };

  const VEREIN = {
    beispiel: true, vorlage: '', name: 'SV Musterstadt', kurz: 'SVM', mannschaft: 'D-Jugend', mannschaftLang: 'männliche D-Jugend (Beispiel)',
    farbe: '#1d4ed8', spielplan: 'beispiel', nuligaLink: '', nuligaTeam: 'SV Musterstadt', nuligaId: ''
  };

  // Statische Beispiel-Tabelle statt nuLiga (es wird nichts abgerufen); Daten relativ zu heute
  const de = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }); };
  function spielplan() {
    const t = (team, sp, s, u, n, tore, diff, pkt, rang) => ({ rang, team, spiele: sp, s, u, n, tore, diff, punkte: pkt });
    return {
      beispiel: true, stand: new Date().toISOString(),
      tabelle: [t('SV Musterstadt', '5', '4', '0', '1', '112:95', '+17', '8:2', 1), t('TSV Beispielhausen', '5', '3', '1', '1', '104:98', '+6', '7:3', 2),
                t('HSG Probedorf', '5', '2', '1', '2', '99:101', '-2', '5:5', 3), t('JSG Testental', '5', '1', '0', '4', '90:111', '-21', '2:8', 4)],
      spiele: [
        { datum: de(-6), zeit: '14:00', nr: '901', hallenNr: '1', location: 'bsp1', heim: 'SV Musterstadt', gast: 'HSG Probedorf', erg: '19:16' },
        { datum: de(-6), zeit: '16:00', nr: '902', hallenNr: '1', location: 'bsp1', heim: 'TSV Beispielhausen', gast: 'JSG Testental', erg: '24:18' },
        { datum: de(5), zeit: '11:00', nr: '903', hallenNr: '2', location: 'bsp2', heim: 'TSV Beispielhausen', gast: 'SV Musterstadt', erg: '' },
        { datum: de(12), zeit: '15:30', nr: '904', hallenNr: '1', location: 'bsp1', heim: 'SV Musterstadt', gast: 'JSG Testental', erg: '' }
      ],
      hallen: { bsp1: { name: 'Beispielhalle Musterstadt', adresse: 'Musterweg 1, 12345 Musterstadt' },
                bsp2: { name: 'Sporthalle Beispielhausen', adresse: 'Probestraße 2, 12345 Beispielhausen' } }
    };
  }

  window.TW_BEISPIEL = { verein: VEREIN, kader: KADER, wurf: WURF, technik: TECHNIK, todo: TODO, spielplan };
})();
