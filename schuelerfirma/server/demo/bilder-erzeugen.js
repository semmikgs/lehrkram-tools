// Erzeugt die Demo-Produktfotos einmalig (Emoji auf Farbverlauf) als JPEG-Daten
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const mock = fs.readFileSync('/home/claude/lehrkram-tools/schuelerfirma/server/demo/demo-mock.js', 'utf8');
  const P = [...mock.matchAll(/\['([^']+)', \d+, '([^']+)', \['(#[0-9a-f]+)', '(#[0-9a-f]+)'\]/g)].map((m) => [m[2], m[3], m[4]]);
  const b = await chromium.launch(); const page = await b.newPage();
  await page.setContent('<html><body></body></html>');
  const bilder = await page.evaluate(async (P) => {
    const o = {};
    for (const [z, a, e] of P) {
      const c = document.createElement('canvas'); c.width = c.height = 300; const g = c.getContext('2d');
      const v = g.createLinearGradient(0, 0, 0, 300); v.addColorStop(0, a); v.addColorStop(1, e); g.fillStyle = v; g.fillRect(0, 0, 300, 300);
      g.font = '170px "Noto Color Emoji","Apple Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(z, 150, 128);
      o[z + a] = c.toDataURL('image/jpeg', 0.8);
    }
    return o;
  }, P);
  fs.writeFileSync('/home/claude/lehrkram-tools/schuelerfirma/server/demo/demo-bilder.js',
    '// Fertige Demo-Produktfotos (einmalig erzeugt mit bilder-erzeugen.js), damit sie auf jedem Gerät gleich aussehen\nwindow.SF_DEMO_BILDER = ' + JSON.stringify(bilder) + ';\n');
  console.log(Object.keys(bilder).join(' '), JSON.stringify(bilder).length);
  await b.close();
})();
