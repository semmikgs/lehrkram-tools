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
     cfg: { punkte, bo, spieler: 1 | 2 }. Allein (Fernduell) werden immer alle bo Legs gespielt.
     Eingaben: { s, m } Dart, { summe, n } ganze Aufnahme, { auf: 1 } Leg aufgeben */
  function neu(cfg) {
    const st = { cfg, legs: [], stand: [0, 0], ende: false, letzte: null };
    legAuf(st); return st;
  }
  function legAuf(st) {
    const starter = st.cfg.spieler === 2 ? st.legs.length % 2 : 0;
    st.legs.push({ starter, v: [[], []], sieger: null, auf: false });
    st.rest = [st.cfg.punkte, st.cfg.punkte]; st.p = starter; st.d = [];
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
    if (st.cfg.spieler === 2) st.p = 1 - p;
  }
  function wende(st, e) {
    if (st.ende) return false;
    const rest = st.rest[st.p];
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

  /* ---------- Zwei Partien übereinanderlegen ----------
     A beginnt Leg 1, danach im Wechsel. Wer zuerst checkt, gewinnt; so gewinnt bei gleich vielen Aufnahmen automatisch der Beginner. */
  function zusammen(legsA, legsB, punkte, bo) {
    const stand = [0, 0], folge = [], legs = [];
    for (let i = 0; i < bo && Math.max(...stand) <= bo / 2; i++) {
      const v = [legsA[i], legsB[i]]; if (!v[0] || !v[1]) break;
      const starter = i % 2, rest = [punkte, punkte]; let sieger = null;
      for (let k = 0; sieger === null && k < Math.max(v[0].length, v[1].length); k++)
        for (const p of [starter, 1 - starter]) {
          const a = v[p][k]; if (!a) continue;
          const vor = [...rest]; rest[p] = a.r;
          folge.push({ leg: i, starter, p, a, k, vor, rest: [...rest], stand: [...stand] });
          if (a.c) { sieger = p; break; }
        }
      if (sieger === null) sieger = rest[0] === rest[1] ? starter : rest[0] < rest[1] ? 0 : 1;
      stand[sieger]++; legs.push({ starter, sieger, rest });
      if (folge.length) Object.assign(folge[folge.length - 1], { legEnde: sieger, nachher: [...stand] });
    }
    return { folge, legs, stand, sieger: stand[0] === stand[1] ? null : stand[0] > stand[1] ? 0 : 1 };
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

  /* ---------- Spielpaket: eine Seite eines Fernduells als Text ---------- */
  const kurz = e => e.auf ? 'g' : 'summe' in e ? (e.b ? 'b' : e.n ? 'c' + e.summe + '-' + e.n : 'o' + e.summe) : 'sdt'[e.m - 1] + e.s;
  function lang(t) {
    let m; if (t === 'g') return { auf: 1 }; if (t === 'b') return { summe: 0, b: 1 };
    if (m = /^([sdt])(\d{1,2})$/.exec(t)) return { s: +m[2], m: 'sdt'.indexOf(m[1]) + 1 };
    if (m = /^o(\d{1,3})$/.exec(t)) return { summe: +m[1] }; if (m = /^c(\d{1,3})-([123])$/.exec(t)) return { summe: +m[1], n: +m[2] };
    throw Error('Eingabe');
  }
  const evText = ev => ev.map(kurz).join('.');
  /* Würfe einer Seite lesen und nachspielen; null, wenn sie kein vollständiges Spiel ergeben */
  function evLesen(t, punkte, bo) { try { const ev = t.split('.').map(lang), st = spiele({ punkte, bo, spieler: 1 }, ev); return st && st.ende ? ev : null; } catch (e) { return null; } }
  function packen(o) {
    const b = new TextEncoder().encode([1, o.code, o.seite, o.punkte, o.bo, encodeURIComponent(o.name), o.ev.map(kurz).join('.')].join('|'));
    return 'LAGGY1:' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  /* liefert null, wenn das Paket beschädigt ist oder kein gültiges Spiel enthält */
  function auspacken(text) {
    try {
      const m = /(?:LAGGY|OSKI)1:([\w-]+)/.exec(text); if (!m || m[1].length > 60000) return null;
      const [v, code, seite, punkte, bo, n, ev] = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')).split('|');
      const o = { code, seite, punkte: +punkte, bo: +bo, name: decodeURIComponent(n).slice(0, 16), ev: ev ? ev.split('.').map(lang) : [] };
      if (v !== '1' || !/^[A-Z2-9]{6}$/.test(code) || !/^[ab]$/.test(seite) || ![301, 501].includes(o.punkte) || ![1, 3, 5].includes(o.bo) || !o.name.trim()) return null;
      if (o.ev.length) { const st = spiele({ punkte: o.punkte, bo: o.bo, spieler: 1 }, o.ev); if (!st || !st.ende) return null; }
      return o;
    } catch (e) { return null; }
  }
  g.Regeln = { FELDER, wert, name, zufall, weg, minDarts, summeOk, neu, wende, spiele, wurf, aufZiel, streuung, botAllein, zusammen, statistik, packen, auspacken, evText, evLesen, kurz, lang };
})(typeof window === 'undefined' ? globalThis : window);
