/* Laggy Legs: Regeln, Computergegner, Zusammenlegen zweier getrennt gespielter Partien. Ohne Anzeige, auch in Node lauffähig. */
(function (g) {
  const FELDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const wert = d => d.s * d.m;
  const name = d => !d.s ? '0' : d.s === 25 ? (d.m === 2 ? 'Bull' : '25') : ['', '', 'D', 'T'][d.m] + d.s;
  const zufall = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ---------- Checkout-Wege (Double Out) ---------- */
  const LETZTE = { 20: 0, 16: .1, 8: .3, 10: .4, 18: .5, 12: .5, 4: .6, 6: .8, 14: .8, 2: 1 };
  const WUERFE = [];
  for (let s = 1; s <= 20; s++) WUERFE.push([{ s, m: 1 }, 1 + (20 - s) * .02], [{ s, m: 3 }, 3 + (20 - s) * .1], [{ s, m: 2 }, 5]);
  WUERFE.push([{ s: 25, m: 1 }, 4], [{ s: 25, m: 2 }, 5]);
  const merk = {};
  function suche(r, n) {
    if (r < 2 || r > 170 || n < 1) return null;
    const k = r + '/' + n; if (k in merk) return merk[k];
    let best = null;
    if (r === 50) best = { k: 3, w: [{ s: 25, m: 2 }] };
    else if (r <= 40 && r % 2 === 0) best = { k: LETZTE[r / 2] ?? 1.5, w: [{ s: r / 2, m: 2 }] };
    if (n > 1) for (const [d, c] of WUERFE) { const t = suche(r - wert(d), n - 1); if (t && (!best || t.k + c + 1.5 < best.k)) best = { k: t.k + c + 1.5, w: [d, ...t.w] }; }
    return merk[k] = best;
  }
  const weg = (r, n) => { const t = suche(r, n); return t && t.w; };
  const minDarts = r => [1, 2, 3].find(n => suche(r, n)) || 0;
  const UNMOEGLICH = new Set([163, 166, 169, 172, 173, 175, 176, 178, 179]);
  const summeOk = p => Number.isInteger(p) && p >= 0 && p <= 180 && !UNMOEGLICH.has(p);

  /* ---------- Spielstand aus der Liste aller Eingaben ----------
     cfg: { punkte, bo, spieler: 1 bis 6 }. Allein (Laggy) werden immer alle bo Legs gespielt, sonst reihum, bis jemand mehr als bo / 2 Legs hat.
     Eingaben: { s, m } Dart, { summe, n } ganze Aufnahme, { auf: 1 } Leg aufgeben, { raus: p } Spieler p steigt aus */
  function neu(cfg) {
    const st = { cfg, legs: [], stand: Array(cfg.spieler).fill(0), raus: Array(cfg.spieler).fill(false), ende: false, letzte: null, uebrig: null };
    legAuf(st); return st;
  }
  function legAuf(st) {
    const n = st.cfg.spieler; let starter = st.legs.length % n; while (st.raus[starter]) starter = (starter + 1) % n;
    st.legs.push({ starter, v: Array.from({ length: n }, () => []), sieger: null, auf: false });
    st.rest = Array(n).fill(st.cfg.punkte); st.p = starter; st.d = [];
  }
  function legZu(st, sieger) {
    const L = st.legs[st.legs.length - 1]; L.sieger = sieger;
    if (sieger !== null) st.stand[sieger]++;
    st.d = [];
    if (st.cfg.spieler === 1 ? st.legs.length === st.cfg.bo : Math.max(...st.stand) > st.cfg.bo / 2) st.ende = true;
    else legAuf(st);
  }
  function aufnahme(st, a) {
    const p = st.p, vor = st.rest[p], L = st.legs[st.legs.length - 1];
    a.vor = vor; a.r = a.b ? vor : vor - a.p; if (a.b) a.p = 0;
    st.rest[p] = a.r; L.v[p].push(a); st.d = []; st.letzte = { p, a, leg: st.legs.length - 1 };
    if (a.c) return legZu(st, p);
    if (st.cfg.aufnahmen && L.v[p].length >= st.cfg.aufnahmen) { st.ende = true; return; }
    naechster(st);
  }
  function naechster(st) { const n = st.cfg.spieler; if (n > 1) do st.p = (st.p + 1) % n; while (st.raus[st.p]); }
  function wende(st, e) {
    if (st.ende) return false;
    const rest = st.rest[st.p];
    if ('raus' in e) {
      const n = st.cfg.spieler, p = e.raus; if (n < 2 || !Number.isInteger(p) || p < 0 || p >= n || st.raus[p]) return false;
      st.raus[p] = true; const da = st.raus.flatMap((r, i) => r ? [] : [i]); if (da.length < 2) { st.ende = true; st.uebrig = da[0]; st.d = []; return true; }
      if (st.p === p) { st.d = []; naechster(st); } return true;
    }
    if (e.auf) { if (st.cfg.spieler !== 1) return false; st.legs[st.legs.length - 1].auf = true; legZu(st, null); return true; }
    if ('summe' in e) {
      if (st.d.length) return false;
      if (e.b) { aufnahme(st, { d: null, p: 0, b: true, n: 3 }); return true; }
      const r = rest - e.summe; if (!summeOk(e.summe) || r < 0 || r === 1) return false;
      if (r === 0) { const m = minDarts(rest), n = e.n || 3; if (!m || n < m || n > 3) return false; aufnahme(st, { d: null, p: e.summe, c: true, n }); return true; }
      aufnahme(st, { d: null, p: e.summe, n: 3 }); return true;
    }
    if (!(e.s === 0 && e.m === 1 || e.s >= 1 && e.s <= 20 && e.m >= 1 && e.m <= 3 || e.s === 25 && (e.m === 1 || e.m === 2)) || !Number.isInteger(e.s) || !Number.isInteger(e.m)) return false;
    st.d.push(e);
    const p = st.d.reduce((x, d) => x + wert(d), 0), r = rest - p, d = st.d;
    if (r < 0 || r === 1 || r === 0 && e.m !== 2) aufnahme(st, { d, p: 0, b: true, n: 3 });
    else if (r === 0) aufnahme(st, { d, p, c: true, n: d.length });
    else if (d.length === 3) aufnahme(st, { d, p, n: 3 });
    return true;
  }
  function spiele(cfg, ev) { const st = neu(cfg); for (const e of ev) if (!wende(st, e)) return null; return st; }

  /* ---------- Computergegner: wirft mit Streuung auf eine Scheibe in echten Maßen (mm) ---------- */
  const STREUUNG = [[13.9,70],[16.7,55],[19.8,45],[24,37],[28,31],[32.7,26],[38.9,22],[44.2,19],[51.7,16],[59.3,13.5],[68.3,11.5],[77.7,9.5],[87.6,8],[98.5,6.5]];
  function streuung(avg) {
    const T = STREUUNG; if (avg <= T[0][0]) return T[0][1];
    for (let i = 1; i < T.length; i++) if (avg <= T[i][0]) { const [a, x] = T[i - 1], [b, y] = T[i]; return x + (y - x) * (avg - a) / (b - a); }
    return T[T.length - 1][1];
  }
  function treffer(x, y) {
    const r = Math.hypot(x, y); if (r <= 6.35) return { s: 25, m: 2 }; if (r <= 15.9) return { s: 25, m: 1 }; if (r > 170) return { s: 0, m: 1 };
    const s = FELDER[Math.round((Math.atan2(x, y) * 180 / Math.PI + 360) / 18) % 20];
    return { s, m: r >= 99 && r <= 107 ? 3 : r >= 162 ? 2 : 1 };
  }
  /* Wurf auf ein Feld z = { s, m } mit Streuung sigma */
  function aufZiel(z, sigma, rnd) {
    const w = FELDER.indexOf(z.s) * Math.PI / 10, r = z.s === 25 ? (z.m === 2 ? 0 : 11) : z.m === 3 ? 103 : z.m === 2 ? 166 : 134;
    const q = sigma * Math.sqrt(-2 * Math.log(1 - rnd())), t = rnd() * 2 * Math.PI;
    return treffer((z.s === 25 ? 0 : Math.sin(w) * r) + q * Math.cos(t), (z.s === 25 ? r : Math.cos(w) * r) + q * Math.sin(t));
  }
  function wurf(st, sigma, rnd) {
    const rest = st.rest[st.p] - st.d.reduce((x, d) => x + wert(d), 0), n = 3 - st.d.length;
    const z = (weg(rest, n) || weg(rest, 3) || [{ s: 20, m: 3 }])[0];
    return aufZiel(z, sigma, rnd);
  }
  function botAllein(avg, punkte, bo, rnd, sigma) {
    const st = neu({ punkte, bo, spieler: 1 }), ev = []; sigma = sigma || streuung(avg);
    while (!st.ende && ev.length < 6000) { const e = st.legs[st.legs.length - 1].v[0].length >= 60 && !st.d.length ? { auf: 1 } : wurf(st, sigma, rnd); wende(st, e); ev.push(e); }
    return ev;
  }

  /* ---------- Partien übereinanderlegen ----------
     teile[p] = Legs von Spieler p, jedes Leg eine Liste von Aufnahmen. Leg 1 beginnt Spieler 0, danach im Wechsel. Wer zuerst checkt, gewinnt;
     bei gleich vielen Aufnahmen also, wer im Leg früher dran war. Zu zweit ist Schluss, wenn es entschieden ist; ab drei Spielern zählen alle Legs.
     live: { starter: [...], sieger } aus einem Live-Spiel; dort gewinnt niemand ein abgebrochenes Leg. */
  function zusammen(teile, punkte, bo, live) {
    const n = teile.length, stand = Array(n).fill(0), folge = [], legs = [], alle = live || n > 2, max = live ? live.starter.length : bo;
    for (let i = 0; i < max && (alle || Math.max(...stand) <= bo / 2); i++) {
      const v = teile.map(t => t[i]); if (v.some(x => !x)) break;
      const starter = live ? live.starter[i] : i % n, reihe = v.map((_, q) => (starter + q) % n), rest = Array(n).fill(punkte), kmax = Math.max(...v.map(x => x.length)); let sieger = null;
      for (let k = 0; sieger === null && k < kmax; k++) for (const p of reihe) {
        const a = v[p][k]; if (!a) continue;
        const vor = [...rest]; rest[p] = a.r; folge.push({ leg: i, starter, p, a, k, vor, rest: [...rest], stand: [...stand] });
        if (a.c) { sieger = p; break; }
      }
      if (sieger === null && live) break;
      if (sieger === null) sieger = reihe.reduce((x, p) => rest[p] < rest[x] ? p : x);
      stand[sieger]++; legs.push({ starter, sieger, rest });
      if (folge.length) Object.assign(folge[folge.length - 1], { legEnde: sieger, nachher: [...stand] });
    }
    /* gleich viele Legs: weniger Darts über alle eigenen Legs, dann der frühere Platz */
    const darts = teile.map(t => t.reduce((x, l) => x + l.reduce((y, a) => y + a.n, 0), 0));
    const rang = stand.map((_, p) => p).sort((a, b) => stand[b] - stand[a] || darts[a] - darts[b] || a - b);
    if (live && live.sieger != null) { rang.splice(rang.indexOf(live.sieger), 1); rang.unshift(live.sieger); }
    return { folge, legs, stand, darts, rang, sieger: rang[0] };
  }

  /* ---------- Statistik über Aufnahmen: [{ a, k }] mit k = Nummer der Aufnahme im Leg ---------- */
  function statistik(liste) {
    let p = 0, n = 0, p9 = 0, n9 = 0, h = 0, h140 = 0, h180 = 0, check = 0, best = 0, dv = 0, dt = 0;
    for (const { a, k } of liste) {
      p += a.p; n += a.n; if (k < 3) { p9 += a.p; n9 += a.n; } best = Math.max(best, a.p);
      if (a.p === 180) h180++; else if (a.p >= 140) h140++; else if (a.p >= 100) h++;
      if (a.c) check = Math.max(check, a.p);
      if (a.d) { let r = a.vor; for (const d of a.d) { if (r === 50 || r <= 40 && r % 2 === 0) dv++; r -= wert(d); } if (a.c) dt++; }
    }
    return { avg: n ? p / n * 3 : 0, erste9: n9 ? p9 / n9 * 3 : 0, h100: h, h140, h180, check, best, dv, dt, darts: n, summe: p };
  }

  /* ---------- Würfe als Text: t20, s5, d16, o45 (Summe), c40-2 (Checksumme mit Darts), b (überworfen), g (Leg aufgegeben), x (ausgestiegen) ---------- */
  const kurz = e => 'raus' in e ? 'x' : e.auf ? 'g' : 'summe' in e ? (e.b ? 'b' : e.n ? 'c' + e.summe + '-' + e.n : 'o' + e.summe) : 'sdt'[e.m - 1] + e.s;
  function lang(t) {
    let m; if (t === 'g') return { auf: 1 }; if (t === 'x') return { raus: true }; if (t === 'b') return { summe: 0, b: 1 };
    if (m = /^([sdt])(\d{1,2})$/.exec(t)) return { s: +m[2], m: 'sdt'.indexOf(m[1]) + 1 };
    if (m = /^o(\d{1,3})$/.exec(t)) return { summe: +m[1] }; if (m = /^c(\d{1,3})-([123])$/.exec(t)) return { summe: +m[1], n: +m[2] };
    throw Error('Eingabe');
  }
  const evText = ev => ev.map(kurz).join('.');
  /* Würfe einer Seite (oder mit spieler = 2 eines Spiels an einem Gerät) lesen und nachspielen; null, wenn sie kein vollständiges Spiel ergeben */
  function evLesen(t, punkte, bo, spieler = 1) { try { const ev = t.split('.').map(lang), st = spiele({ punkte, bo, spieler }, ev); return st && st.ende ? ev : null; } catch (e) { return null; } }
  g.Regeln = { FELDER, wert, name, zufall, weg, minDarts, summeOk, neu, wende, spiele, wurf, aufZiel, streuung, botAllein, zusammen, statistik, evText, evLesen, kurz, lang };
})(typeof window === 'undefined' ? globalThis : window);
