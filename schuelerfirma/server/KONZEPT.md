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

## Stufe 2 (gebaut, 16.12.2026): Produktgruppen, Lager, Einkauf, Statistik
- Bestand = Einkäufe − Verkäufe (+ Stornos) ± Korrekturen, nie gespeichert, immer berechnet (keine Konflikte mit den Kassen).
- Produkte ohne Einkauf/Zählung haben keine Lagerführung (Bestand „–“).
- Einkauf löschen ist erlaubt (Fehleingaben); Belege der Kasse bleiben unveränderlich.

## Stufe 2b (gebaut, 17.12.2026): Firma mit Rollen, Verkäufer-Codes
- Firma unabhängig von Lerngruppen und Konten (Seiten-Admin legt an); Lehrkräfte mit Rollen leitung/finanzen/verkauf/personal.
- Team = verknüpfte Lerngruppen (`sf_firma_gruppe`); gemeinsame Lerngruppen mehrerer Lehrkräfte (Plattform-SQL 011).
- Ein Code je Verkäufer:in; Belege mit Verkäufer:in; Wechsel am Gerät ohne Verlust (Warteschlange je Gerät).

## Stufe 2c (gebaut, 20.12.2026): Freischaltungen, Hilfen, Assistenten, Tagesabschluss
- Zielgruppe: Lehrkräfte ohne kaufmännische Vorkenntnisse – Überforderung vermeiden, schrittweise anlernen.
- Seiten-Admin schaltet Funktionen einzeln frei (Stufen als Vorgabe); Daten werden immer vollständig gespeichert.
- Einfacher Einkauf: Datum, Laden, Betrag (Positionen freiwillig); dazu Art der Ausgabe, Bon-Nr., Foto – je nach Freischaltung.
- Tagesabschluss je Verkaufstag (`sf_tagesabschluss`): Wechselgeld, Soll, gezählt (mit Stückelung), entnommen, Notiz.
- Exporte enthalten lieber zu viele als zu wenige Spalten (Erfasst von/am, IDs, Foto ja/nein, nicht zugeordnete Beträge).

## Stufe 3 (geplant)
- **Jahresübersicht:** Einnahmen/Ausgaben je Monat und Art der Ausgabe; Paket für Kassenwart/Steuerberatung.
- **Personal:** Schichtplan (Pausen/Tage), Verfügbarkeiten, Tausch, geleistete Stunden (Nachweis fürs Zeugnis).
- **Kassenbuch:** Anfangsbestand je Kasse und Tag, Entnahmen/Einlagen, gezähltes Bargeld beim Tagesabschluss, Differenz.
- **Steuer:** Export als Einnahmen-Überschuss-Rechnung (Einnahmen nach Steuersatz, Ausgaben nach Kategorie) als CSV/PDF;
  Schuljahr bzw. Kalenderjahr wählbar.
