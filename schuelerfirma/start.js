/* Startseite der Schülerfirma: Verkaufen (Code) oder Verwaltung (Lehrkraft-Konto). */
(function () {
  const $ = (id) => document.getElementById(id);
  const L = window.Lehrkram;
  const TOOL = 'schuelerfirma';
  // QR-Code vom Codestreifen (…/?code=XXXX): direkt zur Kasse
  const code = new URLSearchParams(location.search).get('code');
  if (code) { location.replace('kasse/?code=' + encodeURIComponent(code)); return; }

  try { L.layout.anwenden(TOOL); } catch (e) { /* ohne Layout */ }
  try { L.kopf($('kopf'), { tool: TOOL, titel: 'Schülerfirma', welt: 'schule' }); } catch (e) { /* ohne Kopf */ }
  // Name der Firma, falls dieses Gerät schon als Kasse lief
  try { const d = JSON.parse(localStorage.getItem('sf.daten')); if (d && d.firma && d.firma.name) $('titel').textContent = d.firma.name; } catch (e) { /* egal */ }

  function werZeigen() {
    const l = L.lehrkraft.get();
    const z = L.zugang(TOOL).get();
    $('wer').textContent = l ? 'Angemeldet als Lehrkraft: ' + (l.email || '') : (z ? 'Dieses Gerät ist als Kasse angemeldet.' : '');
  }
  $('wegVerwaltung').onclick = (e) => {
    if (L.angemeldet()) return;                 // weiter zur Verwaltung
    e.preventDefault();
    $('login').hidden = false; $('lMail').focus();
  };
  $('login').onsubmit = async (e) => {
    e.preventDefault(); $('lFehler').textContent = '';
    try { await L.anmelden($('lMail').value, $('lPw').value); location.href = 'verwaltung/'; }
    catch (x) { $('lFehler').textContent = x instanceof TypeError ? 'Keine Verbindung.' : x.message; }
  };
  werZeigen();
})();
