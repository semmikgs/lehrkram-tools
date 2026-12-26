/* Computergegner. Sie liefern dieselben Eingaben wie ein Mensch und haben keine Sonderrechte. */
(function (g) {
  const R = typeof require !== 'undefined' && typeof module !== 'undefined' ? require('./regeln.js') : g.Regeln;
  /* mut: Angriffslust, takt: Pause zwischen Breitseiten, streu: Zielfehler */
  const ARTEN = { ruhig: { mut: .25, takt: 3.5, streu: .22 }, mutig: { mut: .6, takt: 1.4, streu: .11 }, wild: { mut: 1, takt: .2, streu: .04 } };
  const abst = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  function denken(w, s, rnd) {
    const A = ARTEN[s.bot] || ARTEN.mutig, k = s.kopf || (s.kopf = { next: 0, gesehen: {}, plan: [], schuss: 0, ziel: null });
    if (s.tot > 0) { k.jagd = null; return { ruder: 0, segel: 0, feuer: 0 }; }
    for (const id in w.rufe) { /* auf Signale reagieren */
      const r = w.rufe[id], von = w.schiffe[id]; if (von === s || von.bot || k.gesehen[id] === r.t) continue; k.gesehen[id] = r.t;
      const d = abst(s, von); if (d > (w.verbuendet(s.id, von.id) ? 130 : 65)) continue; let antwort = null, tun = null;
      if (r.art === 'ahoi') antwort = 'ahoi';
      else if (r.art === 'sammeln') { if (w.verbuendet(s.id, von.id)) { antwort = 'komme'; tun = () => { k.folge = von.id; k.folgeBis = w.t + 18; k.jagd = null; }; } }
      else if (r.art === 'frieden') { if (!w.teams && !w.imFrieden(s.id, von.id)) { const ja = rnd() < 1.05 - A.mut * .6 + (s.rumpf < 45 ? .3 : 0) - von.truhen * .1; antwort = ja ? 'ja' : 'nein'; if (ja) tun = () => { w.vertrag(s.id, von.id); k.jagd = null; }; } }
      else if (r.art === 'hilfe' || r.art === 'angriff') {
        if (w.imFrieden(s.id, von.id)) { const f = w.schiffe.filter(o => o !== s && o !== von && o.tot <= 0 && !w.imFrieden(s.id, o.id)).sort((a, b) => abst(a, von) - abst(b, von))[0]; if (f) { antwort = 'komme'; tun = () => { k.jagd = f.id; k.jagdBis = w.t + 25; }; } }
        else if (r.art === 'angriff' && d < 45) { antwort = 'wut'; tun = () => { k.jagd = von.id; k.jagdBis = w.t + 15; }; }
      }
      if (antwort) k.plan.push({ t: w.t + .7 + rnd() * .9, antwort, tun });
    }
    k.plan = k.plan.filter(p => { if (p.t > w.t) return true; w.signal(s.id, p.antwort); if (p.tun) p.tun(); return false; });
    if (w.t >= k.next) { /* alle halbe Sekunde neu entscheiden */
      k.next = w.t + .5; let h = null; for (const o of w.schiffe) if (o === s || w.verbuendet(o.id, s.id)) { const q = R.hafen(o.platz); if (!h || abst(q, s) < abst(h, s)) h = q; } k.heim = h; k.kampf = null; k.kreis = null; const jagd = w.modus === 'death' || w.modus === 'team';
      const nah = w.schiffe.filter(o => o !== s && o.tot <= 0 && !w.imFrieden(s.id, o.id)).sort((a, b) => abst(a, s) - abst(b, s));
      if (k.jagd !== null && k.jagd !== undefined && (w.t > k.jagdBis || w.schiffe[k.jagd].tot > 0 || w.imFrieden(s.id, k.jagd))) k.jagd = null;
      const opfer = nah.find(o => o.id === k.jagd) || nah.find(o => abst(o, s) < (o.truhen ? 44 : 32) && (s.gegner === o.id && w.t - s.gegnerT < 8 || w.schiffe.length < 3 || rnd() < A.mut * (o.truhen ? 1 : .6)));
      if (s.rumpf < 35) k.flucht = 1; else if (s.rumpf > 80) k.flucht = 0;
      if (k.flucht || s.truhen >= 2 || s.truhen && (w.teams ? w.tp[s.team] : s.punkte) + s.truhen >= w.ziel) k.ziel = h;
      else if (k.folge !== undefined && k.folge !== null && w.t < k.folgeBis && w.schiffe[k.folge].tot <= 0 && !(nah[0] && abst(nah[0], s) < 30)) { k.ziel = w.schiffe[k.folge]; k.warte = 0; if (abst(k.ziel, s) < 14) k.langsam = 1; }
      else if (opfer) { k.kampf = opfer; k.ziel = opfer; }
      else if (jagd) { const o = nah.sort((a, b) => abst(a, s) + a.rumpf * .2 - abst(b, s) - b.rumpf * .2)[0]; k.ziel = o || h; if (o && abst(o, s) < 46) k.kampf = o; }
      else if (w.inseln) { let best = null, bw = 1e9; w.inseln.forEach((q, i) => { const o = R.INSELN[i], mit = w.schiffe.filter(e => e !== s && e.team === s.team && e.tot <= 0 && abst(e, o) < o.r + 14).length, g = abst(o, s) - o.r + mit * 30 + (q.b === s.team ? (q.a >= 0 && q.a !== s.team ? 0 : 200) : 0) + (i === (s.id * 2 + 1) % 5 ? -14 : 0); if (g < bw) { bw = g; best = o; } }); k.kreis = best; k.ziel = best; }
      else { const t = w.truhen.slice().sort((a, b) => abst(a, s) - abst(b, s))[0]; k.ziel = s.truhen && (!t || abst(s, t) > 40) ? h : t || h; }
      if (k.ziel === h && s.rumpf < 60 && abst(s, h) < 6) k.warte = 1; else k.warte = 0;
    }
    let z = k.ziel || R.hafen(s.platz); const kr = k.kreis, kd = kr ? abst(kr, s) : 0;
    if (kr) { const a = Math.atan2(s.x - kr.x, s.z - kr.z) + (kd < kr.r + 10 ? .5 : 0), r = kr.r + 5.5; z = { x: kr.x + Math.sin(a) * r, z: kr.z + Math.cos(a) * r }; }
    const D = abst(z, s); let wunsch = Math.atan2(z.x - s.x, z.z - s.z), segel = 2;
    if (k.kampf) { const seite = R.diff(s.kurs, wunsch) > 0 ? 1 : -1; wunsch += seite * (D < 13 ? 1.9 : D < 27 ? 1.45 : .5); if (D < 24) segel = 1; }
    else if (D < 9 && Math.abs(R.diff(wunsch, s.kurs)) > .7) segel = 1;
    if (kr && kd < kr.r + 9) segel = 1; if (k.langsam) { segel = 1; k.langsam = 0; } if (k.warte) segel = 0;
    let nah = null, nd = 1e9;
    for (const h of w.hin) { const dx = h.x - s.x, dz = h.z - s.z, d = Math.hypot(dx, dz), vor = dx * Math.sin(wunsch) + dz * Math.cos(wunsch), q = dx * Math.cos(wunsch) - dz * Math.sin(wunsch);
      if (vor > 0 && d < h.r + 22 && Math.abs(q) < h.r + 4.5 && (k.kampf || vor < D) && d - h.r < nd) { nd = d - h.r; nah = { d, q, r: h.r, a: Math.atan2(dx, dz) }; } }
    if (nah) wunsch = nah.a + (nah.q > 0 ? -1 : 1) * Math.asin(Math.min(1, (nah.r + 6) / nah.d));
    const e = { ruder: R.klemm(R.diff(wunsch, s.kurs) * 1.8, -1, 1), segel, feuer: 0, ziel: 0 };
    if (w.t > k.schuss) { const feinde = w.schiffe.filter(o => !w.imFrieden(s.id, o.id) && !(o.schutz > 0) && (k.kampf === o || s.gegner === o.id && w.t - s.gegnerT < 6));
      for (const seite of [1, -1]) { const p = !s[seite > 0 ? 'bb' : 'sb'] && R.zielen(s, seite, feinde); if (p && p.d < 30 + A.mut * 16) { e.feuer = seite; e.ziel = p.w + (rnd() - .5) * 2 * A.streu; k.schuss = w.t + .3 + A.takt * (.6 + rnd() * .8); break; } } }
    return e;
  }
  R.setzeBots(denken);
  if (typeof module !== 'undefined' && module.exports) module.exports = { denken, ARTEN };
})(this);
