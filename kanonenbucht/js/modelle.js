/* Alle Figuren entstehen hier aus einfachen Koerpern mit Farbe je Flaeche. Jedes Schiff ist nur ein Netz plus Segel: schnell auf alten Geraeten. */
(function (g) {
  const T = THREE, C = {};
  const farbe = h => C[h] || (C[h] = new T.Color(h));
  const zufall = s => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const matte = () => new T.MeshLambertMaterial({ vertexColors: true });
  /* Sammelt Einzelteile und verschmilzt sie zu einem Netz mit kantigem Licht. */
  function Bau() {
    const P = [], F = [], M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), v = new T.Vector3(), basis = [new T.Matrix4()];
    const b = {
      in(x, y, z, ry, s) { const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry || 0, 0)), new T.Vector3(s || 1, s || 1, s || 1)); basis.push(basis[basis.length - 1].clone().multiply(m)); return b; },
      raus() { basis.pop(); return b; },
      teil(geo, f, x, y, z, rx, ry, rz, sx, sy, sz) {
        sx = sx || 1; M.compose(v.set(x || 0, y || 0, z || 0).clone(), Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx, sy || sx, sz || sx)).premultiply(basis[basis.length - 1]);
        const q = geo.index ? geo.toNonIndexed() : geo, p = q.attributes.position, c = farbe(f);
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); P.push(v.x, v.y, v.z); F.push(c.r, c.g, c.b); } return b;
      },
      kiste(f, w, h, d, x, y, z, rx, ry, rz) { return b.teil(new T.BoxGeometry(w, h, d), f, x, y, z, rx, ry, rz); },
      rohr(f, r1, r2, h, x, y, z, rx, ry, rz, n) { return b.teil(new T.CylinderGeometry(r1, r2, h, n || 8), f, x, y, z, rx, ry, rz); },
      kugel(f, r, x, y, z, sx, sy, sz, d) { return b.teil(new T.IcosahedronGeometry(r, d === undefined ? 1 : d), f, x, y, z, 0, 0, 0, sx, sy, sz); },
      dreieck(f, a, c2, d) { const c = farbe(f); for (const p of [a, c2, d]) { v.set(p[0], p[1], p[2]).applyMatrix4(basis[basis.length - 1]); P.push(v.x, v.y, v.z); F.push(c.r, c.g, c.b); } return b; },
      viereck(f, a, c, d, e) { return b.dreieck(f, a, c, d).dreieck(f, a, d, e); },
      netz(mat) { const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('color', new T.Float32BufferAttribute(F, 3)); G.computeVertexNormals(); const m = new T.Mesh(G, mat || matte()); m.castShadow = m.receiveShadow = true; return m; }
    }; return b;
  }
  const H1 = '#a8623a', H2 = '#c27a48', H3 = '#7d4529', H4 = '#5b301f', DECK = '#e2ad72', GOLD = '#ffc83d', EISEN = '#39414f', SAHNE = '#fff3dc';
  const FARBEN = [{ n: 'Rot', f: '#e8433f', d: '#a82a35', e: 'schaedel' }, { n: 'Blau', f: '#2f7fe0', d: '#1f4fa0', e: 'krabbe' }, { n: 'Gelb', f: '#ffb81f', d: '#d07c10', e: 'stern' }, { n: 'Lila', f: '#9a55d6', d: '#64309a', e: 'krake' }, { n: 'Grün', f: '#36b257', d: '#1d7a3b', e: 'anker' }, { n: 'Pink', f: '#ff72a8', d: '#c73f78', e: 'herz' }, { n: 'Türkis', f: '#19b9b4', d: '#0c7f80', e: 'fisch' }, { n: 'Schwarz', f: '#424a5c', d: '#262b38', e: 'schaedel' }];

  const WAPPEN = ['schaedel', 'krabbe', 'stern', 'krake', 'anker', 'herz', 'fisch', 'blitz'], MUSTER = ['streifen', 'einfarbig', 'halb', 'karo'];
  const TEAMF = [{ n: 'Rot', f: '#ee3f3a', d: '#a5222b' }, { n: 'Blau', f: '#2b7de9', d: '#184f9e' }];
  const uiFarbe = p => p.team >= 0 ? TEAMF[p.team] : FARBEN[p.farbe];

  function emblem(c, art, x, y, s, f) {
    c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = f; c.strokeStyle = f; c.lineCap = c.lineJoin = 'round'; c.beginPath();
    const kreis = (a, b, r) => { c.moveTo(a + r, b); c.arc(a, b, r, 0, 7); }, loch = fn => { c.globalCompositeOperation = 'destination-out'; c.beginPath(); fn(); c.fill(); c.globalCompositeOperation = 'source-over'; };
    if (art === 'schaedel') { c.lineWidth = 7; c.moveTo(-32, 10); c.lineTo(32, 38); c.moveTo(32, 10); c.lineTo(-32, 38); c.stroke(); c.beginPath(); kreis(0, -8, 24); c.rect(-13, 6, 26, 18); c.fill(); loch(() => { kreis(-9, -8, 7); kreis(9, -8, 7); c.moveTo(0, 0); c.lineTo(4, 7); c.lineTo(-4, 7); }); }
    if (art === 'krabbe') { c.ellipse(0, 6, 24, 16, 0, 0, 7); c.fill(); c.lineWidth = 5; for (const s2 of [-1, 1]) { c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(s2 * 18, 8 + i * 5); c.lineTo(s2 * (32 - i * 3), 14 + i * 9); } c.moveTo(s2 * 18, 0); c.lineTo(s2 * 28, -14); c.moveTo(s2 * 8, -6); c.lineTo(s2 * 8, -18); c.stroke(); c.beginPath(); kreis(s2 * 29, -22, 9); kreis(s2 * 8, -20, 5); c.fill(); } }
    if (art === 'stern') { for (let i = 0; i < 10; i++) { const r = i % 2 ? 14 : 33, a = i * Math.PI / 5; c.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } c.closePath(); c.fill(); }
    if (art === 'krake') { kreis(0, -10, 22); c.fill(); c.lineWidth = 8; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 8, 4); c.quadraticCurveTo(i * 10, 24, i * 14 + 5, 30); c.stroke(); } loch(() => { kreis(-8, -8, 5); kreis(8, -8, 5); }); }
    if (art === 'anker') { c.lineWidth = 8; c.arc(0, -26, 7, 0, 7); c.moveTo(0, -18); c.lineTo(0, 28); c.moveTo(-14, -8); c.lineTo(14, -8); c.moveTo(-28, 8); c.quadraticCurveTo(-22, 28, 0, 28); c.quadraticCurveTo(22, 28, 28, 8); c.stroke(); }
    if (art === 'herz') { c.moveTo(0, 28); c.bezierCurveTo(-50, -8, -22, -38, 0, -14); c.bezierCurveTo(22, -38, 50, -8, 0, 28); c.fill(); }
    if (art === 'blitz') { c.moveTo(8, -36); c.lineTo(-22, 6); c.lineTo(-3, 6); c.lineTo(-10, 36); c.lineTo(22, -8); c.lineTo(3, -8); c.closePath(); c.fill(); }
    if (art === 'fisch') { c.ellipse(-4, 0, 24, 15, 0, 0, 7); c.moveTo(16, 0); c.lineTo(34, -15); c.lineTo(34, 15); c.fill(); loch(() => kreis(-16, -4, 4)); }
    c.restore();
  }
  function leinwand(w, h, f) { const e = document.createElement('canvas'); e.width = w; e.height = h; f(e.getContext('2d'), w, h); const t = new T.CanvasTexture(e); t.anisotropy = 4; return t; }
  function segelbild(c, w, h, muster, f) { c.fillStyle = '#fff7e6'; c.fillRect(0, 0, w, h); c.fillStyle = f; if (muster === 'streifen') for (let i = 0; i < 6; i += 2) c.fillRect(i * w / 6 + w / 12, 0, w / 6, h); if (muster === 'einfarbig') c.fillRect(0, 0, w, h); if (muster === 'halb') c.fillRect(0, h / 2, w, h / 2); if (muster === 'karo') for (let i = 0; i < 16; i++) if ((i + (i >> 2)) % 2) c.fillRect((i % 4) * w / 4, (i >> 2) * h / 4, w / 4, h / 4); c.fillStyle = 'rgba(255,255,255,.94)'; c.beginPath(); c.arc(w / 2, h * .49, w * .36, 0, 7); c.fill(); }
  function emblemTex(art, f, grund, streif, muster) {
    return leinwand(256, 256, (c, w, h) => {
      const e = document.createElement('canvas'); e.width = e.height = 256; emblem(e.getContext('2d'), art, 128, 126, 2.1, f);
      if (muster) segelbild(c, w, h, muster, streif); else { c.fillStyle = grund; c.fillRect(0, 0, w, h); }
      c.drawImage(e, 0, 0); c.strokeStyle = 'rgba(90,50,30,.28)'; c.lineWidth = 2; c.setLineDash([7, 6]); for (const y of [12, 244]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    });
  }
  function tuch(b, h, bauch, oben) { const G = new T.PlaneGeometry(b, h, 8, 6), p = G.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / b * 2, v = p.getY(i) / h + .5; p.setXYZ(i, p.getX(i) * (1 - (1 - oben) * v), p.getY(i) - h / 2 - (1 - v) * (1 - u * u) * -.18, Math.sin(Math.PI * Math.min(1, v * .9 + .08)) * bauch * (1 - u * u * .55)); } G.computeVertexNormals(); return G; }

  /* Rumpf aus Querschnitten: Breite, Hoehe und Kiel laufen vom Heck (-4.4) zum Bug (+4.8). */
  function rumpf(b, team) {
    const N = 14, sch = [], st = s => { const z = -4.4 + 9.2 * s, w = 1.75 * Math.pow(Math.sin(Math.PI * Math.min(1, .3 + s * .7)), .62) * (s > .97 ? .12 : 1), h = 1.45 + 1.0 * Math.pow(Math.max(0, .42 - s) / .42, 1.6) + .85 * Math.pow(Math.max(0, s - .55) / .45, 2);
      return { z, p: [[.04, -1.0 + s * s * .5], [w * .72, -.55], [w * .95, .12], [w * 1.0, .62], [w * 1.04, h * .62 + .12], [w * 1.03, h - .16], [w * 1.1, h - .16], [w * 1.1, h], [w * .9, h], [w * .88, h - .45]] }; };
    for (let i = 0; i <= N; i++) sch.push(st(i / N));
    const f = [H4, H3, H1, team.f, H2, SAHNE, SAHNE, SAHNE, H3];
    for (let i = 0; i < N; i++) { const A = sch[i], B = sch[i + 1], za = z => z + 0;
      for (let k = 0; k < f.length; k++) { const a = A.p[k], c = A.p[k + 1], d = B.p[k + 1], e = B.p[k], col = f[k] === H1 && i % 3 === 0 ? H2 : f[k] === H2 && i % 4 === 1 ? H1 : f[k];
        b.viereck(col, [a[0], a[1], za(A.z)], [e[0], e[1], B.z], [d[0], d[1], B.z], [c[0], c[1], A.z]); b.viereck(col, [-a[0], a[1], A.z], [-c[0], c[1], A.z], [-d[0], d[1], B.z], [-e[0], e[1], B.z]); }
      const a = A.p[9], e = B.p[9]; for (let q = 0; q < 6; q++) { const u = q / 3 - 1, v = u + 1 / 3; b.viereck((q + (i >> 2)) % 2 ? DECK : '#d49d62', [a[0] * u, a[1], A.z], [e[0] * u, e[1], B.z], [e[0] * v, e[1], B.z], [a[0] * v, a[1], A.z]); } }
    const E = sch[0].p; for (let k = 0; k < 8; k++) b.viereck(k === 3 ? team.f : k < 3 ? H3 : H1, [E[k][0], E[k][1], -4.4], [E[k + 1][0], E[k + 1][1], -4.4], [-E[k + 1][0], E[k + 1][1], -4.4], [-E[k][0], E[k][1], -4.4]);
  }
  function kapitaen(b, team, x, y, z) { /* kleine Baerenfigur mit Dreispitz und Augenklappe */
    b.in(x, y, z, 0, 1); b.rohr(EISEN, .2, .24, .3, 0, .15, 0).kugel(team.f, .36, 0, .5, 0, 1, 1.05, .9).kiste(GOLD, .1, .1, .06, 0, .45, .33);
    b.kugel('#b9794a', .4, 0, 1.08, 0, 1.05, .95, 1).kugel('#e9c096', .19, 0, 1.0, .33, 1.1, .8, .8).kugel('#2a1c18', .07, 0, 1.07, .5).kugel('#b9794a', .14, .31, 1.36, 0).kugel('#b9794a', .14, -.31, 1.36, 0);
    b.kugel('#1d1613', .06, .16, 1.17, .36).kiste('#1d1613', .17, .16, .05, -.16, 1.17, .36).kugel('#b9794a', .13, .42, .62, .1).kugel('#b9794a', .13, -.42, .62, .1);
    b.teil(new T.CylinderGeometry(.3, .56, .22, 3), '#2b2f3d', 0, 1.46, 0, 0, Math.PI, 0).rohr(GOLD, .57, .57, .05, 0, 1.36, 0, 0, Math.PI, 0, 3).kugel(SAHNE, .09, 0, 1.52, .24).raus();
  }
  const mastZ = [1.35, -1.35];
  function schiff(p) {
    const team = FARBEN[p.farbe], tuchF = uiFarbe(p), G = new T.Group(), b = Bau(); rumpf(b, team);
    b.kiste(H2, 2.3, 1.15, 1.7, 0, 2.0, -3.35).kiste(team.f, 2.5, .16, 1.95, 0, 2.62, -3.35).kiste(DECK, 2.3, .06, 1.75, 0, 2.72, -3.35);
    for (const x of [-.72, 0, .72]) b.kiste(SAHNE, .5, .56, .06, x, 2.05, -4.22).kiste('#ffe27a', .36, .42, .08, x, 2.05, -4.23).kiste(SAHNE, .05, .42, .1, x, 2.05, -4.24);
    b.kiste(H4, .55, .8, .06, .0, 1.85, -2.48).kugel(GOLD, .06, .17, 1.85, -2.43).kiste('#ffe27a', .34, .34, .06, .76, 2.05, -2.48).kiste('#ffe27a', .34, .34, .06, -.76, 2.05, -2.48);
    for (const x of [-1.15, 1.15]) { b.kiste(SAHNE, .1, .1, 1.8, x, 3.1, -3.35); for (let k = 0; k < 4; k++) b.rohr(SAHNE, .05, .07, .42, x, 2.9, -4.15 + k * .53, 0, 0, 0, 5); }
    b.kiste(SAHNE, 2.3, .1, .1, 0, 3.1, -4.2); for (const x of [-.95, .95]) b.rohr(EISEN, .03, .03, .5, x, 3.3, -4.25).kugel('#ffe27a', .2, x, 3.62, -4.25).teil(new T.ConeGeometry(.24, .2, 6), team.d, x, 3.84, -4.25);
    b.teil(new T.TorusGeometry(.3, .05, 5, 10), H4, 0, 3.2, -2.75).rohr(H4, .05, .07, .5, 0, 2.95, -2.8); for (let k = 0; k < 4; k++) b.kiste(H3, .05, .82, .05, 0, 3.2, -2.75, 0, 0, k * Math.PI / 4);
    kapitaen(b, team, 0, 2.74, -3.4);
    for (const [k, z] of mastZ.entries()) { const h = k ? 7.6 : 6.6; b.rohr(H4, .11, .19, h, 0, 1 + h / 2, z).rohr(GOLD, .2, .2, .12, 0, 1.4, z).rohr(H3, .07, .07, 4.3, 0, h - .5, z + .12, 0, 0, Math.PI / 2).rohr(H3, .06, .06, 3.9, 0, 3.05, z + .12, 0, 0, Math.PI / 2);
      for (const x of [-2.1, 2.1]) b.kugel(GOLD, .1, x, h - .5, z + .12); for (const x of [-1, 1]) for (const q of [-.55, 0, .55]) { const a = new T.Vector3(x * 1.6, 1.4, z + q), c = new T.Vector3(x * .1, h - .7, z), d = c.clone().sub(a), l = d.length(); b.teil(new T.BoxGeometry(.035, l, .035), H4, (a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2, Math.asin(d.z / l), 0, Math.asin(-d.x / l)); } }
    b.rohr(H2, .48, .34, .5, 0, 7.4, mastZ[1], 0, 0, 0, 8).rohr(SAHNE, .52, .52, .1, 0, 7.65, mastZ[1]);
    b.rohr(H4, .06, .13, 3, 0, 2.95, 5.5, 1.15, 0, 0).kugel(GOLD, .26, 0, 2.05, 4.95, .9, 1.1, 1.1).teil(new T.ConeGeometry(.17, .5, 6), GOLD, 0, 1.95, 5.3, 1.5);
    b.kugel('#2a1c18', .05, .16, 2.15, 5.1).kugel('#2a1c18', .05, -.16, 2.15, 5.1);
    for (const x of [-1, 1]) for (let k = 0; k < 4; k++) { const z = -2.4 + k * 1.6, w = 1.62; b.kiste(H4, .16, .5, .56, x * w, .98, z).kiste(team.d, .08, .1, .6, x * (w + .16), 1.34, z, 0, 0, x * -.5).rohr(EISEN, .15, .19, .75, x * (w + .3), .98, z, 0, 0, Math.PI / 2).rohr('#565f70', .2, .2, .12, x * (w + .62), .98, z, 0, 0, Math.PI / 2); }
    for (const p of [[.8, 3, 0], [.95, 2.45, 0], [-.9, .2, 0], [-1, -.35, 0]]) b.rohr(H2, .24, .24, .55, p[0], 1.42, p[1]).rohr(EISEN, .26, .26, .07, p[0], 1.52, p[1]).rohr(EISEN, .26, .26, .07, p[0], 1.3, p[1]);
    b.kiste(H3, .8, .12, .8, .05, 1.1, 0).kiste('#f6d28b', .5, .4, .5, .95, 1.3, -.3).rohr(EISEN, .1, .1, .9, 1.5, 1.2, 3.35, .3, 0, .4).teil(new T.TorusGeometry(.26, .06, 5, 8), EISEN, 1.62, .75, 3.35, 0, 1.57, 0);
    b.in(1.05, 3.15, -3.9, 0, .8).kugel('#2fc069', .2, 0, .22, 0, .9, 1.2, .9).kugel('#e8433f', .15, 0, .5, .04).teil(new T.ConeGeometry(.06, .16, 5), GOLD, 0, .48, .22, 1.7).kiste('#2f7fe0', .06, .3, .16, .18, .2, -.03).kiste('#2f7fe0', .06, .3, .16, -.18, .2, -.03).raus();
    const R0 = b.netz(); G.add(R0);
    const segel = [], mat = new T.MeshLambertMaterial({ map: emblemTex(p.wappen, tuchF.d, '', tuchF.f, p.muster), side: T.DoubleSide });
    for (const [k, z] of mastZ.entries()) { const h = k ? 7.6 : 6.6, m = new T.Mesh(tuch(4.1, h - 3.7, 1.0, .9), mat); m.position.set(0, h - .55, z + .2); m.castShadow = true; m.userData.h = 1; G.add(m); segel.push(m); }
    const kl = new T.BufferGeometry(); kl.setAttribute('position', new T.Float32BufferAttribute([0, 6.2, 1.7, 0, 3.4, 6.4, .5, 3.2, 2.6], 3)); kl.computeVertexNormals(); const kv = new T.Mesh(kl, new T.MeshLambertMaterial({ color: tuchF.f, side: T.DoubleSide })); G.add(kv); segel.push(kv); kv.userData.kluever = 1;
    const fg = new T.PlaneGeometry(1.7, 1.05, 6, 1); fg.translate(.85, 0, 0); const fahne = new T.Mesh(fg, new T.MeshLambertMaterial({ map: emblemTex(p.wappen, '#ffffff', tuchF.d), side: T.DoubleSide })); fahne.position.set(0, 8.15, mastZ[1]); fahne.rotation.y = Math.PI / 2; G.add(fahne);
    const ladung = new T.Group(); for (let k = 0; k < 3; k++) { const t = truhe(true); t.scale.setScalar(.52); t.position.set([-.5, .45, 0][k], [1.12, 1.12, 1.62][k], [2.75, 2.75, 2.75][k]); ladung.add(t); } G.add(ladung);
    G.userData = { segel, fahne, ladung, rumpf: R0 }; return G;
  }
  let TR = {};
  function truhe(offen) {
    if (!TR[offen]) { const b = Bau(); b.kiste(H1, 1.6, .8, 1.05, 0, .4, 0); for (const x of [-.72, 0, .72]) b.kiste(GOLD, .14, .84, 1.1, x, .4, 0); b.kiste(GOLD, 1.64, .1, 1.09, 0, .8, 0);
      const d = new T.CylinderGeometry(.53, .53, 1.6, 10, 1, false, 0, Math.PI); if (offen) { for (let i = 0; i < 16; i++) b.rohr(i % 5 ? GOLD : '#ffe27a', .17, .17, .07, Math.sin(i * 2.4) * .55, .86 + (i % 4) * .06, Math.cos(i * 1.7) * .32, i, i * 2, 0, 7); b.teil(new T.OctahedronGeometry(.17), '#ff4b6e', .35, 1.08, .15).teil(new T.OctahedronGeometry(.15), '#3fd3ff', -.3, 1.06, .1); b.teil(d, H2, 0, .98, -.5, -1.9, 0, Math.PI / 2); }
      else { b.teil(d, H2, 0, .8, 0, 0, 0, Math.PI / 2); for (const x of [-.72, 0, .72]) b.teil(new T.CylinderGeometry(.57, .57, .14, 10, 1, false, 0, Math.PI), GOLD, x, .8, 0, 0, 0, Math.PI / 2); b.kiste(GOLD, .34, .38, .1, 0, .72, .55).kiste(H4, .08, .14, .1, 0, .7, .58); } TR[offen] = b.netz(); }
    return TR[offen].clone();
  }
  function treibgut() { const G = new T.Group(), b = Bau(); for (let i = 0; i < 5; i++) b.rohr(i % 2 ? H2 : '#d79a5f', .22, .22, 2.6 - (i % 2) * .3, -1 + i * .5, .05, 0, Math.PI / 2, 0, 0, 7); b.kiste(SAHNE, 2.3, .08, .14, 0, .28, .75).kiste(SAHNE, 2.3, .08, .14, 0, .28, -.75); G.add(b.netz()); const t = truhe(true); t.position.y = .28; t.scale.setScalar(1.1); G.add(t); return G; }

  function palme(b, x, y, z, h, dir, rnd) { b.in(x, y, z, dir); let px = 0, py = 0; const n = 7; for (let i = 0; i < n; i++) { const a = i / n * .5, l = h / n; b.rohr(i % 2 ? '#a8713f' : '#c08a52', .2 - i * .012, .27 - i * .012, l * 1.08, px + Math.sin(a) * l / 2, py + Math.cos(a) * l / 2, 0, 0, 0, -a, 6); px += Math.sin(a) * l; py += Math.cos(a) * l; }
    for (let i = 0; i < 8; i++) { const w = i / 8 * 6.283 + rnd() * .3, f = i % 2 ? '#3fae4b' : '#64c94f', L = 2.5 + rnd() * .6; b.in(px, py, 0, w); let q = [0, .05], dq; for (let k = 0; k < 4; k++) { const br = [.18, .62, .55, .3, 0], y2 = [.05, .55, .5, -.1, -1.0]; const z1 = L * k / 4, z2 = L * (k + 1) / 4; for (const s of [-1, 1]) { b.viereck(f, [0, y2[k], z1], [0, y2[k + 1], z2], [s * br[k + 1], y2[k + 1] - .22, z2], [s * br[k], y2[k] - .22, z1]); b.viereck('#2c8b45', [0, y2[k], z1], [s * br[k], y2[k] - .22, z1], [s * br[k + 1], y2[k + 1] - .22, z2], [0, y2[k + 1], z2]); } } b.raus(); }
    for (let i = 0; i < 3; i++) b.kugel('#6f4226', .2, px + Math.sin(i * 2.1) * .28, py - .18, Math.cos(i * 2.1) * .28); b.raus(); }
  /* Gelaende: Ringe mit Rauschen; Farbe nach Hoehe. profil(u) liefert die Hoehe von aussen (0) nach innen (1). */
  function boden(b, r, profil, far, saat) { const S = 26, K = 9, rnd = zufall(saat), ph = [rnd() * 6, rnd() * 6, rnd() * 6], P = []; for (let k = 0; k <= K; k++) { P[k] = []; for (let i = 0; i < S; i++) { const a = i / S * 6.283, u = k / K, n = 1 + .07 * Math.sin(a * 3 + ph[0]) + .05 * Math.sin(a * 5 + ph[1]), rad = r * 1.12 * (1 - u) * n, y = profil(u, a) + (u > .2 && u < .98 ? (rnd() - .5) * r * .035 : 0); P[k].push([Math.sin(a) * rad, y, Math.cos(a) * rad]); } }
    for (let k = 0; k < K; k++) for (let i = 0; i < S; i++) { const j = (i + 1) % S, a = P[k][i], c = P[k][j], d = P[k + 1][j], e = P[k + 1][i], y = (a[1] + d[1]) / 2; b.dreieck(far(y, (k + .3) / K, rnd()), a, c, d).dreieck(far(y, (k + .6) / K, rnd()), a, d, e); }
    return (x, z) => profil(Math.max(0, 1 - Math.hypot(x, z) / r / 1.12), Math.atan2(x, z)); }
  const SAND = ['#ffe2a0', '#f9d68c', '#ffebb8'], GRAS = ['#7fd052', '#6ac24c', '#92da5e'], FELS = ['#9c8f8a', '#8a7d7b', '#ada19a'], w3 = (l, r) => l[r * 3 | 0];
  const buckel = (h, st) => u => -1.2 + 1.9 * Math.min(1, u / .17) + (u > .24 ? h * Math.pow(Math.min(1, (u - .24) / st), .8) : 0);
  const gruen = (y, u, r) => u < .27 ? w3(SAND, r) : w3(GRAS, r);
  const stein = (b, x, y, z, s, r) => b.teil(new T.DodecahedronGeometry(s), w3(FELS, r()), x, y, z, r() * 3, r() * 3, 0, 1, .8, 1);
  function busch(b, x, y, z, s, r) { const f = w3(['#4bb04a', '#3c9c45', '#5fc152'], r()); b.kugel(f, s, x, y + s * .5, z).kugel(f, s * .7, x + s * .7, y + s * .35, z + .2).kugel(f, s * .65, x - s * .5, y + s * .3, z + s * .5); for (let i = 0; i < 3; i++) b.kugel(i % 2 ? '#ff7ea8' : '#fff3a0', .13, x + Math.sin(i * 2 + r()) * s * .8, y + s * .95, z + Math.cos(i * 2) * s * .8, 1, 1, 1, 0); }
  function huette(b, x, y, z, ry, f) { b.in(x, y, z, ry, 1); for (const a of [-1, 1]) for (const c of [-1, 1]) b.rohr(H3, .12, .12, 1.4, a * 1.2, .1, c); b.kiste('#f0cf92', 2.7, 1.7, 2.2, 0, 1.45, 0).kiste(H3, 2.9, .18, 2.9, 0, .62, .3).kiste(H4, .7, 1.15, .1, 0, 1.25, 1.12).kiste('#7fdcf5', .5, .5, .1, .9, 1.55, 1.12).kiste('#7fdcf5', .5, .5, .1, -.9, 1.55, 1.12); b.teil(new T.ConeGeometry(2.5, 1.7, 4), f, 0, 3.05, 0, 0, Math.PI / 4, 0).teil(new T.ConeGeometry(2.1, 1.3, 4), '#ffe09a', 0, 3.55, 0, 0, Math.PI / 4, 0); b.raus(); }
  function insel(o, nr) {
    const b = Bau(), r = o.r, rnd = zufall(nr * 991 + 17); let hoch; const ring = (n, a, fn) => { for (let i = 0; i < n; i++) { const w = i / n * 6.283 + rnd() * .5 + a, d = r * (.55 + rnd() * .25); fn(Math.sin(w) * d, Math.cos(w) * d, w); } };
    if (o.art === 'vulkan') {
      const pr = u => u < .3 ? buckel(1.6, .3)(u) : u < .82 ? 1.6 + 13 * Math.pow((u - .3) / .52, 1.5) : 14.6 - (u - .82) * 16; hoch = boden(b, r, pr, (y, u, q) => u < .2 ? w3(SAND, q) : u < .42 ? w3(GRAS, q) : u < .72 ? w3(['#8a5f56', '#7a524c', '#9a6d60'], q) : u < .84 ? w3(['#5d4244', '#6b4a49', '#523a3e'], q) : w3(['#ff8b2b', '#ffb431', '#ff6427'], q), 5);
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + .5; for (let k = 0; k < 4; k++) { const d = 4.6 + k * 1.3; b.kugel(k % 2 ? '#ff8b2b' : '#ffb431', .75 - k * .13, Math.sin(a + k * .06) * d, hoch(Math.sin(a) * d, Math.cos(a) * d) + .1, Math.cos(a + k * .06) * d, 1, .5, 1); } }
      ring(9, 0, (x, z, w) => { const X = x * 1.12, Z = z * 1.12; if (rnd() < .6) palme(b, X, hoch(X, Z) - .2, Z, 4 + rnd() * 2, w - 1.57, rnd); else busch(b, X, hoch(X, Z), Z, 1, rnd); }); ring(8, 1, (x, z) => stein(b, x * 1.35, .3, z * 1.35, .8 + rnd() * .5, rnd));
    } else if (o.art === 'dorf') {
      hoch = boden(b, r, buckel(1.5, .5), gruen, 8); huette(b, 0, 2, 0, .5, '#e8685a'); huette(b, 4, 1.5, 3, 1.2, '#f59d3d'); huette(b, -4, 1.5, 2.6, -.6, '#4fa7d8');
      ring(7, .3, (x, z, w) => palme(b, x * 1.1, hoch(x * 1.1, z * 1.1) - .2, z * 1.1, 3.6 + rnd() * 2, w - 1.57, rnd)); ring(6, 0, (x, z) => busch(b, x * .9, hoch(x * .9, z * .9) - .1, z * .9, .7, rnd));
      b.in(.8, 1.9, 5.2); for (let i = 0; i < 6; i++) b.kugel('#8a7d7b', .22, Math.sin(i) * .6, .1, Math.cos(i) * .6, 1, 1, 1, 0); b.teil(new T.ConeGeometry(.35, .9, 5), '#ff8b2b', 0, .5, 0).teil(new T.ConeGeometry(.2, .6, 5), '#ffe27a', 0, .45, .1).raus();
      for (let i = 0; i < 7; i++) b.kiste(i % 2 ? H2 : '#d79a5f', 1.6, .16, .85, 0, .75, r * .92 + i * .9); for (const i of [0, 3, 6]) for (const x of [-.8, .8]) b.rohr(H4, .13, .13, 2.2, x, .3, r * .92 + i * .9);
    } else if (o.art === 'leuchtturm') {
      hoch = boden(b, r, buckel(2.6, .45), (y, u, q) => u < .22 ? w3(SAND, q) : u < .42 ? w3(FELS, q) : w3(GRAS, q), 21); for (let i = 0; i < 5; i++) b.rohr(i % 2 ? '#fff7ea' : '#e8433f', 1.75 - i * .19, 1.94 - i * .19, 2, 0, 3.8 + i * 2, 0, 0, 0, 0, 12);
      b.rohr(EISEN, 1.6, 1.6, .22, 0, 12.9, 0, 0, 0, 0, 12).rohr('#ffe98a', .75, .75, 1.3, 0, 13.65, 0, 0, 0, 0, 8).teil(new T.ConeGeometry(1.2, 1.1, 10), '#e8433f', 0, 14.85, 0).kugel(GOLD, .2, 0, 15.5, 0); for (let i = 0; i < 8; i++) b.rohr(EISEN, .05, .05, .7, Math.sin(i * .785) * 1.5, 13.3, Math.cos(i * .785) * 1.5); b.kiste(H4, .8, 1.3, .2, 0, 3.6, 1.93); for (const y of [6.5, 9.6]) b.kiste('#7fdcf5', .5, .7, .2, 0, y, 1.62 - (y - 6.5) * .08);
      huette(b, 3.6, 2.5, 1.6, .9, '#4fa7d8'); ring(5, 1, (x, z) => busch(b, x * .8, hoch(x * .8, z * .8) - .1, z * .8, .8, rnd)); ring(9, 0, (x, z) => stein(b, x * 1.35, .4, z * 1.35, 1 + rnd() * .5, rnd)); palme(b, -4.5, 2.4, 1.5, 4, 2, rnd);
    } else if (o.art === 'schaedel') {
      hoch = boden(b, r, buckel(1, .4), (y, u, q) => u < .3 ? w3(SAND, q) : w3(['#b7ada2', '#a89d95', '#c6bcb0'], q), 33); b.in(0, 0, 0, .55, 1.05); const K = '#ece2cf', K2 = '#d9ccb6'; b.kugel(K, 4.1, 0, 6.3, -.5, 1.05, .95, 1, 2).kiste(K2, 4.2, 2, 3.4, 0, 2.7, 1.1).kugel(K, 1.2, 2.6, 4.7, 2.2).kugel(K, 1.2, -2.6, 4.7, 2.2); for (const x of [-1.5, 1.5]) b.kugel('#2c2733', 1.15, x, 6.3, 2.95, 1, 1.05, .6).kugel('#58e0b0', .3, x, 6.2, 3.6); b.teil(new T.ConeGeometry(.55, 1, 3), '#2c2733', 0, 4.75, 3.4, -.1); for (let i = -2; i <= 2; i++) b.kiste('#fffaf0', .68, 1.15, .5, i * .8, 2.9, 2.85); b.kiste('#2c2733', 3.9, .5, .3, 0, 2.0, 2.85).raus();
      ring(7, 0, (x, z) => stein(b, x * 1.3, .4, z * 1.3, 1, rnd)); for (let i = 0; i < 3; i++) palme(b, [-5, 5.4, 4][i], .8, [-3.5, -2, -5][i], 4.5, i * 2, rnd); const t = [2.6, .9, 6]; b.kiste('#e8433f', 2, .08, .45, t[0], .95, t[2], 0, .8).kiste('#e8433f', 2, .08, .45, t[0], .96, t[2], 0, -.8);
    } else if (o.art === 'palmen') {
      hoch = boden(b, r, buckel(1.9, .6), gruen, 40); ring(9, 0, (x, z, w) => palme(b, x * .95, hoch(x * .95, z * .95) - .2, z * .95, 3.8 + rnd() * 2.6, w - 1.57, rnd)); ring(7, .6, (x, z) => busch(b, x * .7, hoch(x * .7, z * .7) - .1, z * .7, .8, rnd)); b.kugel('#3cc7e8', 2, .3, 2.3, .4, 1, .2, .8); for (let i = 0; i < 9; i++) stein(b, .3 + Math.sin(i * .7) * 2.1, 2.6, .4 + Math.cos(i * .7) * 1.7, .4, rnd);
      b.in(-1.5, 2.3, 4.6, .3); b.rohr(H4, .08, .08, 1.6, -1, .8, 0).rohr(H4, .08, .08, 1.6, 1, .8, 0); for (let i = 0; i < 6; i++) { const u = i / 5 * 2 - 1; b.kiste(i % 2 ? '#ff7ea8' : '#fff7ea', .38, .07, .8, u * .88, .75 + u * u * .7, 0); } b.raus();
    } else if (o.art === 'sand') {
      hoch = boden(b, r, u => -1.2 + 1.9 * Math.min(1, u / .3) + u * .4, (y, u, q) => w3(SAND, q), nr * 7 + 3); palme(b, 0, .9, 0, 4.6, nr, rnd); if (nr % 2) palme(b, -.8, .8, .8, 3.4, nr + 2.4, rnd); busch(b, 1.3, .8, -1, .6, rnd); b.kugel('#ff6a4d', .42, -1.6, .95, -1.4, 1.2, .7, 1); for (const s of [-1, 1]) b.kugel('#ff6a4d', .18, -1.6 + s * .6, 1, -1).kugel('#1d1613', .06, -1.6 + s * .16, 1.3, -1.15).kugel('#ff8b70', .14, -1.6 + s * .7, .9, -1.6); for (let i = 0; i < 4; i++) stein(b, Math.sin(i * 1.7) * r * .95, .1, Math.cos(i * 1.7) * r * .95, .7, rnd);
    } else { /* Heimathafen: Steg zeigt zur Mitte */
      const t = o.f; hoch = boden(b, r, buckel(.9, .4), gruen, 60 + nr); b.in(0, 0, 0, o.dreh); huette(b, -1.6, 1.4, -.4, .3, t.f); for (let i = 0; i < 9; i++) b.kiste(i % 2 ? H2 : '#d79a5f', 2, .16, .85, 0, .85, 4.2 + i * .9); for (let i = 0; i < 9; i += 2) for (const x of [-1, 1]) b.rohr(H4, .14, .14, 2.6, x, .3, 4.2 + i * .9).kugel(SAHNE, .17, x, 1.65, 4.2 + i * .9);
      b.rohr(SAHNE, .1, .14, 7, 2.4, 4.4, 1.2).kugel(GOLD, .22, 2.4, 8, 1.2).kiste(t.f, 2.4, 1.5, .08, 3.6, 7, 1.2).kiste(t.d, 2.4, .4, .1, 3.6, 7, 1.2); for (const p of [[1.3, 2.6], [2, 2.9], [1.7, 2.2]]) b.rohr(H2, .35, .35, .8, p[0], 1.6, p[1]).rohr(EISEN, .38, .38, .1, p[0], 1.75, p[1]); b.raus(); palme(b, -3.4, 1, 2, 3.8, 1, rnd); palme(b, 3.2, 1, -2.6, 4.6, 4, rnd); busch(b, .6, 1.3, -3, .8, rnd);
    }
    const m = b.netz(); m.position.set(o.x, 0, o.z); return m;
  }
  function wolke(s) { const b = Bau(), r = zufall(s); for (let i = 0; i < 6; i++) b.kugel(i % 2 ? '#ffffff' : '#f4fbff', 3 + r() * 3, (i - 2.5) * 3.6, r() * 2.2 - Math.abs(i - 2.5), r() * 3, 1, .8, 1); return b.netz(new T.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#5a7f93' })); }
  function moewe() { const G = new T.Group(), b = Bau(); b.kugel('#ffffff', .3, 0, 0, 0, .8, .7, 1.6).teil(new T.ConeGeometry(.08, .3, 5), '#ffab2e', 0, 0, .6, 1.57); G.add(b.netz()); G.userData.f = []; for (const s of [-1, 1]) { const f = Bau(); f.viereck('#ffffff', [0, 0, -.25], [0, 0, .25], [s * 1.1, 0, .1], [s * 1.1, 0, -.2]).viereck('#4a5264', [s * 1.1, 0, -.2], [s * 1.1, 0, .1], [s * 1.6, 0, -.2], [s * 1.6, 0, -.25]); const m = f.netz(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); m.castShadow = false; G.add(m); G.userData.f.push([m, s]); } return G; }
  function delfin() { const b = Bau(); b.kugel('#5b8fc4', .7, 0, 0, 0, .75, .8, 2, 2).kugel('#dcefff', .55, 0, -.17, .1, .75, .8, 2.1).teil(new T.ConeGeometry(.2, .8, 6), '#5b8fc4', 0, -.05, 1.6, 1.57).teil(new T.ConeGeometry(.3, .8, 4), '#4777ab', 0, .7, -.2, -.5).kiste('#4777ab', 1.4, .08, .4, 0, .05, -1.6).kugel('#1d1613', .07, .36, .12, .95).kugel('#1d1613', .07, -.36, .12, .95); return b.netz(); }
  g.Modelle = { FARBEN, WAPPEN, MUSTER, TEAMF, uiFarbe, segelbild, schiff, insel, treibgut, wolke, moewe, delfin, emblem, leinwand, farbe, zufall };
})(this);
