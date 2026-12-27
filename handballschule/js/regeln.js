/* Handball – Spielregeln und Simulation. Kein DOM, keine Grafik: laeuft im Browser und spaeter auf dem Server.
   Masse in Metern. Tormitte = (0,0), Torlinie z = 0, das Feld liegt bei z > 0. Angriff laeuft Richtung z = 0.
   Von hinten gesehen ist rechts = +x. */
(function (g) {
  const TICK = 1 / 60, G = 9.81, BALL_R = .095, TOR_B = 1.5, TOR_H = 2, WURF_V = 25.5, SPRUNG_T = .82, SCHRITT = 1.15;
  const klemm = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot, diff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
  /* Abstand zum Tor: gleiche Linie = gleiche Zahl, 6 = Torraumlinie, 9 = Freiwurflinie */
  const torAbstand = (x, z) => hyp(Math.max(Math.abs(x) - TOR_B, 0), Math.max(z, 0));
  const POS = { LA: [-8.6, 3.2], RL: [-5.2, 10.4], RM: [0, 11.6], RR: [5.2, 10.4], RA: [8.6, 3.2], KM: [0, 6.6] };
  const ABWEHR = { keine: [], dummies: [[-2.7, 7.6], [0, 6.9], [2.7, 7.6]], aktiv: [[-2.1, 7.1], [2.1, 7.1]] };

  function Spiel(opt) {
    const rnd = opt.zufall || Math.random, taktik = opt.modus === 'taktisch', art = opt.abwehr || 'keine', gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    const s = { t: 0, taktik, art, spieler: [], abw: [], tw: null, ball: null, aktiv: 1, uhr: 0, ende: null, ereignisse: [], angriffszeit: opt.zeit || 25 };
    const ev = (a, d) => s.ereignisse.push(Object.assign({ art: a, t: s.t }, d));
    const mensch = (id, team, rolle, x, z) => ({ id, team, rolle, x, z, bx: x, bz: z, vx: 0, vz: 0, h: 0, blick: team === 'abw' || team === 'tw' ? 0 : Math.PI, lauf: 0, wurf: null, pose: '', poseT: 0, fest: 0 });
    /* ---------- Kluge Abwehr (opt.klug): sieht alles mit Verzoegerung, uebergibt beim Kreuzen, hilft aus und faellt auf Taeuschungen herein ---------- */
    let spur = [], quer = []; const K = opt.klug;
    function merke() { spur.push(s.spieler.map(p => ({ x: p.x, z: p.z, vx: p.vx, vz: p.vz })).concat({ wer: s.aktiv })); if (spur.length > 60) spur.shift();
      /* Taeuschung: der Ballfuehrer zieht nah am Gegner zur Seite und wechselt schnell die Richtung */
      const c = s.ball.zust === 'hand' ? s.spieler[s.ball.wer] : null; quer.push(c && !c.wurf ? c.vx : 0); if (quer.length > 24) quer.shift(); if (!c || c.wurf || s.ende || s.t < (s.finteAb || 0)) return;
      const vor = quer.reduce((m, v) => Math.sign(v) !== Math.sign(c.vx) && Math.abs(v) > Math.abs(m) ? v : m, 0); if (Math.abs(vor) < 2 || Math.abs(c.vx) < 1.4) return;
      const d = s.abw.reduce((m, o) => !m || hyp(o.x - c.x, o.z - c.z) < hyp(m.x - c.x, m.z - c.z) ? o : m, null); if (!d || d.dummy || hyp(d.x - c.x, d.z - c.z) > 3 || d.z > c.z + .4) return;
      s.finteAb = s.t + .7; s.finten++; c.pose = 'finte'; c.poseT = .28; const drauf = rnd() < [.9, .6, .35][Math.min(2, s.finten - 1)]; if (drauf) { d.starr = .5; d.starrX = Math.sign(vor); } ev('finte', { drauf }); }
    function deckung(d) {
      if (d.starr > 0) { d.starr -= TICK; return { x: d.x + d.starrX * 1.5, z: d.z + .2, v: 2.6 }; }
      const alt = spur[Math.max(0, spur.length - 1 - K.lag)], sah = spur[Math.max(0, spur.length - 1 - K.lag * 2)], m = alt.length - 1, wer = alt[m].wer, vor = q => ({ x: q.x + q.vx * K.vor, z: Math.max(6.6, q.z + q.vz * .06) }), c = vor(alt[wer]), vorTor = (p, a) => { const l = hyp(p.x, p.z) || 1; return { x: p.x - p.x / l * a, z: p.z - p.z / l * a }; }, n = s.abw.length;
      const ab = s.abw.slice().sort((a, b) => a.bx - b.bx), i = ab.indexOf(d), droht = klemm((11.3 - torAbstand(c.x, c.z)) / 1.7, 0, 1); let ziel;
      if (n < m) { /* Unterzahl: erst zwischen beiden, bei Druck auf den Ballfuehrer */
        const o = alt.slice(0, m).filter((_, k) => k !== wer).sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x))[0], e = ab.slice().sort((a, b) => hyp(a.x - c.x, a.z - c.z) - hyp(b.x - c.x, b.z - c.z))[0] === d; const p = vorTor(c, 1.1); ziel = e ? { x: p.x + (o.x - p.x) * .55 * (1 - droht), z: Math.min(p.z, 7 + 1.4 * droht) } : { x: o.x * .7, z: 7.1 }; return { x: ziel.x, z: ziel.z, v: K.v }; }
      const reihe = sah.slice(0, m).map((p, k) => ({ x: p.x, k })).sort((a, b) => a.x - b.x), mann = reihe[Math.round(i * (m - 1) / Math.max(1, n - 1))].k, p = vor(alt[n === 1 ? wer : mann]);
      const beim = s.abw.reduce((b, o) => hyp(o.x - c.x, o.z - c.z) < hyp(b.x - c.x, b.z - c.z) ? o : b, s.abw[0]), eigen = ab[reihe.findIndex(q => q.k === wer)] || beim, durch = torAbstand(c.x, c.z) < 8.4 && (torAbstand(eigen.x, eigen.z) > torAbstand(c.x, c.z) - .2 || hyp(eigen.x - c.x, eigen.z - c.z) > 1.9);
      if (n === 1 || mann === wer || durch && beim === d) { ziel = vorTor(c, 1); return { x: ziel.x, z: klemm(ziel.z, 6.4, K.raus || 8.5), v: K.v + (durch ? .4 : 0) }; }
      ziel = vorTor(p, K.eng); return { x: ziel.x + (c.x - ziel.x) * K.hilf, z: Math.min(ziel.z, 8), v: K.v };
    }
    /* gesteuerter Abwehrspieler: springt bei jedem Pass auf den, der dem Ball am naechsten ist */
    const naheAbw = p => s.abw.reduce((b, d, i) => hyp(d.x - p.x, d.z - p.z) < hyp(s.abw[b].x - p.x, s.abw[b].z - p.z) ? i : b, 0); s.abwWechsel = () => { const p = s.spieler[s.aktiv], r = s.abw.map((d, i) => [hyp(d.x - p.x, d.z - p.z), i]).sort((a, b) => a[0] - b[0]); s.abwAktiv = r[0][1] === s.abwAktiv ? r[1][1] : r[0][1]; s.abwFest = s.t + 1; }; s.abwWaehle = i => { s.abwAktiv = i; s.abwFest = s.t + 1.5; };
    s.neu = () => {
      const auf = opt.aufstellung; /* feste Aufstellung im Training */
      s.spieler = (auf && auf.rollen || ['RL', 'RM', 'RR']).map((r, i) => auf ? mensch(i, 'ang', r, auf.ang[r][0] + (K ? gauss() * .5 : 0), auf.ang[r][1] + (K ? gauss() * .3 : 0)) : mensch(i, 'ang', r, POS[r][0] + gauss() * .3, POS[r][1] + gauss() * .3));
      s.abw = (auf ? auf.abw : ABWEHR[art]).map((p, i) => Object.assign(mensch(10 + i, 'abw', 'AB', p[0] + (K ? gauss() * .4 : 0), p[1]), { dummy: auf ? !!auf.dummy : art === 'dummies', sprung: 0 }));
      s.tw = Object.assign(mensch(20, 'tw', 'TW', 0, .8), { hx: 0, hy: 1.1, ziel: null, reakt: 0, tauch: 0 });
      const wer = auf && auf.ball || 0, start = auf && auf.rollen ? wer : 1; s.finten = 0; s.finteAb = 0; spur = []; quer = [];
      s.frei = 0; s.pause = 0; s.abwAktiv = opt.steuerbar ? s.abw.length >> 1 : -1; s.abwFest = 0; s.abwFuer = start;
      s.aktiv = start; s.uhr = 0; s.ende = null; s.ball = { zust: 'hand', wer: start, x: 0, y: 1.2, z: 11, vx: 0, vy: 0, vz: 0, schritte: 0, prellt: false, geprellt: false, haelt: 0, steht: 0, flug: null, netz: false };
    };
    s.neu();
    const traeger = () => s.ball.zust === 'hand' ? s.spieler[s.ball.wer] : null;

    function bewege(p, wx, wz, max, acc) {
      const dx = wx * max - p.vx, dz = wz * max - p.vz, l = hyp(dx, dz), m = acc * TICK, k = l > m ? m / l : 1; p.vx += dx * k; p.vz += dz * k; p.x += p.vx * TICK; p.z += p.vz * TICK; p.lauf += hyp(p.vx, p.vz) * TICK;
    }
    const geh = (p, x, z, max, acc) => { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz), v = Math.min(1, d / .6); bewege(p, d > .05 ? dx / d * v : 0, d > .05 ? dz / d * v : 0, max, acc); };
    const dreh = (p, w, r) => { p.blick += diff(w, p.blick) * Math.min(1, r * TICK); };
    function grenzen(p) {
      p.x = klemm(p.x, -9.6, 9.6); p.z = klemm(p.z, .25, 17.5);
      /* Der Torraum ist keine Wand: hineinlaufen geht, mit Ball ist es ein Fehler (siehe imKreis) */
      const dx = p.x - s.tw.x, dz = p.z - s.tw.z, d = hyp(dx, dz); if (d < .6 && p.h < .2) { p.x = s.tw.x + dx / (d || 1) * .6; p.z = Math.max(.25, s.tw.z + dz / (d || 1) * .6); }
    }
    const imKreis = p => torAbstand(p.x, p.z) < (taktik ? 6 : 5.9); /* die Linie gehoert zum Torraum, Arcade ist etwas gnaediger */
    function endeMit(a, d) { if (s.ende) return; s.ende = Object.assign({ art: a, t: s.t }, d); ev('ende', { grund: a }); /* Pfiff nur, wenn ein Schiedsrichter wirklich pfeift: Tor und Regelverstoss. Parade, Fehlwurf, Block und Ballverlust laufen ohne Pfiff. */ if (a === 'tor') ev('pfiff', { signal: 'tor' }); else if (['schritte', 'sekunden', 'fest', 'zeit', 'kreis'].includes(a)) ev('pfiff', { signal: 'freiwurf' }); }

    /* Freiwurf: kurz anhalten, alle zurueck auf ihre Plaetze, der Angriff geht weiter */
    function freiwurf(c) { s.frei++; s.pause = 1.1; c.fest = 0; for (const p of s.spieler) p.wurf = null, p.h = 0; for (const d of s.abw) d.sprung = 0, d.starr = 0; const b = s.ball; b.prellt = b.geprellt = false; b.schritte = b.haelt = 0; spur = []; quer = []; ev('pfiff', { signal: 'freiwurf' }); ev('freiwurf', { nr: s.frei }); }
    s.passen = an => { const p = traeger(), q = s.spieler[an]; if (!p || !q || p === q || s.ende || s.pause > 0 || p.wurf && p.wurf.los) return false; const b = s.ball; b.zust = 'pass'; b.flug = { von: p.id, an, u: 0, x: p.x, y: 1.45 + p.h, z: p.z, d: Math.max(1, hyp(q.x - p.x, q.z - p.z)) }; b.prellt = false; if (p.wurf) p.wurf.los = true; p.pose = 'passen'; p.poseT = .32; p.stoss = 0; s.aktiv = an; q.stoss = 0; ev('pass', { von: p.id, an }); return true; };
    /* freier Passweg: kleinster Abstand der Abwehr zur Linie */
    s.passweg = an => { const p = s.spieler[s.ball.wer], q = s.spieler[an]; let m = 9; /* jetzt und beim Flug des Balls: Abwehrspieler laufen weiter */ for (const v of [0, .22]) for (const d of s.abw) { const ex = d.x + d.vx * v, ez = d.z + d.vz * v, dx = q.x - p.x, dz = q.z - p.z, l = dx * dx + dz * dz || 1, u = klemm(((ex - p.x) * dx + (ez - p.z) * dz) / l, 0, 1); if (u > (K ? Math.min(.6, 1.4 / Math.sqrt(l)) : .1) && u < .95) m = Math.min(m, hyp(p.x + dx * u - ex, p.z + dz * u - ez)); } return m; };

    /* eigene Abwehr: Angreifen und Wischparade wie im ganzen Spiel (vollspiel.js). Bild: Kamera hinter dem Tor, rechts im Bild = -x */
    s.angreifen = () => { const d = s.abw[s.abwAktiv], c = traeger(); if (!opt.steuerbar || !d || !c || c.wurf || s.ende || s.pause > 0 || d.ruhe || d.greif > 0 || hyp(c.x - d.x, c.z - d.z) > 5) return false; d.greif = .75; ev('angriff', {}); return true; };
    s.parade = (dx, dy) => { const l = hyp(dx, dy) || 1; dx /= l; dy /= l; const w = { x: Math.abs(dx) < .3 ? 0 : -Math.sign(dx) * 1.15, y: dy > .38 ? 1.65 : dy < -.38 ? .3 : 1, t: s.t }; wisch = w; if (s.ball.zust === 'wurf' && s.ball.schuss) hechte(w); return true; };
    let wisch = null; function hechte(w) { const tw = s.tw, z = s.ball.schuss, gut = Math.abs(w.x - z.x) < .85 && (Math.abs(w.y - z.y) < .8 || Math.abs(w.x) < .1); wisch = null; tw.reakt = 0; tw.hand = gut ? 2 : 1; { /* richtige Ecke: meistens kommt er rechtzeitig hin; je spaeter gewischt, desto seltener */ const b = s.ball, rest = Math.max(0, b.z - b.ebene) / (Math.abs(b.vz) || 1), weg = hyp(z.x - tw.hx, z.y - tw.hy); tw.flott = gut && rnd() < (taktik ? .74 : .88) * klemm(rest / .1, .25, 1) ? weg / Math.max(.03, rest) * 1.25 : 0; } tw.ziel = gut ? { x: z.x + gauss() * .1, y: z.y + gauss() * .1 } : { x: w.x, y: w.y }; ev('parade', { gut }); }
    function werfen(p, zx, zy) {
      const b = s.ball, d = torAbstand(p.x, p.z), nah = s.abw.reduce((m, a) => Math.min(m, hyp(a.x - p.x, a.z - p.z)), 9);
      const streu = .06 + .024 * Math.max(0, d - 6) + (p.wurf.sprung ? 0 : .03) + (nah < 1.5 ? .12 : 0) + Math.abs(p.x) * .004;
      b.zust = 'wurf'; b.x = p.x + .28; b.y = (p.wurf.sprung ? 2.05 : 1.95) + p.h; b.z = p.z - .35; const tx = zx + gauss() * streu * 1.6, ty = klemm(zy + gauss() * streu * 1.4, .06, 2.6), l = hyp(tx - b.x, ty - b.y, b.z), T = l / (WURF_V + rnd() * 2);
      b.vx = (tx - b.x) / T; b.vz = -b.z / T; b.vy = (ty - b.y) / T + G * T / 2; b.wer = p.id; p.wurf.los = true; p.wurf.tl = p.wurf.t;
      if (opt.steuerbar) for (const e of s.abw) { if (!(e.sprung > 0)) continue; const ich = e.id - 10 === s.abwAktiv, dx = Math.abs(e.x - p.x), dz = p.z - e.z; if (dx < (ich ? 1.1 : .6) && dz > -.5 && dz < (ich ? 2.1 : 1.6) && rnd() < (ich ? .74 : .26)) { Object.assign(b, { x: p.x + (e.x - p.x) * .6, z: e.z + .15, y: 2.3 + e.h, vx: (rnd() - .5) * 6, vy: 2, vz: 4 + rnd() * 3, zust: 'frei' }); wisch = null; ev('block', { wer: e.id }); return endeMit('block'); } }
      const tw = s.tw, pe = Math.abs(b.x + b.vx * (b.z - tw.z) / -b.vz) > 1.9 && Math.abs(tx) < 1.9 ? .08 : tw.z, tk = Math.max(0, (b.z - pe) / -b.vz); b.ebene = pe; /* Liest der Torwart den Wurf, startet er frueher; aus der Naehe gelingt das seltener */
      const liest = rnd() < klemm(.14 + (d - 4.5) * .07, .1, .5) * (opt.twStaerke || 1); tw.reakt = liest ? .04 + rnd() * .04 : .13 + rnd() * .09; tw.ziel = { x: b.x + b.vx * tk + gauss() * .13, y: Math.max(.1, b.y + b.vy * tk - G / 2 * tk * tk + gauss() * .13) };
      if (rnd() < .1) tw.ziel.x = -tw.ziel.x * .8; tw.hand = 0; b.schuss = { x: b.x + b.vx * tk, y: Math.max(.1, b.y + b.vy * tk - G / 2 * tk * tk) }; if (opt.steuerbar && wisch && s.t - wisch.t < .7) hechte(wisch); wisch = null; /* mal spekuliert der Torwart falsch */
      ev('wurf', { wer: p.id, x: b.x, z: b.z, d, kmh: Math.round(hyp(b.vx, b.vy, b.vz) * 3.6) });
    }

    s.schritt = ein => {
      if (s.pause > 0 && !s.ende) { s.t += TICK; s.pause -= TICK; const c = traeger(); for (const p of s.spieler) { geh(p, p.bx, p.bz, 5.5, 20); dreh(p, Math.PI, 8); } for (const d of s.abw) { geh(d, d.bx, d.bz, 5.5, 20); dreh(d, 0, 8); } if (c) { s.ball.x = c.x; s.ball.z = c.z; s.ball.y = 1.2; } return; }
      s.t += TICK; const b = s.ball, c = traeger(), an = s.spieler[s.aktiv]; if (!s.ende) s.uhr += TICK;
      let mx = ein.mx || 0, mz = ein.mz || 0; const ml = hyp(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; } if (s.ende) { mx *= .3; mz *= .3; }
      for (const p of s.spieler) { p.poseT = Math.max(0, p.poseT - TICK); if (!p.poseT) p.pose = ''; }

      /* Wurf: druecken = Anlauf und Absprung, loslassen = werfen */
      if (c && ein.wurf && !c.wurf && !s.ende && (ein.neuerWurf || s.wurfFrei)) { const v = hyp(c.vx, c.vz); c.wurf = { t: 0, sprung: v > 1.6, los: false }; b.prellt = false; s.wurfFrei = false; ev('anlauf', { sprung: c.wurf.sprung }); }
      if (!ein.wurf) s.wurfFrei = true;
      for (const p of s.spieler) {
        const w = p.wurf; if (w) { w.t += TICK; if (w.sprung) { const u = w.t / SPRUNG_T; p.h = u < 1 ? 4 * .68 * u * (1 - u) : 0; p.vx *= .998; p.vz *= .998; } else { p.vx *= .9; p.vz *= .9; }
          if (!w.los && s.ball.zust === 'hand' && s.ball.wer === p.id && (!ein.wurf && w.t > .16 || !w.sprung && !taktik && w.t > 3)) { if (s.ende && s.ende.art !== 'kreis') w.los = true; else werfen(p, klemm(ein.zx, -1.75, 1.75), klemm(ein.zy, .05, 2.3)); }
          /* zu lange gezoegert: Landung mit Ball. Im Torraum pfeift der Schiedsrichter, der Wurf danach zaehlt nicht; davor wird es ein Standwurf */
          if (w.sprung && !w.los && w.t >= SPRUNG_T && s.ball.zust === 'hand' && s.ball.wer === p.id) { p.h = 0; ev('landung', {}); if (imKreis(p)) endeMit('kreis'); w.sprung = false; w.t = .2; s.ball.schritte = 1; }
          if (w.t > (w.sprung ? SPRUNG_T + .1 : (w.tl || 9) + .35)) { p.wurf = null; p.h = 0; if (w.sprung) ev('landung', {}); }
          p.x += w.sprung ? p.vx * TICK : 0; p.z += w.sprung ? p.vz * TICK : 0; dreh(p, Math.atan2(-p.x * .8, -p.z), 12); continue; }
        const rz = s.regie && s.regie.ziel(p); if (rz) { geh(p, rz.x, rz.z, rz.v, 26); const v = hyp(p.vx, p.vz); dreh(p, v > 1.2 ? Math.atan2(p.vx * .8, p.vz - 2) : Math.atan2(-p.x, -p.z), 10); }
        else if (p === an) { /* gesteuert */
          const zu = b.zust === 'pass' && b.flug.an === p.id, brems = p.fest > 0 ? .4 : 1, hat = c === p; bewege(p, mx, mz, (hat ? 5.9 : 6.3) * brems, zu ? 20 : 26); if (zu && ml < .1) geh(p, p.x, p.z, 1, 10);
          const v = hyp(p.vx, p.vz), tor = Math.atan2(-p.x, -p.z); dreh(p, v > 1.2 && p.vz < 2.5 ? Math.atan2(p.vx * .8, p.vz - 2) : tor, 11);
        } else { /* Mitspieler: zurueckziehen, dann mitstossen */
          const nach = Math.abs(p.id - s.aktiv) === 1, t = s.spieler[s.aktiv], tiefe = nach ? klemm((t.bz - t.z) * .35, -.3, 1.4) : 0; geh(p, p.bx + klemm(t.x - t.bx, -1.2, 1.2) * .35, p.bz + (nach ? .5 : 0) - tiefe, 4.2, 14); dreh(p, Math.atan2((b.x - p.x) * .7, (b.z - p.z) * .7 - 3), 8);
        }
        grenzen(p);
      }

      /* Ball in der Hand: Schritte, Prellen, drei Sekunden */
      if (c && !s.ende && b.zust === 'hand' && !c.h && !(c.wurf && c.wurf.sprung) && imKreis(c)) endeMit('kreis');
      if (c && !s.ende && b.zust === 'hand') {
        const v = hyp(c.vx, c.vz); if (!c.wurf) {
          if (b.prellt) { b.steht = v < .7 ? b.steht + TICK : 0; if (b.steht > .22) { b.prellt = false; b.geprellt = true; b.schritte = 0; b.haelt = 0; } }
          else { b.haelt += TICK; b.schritte += v * TICK / SCHRITT; if (b.schritte > 3) { if (!b.geprellt || !taktik) { b.prellt = true; b.steht = 0; b.schritte = 3; b.haelt = 0; } else endeMit('schritte'); } if (taktik && b.haelt > 3) endeMit('sekunden'); }
        }
        else if (!c.wurf.sprung) { b.haelt += TICK; if (taktik && b.haelt > 3) endeMit('sekunden'); }
        b.x = c.x; b.z = c.z; b.y = 1.2 + c.h;
      }
      if (b.zust === 'pass') {
        const f = b.flug, q = s.spieler[f.an]; f.u += 14.5 * TICK / f.d; const u = Math.min(1, f.u), zx = q.x, zz = q.z - .3; b.x = f.x + (zx - f.x) * u; b.z = f.z + (zz - f.z) * u; b.y = f.y + (1.4 - f.y) * u + Math.sin(u * Math.PI) * f.d * .035;
        if (u > (K ? Math.min(.6, 1.4 / f.d) : .1) && u < (K ? .8 : .93)) /* der direkte Gegenspieler des Passgebers kommt nicht mehr an den Ball */ for (const d of s.abw) if (hyp(d.x - b.x, d.z - b.z) < (d.dummy ? .36 : K && s.abwAktiv !== d.id - 10 ? .4 : .52) && b.y < 2.25 && !s.ende) { b.zust = 'frei'; b.vx = (rnd() - .5) * 3; b.vz = d.dummy ? 2 + rnd() * 2 : -1; b.vy = 1.5; ev('abgefangen', { wer: d.id }); endeMit(d.dummy ? 'dummy' : 'abgefangen'); break; }
        if (b.zust === 'pass' && u >= 1) { Object.assign(b, { zust: 'hand', wer: f.an, flug: null, schritte: 0, prellt: false, geprellt: false, haelt: 0 }); q.pose = 'fangen'; q.poseT = .22; ev('fang', { wer: f.an }); }
      } else if (b.zust === 'wurf' || b.zust === 'frei') {
        const ax = b.x, ay = b.y, az = b.z; b.vy -= G * TICK; b.x += b.vx * TICK; b.y += b.vy * TICK; b.z += b.vz * TICK;
        if (b.y < BALL_R) { b.y = BALL_R; if (b.vy < -1) ev('auf', { v: -b.vy }); b.vy = Math.abs(b.vy) * .58; b.vx *= .82; b.vz *= .82; }
        if (b.zust === 'wurf') {
          for (const d of s.abw) if (az > d.z && b.z <= d.z) { const u = (az - d.z) / (az - b.z), x = ax + (b.x - ax) * u, y = ay + (b.y - ay) * u; if (Math.abs(x - d.x) < (d.dummy ? .3 : opt.steuerbar && s.abwAktiv === d.id - 10 && d.sprung ? .55 : .42) && !(opt.steuerbar && torAbstand(d.x, d.z) < 5.7) && y < (d.dummy ? 1.95 : 2.2 + d.h) && y > .2) { b.zust = 'frei'; b.vz = 5 + rnd() * 3; b.vx = (rnd() - .5) * 6; b.vy = 3; b.z = d.z + .1; ev('block', { wer: d.id }); endeMit('block'); } }
          const tw = s.tw; if (b.zust === 'wurf' && az > b.ebene && b.z <= b.ebene) { const u = (az - b.ebene) / (az - b.z), x = ax + (b.x - ax) * u, y = ay + (b.y - ay) * u;
            const hand = hyp(x - tw.hx, y - tw.hy) < .33, rumpf = Math.abs(x - tw.x) < .3 && y < 1.75, bein = tw.tauch > .3 && y < .55 && Math.sign(x - tw.x) === Math.sign(tw.hx - tw.x) && Math.abs(x - tw.x) < .8;
            if (hand || rumpf || bein) { b.zust = 'frei'; b.z = tw.z + .15; b.vz = 3 + rnd() * 5; b.vx = (x - tw.x) * 5 + (rnd() - .5) * 4; b.vy = 1.5 + rnd() * 4; ev('gehalten', { x, y }); endeMit('gehalten'); } }
          if (b.zust === 'wurf' && az > 0 && b.z <= 0) { const u = az / (az - b.z), x = ax + (b.x - ax) * u, y = ay + (b.y - ay) * u, px = Math.abs(Math.abs(x) - TOR_B), py = Math.abs(y - TOR_H);
            if (px < .11 && y < TOR_H + .1 || py < .11 && Math.abs(x) < TOR_B + .1) { b.zust = 'frei'; b.z = .1; b.vz = 6 + rnd() * 4; b.vx = -b.vx * .4 + (rnd() - .5) * 4; b.vy = 2; ev('pfosten', { x, y }); endeMit('pfosten'); }
            else if (Math.abs(x) < TOR_B && y < TOR_H) { b.netz = true; b.zust = 'frei'; if (!s.ende) ev('tor', { x, y }); endeMit('tor', { x, y, wer: b.wer }); } else endeMit('daneben'); }
        }
        if (b.netz) { if (b.z < -.85) { b.z = -.85; if (b.vz < -4) ev('netz', { x: b.x, y: b.y, v: -b.vz }); b.vz = Math.abs(b.vz) * .06; b.vx *= .2; } b.x = klemm(b.x, -1.4, 1.4); b.y = Math.min(b.y, 1.9); b.vx *= .97; b.vz *= .97; }
        else if (b.z < -4.3) { b.z = -4.3; b.vz = Math.abs(b.vz) * .3; }
      }

      /* Abwehr */
      if (K) merke(); const ea = ein.abw || {}, am = hyp(ea.mx || 0, ea.mz || 0); if (opt.steuerbar && ea.block && c && c.wurf && !s.ende) { const i = naheAbw(c); if (!s.abw[i].sprung) s.abwAktiv = i; } if (opt.steuerbar && !s.ende && s.aktiv !== s.abwFuer) { s.abwFuer = s.aktiv; if (s.t > s.abwFest) s.abwAktiv = naheAbw(s.spieler[s.aktiv]); }
      for (const d of s.abw) {
        const dx0 = c ? c.x - d.x : 9, dz0 = c ? c.z - d.z : 9, nah = hyp(dx0, dz0);
        if (d.dummy) { if (c && nah < .62 && !c.wurf) { c.x = d.x + dx0 / nah * .62; c.z = d.z + dz0 / nah * .62; } continue; }
        const z = s.spieler[s.aktiv], erster = s.abw.reduce((m, o) => hyp(o.x - z.x, o.z - z.z) < hyp(m.x - z.x, m.z - z.z) ? o : m, s.abw[0]) === d;
        if (d.sprung > 0) { d.sprung -= TICK; const u = 1 - d.sprung / .6; d.h = Math.max(0, 4 * .42 * u * (1 - u)); } else d.h = 0;
        let zx, zz; const ich = s.abwAktiv === d.id - 10 && !s.ende, frei = ich && am > .15; d.ruhe = Math.max(0, (d.ruhe || 0) - TICK); if (ich && ea.block && !d.sprung && !d.ruhe) { d.sprung = .6; d.ruhe = .75; ev('sprung', {}); if (c && c.wurf && d.z < c.z + .4 && nah < 4.2) { d.x += klemm(c.x * d.z / Math.max(1, c.z) - d.x, -.9, .9) * .6; } }
        if (d.greif > 0) { d.greif -= TICK; if (c && !c.wurf && !s.ende) { geh(d, c.x + c.vx * .1, c.z + c.vz * .1, 7.4, 34); dreh(d, Math.atan2(dx0, dz0), 14); if (nah < .98) { d.greif = 0; d.ruhe = .5; if (b.prellt && rnd() < .42 || rnd() < .1) { ev('abgefangen', { wer: d.id }); endeMit('abgefangen'); } else if (s.frei < (opt.freiwurf || 0)) freiwurf(c); else endeMit('fest'); } if (d.greif <= 0 && nah >= .98) { d.starr = .3; d.starrX = 0; d.ruhe = .9; } continue; } d.greif = 0; }
        const ra = frei ? { x: d.x + ea.mx / Math.max(1, am) * 1.5, z: d.z + ea.mz / Math.max(1, am) * 1.5, v: 5.7 } : K && !s.ende ? deckung(d) : s.regie && s.regie.abwehr(d); if (ra) { zx = ra.x; zz = ra.z; } else if (erster) { const l = hyp(z.x, z.z) || 1; zx = z.x - z.x / l * 1.05; zz = z.z - z.z / l * 1.05; if (zz > 9.6) { zx *= 9.6 / zz; zz = 9.6; } } else { zx = d.bx * .75 + z.x * .22; zz = d.bz; }
        if (s.ende) { zx = d.bx; zz = d.bz; } if (!d.sprung) geh(d, zx, zz, s.ende ? 2 : ra ? ra.v : 4.5, K ? K.a : 13); const ab = torAbstand(d.x, d.z); if (ab < 6.15 && !frei) d.z += Math.min((6.15 - ab) * .3, .05); d.x = klemm(d.x, -9.6, 9.6); d.z = klemm(d.z, 1.6, 15); dreh(d, Math.atan2(z.x - d.x, z.z - d.z), 10);
        if (frei && c && !s.ende && !(d.h > .05) && ab < 5.95 && nah < 3 && d.z < c.z + .3) { d.drin = (d.drin || 0) + TICK; if (d.drin > .22) { d.drin = 0; ev('kreisabwehr', {}); freiwurf(c); return; } } else if (ich || !frei) d.drin = 0;
        if (c && c.wurf && !c.wurf.los && nah < 2.6 && !d.sprung && !d.geprueft && !frei) { d.geprueft = 1; if (rnd() < .6) d.sprung = .6; } if (!c || !c.wurf) d.geprueft = 0;
        if (c && !c.wurf && nah < .55) { c.x = d.x + dx0 / nah * .55; c.z = d.z + dz0 / nah * .55; }
      }
      if (c && !c.wurf && !s.ende) { const k = s.abw.some(d => !d.dummy && hyp(d.x - c.x, d.z - c.z) < .82 && d.z < c.z + .15); c.fest = k ? c.fest + TICK : Math.max(0, c.fest - TICK * 2); if (c.fest > (taktik ? .3 : .5)) { if (s.frei < (opt.freiwurf || 0)) freiwurf(c); else endeMit('fest'); } }

      /* Torwart */
      { const tw = s.tw, w = b.zust === 'wurf'; tw.reakt = Math.max(0, tw.reakt - TICK);
        if (w && tw.ziel && !tw.reakt) { /* Arm- und Sprungtempo begrenzt: ein genauer Wurf in die freie Ecke ist auch fuer einen starken Torwart kaum zu halten */ const st = tw.hand === 2 ? 1.75 : opt.twStaerke || 1, fl = tw.hand === 2 && tw.flott, r = (fl ? Math.max(fl, 7.6) : 2.5 + 2.9 * st) * TICK, arm = fl ? 1.9 : .75 + .25 * st, zx = klemm(tw.ziel.x, tw.x - arm, tw.x + arm), dx = zx - tw.hx, dy = klemm(tw.ziel.y, .12, 2.1) - tw.hy, l = hyp(dx, dy), k = l > r ? r / l : 1; tw.hx += dx * k; tw.hy += dy * k; tw.x += Math.sign(tw.ziel.x - tw.x) * Math.min(Math.abs(tw.ziel.x - tw.x), 2.6 * TICK); tw.tauch = Math.min(1, tw.tauch + TICK * 6); }
        else if (!s.ende && !w) { const l = Math.max(2, b.z), zx = klemm(b.x / l * 1.15, -1.05, 1.05), va = tw.x; tw.x += klemm(zx - tw.x, -2.5 * TICK, 2.5 * TICK); tw.lauf += Math.abs(tw.x - va); tw.hx = tw.x; tw.hy = 1.1; tw.tauch = 0; dreh(tw, Math.atan2(b.x - tw.x, b.z - tw.z), 8); }
        else if (s.ende && s.t - s.ende.t > .7) tw.tauch = Math.max(0, tw.tauch - TICK * 1.6);
      }
      if (!s.ende && b.zust === 'hand' && !s.spieler[b.wer].wurf && s.uhr > s.angriffszeit) endeMit('zeit');
    };
    /* Zielhilfe: Ecke, die am weitesten am Torwart vorbeifuehrt (gerechnet dort, wo er steht) */
    s.besteEcke = () => { const p = s.spieler[s.aktiv], z0 = Math.max(3, p.z - 2.4), x0 = p.x + p.vx * .42; let b = [1.24, .35], bw = -1; for (const x of [-1.24, 1.24]) for (const y of [.32, 1.72]) { const u = (z0 - s.tw.z) / z0, w = hyp(x0 + (x - x0) * u - s.tw.x, 2.6 + (y - 2.6) * u - 1.1); if (w > bw) { bw = w; b = [x, y]; } } return b; };
    /* knapper Stand fuer Wiederholungen und spaeter fuers Netz */
    s.bild = () => { const m = p => ({ id: p.id, team: p.team, rolle: p.rolle, x: p.x, z: p.z, vx: p.vx, vz: p.vz, h: p.h, blick: p.blick, lauf: p.lauf, pose: p.pose, dummy: p.dummy, hx: p.hx, hy: p.hy, tauch: p.tauch, sprung: p.sprung, w: p.wurf ? { t: p.wurf.t, s: p.wurf.sprung, los: p.wurf.los, tl: p.wurf.tl } : null }); return { t: s.t, aktiv: s.aktiv, abwAktiv: s.abwAktiv, ang: s.spieler.map(m), abw: s.abw.map(m), tw: m(s.tw), ball: { x: s.ball.x, y: s.ball.y, z: s.ball.z, zust: s.ball.zust, wer: s.ball.wer, prellt: s.ball.prellt }, ende: s.ende && s.ende.art }; };
    return s;
  }
  const M = { TICK, POS, ABWEHR, TOR_B, TOR_H, SPRUNG_T, klemm, diff, torAbstand, Spiel };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else g.Handball = M;
})(this);
