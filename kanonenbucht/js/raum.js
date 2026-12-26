/* Raumregeln: wer ist an Bord, welche Farbe, welches Team, was ist eingestellt.
   Laeuft im Browser (Demo) und auf dem Server. Alle Eingaben werden hier geprueft. */
(function (g) {
  const R = typeof module !== 'undefined' && module.exports ? require('./regeln.js') : g.Regeln;
  const ZEICHEN = 'BCDFGHJKLMNPQRSTVWXZ', MAX = 8, FARBEN = 8;
  const WAPPEN = ['schaedel', 'krabbe', 'stern', 'krake', 'anker', 'herz', 'fisch', 'blitz'], MUSTER = ['streifen', 'einfarbig', 'halb', 'karo'];
  const BOTS = ['Käpt’n Krabbe', 'Rosi Rum', 'Olaf Oktopus', 'Anka Anker', 'Hein Holzbein', 'Perla Pulver', 'Sigi Säbel'];
  const ERLAUBT = { modus: ['schatz', 'death', 'team', 'insel'], teams: [true, false], laenge: ['kurz', 'normal', 'lang'], plaetze: [0, 4, 6, 8], staerke: ['ruhig', 'mutig', 'wild'], wind: [true, false] };
  const aus = (l, v) => l.indexOf(v) >= 0 ? v : l[0];
  const sauber = n => String(n === undefined || n === null ? '' : n).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff<>]/g, '').trim().slice(0, 14) || 'Pirat';
  const gestalt = p => { p = p || {}; return { name: sauber(p.name), farbe: p.farbe >= 0 && p.farbe < FARBEN ? p.farbe | 0 : 0, wappen: aus(WAPPEN, p.wappen), muster: aus(MUSTER, p.muster) }; };
  const codeOk = c => typeof c === 'string' && /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/.test(c);
  function code(zufall) { let c = ''; for (let i = 0; i < 4; i++) c += ZEICHEN[Math.floor((zufall || Math.random)() * ZEICHEN.length)]; return c; }

  function Raum(c) {
    let nr = 0; const z = { code: c, master: 0, spieler: [], laeuft: false, r: { modus: 'schatz', teams: false, laenge: 'normal', plaetze: 4, staerke: 'mutig', wind: false } };
    const finde = id => z.spieler.find(p => p.id === id);
    const frei = (f, id) => { const weg = z.spieler.filter(p => p.id !== id).map(p => p.farbe); for (let i = 0; i < FARBEN; i++) { const q = (f + i) % FARBEN; if (weg.indexOf(q) < 0) return q; } return f; };
    return { z, finde,
      dazu(p, mehr) { if (z.spieler.length >= MAX) return null; const a = z.spieler.filter(q => q.team === 0).length, q = Object.assign({ id: ++nr }, gestalt(p), { team: a <= z.spieler.length - a ? 0 : 1 }, mehr); q.farbe = frei(q.farbe, q.id); z.spieler.push(q); if (!z.master) z.master = q.id; return q; },
      weg(id) { z.spieler = z.spieler.filter(p => p.id !== id); if (z.master === id) { const n = z.spieler.find(p => !p.weg) || z.spieler[0]; z.master = n ? n.id : 0; } },
      aendern(id, p) { const q = finde(id); if (!q) return; Object.assign(q, gestalt(p)); q.farbe = frei(q.farbe, id); return q.farbe; },
      regeln(id, r) { if (id !== z.master || !r) return false; for (const k in ERLAUBT) if (Object.prototype.hasOwnProperty.call(r, k) && ERLAUBT[k].indexOf(r[k]) >= 0) z.r[k] = r[k]; return true; },
      team(wer, id) { const q = finde(id); if (!q || wer !== id && wer !== z.master) return; q.team = 1 - q.team; },
      /* Mannschaft fuer eine Runde: alle an Bord, dazu Computer bis zur gewuenschten Groesse */
      mannschaft() {
        const teams = R.mitTeams(z.r), l = z.spieler.map(p => ({ id: p.id, name: p.name, farbe: p.farbe, wappen: p.wappen, muster: p.muster, team: teams ? p.team : -1, bot: null, sim: p.sim })), ziel = Math.min(MAX, Math.max(z.r.plaetze, l.length));
        for (let i = 0; l.length < ziel; i++) { const weg = l.map(p => p.farbe), a = l.filter(p => p.team === 0).length; let f = 0; while (weg.indexOf(f) >= 0) f++; l.push({ id: 0, name: BOTS[i], farbe: f, wappen: WAPPEN[(i * 3 + 1) % 8], muster: MUSTER[i % 4], team: teams ? (a <= l.length - a ? 0 : 1) : -1, bot: z.r.staerke }); }
        if (l.length < 2) return 'Es fehlt noch ein Gegner.'; if (teams && (!l.some(p => p.team === 0) || !l.some(p => p.team === 1))) return 'Beide Teams brauchen mindestens ein Schiff.';
        return { spieler: l, modus: z.r.modus, teams, laenge: z.r.laenge, wind: z.r.wind };
      } };
  }
  const M = { Raum, code, codeOk, sauber, gestalt, WAPPEN, MUSTER, MAX };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else g.Raeume = M;
})(this);
