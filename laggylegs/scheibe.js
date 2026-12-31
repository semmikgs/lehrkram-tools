/* Dartscheibe als SVG. Ringe breiter als in echt, damit man sie mit dem Finger trifft. */
window.Scheibe = (() => {
  const F = Regeln.FELDER, P = (r, w) => { const a = w * Math.PI / 180; return (Math.sin(a) * r).toFixed(2) + ' ' + (-Math.cos(a) * r).toFixed(2); };
  const stueck = (i, a, b) => { const v = i * 18 - 9, n = v + 18; return `M${P(a, v)}L${P(b, v)}A${b} ${b} 0 0 1 ${P(b, n)}L${P(a, n)}A${a} ${a} 0 0 0 ${P(a, v)}Z`; };
  function svg() {
    let t = '<circle r="200" fill="#12100d"/><circle r="198" fill="none" stroke="#3a342b" stroke-width="2"/><g stroke="#b9b1a0" stroke-width=".9">';
    F.forEach((s, i) => { const x = i % 2, feld = x ? '#efdfbb' : '#1d1a16', ring = x ? '#12804a' : '#cf2436';
      for (const [a, b, m] of [[20, 88, 1], [110, 146, 1], [88, 110, 3], [146, 170, 2]]) t += `<path d="${stueck(i, a, b)}" fill="${m === 1 ? feld : ring}" data-s="${s}" data-m="${m}"/>`; });
    t += '<circle r="20" fill="#12804a" data-s="25" data-m="1"/><circle r="9.5" fill="#cf2436" data-s="25" data-m="2"/></g>';
    F.forEach((s, i) => { const [x, y] = P(185, i * 18).split(' '); t += `<text x="${x}" y="${y}" dy="7" text-anchor="middle" font-size="20" font-weight="700" fill="#f4ead2">${s}</text>`; });
    return `<svg viewBox="-202 -202 404 404" role="img" aria-label="Dartscheibe"><g class="felder">${t}</g><g class="pfeile" pointer-events="none"></g></svg>`;
  }
  /* Einstichpunkt: angetippte Stelle oder ein fester Zufallspunkt im Feld */
  function ort(d, saat) {
    if (Number.isFinite(d.x) && Number.isFinite(d.y)) return [d.x, d.y];
    const z = Regeln.zufall(saat * 7919 + d.s * 31 + d.m), u = z(), v = z();
    let r, w;
    if (!d.s) { r = 174 + u * 4; w = v * 360; } else if (d.s === 25) { r = d.m === 2 ? u * 6 : 12 + u * 5; w = v * 360; }
    else { r = d.m === 3 ? 92 + u * 14 : d.m === 2 ? 150 + u * 16 : u < .3 ? 50 + u * 100 : 114 + u * 28; w = F.indexOf(d.s) * 18 + (v - .5) * 13; }
    w *= Math.PI / 180; return [Math.sin(w) * r, -Math.cos(w) * r];
  }
  /* darts: [{ d, p, saat }] */
  const FARBEN = ['#ffd23f', '#58c4f0', '#ff7ab8', '#7be07b', '#ff9a3d', '#c9a2ff'];
  /* Zuruf über der Wurfzeile, nur bei besonderen Darts: comic laut, imperial vornehm. Reihenfolge: 180, ab 100, Bull, Triple, Doppel, daneben */
  const ZURUF = { comic: ['180!!!', 'Krawumm!', 'Volltreffer!', 'Zack!', 'Bäm!', 'Wusch …'], imperial: ['One hundred and eighty!', 'Jolly good!', 'Bullseye, Sir!', 'Splendid!', 'Well played.', 'Oh dear.'] };
  function knall(darts) {
    const stil = document.documentElement.dataset.design, Z = ZURUF[stil]; if (!Z || !darts.length) return;
    const { d } = darts[darts.length - 1], t = darts.reduce((x, y) => x + y.d.s * y.d.m, 0);
    const wort = Z[t === 180 ? 0 : darts.length === 3 && t >= 100 ? 1 : d.s === 25 ? 2 : d.m === 3 ? 3 : d.m === 2 ? 4 : !d.s ? 5 : -1]; if (!wort) return;
    document.querySelectorAll('.knall').forEach(e => e.remove());
    const e = document.createElement('div'), r = document.getElementById('wurf').getBoundingClientRect(), n = 14, p = Array.from({ length: n * 2 }, (_, i) => { const w = i * Math.PI / n, a = i % 2 ? .7 : 1 - (i % 4) * .06; return (115 + Math.cos(w) * 110 * a).toFixed(0) + ',' + (85 + Math.sin(w) * 80 * a).toFixed(0); }).join(' ');
    e.className = 'knall'; e.setAttribute('aria-hidden', 'true'); e.style.left = r.left + r.width / 2 - 92 + 'px'; e.style.top = Math.max(4, r.top + r.height / 2 - 68) + 'px';
    if (stil === 'imperial') { e.className = 'knall schild'; e.innerHTML = `<b>${wort}</b>`; document.body.append(e); setTimeout(() => e.remove(), 1100); return; }
    e.innerHTML = `<svg viewBox="0 0 230 170"><polygon points="${p}" transform="translate(5 5)" fill="#141414"/><polygon points="${p}" fill="#ffe600" stroke="#141414" stroke-width="4" stroke-linejoin="round"/></svg><b>${wort}</b>`;
    if (wort.length > 8) e.lastChild.style.fontSize = '27px'; document.body.append(e); setTimeout(() => e.remove(), 800);
  }
  function pfeile(svgEl, darts, neu) {
    if (neu) knall(darts);
    svgEl.querySelector('.pfeile').innerHTML = darts.map(({ d, p, saat }, i) => { const [x, y] = ort(d, saat), f = FARBEN[p % 6];
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="${neu && i === darts.length - 1 ? 'flug' : ''}"><path d="M2 3L26 32" stroke="#000" stroke-opacity=".35" stroke-width="5"/><path d="M0 0L10 10" stroke="#e8e8e8" stroke-width="2"/><path d="M8 8L20 20" stroke="#6d7278" stroke-width="6" stroke-linecap="round"/><path d="M20 20L27 27" stroke="#222" stroke-width="3"/><path d="M23 23L27 38L38 42L42 38L38 27Z" fill="${f}" stroke="#1d1a16" stroke-width="1.5"/><path d="M25 25L40 40" stroke="#1d1a16" stroke-width="1.5"/></g></g>`; }).join('');
  }
  /* hebt Zielfelder hervor: [{ s, m }], m = 0 meint alle Felder der Zahl; leer = alles normal */
  function ziel(svgEl, liste) {
    svgEl.querySelectorAll('[data-s]').forEach(e => { e.style.opacity = !liste.length || liste.some(z => z.s === +e.dataset.s && (!z.m || z.m === +e.dataset.m)) ? 1 : .22; });
  }
  return { svg, pfeile, ziel };
})();
