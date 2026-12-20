/* Schülerfirma – Hilfen zu jeder Seite.
 * Jedes Element mit data-hilfe="schluessel" bekommt einen runden „?“-Knopf; er öffnet die Erklärung
 * (Was ist das? Warum? So geht’s, Beispiel). */
(function () {
  'use strict';
  const H = {
    start: {
      titel: 'Startseite',
      was: 'Hier siehst du auf einen Blick, wie es eurer Schülerfirma geht, und was als Nächstes zu tun ist.',
      warum: 'Niemand muss sich alles merken: Die Liste „Das ist noch zu tun“ erinnert an fehlende Einträge, zum Beispiel einen Tagesabschluss oder ein fehlendes Foto vom Kassenzettel.',
      schritte: ['Die großen Knöpfe führen direkt zu den häufigsten Aufgaben.', 'Punkte auf der Liste antippen – du landest an der richtigen Stelle.', 'Ist die Liste leer, ist alles erledigt.'],
      beispiel: 'Nach der großen Pause: „Tagesabschluss machen“ antippen und dem Assistenten folgen.'
    },
    einkauf: {
      titel: 'Einkauf eintragen',
      was: 'Jeder Einkauf für die Schülerfirma wird hier eingetragen – auch kleine Beträge, auch wenn jemand privat vorgestreckt hat.',
      warum: 'Nur so lässt sich später sagen, ob die Firma Gewinn macht. Für Abrechnung und Steuer muss zu jeder Ausgabe ein Beleg (Kassenzettel) vorhanden sein.',
      schritte: ['„Einkauf eintragen“ antippen – der Assistent fragt nacheinander Datum, Laden und Betrag.', 'Den Kassenzettel danach aufbewahren (Ordner „Schülerfirma“, nach Datum sortiert).', 'Falsch eingetragen? In der Liste löschen und neu eintragen.'],
      beispiel: 'Am Montag bei der Bäckerei 48,60 € bezahlt: Datum Montag, Laden „Bäckerei“, Betrag 48,60 €.'
    },
    tagesabschluss: {
      titel: 'Tagesabschluss',
      was: 'Am Ende eines Verkaufstags wird das Bargeld in der Kasse gezählt und mit dem verglichen, was die iPads verkauft haben.',
      warum: 'So fallen Fehler sofort auf (falsches Rückgeld, vergessener Storno) und nicht erst am Jahresende. Für eine ordentliche Kassenführung muss das Bargeld regelmäßig gezählt werden.',
      schritte: ['„Tagesabschluss machen“ antippen.', 'Den Tag wählen, dann das Geld zählen – Münzen und Scheine einzeln eintippen oder die Summe.', 'Weicht das Geld ab, kurz notieren, woran es liegen könnte.'],
      beispiel: 'Morgens 30 € Wechselgeld, verkauft wurde für 86,40 €. In der Kasse sollten also 116,40 € liegen.'
    },
    produkte: {
      titel: 'Produkte & Produktgruppen',
      was: 'Alles, was an der Kasse verkauft wird. Jedes Produkt hat einen Preis, am besten ein Foto, und gehört zu einer Gruppe.',
      warum: 'Die Kasse zeigt genau diese Kacheln. Die Farbe der Gruppe hilft den Verkäufer:innen, schnell das Richtige zu finden.',
      schritte: ['„+ Produkt“: Name, Preis, Gruppe, Foto.', 'Reihenfolge mit ◀ ▶ ändern – so wie es an der Kasse stehen soll.', 'Fertig? „An Kassen senden“ tippen – erst dann sehen die Kassen die Änderungen.', 'Preisänderungen gelten nur für neue Verkäufe.'],
      beispiel: 'Gruppe „Heißgetränke“ (braun) mit Kaffee 1,00 € und Kakao 1,20 €.'
    },
    lager: {
      titel: 'Lager',
      was: 'Zeigt, wie viel von jedem Produkt noch da sein müsste: eingekauft minus verkauft, korrigiert durch Zählungen.',
      warum: 'So wisst ihr, was nachgekauft werden muss, und merkt, wenn Ware verschwindet oder verdirbt.',
      schritte: ['Rot/gelb = knapp; die Einkaufsliste schlägt Mengen vor.', 'Ab und zu „Inventur“: wirklich zählen und eintragen.', 'Verdorbenes über „±“ ausbuchen.'],
      beispiel: '48 Brezeln eingekauft, 41 verkauft → Bestand 7. Gezählt werden 5 → Inventur trägt −2 ein.'
    },
    auswertung: {
      titel: 'Auswertung',
      was: 'Einnahmen, Ausgaben und Verkaufszahlen für einen frei wählbaren Zeitraum.',
      warum: 'Damit ihr seht, was sich lohnt: Welche Produkte bringen am meisten Gewinn, an welchen Tagen läuft es gut?',
      schritte: ['Zeitraum wählen (Heute, Woche, Monat, Jahr).', 'Auf eine Spaltenüberschrift tippen sortiert die Tabelle – noch einmal tippen dreht die Reihenfolge um.', 'Spitzenreiter = Produkte mit dem meisten Gewinn (Verkaufspreis − Einkaufspreis) × Stückzahl.'],
      beispiel: 'Cappuccino bringt pro Stück 1,15 € Gewinn, Wasser nur 0,40 € – Cappuccino steht weiter oben.'
    },
    team: {
      titel: 'Team',
      was: 'Die Schüler:innen, die verkaufen. Jede Person hat einen eigenen Code und meldet sich damit an der Kasse an.',
      warum: 'So ist nachvollziehbar, wer wann verkauft hat – wichtig, wenn Geld fehlt oder etwas schiefgeht.',
      schritte: ['Unter „Mein Konto › Gruppen & Teams“ eine Gruppe mit den Vornamen anlegen und Codes drucken.', 'Die Gruppe hier verknüpfen.', 'Für eine gemeinsame Kasse ein Mitglied „Kasse 1“ anlegen.'],
      beispiel: 'Mia meldet sich mit ihrem Code an, verkauft in der Pause und tippt am Ende „Abmelden“.'
    },
    einstellungen: {
      titel: 'Einstellungen',
      was: 'Name der Firma und welche Lehrkräfte mit welcher Rolle mitarbeiten.',
      warum: 'Jede Rolle sieht nur die Knöpfe, die sie braucht – das macht es übersichtlich.',
      schritte: ['Leitung: alles.', 'Finanzen: Einkauf, Geld, Auswertung.', 'Verkauf: Produkte, Lager, Einkauf.', 'Personal: Team und Codes.'],
      beispiel: 'Frau Hansen kümmert sich ums Geld → Rolle Finanzen.'
    },
    funktionen: {
      titel: 'Funktionen freischalten (Seiten-Admin)',
      was: 'Hier legst du fest, welche Funktionen die Lehrkräfte dieser Firma sehen. Gespeichert werden im Hintergrund immer alle Daten.',
      warum: 'Neue Teams starten einfach (Stufe 1) und bekommen mehr, sobald sie sicher sind – ohne dass Daten neu erfasst werden müssen.',
      schritte: ['Eine Stufe als Vorgabe wählen oder einzelne Häkchen setzen.', 'Braucht eine Funktion eine andere, wird diese mit eingeschaltet (mit Meldung).', 'Speichern – die Lehrkräfte sehen die Änderung beim nächsten Öffnen.'],
      beispiel: '„Lagerbestand“ einschalten schaltet „Produkte im Einkauf“ mit ein.'
    }
  };

  let dialog;
  function oeffnen(schluessel) {
    const h = H[schluessel]; if (!h) return;
    if (!dialog) {
      dialog = document.createElement('dialog'); dialog.className = 'dialog hilfe-dialog'; dialog.setAttribute('aria-labelledby', 'hilfeTitel');
      document.body.append(dialog);
    }
    dialog.textContent = '';
    const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    dialog.append(el('h2', '', h.titel));
    dialog.lastChild.id = 'hilfeTitel';
    dialog.append(el('h3', '', 'Was ist das?'), el('p', '', h.was), el('h3', '', 'Warum?'), el('p', '', h.warum), el('h3', '', 'So geht’s'));
    const ol = el('ol'); h.schritte.forEach((s) => ol.append(el('li', '', s))); dialog.append(ol);
    if (h.beispiel) { const b = el('p', 'beispiel'); b.append(el('b', '', 'Beispiel: '), document.createTextNode(h.beispiel)); dialog.append(b); }
    const k = el('div', 'dialog-knoepfe'); const z = el('button', 'knopf haupt', 'Verstanden'); z.type = 'button'; z.onclick = () => dialog.close(); k.append(z);
    dialog.append(k);
    dialog.showModal();
  }
  function knoepfeSetzen(wurzel) {
    (wurzel || document).querySelectorAll('[data-hilfe]').forEach((e) => {
      if (e.querySelector(':scope > .hilfe-knopf')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'hilfe-knopf'; b.textContent = '?';
      b.setAttribute('aria-label', 'Hilfe: ' + (H[e.dataset.hilfe] ? H[e.dataset.hilfe].titel : ''));
      b.onclick = (ev) => { ev.stopPropagation(); oeffnen(e.dataset.hilfe); };
      e.append(b);
    });
  }
  window.SfHilfe = { oeffnen, knoepfeSetzen, texte: H };
})();
