/* Schülerfirma – Assistent: führt Schritt für Schritt durch einen Vorgang (eine Frage pro Bildschirm).
 * SfAssistent.starten({ titel, schritte: [{ titel, hinweis, wenn(d), zeigen(box, d), pruefen(d) → Fehlertext|null }],
 *                       daten, speichern(d) → Promise<Text für die Erfolgsmeldung> })
 * Schritte mit wenn(d) === false werden übersprungen. */
(function () {
  'use strict';
  let dlg;
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  function bauen() {
    dlg = el('dialog', 'dialog assistent'); dlg.setAttribute('aria-labelledby', 'asTitel');
    dlg.innerHTML = '<div class="as-kopf"><span id="asVorgang" class="leise"></span><span id="asSchritt" class="leise"></span></div>'
      + '<div class="as-balken"><div id="asFortschritt"></div></div>'
      + '<h2 id="asTitel"></h2><p id="asHinweis" class="leise"></p><div id="asInhalt" class="as-inhalt"></div><p id="asFehler" class="fehler" role="alert"></p>'
      + '<div class="dialog-knoepfe"><button type="button" class="knopf grau" id="asAbbrechen">Abbrechen</button><span class="platz"></span>'
      + '<button type="button" class="knopf" id="asZurueck">Zurück</button><button type="button" class="knopf haupt gross" id="asWeiter">Weiter</button></div>';
    document.body.append(dlg);
  }
  function starten(cfg) {
    if (!dlg) bauen();
    const d = cfg.daten || {};
    const $ = (id) => dlg.querySelector('#' + id);
    let i = 0;
    const aktiv = () => cfg.schritte.filter((s) => !s.wenn || s.wenn(d));
    function zeigen() {
      const liste = aktiv(); const s = liste[i];
      $('asVorgang').textContent = cfg.titel;
      $('asSchritt').textContent = 'Schritt ' + (i + 1) + ' von ' + liste.length;
      $('asFortschritt').style.width = ((i + 1) / liste.length * 100) + '%';
      $('asTitel').textContent = s.titel;
      $('asHinweis').textContent = s.hinweis || ''; $('asHinweis').hidden = !s.hinweis;
      $('asFehler').textContent = '';
      const box = $('asInhalt'); box.textContent = '';
      s.zeigen(box, d, () => weiter());
      $('asZurueck').hidden = i === 0;
      $('asWeiter').textContent = i === liste.length - 1 ? (cfg.speichernText || 'Speichern') : 'Weiter';
      const f = box.querySelector('input, select, textarea, button'); if (f && f.focus) setTimeout(() => f.focus(), 30);
    }
    async function weiter() {
      const liste = aktiv(); const s = liste[i];
      const fehler = s.pruefen ? s.pruefen(d) : null;
      if (fehler) { $('asFehler').textContent = fehler; return; }
      if (i < liste.length - 1) { i++; zeigen(); return; }
      $('asWeiter').disabled = true;
      try {
        const text = await cfg.speichern(d);
        dlg.close();
        if (cfg.fertig) cfg.fertig(text);
      } catch (e) { $('asFehler').textContent = e.message; }
      finally { $('asWeiter').disabled = false; }
    }
    $('asWeiter').onclick = weiter;
    $('asZurueck').onclick = () => { if (i > 0) { i--; zeigen(); } };
    $('asAbbrechen').onclick = () => dlg.close();
    dlg.onkeydown = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'file') { e.preventDefault(); weiter(); } };
    zeigen();
    dlg.showModal();
  }
  window.SfAssistent = { starten };
})();
