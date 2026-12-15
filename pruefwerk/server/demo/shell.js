/* Prüfwerk-Demo: hält den simulierten Server für beide Ansichten (Lehrkraft links, Schüler rechts). */
(function () {
  'use strict';
  const SCHLUESSEL = 'pw.demo.v1';
  const $ = (id) => document.getElementById(id);
  let ls = null;
  try { localStorage.setItem('pw.t', '1'); localStorage.removeItem('pw.t'); ls = localStorage; } catch (e) { ls = null; }

  function anfang() {
    const v = window.PW_DEMO_VORLAGE;
    const gruppe = { id: 'demo-gruppe', name: 'Prüfwerk-Test (Demo)', mitglieder: [1, 2, 3, 4].map((i) => ({ id: 'demo-m' + i, alias: 'Test ' + i, position: i })) };
    const z = { vorlagen: [Object.assign({ besitzer: null, geaendert: new Date().toISOString() }, v)], gruppen: [gruppe], arbeiten: [], teilnahmen: [],
      codes: { 'demo-m1': 'DEMO0001', 'demo-m2': 'DEMO0002', 'demo-m3': 'DEMO0003', 'demo-m4': 'DEMO0004' } };
    /* eine vorbereitete Arbeit, damit man gleich starten kann */
    z.arbeiten.push({ id: 'demo-arbeit', lerngruppe: gruppe.id, vorlage: v.id, titel: 'Informatikarbeit Calliope (Demo)', inhalt: v.inhalt, loesung: v.loesung,
      einstellungen: { verteilung: 'abwechselnd', notenschluessel: v.loesung.notenschluessel }, status: 'vorbereitet', erstellt: new Date().toISOString(), gestartet: null, beendet: null });
    return z;
  }
  let gespeichert = null;
  try { gespeichert = ls && JSON.parse(ls.getItem(SCHLUESSEL)); } catch (e) { gespeichert = null; }
  window.PW_DEMO = {
    zustand: gespeichert && gespeichert.zustand ? gespeichert.zustand : anfang(),
    angemeldet: gespeichert && gespeichert.angemeldet ? gespeichert.angemeldet : {},
    netz: true,
    sichern() { if (ls) try { ls.setItem(SCHLUESSEL, JSON.stringify({ zustand: this.zustand, angemeldet: this.angemeldet })); } catch (e) { /* voll */ } }
  };

  function rechtsLaden() {
    const w = $('wer').value;
    $('rechtsName').textContent = $('wer').selectedOptions[0].textContent;
    $('rechts').src = 'app/index.html?demo=' + w;
  }
  $('wer').onchange = rechtsLaden;
  $('ansicht').onclick = () => {
    const nur = $('paare').classList.toggle('nurRechts');
    $('ansicht').textContent = nur ? 'Lehrkraft und Schüler' : 'nur Schüler';
  };
  $('netz').onclick = () => {
    PW_DEMO.netz = !PW_DEMO.netz;
    $('netz').textContent = PW_DEMO.netz ? 'WLAN an' : 'WLAN aus';
    $('netz').classList.toggle('aus', !PW_DEMO.netz);
    if (PW_DEMO.netz) [$('links'), $('rechts')].forEach((f) => { try { f.contentWindow.dispatchEvent(new Event('online')); } catch (e) { /* egal */ } });
  };
  $('neu').onclick = () => {
    if ($('neu').dataset.sicher) {
      PW_DEMO.zustand = anfang(); PW_DEMO.angemeldet = {}; PW_DEMO.sichern();
      if (ls) Object.keys(ls).forEach((k) => { if (/^pw\.warte\./.test(k)) ls.removeItem(k); });
      location.reload(); return;
    }
    $('neu').dataset.sicher = '1'; $('neu').textContent = 'Wirklich? Nochmal tippen';
    setTimeout(() => { delete $('neu').dataset.sicher; $('neu').textContent = 'Demo zurücksetzen'; }, 3000);
  };
  rechtsLaden();
})();
