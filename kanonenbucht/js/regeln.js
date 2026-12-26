/* Spielregeln und Simulation. Kein DOM, keine Grafik: laeuft im Browser und spaeter unveraendert in Node.
   Winkel: kurs 0 zeigt nach +z, vorn = (sin k, cos k), backbord (links) = (cos k, -sin k). */
(function (g) {
  const TICK = 1 / 30, R = 128, VMAX = 11, G = 14, LADEZEIT = 3, MAXTRUHEN = 3, HAFEN_R = 10;
  const INSELN = [
    { art: 'vulkan', x: 0, z: 0, r: 15 }, { art: 'dorf', x: 50, z: 24, r: 10 }, { art: 'leuchtturm', x: -47, z: 32, r: 10 },
    { art: 'schaedel', x: -32, z: -52, r: 9.5 }, { art: 'palmen', x: 40, z: -48, r: 9 }, { art: 'sand', x: 6, z: 62, r: 5 },
    { art: 'sand', x: 74, z: -14, r: 4.5 }, { art: 'sand', x: -76, z: -10, r: 5 }];
  const PLATZ = [0, 4, 2, 6, 1, 5, 3, 7], TEAMPLATZ = [[0, 1, 7, 2], [4, 3, 5, 6]], EROBERN = 5, RING = 9;
  /* Spielmodi: ziel = Punkte zum Sieg, zeit = Sekunden (0 = ohne), teams: true, false oder 'wahl' */
  const MODI = {
    schatz: { name: 'Schatzjagd', kurz: 'Truhen sammeln und in den Hafen bringen', ziel: 10, zeit: 0, teams: 'wahl' },
    death: { name: 'Deathmatch', kurz: 'Jeder gegen jeden, die meisten Versenkungen zählen', ziel: 0, zeit: 300, teams: false },
    team: { name: 'Teamkampf', kurz: 'Zwei Teams, wer zuerst genug Schiffe versenkt', ziel: 15, zeit: 600, teams: true },
    insel: { name: 'Inselkampf', kurz: 'Im Ring bleiben erobert die Insel, gehaltene Inseln bringen Punkte', ziel: 100, zeit: 0, teams: true } };
  const LAENGE = { kurz: .5, normal: 1, lang: 2 };
  const mitTeams = o => MODI[o.modus].teams === true || MODI[o.modus].teams === 'wahl' && !!o.teams;
  /* Heimathaefen verteilen: Teams liegen sich gegenueber */
  function plaetze(spieler, teams) { if (!teams) return spieler.map((_, i) => PLATZ[i]); const frei = TEAMPLATZ.map(l => l.slice()); const l = spieler.map(p => frei[p.team].length ? frei[p.team].shift() : -1), rest = frei[0].concat(frei[1]); return l.map(p => p < 0 ? rest.pop() : p); }
  /* Kanonen: Tempo, Steigen, Reichweite; Streuung als Winkel (wirkt auf Entfernung stark, nah kaum) */
  const KV = 40, KH = 8.3, WEIT = 54, STREU = .42;
  /* Streuung ist "ausgewuerfelt", aber aus Schiff, Schussnummer und Kugel berechnet: Server und Browser kommen aufs Gleiche. */
  function wuerfel(a, b, c) { let h = Math.imul(a + 1, 73856093) ^ Math.imul(b + 1, 19349663) ^ Math.imul(c + 1, 83492791); h = Math.imul(h ^ h >>> 15, 2246822519); h = Math.imul(h ^ h >>> 13, 3266489917); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
  const klemm = (v, a, b) => v < a ? a : v > b ? b : v;
  const diff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  function hafen(platz) { const a = platz * Math.PI / 4, s = Math.sin(a), c = Math.cos(a); return { x: s * 104, z: c * 104, ix: s * 118, iz: c * 118, r: 6.5, winkel: a }; }
  const RUMPF = [-3, 0, 3], RUMPF_R = 1.9;

  function hindernisse(pl) { return INSELN.concat(pl.map((p, i) => { const h = hafen(p); return { art: 'hafen', x: h.ix, z: h.iz, r: h.r, nr: i, winkel: h.winkel }; })); }

  /* Ein Schiff einen Takt weiterbewegen. Server UND Vorhersage im Browser nutzen genau diese Funktion.
     Gibt die Seite zurueck, auf der gefeuert wurde (1 backbord, -1 steuerbord, 0 nichts). */
  function schiffSchritt(s, e, wind, hin) {
    s.bb = Math.max(0, s.bb - TICK); s.sb = Math.max(0, s.sb - TICK);
    if (s.tot > 0) return 0;
    const segel = [0, .55, 1][e.segel | 0] || 0;
    let ziel = segel * VMAX * (1 - .05 * s.truhen);
    if (wind) ziel *= 1 + .3 * Math.cos(diff(s.kurs, wind.w));
    s.v += (ziel - s.v) * (ziel > s.v ? .55 : .8) * TICK;
    s.dreh += (klemm(e.ruder, -1, 1) * .95 * (.4 + .6 * klemm(s.v / VMAX, 0, 1)) - s.dreh) * 4 * TICK;
    s.kurs = diff(s.kurs + s.dreh * TICK, 0);
    s.x += Math.sin(s.kurs) * s.v * TICK; s.z += Math.cos(s.kurs) * s.v * TICK;
    for (const h of hin) for (const o of RUMPF) {
      const px = s.x + Math.sin(s.kurs) * o - h.x, pz = s.z + Math.cos(s.kurs) * o - h.z, d = Math.hypot(px, pz), m = h.r + 1.5;
      if (d < m && d > .01) { s.x += px / d * (m - d); s.z += pz / d * (m - d); s.v *= .96; }
    }
    const d = Math.hypot(s.x, s.z); if (d > R) { s.x *= R / d; s.z *= R / d; s.v *= .97; }
    if (e.feuer === 1 && !s.bb) { s.bb = LADEZEIT; s.nr++; return 1; }
    if (e.feuer === -1 && !s.sb) { s.sb = LADEZEIT; s.nr++; return -1; }
    return 0;
  }

  /* Vier Kugeln einer Breitseite; Flugbahn ist danach vollstaendig berechenbar. */
  function breitseite(s, seite, winkel) {
    const a = s.kurs + seite * Math.PI / 2 + klemm(winkel || 0, -.35, .35), l = [];
    const fx = Math.sin(s.kurs), fz = Math.cos(s.kurs), qx = Math.cos(s.kurs) * seite, qz = -Math.sin(s.kurs) * seite;
    for (let i = 0; i < 4; i++) {
      const o = -2.4 + i * 1.6, u = j => wuerfel(s.id, s.nr, i * 8 + j), w = a + (u(0) + u(1) - 1) * STREU, kv = KV * (.93 + .14 * u(2)), t = i * .07;
      l.push({ id: s.id + ':' + s.nr + ':' + i, von: s.id, t,
        x: s.x + fx * (o + s.v * t) + qx * 1.9, z: s.z + fz * (o + s.v * t) + qz * 1.9, y: 1.5,
        vx: Math.sin(w) * kv + fx * s.v * .6, vz: Math.cos(w) * kv + fz * s.v * .6, vy: KH * (.92 + .16 * u(3)) });
    }
    return l;
  }
  const kugelOrt = (k, a, o) => { o = o || {}; o.x = k.x + k.vx * a; o.z = k.z + k.vz * a; o.y = k.y + k.vy * a - G / 2 * a * a; return o; };
  const FLUG = (KH + Math.sqrt(KH * KH + 2 * G * 1.5)) / G;
  /* Strecke a->b gegen Kreis: verhindert, dass schnelle Kugeln durch ein Ziel hindurchspringen. */
  function strecke(a, b, x, z) { const dx = b.x - a.x, dz = b.z - a.z, q = dx * dx + dz * dz, t = q ? klemm(((x - a.x) * dx + (z - a.z) * dz) / q, 0, 1) : 0; return Math.hypot(a.x + dx * t - x, a.z + dz * t - z); }
  function trifftSchiff(a, b, s) {
    if (Math.min(a.y, b.y) > 4.8) return false;
    for (const o of RUMPF) if (strecke(a, b, s.x + Math.sin(s.kurs) * o, s.z + Math.cos(s.kurs) * o) < RUMPF_R + .25) return true;
    return false;
  }
  const trifftInsel = (b, hin) => hin.some(h => Math.hypot(b.x - h.x, b.z - h.z) < h.r * .8);

  /* Zielhilfe: bester Winkel (Abweichung von querab) auf den naechsten Gegner, null wenn keiner im Bereich. */
  function zielen(s, seite, gegner) {
    let best = null, bd = WEIT;
    for (const o of gegner) {
      if (o.id === s.id || o.tot > 0) continue;
      const d = Math.hypot(o.x - s.x, o.z - s.z); if (d > bd) continue;
      const t = d / KV + .1, ex = o.x + Math.sin(o.kurs) * o.v * t - Math.sin(s.kurs) * s.v * .6 * t - s.x, ez = o.z + Math.cos(o.kurs) * o.v * t - Math.cos(s.kurs) * s.v * .6 * t - s.z;
      const w = diff(Math.atan2(ex, ez), s.kurs + seite * Math.PI / 2);
      if (Math.abs(w) < .42) { best = { w: klemm(w, -.35, .35), d, id: o.id }; bd = d; }
    }
    return best;
  }

  function Welt(opt) {
    const rnd = opt.zufall || Math.random, n = opt.spieler.length, modus = opt.modus || 'schatz', MO = MODI[modus], teams = mitTeams({ modus, teams: opt.teams }), pl = plaetze(opt.spieler, teams), hin = hindernisse(pl), L = LAENGE[opt.laenge] || 1;
    const w = { t: 0, schiffe: [], truhen: [], kugeln: [], ereignisse: [], wind: opt.wind ? { w: rnd() * 6 } : null, hin, ende: null, frieden: {}, rufe: {}, tid: 0, modus, teams, plaetze: pl, ziel: Math.ceil(MO.ziel * L * (modus === 'schatz' && teams ? 1.6 : 1)), rest: MO.zeit ? MO.zeit * L : null, tp: [0, 0], inseln: modus === 'insel' ? INSELN.slice(0, EROBERN).map(() => ({ b: -1, f: 0, a: -1 })) : null };
    w.verbuendet = (a, b) => teams && w.schiffe[a].team === w.schiffe[b].team;
    const punkt = (s, k) => { s.punkte += k; if (teams) w.tp[s.team] += k; };
    const ev = (art, d) => w.ereignisse.push(Object.assign({ art, t: w.t }, d));
    const paar = (a, b) => a < b ? a + '-' + b : b + '-' + a;
    w.imFrieden = (a, b) => w.verbuendet(a, b) || (w.frieden[paar(a, b)] || 0) > w.t;
    function setzen(s) { const h = hafen(s.platz); s.x = h.x; s.z = h.z; s.kurs = diff(h.winkel + Math.PI, 0); s.v = 0; s.dreh = 0; s.rumpf = 100; s.truhen = 0; s.tot = 0; s.schutz = 4; }
    opt.spieler.forEach((p, i) => { const s = { id: i, platz: pl[i], team: teams ? p.team : -1, name: p.name, bot: p.bot || null, punkte: 0, k: 0, nr: 0, bb: 0, sb: 0, ack: 0, schlange: [], stumm: 0 }; setzen(s); w.schiffe.push(s); });
    function neueTruhe(x, z) {
      if (x === undefined) for (let v = 0; v < 60; v++) {
        const a = rnd() * 6.283, r = 20 + rnd() * 72; x = Math.sin(a) * r; z = Math.cos(a) * r;
        if (hin.every(h => Math.hypot(h.x - x, h.z - z) > h.r + 5) && w.truhen.every(t => Math.hypot(t.x - x, t.z - z) > 18)) break;
      }
      w.truhen.push({ id: ++w.tid, x, z, ab: w.t + .8 });
    }
    const SOLL = modus === 'schatz' ? 2 + Math.ceil(n * .6) : 0; for (let i = 0; i < SOLL; i++) neueTruhe();
    w.eingabe = (id, e) => { w.schiffe[id].schlange.push(e); };
    w.signal = (id, art) => {
      const s = w.schiffe[id]; if (w.t < s.stumm) return; s.stumm = w.t + .6; w.rufe[id] = { art, t: w.t }; ev('signal', { wer: id, was: art });
      if (art === 'frieden' && !teams) for (const o of w.schiffe) if (o.id !== id && !o.bot && w.rufe[o.id] && w.rufe[o.id].art === 'frieden' && w.t - w.rufe[o.id].t < 10 && Math.hypot(o.x - s.x, o.z - s.z) < 60) w.vertrag(id, o.id);
    };
    w.vertrag = (a, b) => { w.frieden[paar(a, b)] = w.t + 45; ev('vertrag', { a, b }); };
    function versenken(s, von) {
      ev('versenkt', { wer: s.id, von, x: s.x, z: s.z });
      const t = w.schiffe[von]; if (t && t !== s) { t.k++; if (modus === 'death' || modus === 'team') punkt(t, 1); }
      const k = modus === 'schatz' ? Math.max(1, s.truhen) : 0; for (let i = 0; i < k; i++) { const a = i / k * 6.283 + rnd(); neueTruhe(s.x + Math.sin(a) * 3.5, s.z + Math.cos(a) * 3.5); }
      s.truhen = 0; s.tot = 5; s.v = 0;
    }
    w.schritt = () => {
      if (w.ende) return; w.t += TICK;
      if (w.wind) w.wind.w = diff(w.wind.w + Math.sin(w.t * .07) * .0016, 0);
      for (const s of w.schiffe) {
        s.schutz = Math.max(0, s.schutz - TICK);
        if (s.tot > 0) { s.tot -= TICK; if (s.tot <= 0) { setzen(s); ev('zurueck', { wer: s.id }); } }
        let l; if (s.bot) l = [g_bots(w, s, rnd)]; else {
          /* Guthaben: im Schnitt hoechstens eine Eingabe je Takt, sonst koennte man durch viele Nachrichten schneller fahren */
          s.gut = Math.min(20, (s.gut === undefined ? 5 : s.gut) + 1); const sl = s.schlange; while (sl.length > 30) s.ack = sl.shift().seq;
          l = sl.splice(0, Math.min(s.gut, sl.length > 6 ? 3 : sl.length > 2 ? 2 : 1)); s.gut -= l.length; s.still = l.length ? 0 : (s.still || 0) + TICK;
          if (s.still > 1) l = [{ ruder: 0, segel: 0, feuer: 0 }]; /* niemand am Ruder: ausrollen */
        }
        for (const e of l) {
          const f = schiffSchritt(s, e, w.wind, hin); if (e.seq) s.ack = e.seq;
          if (f) { const ks = breitseite(s, f, e.ziel); for (const k of ks) { k.t0 = w.t + k.t; w.kugeln.push(k); } s.schutz = 0; ev('schuss', { wer: s.id, seite: f, von: [s.x * 100, s.z * 100, s.kurs * 1000, s.v * 100, s.nr, (e.ziel || 0) * 1000].map(Math.round), kugeln: ks.map(k => Object.assign({}, k)) }); }
        }
      }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = w.schiffe[i], b = w.schiffe[j]; if (a.tot > 0 || b.tot > 0) continue;
        for (const p of RUMPF) for (const q of RUMPF) {
          const dx = a.x + Math.sin(a.kurs) * p - b.x - Math.sin(b.kurs) * q, dz = a.z + Math.cos(a.kurs) * p - b.z - Math.cos(b.kurs) * q, d = Math.hypot(dx, dz);
          if (d < 3.6 && d > .01) { const m = (3.6 - d) / 2; a.x += dx / d * m; a.z += dz / d * m; b.x -= dx / d * m; b.z -= dz / d * m; a.v *= .985; b.v *= .985; }
        }
      }
      w.kugeln = w.kugeln.filter(k => {
        const a = w.t - k.t0; if (a < 0) return true; const p = kugelOrt(k, Math.max(0, a - TICK)), q = kugelOrt(k, a);
        for (const s of w.schiffe) if (s.id !== k.von && s.tot <= 0 && !w.verbuendet(s.id, k.von) && trifftSchiff(p, q, s)) {
          const sch = s.schutz > 0 ? 0 : modus === 'death' || modus === 'team' ? 12 : 8; s.rumpf -= sch; s.gegner = k.von; s.gegnerT = w.t;
          ev('treffer', { kugel: k.id, wer: s.id, von: k.von, x: q.x, y: Math.max(1, q.y), z: q.z, schaden: sch });
          if (w.imFrieden(s.id, k.von)) { delete w.frieden[paar(s.id, k.von)]; ev('verrat', { wer: k.von, an: s.id }); if (s.bot) w.signal(s.id, 'verrat'); }
          if (s.rumpf <= 0) versenken(s, k.von); return false;
        }
        return q.y > 0 && !trifftInsel(q, hin);
      });
      for (const s of w.schiffe) {
        if (s.tot > 0) continue;
        if (s.truhen < MAXTRUHEN) w.truhen = w.truhen.filter(t => { if (s.truhen < MAXTRUHEN && w.t > t.ab && Math.hypot(t.x - s.x, t.z - s.z) < 4.6) { s.truhen++; ev('truhe', { wer: s.id, x: t.x, z: t.z }); return false; } return true; });
        for (const o of w.schiffe) { const h = hafen(o.platz); if (o !== s && !w.verbuendet(o.id, s.id) || Math.hypot(h.x - s.x, h.z - s.z) >= HAFEN_R) continue;
          if (s.truhen) { punkt(s, s.truhen); ev('abgabe', { wer: s.id, n: s.truhen, x: h.x, z: h.z }); s.truhen = 0; }
          s.rumpf = Math.min(100, s.rumpf + 9 * TICK); break;
        }
      }
      if (w.truhen.length < SOLL && rnd() < TICK / 5) neueTruhe();
      if (w.inseln) w.inseln.forEach((q, i) => { /* erobern: nur wenn ein Team allein im Ring ist */
        const o = INSELN[i], da = [0, 0]; for (const s of w.schiffe) if (s.tot <= 0 && Math.hypot(s.x - o.x, s.z - o.z) < o.r + RING) da[s.team]++;
        q.a = da[0] && da[1] ? 2 : da[0] ? 0 : da[1] ? 1 : -1; if (q.b >= 0) w.tp[q.b] += .2 * TICK;
        const tempo = TICK * (.2 + .12 * (Math.min(3, Math.max(da[0], da[1])) - 1));
        if (q.a === 0 || q.a === 1) { if (q.b === q.a) q.f = Math.min(1, q.f + tempo); else if (q.b >= 0) { q.f -= tempo; if (q.f <= 0) { ev('verloren', { insel: i, team: q.b }); q.b = -1; q.f = 0; q.wer = q.a; } } else { if (q.wer !== q.a) { q.f -= tempo; if (q.f <= 0) { q.f = 0; q.wer = q.a; } } else q.f += tempo; if (q.f >= 1) { q.f = 1; q.b = q.a; for (const s of w.schiffe) if (s.team === q.a && s.tot <= 0 && Math.hypot(s.x - o.x, s.z - o.z) < o.r + RING) s.punkte++; ev('erobert', { insel: i, team: q.a }); } } }
        else if (q.a === -1) { if (q.b >= 0) q.f = Math.min(1, q.f + TICK * .1); else q.f = Math.max(0, q.f - TICK * .1); }
      });
      if (w.rest !== null) w.rest = Math.max(0, w.rest - TICK);
      const st = teams ? w.tp : w.schiffe.map(s => s.punkte), max = Math.max(...st);
      if (w.ziel && max >= w.ziel || w.rest === 0) { const l = st.map((p, i) => i).filter(i => st[i] === max); w.ende = { sieger: l, teams }; ev('ende', { sieger: l }); }
    };
    const r2 = v => Math.round(v * 100) / 100;
    /* Was der Server verschickt: Zustand plus alles, was seit dem letzten Paket passiert ist. */
    w.paket = () => { const p = { t: w.t, wind: w.wind && { w: w.wind.w }, s: w.schiffe.map(s => ({ id: s.id, x: r2(s.x), z: r2(s.z), kurs: Math.round(s.kurs * 1000) / 1000, v: r2(s.v), dreh: r2(s.dreh), rumpf: Math.max(0, Math.round(s.rumpf)), truhen: s.truhen, punkte: s.punkte, tot: r2(Math.max(0, s.tot)), schutz: s.schutz > 0 ? 1 : 0, k: s.k, bb: r2(s.bb), sb: r2(s.sb), nr: s.nr, ack: s.ack })), tr: w.truhen.map(t => ({ id: t.id, x: r2(t.x), z: r2(t.z) })), tp: teams ? w.tp.map(Math.floor) : null, rest: w.rest === null ? null : Math.ceil(w.rest), ins: w.inseln ? w.inseln.map(q => ({ b: q.b, a: q.a, f: r2(q.f) })) : null, fr: Object.keys(w.frieden).filter(k => w.frieden[k] > w.t), ev: w.ereignisse }; w.ereignisse = []; return p; };
    return w;
  }
  let g_bots = () => ({ ruder: 0, segel: 0 });
  const M = { TICK, R, VMAX, G, LADEZEIT, MODI, LAENGE, RING, EROBERN, mitTeams, plaetze, MAXTRUHEN, HAFEN_R, WEIT, INSELN, FLUG, klemm, diff, hafen, hindernisse, schiffSchritt, breitseite, kugelOrt, trifftSchiff, trifftInsel, zielen, Welt, setzeBots: f => { g_bots = f; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else g.Regeln = M;
})(this);
