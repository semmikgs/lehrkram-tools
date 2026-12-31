/* Laggy Legs: QR-Code zeichnen und mit der Kamera lesen. Die Bibliotheken in vendor/ werden erst bei Bedarf geladen, Kamerabilder verlassen das Gerät nicht. */
window.Gast = (() => {
  const CODE = /(?:^|#G-)([A-HJ-NP-Z2-9]{8})$/, geladen = {};
  const lade = datei => geladen[datei] ||= new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'vendor/' + datei; s.onload = ok; s.onerror = () => { delete geladen[datei]; s.remove(); nein(Error('Bibliothek')); }; document.head.append(s); });
  /* Code aus Link oder Eingabe lesen, sonst null */
  const lies = t => { const m = CODE.exec(String(t).toUpperCase().replace(/\s+/g, '')); return m ? m[1] : null; };
  async function bild(text) {
    await lade('qrcode.js'); const q = window.qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR-Code" shape-rendering="crispEdges"><path d="M-3-3H${n + 3}V${n + 3}H-3z" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }
  let lauf = 0, strom = null;
  function aus() { lauf++; if (strom) strom.getTracks().forEach(t => t.stop()); strom = null; }
  /* Liest, bis fund(text) wahr liefert oder aus() gerufen wird. Wirft bei gesperrter oder fehlender Kamera */
  async function kamera(video, fund) {
    aus(); const nr = lauf; if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Error('keine');
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
    if (nr !== lauf) { s.getTracks().forEach(t => t.stop()); return; }
    strom = s; video.srcObject = s; await lade('jsQR.js'); if (nr !== lauf) return; await video.play().catch(() => { /* das Gerät startet selbst (autoplay) */ });
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    const schau = () => {
      if (nr !== lauf) return;
      if (video.readyState >= 2 && video.videoWidth) {
        const f = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight)); c.width = Math.round(video.videoWidth * f); c.height = Math.round(video.videoHeight * f); x.drawImage(video, 0, 0, c.width, c.height);
        const r = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' }); if (r && r.data && fund(r.data)) return aus();
      }
      setTimeout(schau, 130);
    };
    schau();
  }
  return { lies, bild, kamera, aus };
})();
