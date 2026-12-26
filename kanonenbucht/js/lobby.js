/* Demo-Lobby: spielt Mitspieler im eigenen Browser vor. Echte Runden laufen ueber online.js (gleiche Funktionen). */
(function (g) {
  const Q = g.Raeume, LEUTE = ['Mia', 'Jonas', 'Lea', 'Ben', 'Emma', 'Finn'], zuf = l => l[Math.random() * l.length | 0];
  g.Lobby = function (melde, start) {
    let raum = null, uhren = []; const spaeter = (ms, f) => uhren.push(setTimeout(f, ms)), halt = () => { uhren.forEach(clearTimeout); uhren = []; }, neu = c => { halt(); raum = Q.Raum(c); };
    const sim = () => raum.dazu({ name: LEUTE.filter(n => !raum.z.spieler.some(p => p.name === n))[0], farbe: Math.random() * 8 | 0, wappen: zuf(Q.WAPPEN), muster: zuf(Q.MUSTER) }, { sim: true });
    const L = { online: false, get z() { return raum && raum.z; }, istMaster: () => !!raum && raum.z.master === raum.z.ich,
      erstellen(p, r) { neu(Q.code()); raum.z.ich = raum.dazu(p).id; raum.regeln(raum.z.ich, r); melde(raum.z); for (const ms of [2500, 5500]) spaeter(ms, () => { if (sim()) melde(raum.z); }); },
      beitreten(c, p) { if (!Q.codeOk(c)) return 'Der Code hat 4 Buchstaben, ohne A, E, I, O, U und Y.'; neu(c); raum.regeln(sim().id, { modus: zuf(['schatz', 'death', 'team', 'insel']) }); sim(); raum.z.ich = raum.dazu(p).id; melde(raum.z); spaeter(9000, () => L.start(true)); return ''; },
      aendern(p) { const f = raum.aendern(raum.z.ich, p); melde(raum.z); return f; }, belegt: () => raum ? raum.z.spieler.filter(p => p.id !== raum.z.ich).map(p => p.farbe) : [],
      regeln(r) { if (raum.regeln(raum.z.ich, r)) melde(raum.z); }, team(id) { raum.team(raum.z.ich, id); melde(raum.z); },
      start(vomMaster) { if (!vomMaster && !L.istMaster()) return ''; const st = raum.mannschaft(); if (typeof st === 'string') return st; halt(); for (const p of st.spieler) if (p.sim) p.bot = raum.z.r.staerke; st.ich = st.spieler.findIndex(p => p.id === raum.z.ich); start(st); return ''; },
      zurueck() { if (raum && !L.istMaster()) spaeter(9000, () => L.start(true)); melde(raum.z); }, verlassen() { halt(); raum = null; }
    }; return L;
  };
})(this);
