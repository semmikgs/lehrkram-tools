/* =========================================================
   trainerwerk – nuLiga (Spielplan, Tabelle, Hallen) über lehrkram.de
   Der Server holt die Daten (server/nuliga/abruf.py) nach einer Leseregel, die der Admin
   im Konfigurator (nuliga/) pflegt. Trainer geben nur Link und Teamnamen ein.
   Funktionen (alle nur angemeldet):
     NuLiga.pruefen(link, team, regel?, beiStand) → { fertig, ergebnis, fehler, protokoll }
     NuLiga.anmelden(link, team) → { id, … }   NuLiga.daten(id) → { daten, stand, fehler, wartet, selbst_heute }
     NuLiga.aktualisieren(id)  – einmal am Tag selbst neu holen lassen
     NuLiga.istAdmin()                        NuLiga.vorschau(ergebnis, team) → HTML
   ========================================================= */
(function () {
  'use strict';
  const L = () => window.Lehrkram || null;
  const rpc = (fn, args) => L().lehrkraft.rpc(fn, args || {}, 'public');
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const verfuegbar = () => !!(L() && L().angemeldet());

  async function pruefen(link, team, regel, beiStand) {
    if (!verfuegbar()) throw new Error('Nur mit Anmeldung (lehrkram-Konto) möglich.');
    const id = await rpc('tw_nuliga_test_anfordern', { p_link: link, p_team: team || null, p_regel: regel || null });
    const ende = Date.now() + 150000;
    while (Date.now() < ende) {
      await pause(2000);
      const r = await rpc('tw_nuliga_test_ergebnis', { p_id: id });
      if (r && r.fertig) return r;
      if (beiStand) beiStand(r && r.wartet ? `wartet auf den Server (${r.wartet} vor dir) …` : 'Server liest nuLiga …');
    }
    throw new Error('Der Server hat nicht geantwortet. Läuft der nuLiga-Abruf? (Admin fragen)');
  }

  let admin = null;
  async function istAdmin() {
    if (admin !== null) return admin;
    if (!verfuegbar()) return (admin = false);
    try { await rpc('tw_nuliga_regel_lesen'); admin = true; } catch (e) { admin = false; }
    return admin;
  }

  function vorschau(e, team) {
    if (!e) return '';
    const t = (team || '').toLowerCase(), meins = (x) => t && String(x || '').toLowerCase().includes(t);
    const eigene = (e.spiele || []).filter((s) => !t || meins(s.heim) || meins(s.gast));
    const h = [];
    (e.warnungen || []).forEach((w) => h.push(`<p class="nl-warn">⚠︎ ${esc(w)}</p>`));
    h.push(`<p class="nl-ok">Tabelle: <b>${(e.tabelle || []).length}</b> Mannschaften · Spiele: <b>${(e.spiele || []).length}</b>` +
      (t ? ` (davon <b>${eigene.length}</b> mit „${esc(team)}“)` : '') + ` · Hallen: <b>${Object.keys(e.hallen || {}).length}</b></p>`);
    if ((e.tabelle || []).length) {
      h.push(`<table class="nl-tab"><tr><th>#</th><th>Team</th><th>Sp</th><th>Tore</th><th>Pkt</th></tr>${e.tabelle.map((z) =>
        `<tr${meins(z.team) ? ' class="nl-mein"' : ''}><td>${esc(z.rang)}</td><td>${esc(z.team)}</td><td>${esc(z.spiele)}</td><td>${esc(z.tore)}</td><td>${esc(z.punkte)}</td></tr>`).join('')}</table>`);
    }
    if (eigene.length) {
      h.push(`<table class="nl-tab"><tr><th>Datum</th><th>Zeit</th><th>Heim</th><th>Gast</th><th>Erg.</th><th>Halle</th></tr>${eigene.slice(0, 12).map((s) => {
        const hl = (e.hallen || {})[s.location] || {};
        return `<tr><td>${esc(s.datum)}</td><td>${esc(s.zeit)}</td><td${meins(s.heim) ? ' class="nl-mein"' : ''}>${esc(s.heim)}</td><td${meins(s.gast) ? ' class="nl-mein"' : ''}>${esc(s.gast)}</td><td>${esc(s.erg)}</td><td>${esc(hl.name || s.hallenNr)}</td></tr>`;
      }).join('')}</table>${eigene.length > 12 ? `<p class="nl-klein">… und ${eigene.length - 12} weitere</p>` : ''}`);
    }
    return `<style>.nl-tab{border-collapse:collapse;width:100%;font-size:13px;margin:6px 0 10px}.nl-tab th,.nl-tab td{border-bottom:1px solid #e5e5e5;padding:4px 6px;text-align:left}
      .nl-mein{font-weight:700;color:#b00020}.nl-warn{color:#9a5b00;margin:4px 0}.nl-ok{margin:6px 0}.nl-klein{font-size:12px;color:#666}</style>` + h.join('');
  }

  window.NuLiga = {
    verfuegbar, pruefen, istAdmin, vorschau,
    anmelden: (link, team) => rpc('tw_nuliga_anmelden', { p_link: link, p_team: team || null }),
    aktualisieren: (id) => rpc('tw_nuliga_aktualisieren', { p_id: id }),
    daten: (id) => rpc('tw_nuliga_daten', { p_id: id }),
    rpc
  };
})();
