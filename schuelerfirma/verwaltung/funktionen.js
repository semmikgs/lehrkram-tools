/* Schülerfirma – Katalog der Funktionen, die der Seiten-Admin je Firma freischaltet.
 * Im Hintergrund werden immer alle Daten gespeichert; die Freischaltung bestimmt nur, was die
 * Lehrkräfte sehen und ausfüllen. „braucht“ = Voraussetzungen (werden beim Einschalten mitgeschaltet,
 * beim Ausschalten werden abhängige Funktionen mit ausgeschaltet – jeweils mit Meldung).
 * Wird auch von der Demo genutzt. */
(function () {
  'use strict';
  const F = [
    // Stufe 1 – Einfach
    { id: 'produkte', stufe: 1, name: 'Produkte & Produktgruppen', text: 'Was verkauft wird – mit Foto, Preis und Farbe.', braucht: [] },
    { id: 'kasse', stufe: 1, name: 'Kasse', text: 'Verkaufen am iPad; jede:r Verkäufer:in mit eigenem Code.', braucht: ['produkte'] },
    { id: 'einkauf', stufe: 1, name: 'Einkauf eintragen', text: 'Wann, wo und für wie viel eingekauft wurde.', braucht: [] },
    { id: 'uebersicht', stufe: 1, name: 'Übersicht „Wie läuft’s?“', text: 'Eingenommen, ausgegeben und was übrig bleibt.', braucht: [] },
    { id: 'aufgaben', stufe: 1, name: 'Liste „Das ist noch zu tun“', text: 'Erinnert auf der Startseite an fehlende Einträge.', braucht: [] },
    { id: 'assistent', stufe: 1, name: 'Assistenten', text: 'Führen Schritt für Schritt durch Einkauf und Tagesabschluss.', braucht: [] },
    // Stufe 2 – Ordentlich
    { id: 'beleg_foto', stufe: 2, name: 'Foto vom Kassenzettel', text: 'Beim Einkauf den Kassenzettel fotografieren.', braucht: ['einkauf'] },
    { id: 'beleg_pflicht', stufe: 2, name: 'Foto ist Pflicht', text: 'Ein Einkauf lässt sich nur mit Foto speichern.', braucht: ['beleg_foto'] },
    { id: 'rechnungsnummer', stufe: 2, name: 'Bon- bzw. Rechnungsnummer', text: 'Nummer vom Beleg eintragen – macht ihn wiederauffindbar.', braucht: ['einkauf'] },
    { id: 'ausgabe_art', stufe: 2, name: 'Art der Ausgabe', text: 'Ware, Material, Ausstattung, Gebühren oder Sonstiges.', braucht: ['einkauf'] },
    { id: 'tagesabschluss', stufe: 2, name: 'Tagesabschluss', text: 'Bargeld am Ende des Verkaufstags zählen und mit der Kasse vergleichen.', braucht: ['kasse'] },
    { id: 'wechselgeld', stufe: 2, name: 'Wechselgeld & Entnahme', text: 'Anfangsbestand der Kasse und Geld, das herausgenommen wird.', braucht: ['tagesabschluss'] },
    { id: 'verkaufszahlen', stufe: 2, name: 'Verkaufszahlen', text: 'Je Produkt, Tag und Verkäufer:in, sortierbar, mit Spitzenreitern.', braucht: ['kasse'] },
    // Stufe 3 – Ware
    { id: 'einkauf_produkte', stufe: 3, name: 'Produkte im Einkauf', text: 'Was genau, wie viele Stück, zu welchem Preis.', braucht: ['einkauf', 'produkte'] },
    { id: 'lager', stufe: 3, name: 'Lagerbestand', text: 'Bestand = Eingekauft − Verkauft ± Korrekturen.', braucht: ['einkauf_produkte', 'kasse'] },
    { id: 'einkaufsliste', stufe: 3, name: 'Mindestbestand & Einkaufsliste', text: 'Warnt, wenn etwas knapp wird, mit Mengenvorschlag.', braucht: ['lager'] },
    { id: 'inventur', stufe: 3, name: 'Inventur & Korrekturen', text: 'Zählen, verdorben, Eigenverbrauch.', braucht: ['lager'] },
    { id: 'bestand_kasse', stufe: 3, name: 'Bestand an der Kasse', text: '„noch 5“ bzw. „leer?“ auf den Kacheln.', braucht: ['einkaufsliste'] },
    // Stufe 4 – Abschluss
    { id: 'ust', stufe: 4, name: 'Umsatzsteuer je Produkt', text: 'Steuersatz 0, 7 oder 19 % hinterlegen.', braucht: ['produkte'] },
    { id: 'export', stufe: 4, name: 'Export (CSV)', text: 'Verkäufe, Einkäufe und Tagesabschlüsse für Kassenwart oder Steuerberatung.', braucht: [] },
    { id: 'jahresuebersicht', stufe: 4, name: 'Jahresübersicht', text: 'Einnahmen und Ausgaben nach Monat und Art der Ausgabe.', braucht: ['uebersicht'] },
    // Personal
    { id: 'team', stufe: 'P', name: 'Team & Codes', text: 'Verkäufer:innen sehen, Lerngruppen verknüpfen.', braucht: ['kasse'] },
    { id: 'rollen', stufe: 'P', name: 'Rollen der Lehrkräfte', text: 'Leitung, Finanzen, Verkauf, Personal getrennt sichtbar und vergeben.', braucht: [] },
    { id: 'schichtplan', stufe: 'P', name: 'Schichtplan', text: 'Wer verkauft wann? (in Arbeit)', braucht: ['team'], geplant: true }
  ];
  const STUFEN = { 1: 'Stufe 1 – Einfach', 2: 'Stufe 2 – Ordentlich', 3: 'Stufe 3 – Ware', 4: 'Stufe 4 – Abschluss', P: 'Personal' };
  const nachId = Object.fromEntries(F.map((f) => [f.id, f]));
  const name = (id) => (nachId[id] ? nachId[id].name : id);

  // alle Voraussetzungen (rekursiv)
  function voraussetzungen(id, seen = new Set()) {
    (nachId[id] ? nachId[id].braucht : []).forEach((b) => { if (!seen.has(b)) { seen.add(b); voraussetzungen(b, seen); } });
    return seen;
  }
  // alle Funktionen, die (rekursiv) auf id aufbauen
  function abhaengige(id) {
    return F.filter((f) => f.id !== id && voraussetzungen(f.id).has(id)).map((f) => f.id);
  }
  // Einschalten: liefert neue Liste und Meldung über mitgeschaltete Voraussetzungen
  function einschalten(liste, id) {
    const neu = new Set(liste); const fehlt = [...voraussetzungen(id)].filter((x) => !neu.has(x));
    neu.add(id); fehlt.forEach((x) => neu.add(x));
    return { liste: F.map((f) => f.id).filter((x) => neu.has(x)),
      meldung: fehlt.length ? '„' + name(id) + '“ braucht ' + fehlt.map((x) => '„' + name(x) + '“').join(', ') + ' – wird mit eingeschaltet.' : '' };
  }
  function ausschalten(liste, id) {
    const neu = new Set(liste); const mit = abhaengige(id).filter((x) => neu.has(x));
    neu.delete(id); mit.forEach((x) => neu.delete(x));
    return { liste: F.map((f) => f.id).filter((x) => neu.has(x)),
      meldung: mit.length ? 'Ohne „' + name(id) + '“ gehen auch ' + mit.map((x) => '„' + name(x) + '“').join(', ') + ' nicht – wird mit ausgeschaltet.' : '' };
  }
  // Vorgabe „bis Stufe n“ (Personal: Team und Rollen ab Stufe 1 an, Schichtplan nicht; „Foto ist Pflicht“ nur einzeln)
  function stufe(n) {
    let l = F.filter((f) => typeof f.stufe === 'number' && f.stufe <= n && !f.geplant && f.id !== 'beleg_pflicht').map((f) => f.id);
    l = l.concat(['team', 'rollen']);
    return F.map((f) => f.id).filter((x) => l.includes(x));
  }
  window.SF_FUNKTIONEN = { liste: F, STUFEN, name, voraussetzungen, abhaengige, einschalten, ausschalten, stufe, nachId };
})();
