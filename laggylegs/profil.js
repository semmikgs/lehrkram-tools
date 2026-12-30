/* Laggy Legs: Spielercode statt Anmeldung, Avatar und Foto. Ohne Zugriff auf Speicher oder Netz. */
(function (g) {
  /* ---------- Spielercode: WORT-XXXX-XXXX-XXXX, bleibt auf dem Gerät. Der Server kennt nur die Prüfsumme (kennung) ---------- */
  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', WORT = ['DART', 'BULL', 'TRIPLE', 'CHECK', 'BOARD', 'FLIGHT', 'OCHE'];
  const zahl = n => { const grenze = 256 - 256 % n; let v; do v = crypto.getRandomValues(new Uint8Array(1))[0]; while (v >= grenze); return v % n; };
  const codeNeu = () => { const t = () => Array.from({ length: 4 }, () => ABC[zahl(ABC.length)]).join(''); return [WORT[zahl(WORT.length)], t(), t(), t()].join('-'); };
  function codeLies(s) {
    const r = String(s).toUpperCase().replace(/[^A-Z0-9]/g, ''), w = WORT.find(x => r.startsWith(x) && r.length === x.length + 12); if (!w) return null;
    const k = r.slice(w.length); return [...k].every(c => ABC.includes(c)) ? [w, k.slice(0, 4), k.slice(4, 8), k.slice(8)].join('-') : null;
  }
  const kennung = async c => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('laggylegs:' + c)))].map(x => x.toString(16).padStart(2, '0')).join('');

  /* ---------- Avatar: nur Zahlen je Merkmal, gezeichnet wird hier ---------- */
  const HAUT = ['#f6d3b3', '#e8b48a', '#c98d5e', '#9a6238', '#5f3a22'], HAAR = ['#2a1d14', '#5a3a1e', '#a8702f', '#e0b95a', '#b5452a', '#a5a5a5', '#3f7fd0'];
  const TRIKOT = ['#14110d', '#d92b3c', '#17654a', '#2b57a8', '#f4ead2', '#e08a1e'], GRUND = ['#efdfbb', '#d92b3c', '#12804a', '#58c4f0', '#ffd23f', '#5b4a8a'];
  const MERKMALE = { haut: ['Haut', 5], frisur: ['Frisur', 7], haar: ['Haarfarbe', 7], bart: ['Bart', 3], brille: ['Brille', 3], mund: ['Mund', 3], trikot: ['Trikot', 6], grund: ['Hintergrund', 6] };
  function zufall(saat) { let h = 7; for (const c of String(saat)) h = Math.imul(h, 31) + c.codePointAt(0) | 0; const z = g.Regeln.zufall(h), o = { art: 'avatar' }; for (const k in MERKMALE) o[k] = Math.floor(z() * MERKMALE[k][1]); return o; }
  /* nur bekannte, gültige Angaben durchlassen; sonst ein Avatar passend zum Namen */
  function sauber(b, name) {
    if (b && b.art === 'foto' && typeof b.daten === 'string' && b.daten.length <= 40000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(b.daten)) return { art: 'foto', daten: b.daten };
    if (!b || b.art !== 'avatar') return zufall(name || '?');
    const o = { art: 'avatar' }; for (const k in MERKMALE) o[k] = Number.isInteger(b[k]) && b[k] >= 0 ? b[k] % MERKMALE[k][1] : 0; return o;
  }
  function avatar(a) {
    const h = HAUT[a.haut], f = HAAR[a.haar], t = TRIKOT[a.trikot], p = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`, k = (x, y, r, c, z = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${z}/>`;
    const kurz = p('M29 43C26 21 38 15 50 15S74 21 71 43C68 34 62 31 52 31S33 33 29 43Z', f), linie = 'stroke="#14110d" stroke-width="2.2" stroke-linecap="round" fill="none"';
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${GRUND[a.grund]}"/>`
      + (a.frisur === 2 ? p('M25 46C22 17 38 12 50 12S78 17 75 46L78 78H22Z', f) : a.frisur === 5 ? k(50, 11, 9, f) : '')
      + p('M8 100C10 80 28 75 50 75S90 80 92 100Z', t) + p('M40 74L50 84L60 74L57 72H43Z', a.trikot === 4 ? '#d92b3c' : '#f4ead2') + p('M42 60H58V75Q50 82 42 75Z', h) + p('M42 66Q50 73 58 66V69Q50 76 42 69Z', '#000', 'opacity=".15"')
      + k(30, 47, 4.5, h) + k(70, 47, 4.5, h) + `<ellipse cx="50" cy="45" rx="20" ry="24" fill="${h}"/>`
      + (a.bart === 2 ? p('M30 48C31 66 40 71 50 71S69 66 70 48C66 57 60 53 50 53S34 57 30 48Z', f) : a.bart === 1 ? p('M39 57Q50 48 61 57Q50 60 39 57Z', f) : '')
      + k(42, 44, 2.6, '#14110d') + k(58, 44, 2.6, '#14110d') + `<path d="M38 38Q42 36 46 38M54 38Q58 36 62 38" ${linie}/>`
      + [`<path d="M43 60Q50 66 57 60" ${linie}/>`, p('M42 59H58Q56 67 50 67T42 59Z', '#fff', 'stroke="#14110d" stroke-width="1.6"'), `<path d="M44 62H56" ${linie}/>`][a.mund]
      + ['', kurz, kurz, [[31, 34], [36, 24], [45, 18], [55, 18], [64, 24], [69, 34]].map(([x, y]) => k(x, y, 8, f)).join(''), p('M43 28C40 10 48 2 50 2S60 10 57 28Q50 24 43 28Z', f), kurz, p('M28 36C27 18 38 13 50 13S73 18 72 36Z', t) + p('M28 36H82C82 41 74 41 66 40L28 39Z', t, 'stroke="#000" stroke-opacity=".3"')][a.frisur]
      + ['', `<g ${linie}><circle cx="42" cy="44" r="7"/><circle cx="58" cy="44" r="7"/><path d="M49 44H51M35 43L30 42M65 43L70 42"/></g>`, p('M33 39H67L65 47Q63 51 57 51T51 44H49Q48 51 43 51T35 47Z', '#14110d')][a.brille] + '</svg>';
  }
  const kopf = (b, name, art = '') => { const s = sauber(b, name); return `<span class="kopf ${art}">${s.art === 'foto' ? `<img src="${s.daten}" alt="">` : avatar(s)}</span>`; };

  /* ---------- Foto: Mitte quadratisch ausschneiden, klein rechnen. Aufnahmedaten wie der Ort fallen dabei weg ---------- */
  async function foto(datei) {
    let q; try { q = await createImageBitmap(datei, { imageOrientation: 'from-image' }); } catch (e) {
      q = await new Promise((ja, nein) => { const r = new FileReader(); r.onerror = nein; r.onload = () => { const i = new Image(); i.onload = () => ja(i); i.onerror = nein; i.src = r.result; }; r.readAsDataURL(datei); });
    }
    const b = q.width, h = q.height, s = Math.min(b, h); if (!s) throw Error('leer');
    for (const gr of [256, 192, 128]) {
      const c = document.createElement('canvas'); c.width = c.height = gr; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, gr, gr); x.drawImage(q, (b - s) / 2, (h - s) / 2, s, s, 0, 0, gr, gr);
      for (const g of [.82, .7, .55]) { const d = c.toDataURL('image/jpeg', g); if (d.length <= 38000) return { art: 'foto', daten: d }; }
    }
    throw Error('zu groß');
  }
  g.Profil = { codeNeu, codeLies, kennung, MERKMALE, zufall, sauber, kopf, foto };
})(typeof window === 'undefined' ? globalThis : window);
