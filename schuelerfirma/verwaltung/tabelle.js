/* Schülerfirma – sortierbare Tabellen.
 * SfTabelle.sortierbar(table, { spalte, richtung: 'auf'|'ab' }): Klick auf eine Spaltenüberschrift sortiert
 * aufsteigend, erneuter Klick absteigend. Zahlen/Daten: Zellen mit data-wert (Zahl); sonst Text (deutsch, A–Z).
 * Zellen ohne Wert (leer, „–“) stehen immer unten; Zeilen mit Klasse summe-zeile bleiben am Ende. */
(function () {
  'use strict';
  function wert(zelle) {
    if (!zelle) return null;
    if (zelle.dataset.wert != null && zelle.dataset.wert !== '') return Number(zelle.dataset.wert);
    const t = zelle.textContent.trim();
    return t === '' || t === '–' ? null : t;
  }
  function sortierbar(table, start) {
    const kopf = table.tHead && table.tHead.rows[0]; if (!kopf) return;
    const sortiere = (th, i, auf) => {
      [...kopf.cells].forEach((x) => x.removeAttribute('aria-sort'));
      th.setAttribute('aria-sort', auf ? 'ascending' : 'descending');
      const tb = table.tBodies[0];
      const zeilen = [...tb.rows].filter((r) => !r.classList.contains('summe-zeile'));
      const fest = [...tb.rows].filter((r) => r.classList.contains('summe-zeile'));
      zeilen.sort((a, b) => {
        const x = wert(a.cells[i]); const y = wert(b.cells[i]);
        if (x === null && y === null) return 0; if (x === null) return 1; if (y === null) return -1;
        const v = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'de', { numeric: true });
        return auf ? v : -v;
      });
      zeilen.concat(fest).forEach((r) => tb.append(r));
    };
    [...kopf.cells].forEach((th, i) => {
      if (th.dataset.nichtSortieren != null || !th.textContent.trim()) return;
      th.classList.add('sortierbar'); th.tabIndex = 0; th.title = 'Zum Sortieren tippen';
      const klick = () => sortiere(th, i, th.getAttribute('aria-sort') !== 'ascending');
      th.onclick = klick;
      th.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); klick(); } };
      if (start && start.spalte === i) sortiere(th, i, start.richtung !== 'ab');
    });
  }
  window.SfTabelle = { sortierbar };
})();
