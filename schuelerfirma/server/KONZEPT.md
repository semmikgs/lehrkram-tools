# Konzept Schülerfirma-Kasse

## Ziele
- iPad (Gen. 8) in Halterung als Kasse, 2–3 Kassen gleichzeitig, Barzahlung.
- Bedienung durch Schülerinnen und Schüler: große Bildknöpfe, ein Knopf „Neu“, Rückgeld wird angezeigt.
- Arbeitet ohne WLAN weiter und gleicht sich danach ohne Konflikte ab.
- Nur für die KGS Schwarmstedt, nicht öffentlich gelistet.

## Datenmodell (Stufe 1, gebaut)
Firma → Lehrkräfte; Firma → Kassen (= Mitglieder einer Lerngruppe, Code je Kasse); Firma → Produkte;
Beleg (Verkauf/Storno) → Positionen mit Name und Preis zum Verkaufszeitpunkt.

## Konfliktfreiheit
- Belege werden nur angehängt (append-only). Die Kasse erzeugt die ID, der Server ignoriert Doppelte.
- Bestände, Summen und Auswertungen rechnet der Server aus den Belegen.
- Produkte ändert nur die Verwaltung; Kassen holen sie alle 5 Minuten. Ein Verkauf mit altem Preis bleibt gültig
  (es zählt, was kassiert wurde).

## Stufe 2 (geplant, noch nicht gebaut)
- **Einkauf:** Datum, Lieferant, Betrag, Steuersatz, Belegfoto, Zuordnung zu Produkten → Lagerbestand und Marge.
- **Kassenbuch:** Anfangsbestand je Kasse und Tag, Entnahmen/Einlagen, gezähltes Bargeld beim Tagesabschluss, Differenz.
- **Steuer:** Export als Einnahmen-Überschuss-Rechnung (Einnahmen nach Steuersatz, Ausgaben nach Kategorie) als CSV/PDF;
  Schuljahr bzw. Kalenderjahr wählbar.
- **Lager:** Bestand = Einkauf − Verkauf (+ Storno), Warnung bei wenig Bestand an der Kasse.
