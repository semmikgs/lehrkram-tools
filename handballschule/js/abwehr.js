/* Abwehraktion: der Computer greift mit drei Rueckraumspielern an, der Mensch verteidigt. Kein DOM, test/abwehr.js */
(function (g) {
  const H = typeof require === 'function' && typeof module !== 'undefined' ? require('./regeln.js') : g.Handball, hyp = Math.hypot, klemm = H.klemm;
  /* Angreifer des Computers. u = 0 (schwach) bis 1 (stark): Tempo, Taeuschung, Auge fuer den freien Mann, Wurfgenauigkeit */
  function Angreifer(s, u, rnd) {
    let m = {}; const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5, abst = p => s.abw.reduce((b, d) => Math.min(b, hyp(d.x - p.x, d.z - p.z)), 9);
    return { neu() { m = { paesse: 1 + Math.floor(rnd() * 4), seit: 0, halt: .3 + rnd() * .5, finte: 0 }; },
      denke() {
        const e = { mx: 0, mz: 0, wurf: false, neuerWurf: false, zx: m.zx || 0, zy: m.zy || 1 }, c = s.ball.zust === 'hand' ? s.spieler[s.ball.wer] : null; if (s.ende || s.pause > 0) { m.seit = 0; return e; } if (!c) { const an = s.spieler[s.aktiv]; e.mz = m.paesse > 0 ? (an.z > 10.6 ? -.35 : an.z < 9.8 ? .3 : 0) : -.95; m.seit = 0; return e; } m.seit += H.TICK; if (m.wer !== c.id) { m.wer = c.id; m.seit = 0; m.halt = .25 + rnd() * .45 * (1.4 - u); m.f = 0; m.seite = rnd() < .5 ? -1 : 1; }
        if (c.wurf) { e.wurf = c.wurf.t < m.los; return e; }
        const d = s.abw.reduce((b, q) => !b || hyp(q.x - c.x, q.z - c.z) < hyp(b.x - c.x, b.z - c.z) ? q : b, null), nah = d ? hyp(d.x - c.x, d.z - c.z) : 9, tor = H.torAbstand(c.x, c.z), offen = s.abw.reduce((b, q) => q.z < c.z + .2 && q.z > .8 ? Math.min(b, Math.abs(q.x - c.x * q.z / Math.max(.1, c.z))) : b, 9);
        const frei = () => { let b = -1, bw = .85 + .25 * u; s.spieler.forEach((p, i) => { if (Math.abs(i - c.id) !== 1) return; const w = Math.min(s.passweg(i), abst(p) * .8); if (w > bw) { bw = w; b = i; } }); return b; };
        const eilt = s.uhr > 9.5; if (tor < 8.7 && offen > .7 - .1 * u && (tor < 7.9 || nah > 1.5) || tor < 6.9 || eilt && tor < 9.6 && offen > .5 || s.uhr > 12.5) { const eck = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([a, b]) => [a * 1.2, b ? 1.65 : .35]), weit = eck.filter(q => q[0] * s.tw.x <= 0 || rnd() > .5 + .4 * u), q = (weit.length ? weit : eck)[Math.floor(rnd() * (weit.length || 4))], f = .62 - .32 * u; m.zx = e.zx = klemm(q[0] + gauss() * f, -1.6, 1.6); m.zy = e.zy = klemm(q[1] + gauss() * f, .15, 2.1); m.los = .2 + rnd() * .22; e.wurf = e.neuerWurf = true; return e; }
        if (m.paesse > 0) { if (m.seit > m.halt && c.z < 11.4) { const i = c.id === 1 ? (rnd() < .5 ? 0 : 2) : 1; if (s.passweg(i) > 1) { if (s.passen(i)) m.paesse--; return e; } } e.mz = c.z > 10.3 ? -.5 : c.z < 9.8 ? .4 : 0; e.mx = -c.x * .02; if (m.seit > 1.3 || s.uhr > 6.5) m.paesse = 0; return e; }
        if (nah < 1.7 && m.seit > .15) { const i = frei(); if (i >= 0 && rnd() < (.03 + .1 * u)) { s.passen(i); return e; } }
        if (!m.f && nah < 2.7 && hyp(c.vx, c.vz) > 2 && rnd() < .05 + .2 * u) { m.f = s.t; } if (m.f) { const t = s.t - m.f; if (t < .3) { e.mx = m.seite; e.mz = -.35; return e; } if (t < .75) { e.mx = -m.seite; e.mz = t < .45 ? -.35 : -.9; return e; } if (t > 1.6) { m.f = 0; m.seite *= -1; } }
        if (nah < 1.1 && m.seit > .8) { const i = frei(); if (i >= 0) { s.passen(i); return e; } } e.mx = klemm(-c.x * .05 + (d && nah < 2.4 ? Math.sign(c.x - d.x || m.seite) * .45 : 0), -1, 1); e.mz = -.85 - .15 * u; return e; } };
  }
  /* o: { klug, tw, u, rollen, start, abwehr, modus, zufall } */
  function Abwehr(o) {
    const rnd = o.zufall || Math.random, s = H.Spiel({ abwehr: 'keine', modus: o.modus || 'arcade', twStaerke: o.tw, zeit: 14, freiwurf: 2, zufall: rnd, klug: o.klug, steuerbar: true, aufstellung: { rollen: o.rollen, ball: 1, ang: o.start, abw: o.abwehr } }), ki = Angreifer(s, o.u, rnd), A = { s, neu() { s.neu(); ki.neu(); }, schritt(ein) { s.schritt(Object.assign(ki.denke(), { abw: ein.abw })); }, wechseln() { s.abwWechsel(); } }; ki.neu(); return A;
  }
  const M = { Abwehr }; if (typeof module !== 'undefined' && module.exports) module.exports = M; else g.Verteidigung = M;
})(this);
