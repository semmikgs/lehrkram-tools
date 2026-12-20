/* Schülerfirma – Kasse
 *
 * Jede Verkäuferin / jeder Verkäufer meldet sich mit dem eigenen Code an (beliebiges Gerät).
 * Offline zuerst: Jeder Verkauf wird sofort im Gerät gespeichert (Warteschlange) und
 * im Hintergrund hochgeladen. Belege bekommen ihre ID hier (UUID); der Server nimmt
 * jeden Beleg genau einmal an. Belege werden nie geändert – ein Storno ist ein neuer Beleg.
 */
(function () {
  'use strict';
  const TOOL = 'schuelerfirma';
  const SCHEMA = 'public';
  const $ = (id) => document.getElementById(id);
  const z = Lehrkram.zugang(TOOL);

  // ---------- Gerätespeicher ----------
  const lies = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  // Speicher gehört dem Gerät, nicht der angemeldeten Person: Wechselt die Verkäuferin, lädt die
  // nächste Anmeldung die wartenden Belege mit hoch (jeder Beleg trägt, wer verkauft hat).
  const K = {
    daten: () => 'sf.daten',     // Firma, Produkte (letzter Stand vom Server)
    warte: () => 'sf.warte',     // noch nicht hochgeladene Belege
    belege: () => 'sf.belege',   // Belege dieses Geräts (letzte 14 Tage) für „Heute“ und Storno
    fehler: () => 'sf.fehler'    // vom Server abgelehnte Belege (zur Kontrolle)
  };
  // Übernahme aus der ersten Fassung (Speicher je Kasse: sf.warte.<id> …)
  (function altesUebernehmen() {
    try {
      const alt = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^sf\.(warte|belege|fehler)\./.test(k)) alt.push(k); }
      alt.forEach((k) => {
        const art = k.split('.')[1];
        const id = k.split('.').slice(2).join('.');
        const neu = lies('sf.' + art, []);
        lies(k, []).forEach((b) => { const x = art === 'fehler' ? b : Object.assign({ verkaeufer: id }, b); if (!neu.some((y) => (y.id || '') === (x.id || '-'))) neu.push(x); });
        schreib('sf.' + art, neu); localStorage.removeItem(k);
      });
    } catch (e) { /* kein Speicher */ }
  })();
  const ich = () => z.get() && z.get().id;
  const meinName = () => (daten && daten.kasse && daten.kasse.id === ich() && daten.kasse.name) || '';
  const neueId = () => (crypto.randomUUID ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = crypto.getRandomValues(new Uint8Array(1))[0] & 15; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));

  const euro = (c) => (c / 100).toFixed(2).replace('.', ',') + ' €';
  const tagVon = (iso) => { const d = new Date(iso); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

  let daten = null;        // { firma, kasse, produkte, stand }
  let bon = [];            // [{ produkt, menge }]
  let seite = 1;
  let gegeben = 0;
  let rueckBestaetigt = false;   // Rückgeld muss erst als „gegeben“ bestätigt werden

  // ---------- Meldungen ----------
  let mTimer;
  function melden(text) {
    const m = $('meldung'); m.textContent = text; m.classList.add('an');
    clearTimeout(mTimer); mTimer = setTimeout(() => m.classList.remove('an'), 1800);
  }

  // ---------- Netz: Sitzung nicht verlieren, wenn das WLAN weg ist ----------
  // lehrkram.js meldet die Sitzung ab, wenn das Erneuern scheitert – auch bei Netzausfall.
  // Deshalb sichern wir sie vorher und stellen sie bei Netzfehlern wieder her.
  async function rpc(fn, args) {
    const vorher = z.get();
    try {
      return await z.rpc(fn, args || {}, SCHEMA);
    } catch (e) {
      const netz = e instanceof TypeError || !navigator.onLine;
      if (netz && vorher && !z.get()) z.set(vorher);
      e.netz = netz;
      throw e;
    }
  }

  // ---------- Anzeige ----------
  function produkteDerSeite() {
    return ((daten && daten.produkte) || []).filter((p) => (p.seite || 1) === seite);
  }
  function seitenZeichnen() {
    const nav = $('seiten'); nav.textContent = '';
    const seiten = [...new Set(((daten && daten.produkte) || []).map((p) => p.seite || 1))].sort();
    if (seiten.length < 2) { seite = seiten[0] || 1; return; }
    if (!seiten.includes(seite)) seite = seiten[0];
    seiten.forEach((s) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Seite ' + s; b.setAttribute('aria-pressed', s === seite);
      b.onclick = () => { seite = s; seitenZeichnen(); rasterZeichnen(); };
      nav.append(b);
    });
  }
  // Bestand an der Kasse: Stand vom letzten Abgleich minus Verkäufe, die noch nicht hochgeladen sind
  function bestandHier(p) {
    if (p.bestand == null) return null;
    let b = p.bestand;
    lies(K.warte(), []).forEach((v) => v.positionen.forEach((x) => { if (x.produkt === p.id) b -= x.menge; }));
    return b;
  }
  // Kachel bauen (gleicher Aufbau wie in verwaltung.js)
  function kachel(p, opt) {
    const b = document.createElement(opt && opt.tag || 'button');
    if (b.tagName === 'BUTTON') b.type = 'button';
    // immer ein Bild: Foto oder Symbol (SfSymbole) auf der Farbe der Produktgruppe
    b.className = 'kachel mit-bild' + (p.bild ? '' : ' mit-symbol');
    if (p.farbe) b.style.setProperty('--kachel', p.farbe);
    if (p.bild) { const i = document.createElement('img'); i.alt = ''; i.src = p.bild; i.draggable = false; b.append(i); }
    else { const sy = document.createElement('span'); sy.className = 'symbol'; sy.setAttribute('aria-hidden', 'true'); sy.textContent = SfSymbole.symbol(p); b.append(sy); }
    const t = document.createElement('span'); t.className = 'text';
    const n = document.createElement('span'); n.className = 'name'; n.textContent = p.name || 'Neues Produkt';
    const pr = document.createElement('span'); pr.className = 'preis'; pr.textContent = euro(p.preis_cent || 0);
    t.append(n, pr); b.append(t);
    return b;
  }
  function rasterZeichnen() {
    const r = $('raster'); r.textContent = '';
    const liste = produkteDerSeite();
    $('leer').hidden = !!((daten && daten.produkte) || []).length;
    liste.forEach((p) => {
      const b = kachel(p);
      b.setAttribute('aria-label', p.name + ', ' + euro(p.preis_cent));
      const best = daten && daten.funktionen && !daten.funktionen.includes('bestand_kasse') ? null : bestandHier(p);
      if (best != null && (best <= 0 || (p.mindestbestand != null && best <= p.mindestbestand))) {
        const l = document.createElement('span'); l.className = 'lager' + (best <= 0 ? ' leer' : '');
        l.textContent = best <= 0 ? 'leer?' : 'noch ' + best; b.append(l);
      }
      const im = bon.find((x) => x.produkt.id === p.id);
      if (im) { const a = document.createElement('span'); a.className = 'anzahl'; a.textContent = im.menge; b.append(a); }
      b.onclick = () => hinzu(p);
      r.append(b);
    });
  }
  const summe = () => bon.reduce((s, x) => s + x.menge * x.produkt.preis_cent, 0);
  function bonZeichnen() {
    const ul = $('bonListe'); ul.textContent = '';
    bon.forEach((x) => {
      const li = document.createElement('li');
      const m = document.createElement('span'); m.className = 'm'; m.textContent = x.menge + '×';
      const n = document.createElement('span'); n.textContent = x.produkt.name;
      const s = document.createElement('span'); s.textContent = euro(x.menge * x.produkt.preis_cent);
      const w = document.createElement('button'); w.type = 'button'; w.className = 'weg'; w.textContent = '−';
      w.setAttribute('aria-label', 'Ein ' + x.produkt.name + ' weniger');
      w.onclick = () => weniger(x.produkt.id);
      li.append(m, n, s, w); ul.append(li);
    });
    $('bonLeer').hidden = bon.length > 0;
    $('summe').textContent = euro(summe());
    $('bezahlen').disabled = !bon.length;
    rasterZeichnen();
  }
  function hinzu(p) {
    const x = bon.find((y) => y.produkt.id === p.id);
    if (x) { if (x.menge < 999) x.menge++; } else bon.push({ produkt: p, menge: 1 });
    bonZeichnen();
  }
  function weniger(id) {
    const x = bon.find((y) => y.produkt.id === id);
    if (!x) return;
    x.menge--; if (x.menge <= 0) bon = bon.filter((y) => y !== x);
    bonZeichnen();
  }
  function zuruecksetzen() { bon = []; gegeben = 0; bonZeichnen(); }

  // ---------- Bezahlen ----------
  const SCHEINE = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
  function bezahlenOeffnen() {
    if (!bon.length) return;
    gegeben = 0; rueckBestaetigt = false;
    const g = $('geldKnoepfe'); g.textContent = '';
    const passend = document.createElement('button');
    passend.type = 'button'; passend.className = 'knopf haupt'; passend.textContent = 'Passend';
    passend.onclick = () => { gegeben = summe(); rueckBestaetigt = false; bezahlenZeichnen(); };
    g.append(passend);
    SCHEINE.filter((c) => c >= 50 || summe() < 500).slice(0, 7).forEach((c) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'knopf';
      b.textContent = c < 100 ? c + ' ct' : (c / 100) + ' €';
      b.onclick = () => { gegeben += c; rueckBestaetigt = false; bezahlenZeichnen(); };
      g.append(b);
    });
    bezahlenZeichnen();
    $('bezahlDialog').showModal();
  }
  function bezahlenZeichnen() {
    const s = summe();
    $('dZuZahlen').textContent = euro(s);
    $('dGegeben').textContent = gegeben ? euro(gegeben) : '–';
    const r = $('dRueck').parentElement;
    if (!gegeben) { $('dRueckText').textContent = 'Rückgeld'; $('dRueck').textContent = '–'; r.classList.remove('fehlt'); }
    else if (gegeben < s) { $('dRueckText').textContent = 'Es fehlen'; $('dRueck').textContent = euro(s - gegeben); r.classList.add('fehlt'); }
    else { $('dRueckText').textContent = 'Rückgeld'; $('dRueck').textContent = euro(gegeben - s); r.classList.remove('fehlt'); }
    // Knopf: erst „Rückgeld gegeben“ bestätigen (falls Rückgeld), dann „Verkauft!“
    const k = $('dBuchen'); const rueck = gegeben > s ? gegeben - s : 0;
    k.disabled = !!gegeben && gegeben < s;
    k.classList.toggle('rueck', rueck > 0 && !rueckBestaetigt);
    k.textContent = gegeben && gegeben < s ? 'Es fehlt noch Geld' : rueck > 0 && !rueckBestaetigt ? euro(rueck) + ' Rückgeld gegeben' : 'Verkauft!';
    $('dRueck').parentElement.classList.toggle('erledigt', rueck > 0 && rueckBestaetigt);
  }
  function bezahlKnopf() {
    const s = summe(); const rueck = gegeben > s ? gegeben - s : 0;
    if (rueck > 0 && !rueckBestaetigt) { rueckBestaetigt = true; bezahlenZeichnen(); return; }
    buchen();
  }

  function belegSichern(beleg) {
    const warte = lies(K.warte(), []); warte.push(beleg);
    const grenze = Date.now() - 14 * 864e5;
    const belege = lies(K.belege(), []).filter((b) => new Date(b.zeit).getTime() > grenze); belege.push(beleg);
    if (!schreib(K.warte(), warte)) return false;
    schreib(K.belege(), belege);
    return true;
  }
  function buchen() {
    const s = summe();
    if (!bon.length || (gegeben && gegeben < s)) return;
    if (gegeben > s && !rueckBestaetigt) return;
    const beleg = {
      id: neueId(), art: 'verkauf', zeit: new Date().toISOString(), summe_cent: s, gegeben_cent: gegeben || null,
      verkaeufer: ich(), verkaeufer_name: meinName(),
      positionen: bon.map((x) => ({ produkt: x.produkt.id, name: x.produkt.name, preis_cent: x.produkt.preis_cent, menge: x.menge, ust: x.produkt.ust || 0 }))
    };
    if (!belegSichern(beleg)) { melden('Speicher voll – bitte Lehrkraft holen!'); return; }
    $('bezahlDialog').close();
    zuruecksetzen();
    melden('✓ Verkauft! ' + euro(s));
    abgleichen();
  }

  // ---------- Storno (letzter Verkauf dieses Geräts) ----------
  // Letzten Verkauf dieses Geräts nochmal ansehen (bei Problemen), von dort aus stornieren
  function letzterBeleg() {
    const belege = lies(K.belege(), []);
    for (let i = belege.length - 1; i >= 0; i--) if (belege[i].art === 'verkauf') return belege[i];
    return null;
  }
  function stornoOeffnen() {
    const b = letzterBeleg();
    const inh = $('stornoInhalt'); inh.textContent = '';
    if (!b) { melden('Noch kein Verkauf an diesem Gerät'); return; }
    const belege = lies(K.belege(), []);
    const storniert = belege.some((x) => x.art === 'storno' && x.bezug === b.id);
    const wartet = lies(K.warte(), []).some((x) => x.id === b.id);
    const p = document.createElement('p');
    p.textContent = new Date(b.zeit).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr'
      + (b.verkaeufer_name ? ' · verkauft von ' + b.verkaeufer_name : '') + (wartet ? ' · noch nicht hochgeladen' : ' · hochgeladen');
    const t = document.createElement('table'); t.className = 'tabelle';
    const zeile = (a1, a2, a3, fett) => { const tr = t.insertRow(); [a1, a2, a3].forEach((v, i) => { const td = tr.insertCell(); td.textContent = v; if (i) td.className = 'z'; if (fett) td.style.fontWeight = '800'; }); };
    b.positionen.forEach((x) => zeile(x.menge + '× ' + x.name, euro(x.preis_cent), euro(x.menge * x.preis_cent)));
    zeile('Summe', '', euro(b.summe_cent), true);
    if (b.gegeben_cent) { zeile('Gegeben', '', euro(b.gegeben_cent)); zeile('Rückgeld', '', euro(Math.max(0, b.gegeben_cent - b.summe_cent)), true); }
    inh.append(p, t);
    if (storniert) { const s2 = document.createElement('p'); s2.className = 'fehler'; s2.textContent = 'Dieser Verkauf wurde storniert.'; inh.append(s2); }
    const ok = $('sOk'); ok.hidden = storniert; ok.textContent = 'Stornieren'; delete ok.dataset.sicher;
    ok.onclick = () => {
      if (!ok.dataset.sicher) { ok.dataset.sicher = '1'; ok.textContent = 'Wirklich stornieren? Geld zurückgeben!'; return; }
      const st = { id: neueId(), art: 'storno', bezug: b.id, zeit: new Date().toISOString(), summe_cent: -b.summe_cent, gegeben_cent: null,
                   verkaeufer: ich(), verkaeufer_name: meinName(),
                   positionen: b.positionen.map((x) => Object.assign({}, x, { menge: -x.menge })) };
      if (!belegSichern(st)) { melden('Speicher voll – bitte Lehrkraft holen!'); return; }
      $('stornoDialog').close();
      melden('Storniert: ' + euro(b.summe_cent) + ' zurückgeben');
      abgleichen();
    };
    $('stornoDialog').showModal();
  }

  // ---------- Heute ----------
  function heuteOeffnen() {
    const heute = tagVon(new Date().toISOString());
    const liste = lies(K.belege(), []).filter((b) => tagVon(b.zeit) === heute);
    const umsatz = liste.reduce((s, b) => s + b.summe_cent, 0);
    const je = {};
    liste.forEach((b) => b.positionen.forEach((x) => { je[x.name] = je[x.name] || { m: 0, c: 0 }; je[x.name].m += x.menge; je[x.name].c += x.menge * x.preis_cent; }));
    const inh = $('heuteInhalt'); inh.textContent = '';
    const t = document.createElement('table'); t.className = 'tabelle';
    const zeile = (a, b, c, fett) => { const tr = t.insertRow(); [a, b, c].forEach((v, i) => { const td = tr.insertCell(); td.textContent = v; if (i) td.className = 'z'; if (fett) td.style.fontWeight = '800'; }); };
    Object.keys(je).sort().forEach((n) => zeile(n, je[n].m + '×', euro(je[n].c)));
    zeile('Einnahmen gesamt', liste.filter((b) => b.art === 'verkauf').length + ' Verk.', euro(umsatz), true);
    inh.append(t);
    const wer = {};
    liste.forEach((b) => { const n = b.verkaeufer_name || '–'; wer[n] = wer[n] || { n: 0, c: 0 }; if (b.art === 'verkauf') wer[n].n++; wer[n].c += b.summe_cent; });
    if (Object.keys(wer).length) {
      const h = document.createElement('h3'); h.textContent = 'Wer hat verkauft?'; inh.append(h);
      const t2 = document.createElement('table'); t2.className = 'tabelle';
      Object.keys(wer).sort().forEach((n) => { const tr = t2.insertRow(); [n, wer[n].n + ' Verk.', euro(wer[n].c)].forEach((v, i) => { const td = tr.insertCell(); td.textContent = v; if (i) td.className = 'z'; }); });
      inh.append(t2);
    }
    const w = lies(K.warte(), []).length;
    const p = document.createElement('p'); p.className = 'leise';
    p.textContent = (w ? w + ' Beleg(e) warten noch auf das Netz. ' : 'Alles abgeglichen. ') + 'Gezählt werden nur Verkäufe an diesem Gerät.';
    inh.append(p);
    $('heuteDialog').showModal();
  }

  // ---------- Abgleich ----------
  let laeuft = false;
  let zuletzt = lies('sf.zuletzt', null);
  function syncAnzeigen(fehler) {
    const w = lies(K.warte(), []).length;
    const f = lies(K.fehler(), []).length;
    const punkt = $('syncPunkt');
    punkt.className = 'punkt ' + (fehler ? 'aus' : (w ? 'wartet' : 'ok'));
    let t;
    if (fehler && w) t = 'Offline – ' + w + ' Verkauf/Verkäufe gespeichert';
    else if (fehler) t = 'Offline – Kasse funktioniert weiter';
    else if (w) t = w + ' wird hochgeladen …';
    else t = 'Abgeglichen' + (zuletzt ? ' ' + new Date(zuletzt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '');
    if (f) t += ' · ' + f + ' abgelehnt (Lehrkraft)';
    $('syncText').textContent = t;
  }
  // Produkte holt die Kasse nur, wenn die Verwaltung einen neuen Stand „an die Kassen gesendet“ hat.
  // Geprüft wird nur eine kleine Versionsnummer: beim Öffnen, beim Zurückwechseln und beim Hochladen von Verkäufen.
  let versionPruefen = true;
  async function abgleichen() {
    if (laeuft) return;
    if (!z.get()) {                       // niemand angemeldet: Belege bleiben gespeichert
      if (!$('kasse').hidden) {
        syncAnzeigen(true);
        $('syncText').textContent = 'Abgemeldet – bitte Code neu eingeben (Verkäufe bleiben gespeichert)';
      }
      return;
    }
    laeuft = true;
    let fehler = false;
    try {
      const warte = lies(K.warte(), []);
      let version = null;
      for (let i = 0; i < warte.length; i += 100) {
        const teil = warte.slice(i, i + 100);
        const r = await rpc('sf_kasse_buchen', { p_liste: teil });
        if (r.version != null) version = r.version;
        const ok = new Set(r.ok || []);
        const endgueltig = (r.fehler || []).filter((x) => !x.spaeter);
        const weg = new Set([...ok, ...endgueltig.map((x) => x.id)]);
        // frisch lesen: während des Hochladens können neue Belege dazugekommen sein
        schreib(K.warte(), lies(K.warte(), []).filter((b) => !weg.has(b.id)));
        if (endgueltig.length) {
          const fl = lies(K.fehler(), []);
          endgueltig.forEach((x) => fl.push({ grund: x.grund, beleg: warte.find((b) => b.id === x.id) }));
          schreib(K.fehler(), fl.slice(-200));
        }
      }
      if (version == null && versionPruefen && daten && daten.stand) version = await rpc('sf_kasse_version');
      versionPruefen = false;
      // Bestand an der Kasse: nach hochgeladenen Verkäufen neu holen, damit er stimmt
      const bestandNeu = warte.length && daten && (daten.funktionen || []).includes('bestand_kasse');
      if (!daten || !daten.stand || (version != null && version !== daten.version) || bestandNeu) await produkteHolen();
      zuletzt = new Date().toISOString(); schreib('sf.zuletzt', zuletzt);
    } catch (e) {
      fehler = true;
      if (!e.netz && /gehört zu keiner|gesperrt/i.test(e.message)) melden(e.message);
    } finally {
      laeuft = false;
      syncAnzeigen(fehler);
    }
  }
  async function produkteHolen() {
    const d = await rpc('sf_kasse_start');
    d.holen = new Date().toISOString();
    daten = d; schreib(K.daten(), d);
    // Produkte im Bon aktualisieren (Preis bleibt wie angetippt)
    kopfDaten(); seitenZeichnen(); rasterZeichnen();
  }
  function kopfDaten() {
    $('firmaName').textContent = (daten && daten.firma && daten.firma.name) || 'Schülerfirma';
    $('kassenName').textContent = meinName();
    $('werText').textContent = meinName() ? 'Angemeldet: ' + meinName() : '';
  }

  // ---------- Start ----------
  function kasseZeigen() {
    $('anmeldung').hidden = true; $('kasse').hidden = false; $('leiste').hidden = false;
    document.body.classList.remove('ohne-leiste');
    daten = lies(K.daten(), null);
    if (daten && daten.kasse && daten.kasse.id !== ich()) daten.stand = null;   // andere Person: sofort neu holen
    kopfDaten(); seitenZeichnen(); bonZeichnen(); syncAnzeigen(!navigator.onLine);
    abgleichen();
  }
  function anmeldungZeigen() {
    $('anmeldung').hidden = false; $('kasse').hidden = true; $('leiste').hidden = true;
    document.body.classList.add('ohne-leiste');
    const w = lies(K.warte(), []).length;
    $('wartenHinweis').hidden = !w;
    $('wartenHinweis').textContent = w ? w + ' Verkauf/Verkäufe auf diesem Gerät warten noch aufs Hochladen – das passiert bei der nächsten Anmeldung.' : '';
    $('codeFeld').value = '';
    $('codeFeld').focus();
  }
  // Schichtende: abmelden, offener Bon wird verworfen (vorher fragen)
  function abmeldenFragen() {
    $('aText').textContent = bon.length ? 'Im Bon liegen noch Produkte – sie werden verworfen. Trotzdem abmelden?' : 'Schicht beenden und abmelden? Die nächste Person meldet sich mit ihrem Code an.';
    $('abmeldenDialog').showModal();
  }
  function abmelden() {
    $('abmeldenDialog').close();
    zuruecksetzen();
    Lehrkram.codeAbmelden(TOOL);
    kopfZeichnen();
    anmeldungZeigen();
  }
  async function mitCode(code) {
    $('codeFehler').textContent = '';
    try {
      await Lehrkram.mitCode(TOOL, code);
      history.replaceState(null, '', location.pathname);
      kopfZeichnen();
      kasseZeigen();
    } catch (e) {
      $('codeFehler').textContent = e instanceof TypeError ? 'Keine Verbindung. Zum Anmelden braucht das Gerät kurz Netz.' : e.message;
    }
  }
  function kopfZeichnen() {
    Lehrkram.kopf($('kopf'), {
      tool: TOOL, titel: 'Schülerfirma', untertitel: 'Kasse', welt: 'schule', zugang: TOOL,
      zugangName: () => meinName() || 'Kasse'
    });
  }

  $('codeForm').onsubmit = (e) => { e.preventDefault(); mitCode($('codeFeld').value); };
  $('zuruecksetzen').onclick = zuruecksetzen;
  $('bezahlen').onclick = bezahlenOeffnen;
  $('dAbbrechen').onclick = () => $('bezahlDialog').close();
  $('dKorrektur').onclick = () => { gegeben = 0; rueckBestaetigt = false; bezahlenZeichnen(); };
  $('dBuchen').onclick = bezahlKnopf;
  $('sAbbrechen').onclick = () => $('stornoDialog').close();
  $('stornoKnopf').onclick = stornoOeffnen;
  $('heuteKnopf').onclick = heuteOeffnen;
  $('hOk').onclick = () => $('heuteDialog').close();
  $('abmeldenKnopf').onclick = abmeldenFragen;
  $('aNein').onclick = () => $('abmeldenDialog').close();
  $('aJa').onclick = abmelden;
  $('syncKnopf').onclick = () => { if (!z.get()) { anmeldungZeigen(); return; } if (daten) daten.stand = null; abgleichen(); };
  window.addEventListener('online', abgleichen);
  window.addEventListener('offline', () => syncAnzeigen(true));
  setInterval(abgleichen, 20000);
  // zurück in die Kasse (z. B. aus der Verwaltung): Produkte neu holen
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { versionPruefen = true; abgleichen(); } });
  // Safari stellt Seiten beim Zurückgehen aus dem Zwischenspeicher wieder her: dann ebenfalls prüfen
  window.addEventListener('pageshow', (e) => { if (e.persisted) { versionPruefen = true; abgleichen(); } });

  Lehrkram.layout.anwenden(TOOL);
  kopfZeichnen();
  const code = new URLSearchParams(location.search).get('code');
  if (code) mitCode(code);
  else if (z.get()) kasseZeigen();
  else anmeldungZeigen();

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
