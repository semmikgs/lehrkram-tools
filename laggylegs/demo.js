/* Laggy Legs: nachgebauter Server für die Demo (nicht auf lehrkram.de eingebunden). Gleiche Funktionen wie server/setup.sql, dazu zwei simulierte Mitspieler. */
window.Demoserver = (() => {
  const R = Regeln, ICH = 'ich', jetzt = () => Date.now(), zufall = l => l[Math.floor(Math.random() * l.length)];
  const BOTS = { kai: ['Kai', 52, 2500], mia: ['Mia', 44, 6000] }, SPRUCH = ['Läuft bei dir 😄', 'Heute check ich alles!', 'Mal sehen 🎯', 'Haha, ja!', 'Gut Wurf!', 'Meine Pfeile sind warm.'];
  let runden = {}, nr = 1, gast = { code: '', auf: 0, alt: '', spiele: [] }, ich = { name: 'Du', bild: null }; const geladen = Speicher.laden('demoserver', 'runden').then(x => { if (x) { runden = x.runden; nr = x.nr; if (x.gast) gast = x.gast; } });
  const sichern = () => Speicher.speichern('demoserver', 'runden', { runden, nr, gast });
  const platz = (id, name, x = {}) => ({ id, name, bild: null, bereit: false, leg: 0, ev: null, raus: false, da: jetzt(), seit: jetzt(), ...x });
  function beispiel() { if (!runden.DEMQ22) runden.DEMQ22 = { live: false, punkte: 501, bo: 3, gestartet: false, anzahl: null, ev: [], version: 1, zeit: jetzt(), chat: [], l: [platz('jonas', 'Jonas', { ev: R.evText(R.botAllein(48, 501, 3, R.zufall(8))) }), platz('kai', 'Kai', { seit: jetzt() - 9000 })] }; }
  const sag = (r, von, text) => r.chat.push({ id: nr++, von, text, zeit: jetzt() });
  /* lässt die simulierten Mitspieler handeln */
  function lebe(r) {
    const t = jetzt(), voll = Object.keys(BOTS).filter(b => r.l.some(x => x.id === b));
    if (!r.gestartet && r.von === ICH) for (const b in BOTS) if (!voll.includes(b) && !r.l.some(x => x.id === b) && t - r.auf > BOTS[b][2]) { r.l.push(platz(b, BOTS[b][0])); r.version++; sag(r, b, b === 'kai' ? 'Moin, bin dabei! 🎯' : 'Hallo zusammen!'); }
    for (const x of r.l) {
      if (!BOTS[x.id]) continue; x.da = t; const s = t - x.seit; if (s > 4000) x.bereit = true;
      if (!r.live && !x.ev && s > 7000) { x.leg = Math.min(r.bo, 1 + Math.floor((s - 7000) / 8000)); if (s > 7000 + 8000 * r.bo) { x.ev = R.evText(R.botAllein(BOTS[x.id][1], r.punkte, r.bo, Math.random)); r.zeit = t; } }
    }
    if (r.antwort && t > r.antwort) { r.antwort = 0; const b = r.l.filter(x => BOTS[x.id]); if (b.length) sag(r, zufall(b).id, zufall(SPRUCH)); }
    if (r.live && !r.gestartet && r.l.length > 1 && r.l.every(x => x.bereit)) { r.gestartet = true; r.anzahl = r.l.length; r.version++; r.wurf = t + 800; }
    if (r.gestartet) {
      const st = R.neu({ punkte: r.punkte, bo: r.bo, spieler: r.anzahl }); for (const e of r.ev) { const w = +e[0], x = R.lang(e.slice(2)); R.wende(st, 'raus' in x ? { raus: w } : x); }
      while (!st.ende && BOTS[r.l[st.p].id] && t > (r.wurf || 0)) { const p = st.p, e = R.wurf(st, R.streuung(BOTS[r.l[p].id][1]), Math.random); R.wende(st, e); r.ev.push(p + ':' + R.kurz(e)); r.version++; r.wurf = Math.max(r.wurf || 0, t - 1500) + 800; }
    }
  }
  const leute = (r, ev) => r.l.map((x, i) => ({ id: x.id, platz: i, name: x.id === ICH ? ich.name : x.name, bild: x.id === ICH ? ich.bild : null, bereit: x.bereit, leg: x.leg, fertig: !!x.ev, raus: x.raus, da: Math.floor((jetzt() - x.da) / 1000), ev: ev ? x.ev : null }));
  const mein = r => r && r.l.find(x => x.id === ICH), kopf = r => ({ live: r.live, punkte: r.punkte, bo: r.bo, gestartet: r.gestartet, anzahl: r.anzahl, version: r.version, ich: ICH });
  const f = {
    async profil_holen({ p_kennung }) { return Speicher.laden('demoserver', p_kennung); },
    async profil_sichern({ p_kennung, p_name, p_bild, p_stand }) { const zeit = jetzt(); ich = { name: p_name, bild: p_bild }; await Speicher.speichern('demoserver', p_kennung, { name: p_name, bild: p_bild, stand: p_stand, zeit }); return zeit; },
    async profil_loeschen({ p_kennung }) { await Speicher.loeschen('demoserver', p_kennung); runden = {}; gast = { code: '', auf: 0, alt: '', spiele: [] }; return true; },
    runde_anlegen({ p_code, p_live, p_punkte, p_bo }) { runden[p_code] = { live: p_live, punkte: p_punkte, bo: p_bo, gestartet: false, anzahl: null, ev: [], version: 0, zeit: jetzt(), auf: jetzt(), von: ICH, chat: [], l: [platz(ICH, '')] }; return 'ok'; },
    runde_vorschau({ p_code }) { beispiel(); const r = runden[p_code]; if (!r) return { fehler: 'unbekannt' }; lebe(r); return { ...kopf(r), spieler: leute(r), dabei: !!mein(r) }; },
    runde_beitreten({ p_code }) { const r = runden[p_code]; if (!r) return 'unbekannt'; if (!mein(r)) { r.l.push(platz(ICH, '')); r.version++; } return 'ok'; },
    runde_stand({ p_code, p_version, p_chat }) { const r = runden[p_code]; if (!mein(r)) return null; mein(r).da = jetzt(); lebe(r); return { ...kopf(r), spieler: leute(r), chat: r.chat.filter(x => x.id > p_chat), ...(r.live && r.version !== p_version ? { ev: [...r.ev] } : {}) }; },
    runde_bereit({ p_code, p_ja }) { const r = runden[p_code]; if (!mein(r)) return false; mein(r).bereit = p_ja; lebe(r); return true; },
    runde_melden({ p_code, p_leg }) { const r = runden[p_code]; if (mein(r)) mein(r).leg = p_leg; return !!mein(r); },
    runde_abgeben({ p_code, p_ev }) { const m = mein(runden[p_code]); if (!m) return 'unbekannt'; if (m.ev) return 'schon'; m.ev = p_ev; return 'ok'; },
    runde_senden({ p_code, p_version, p_behalten, p_neu }) { const r = runden[p_code]; if (!mein(r)) return null; if (r.version !== p_version) return { ok: false, ...f.runde_stand({ p_code, p_version: -1, p_chat: 1e15 }) }; r.ev = [...r.ev.slice(0, p_behalten), ...p_neu]; r.wurf = jetzt() + 900; return { ok: true, version: ++r.version }; },
    runde_raus() { return false; },
    runde_chat({ p_code, p_text }) { const r = runden[p_code]; sag(r, ICH, p_text); r.antwort = jetzt() + 2000; return 'ok'; },
    runden({ p_hat }) { return Object.entries(runden).filter(([, r]) => mein(r)).map(([code, r]) => { lebe(r); const n = r.l.filter(x => x.ev).length, gleich = p_hat[code] === n; return { ...kopf(r), code, zeit: r.zeit, mein: r.live || gleich ? null : mein(r).ev, spieler: leute(r, !r.live && mein(r).ev && !gleich) }; }); },
    runde_weg({ p_code }) { delete runden[p_code]; return true; },
    /* Gast am selben Gerät: Code GASTKAY2 ist Kai; zeigt man den eigenen Code, scannt ihn Kai nach 6 Sekunden und spielt sofort */
    gast_zeigen({ p_code }) { gast.code = p_code; gast.auf = jetzt(); return 'ok'; },
    gast_holen({ p_code }) { return p_code === 'GASTKAY2' ? { name: 'Kai', bild: Profil.zufall('Kai') } : { fehler: 'unbekannt' }; },
    gast_abgeben() { return 'ok'; },
    gast_spiele({ p_code, p_hat }) {
      if (gast.code && jetzt() - gast.auf > 14000) { const s = R.neu({ punkte: 501, bo: 3, spieler: 2 }), ev = []; while (!s.ende) { const e = R.wurf(s, R.streuung(s.p ? 50 : 46), Math.random); R.wende(s, e); ev.push(e); } gast.spiele.push({ code: gast.code, punkte: 501, bo: 3, platz: 1, ev: R.evText(ev), zeit: jetzt(), name: 'Kai', bild: Profil.zufall('Kai') }); gast.alt = gast.code; gast.code = ''; }
      return { bei: p_code && (p_code === gast.alt || p_code === gast.code && jetzt() - gast.auf > 6000) ? 'Kai' : null, spiele: gast.spiele.map(x => p_hat.includes(x.code) ? { code: x.code } : x) };
    },
    gast_weg({ p_code }) { gast.spiele = gast.spiele.filter(x => x.code !== p_code); return true; }
  };
  return async (fn, p) => { await geladen; const x = await f[fn](p); await sichern(); return JSON.parse(JSON.stringify(x)); };
})();
