# Schülerfirma – Kasse (nur KGS Schwarmstedt)

Adresse: `/schuelerfirma/` (Kasse) und `/schuelerfirma/verwaltung/` (Lehrkräfte). Nicht öffentlich gelistet.

## Ablauf
1. Lehrkraft (Konto @kgsschwarmstedt.de) öffnet die Verwaltung und richtet die Firma ein. Dabei entsteht eine
   Lerngruppe „Kassen …“ mit den Kassen als Mitgliedern (Kasse 1, Kasse 2 …).
2. Unter `/konto/#gruppen` für diese Gruppe Codes des Tools „Schülerfirma“ erzeugen und drucken.
3. Produkte mit Bild, Preis und Seite anlegen.
4. Auf jedem iPad `/schuelerfirma/` öffnen, Code eingeben, „Zum Home-Bildschirm“, geführten Zugriff einschalten.

## Kasse
- Große Bildkacheln, bis zu 3 Seiten, Bon rechts mit −, „Neu“ setzt alles zurück.
- Bezahlen mit Geldknöpfen und Rückgeldanzeige, Storno des letzten Verkaufs, Tagesübersicht des Geräts.
- **Offline zuerst:** Jeder Verkauf landet sofort im Gerät (localStorage) und wird alle 20 s bzw. bei Netz hochgeladen.
  Belege haben eine UUID von der Kasse; der Server nimmt jeden genau einmal an → keine Konflikte zwischen Kassen.
  Belege werden nie geändert, ein Storno ist ein eigener Gegenbeleg.
- Service Worker (`sw.js`) startet die Seite auch ohne Netz.

## Was gespeichert wird
- Server: Firma (Name, Kassen-Lerngruppe), Lehrkräfte der Firma, Produkte (Name, Preis, USt, Bild als JPEG/PNG/WebP, Farbe, Seite, Platz),
  Belege (Zeit, Kasse mit Name „Kasse 1“, Art, Bezug bei Storno, Summe, gegebenes Geld) und Positionen (Name, Preis, Menge, USt).
  Keine Daten über Käufer oder verkaufende Schüler.
- Gerät: zuletzt geladene Produkte, Warteschlange, Belege der letzten 14 Tage (für „Heute“ und Storno).

## Verwaltung
- **Produkte:** Foto, Preis, Seite, Mindestbestand, Umsatzsteuer; **Produktgruppen** mit Farbe (= Kachelfarbe ohne Foto),
  anlegen, umbenennen, sortieren, löschen (Produkte bleiben), Produkte zuordnen.
- **Lager:** Bestand je Produkt (Einkäufe − Verkäufe ± Korrekturen, immer berechnet), Verkäufe und Schnitt je Verkaufstag,
  Reichweite, Einkaufspreis Ø, Gewinn je Stück; Inventur (gezählte Mengen), Korrektur (verdorben, Eigenverbrauch …),
  **Einkaufsliste** mit Mengenvorschlag → „Als Einkauf übernehmen“.
- **Einkauf:** Datum, Laden, Positionen (Produkt, Menge, Preis je Stück), Foto vom Kassenzettel, CSV-Export.
- **Auswertung:** Einnahmen, Einkäufe, Überschuss, Gewinn auf Verkauftes, Balken je Tag, je Produkt und Kasse, CSV.
- Kasse zeigt „noch N“ bzw. „leer?“ auf der Kachel, wenn der Mindestbestand erreicht ist (Stand letzter Abgleich minus noch nicht hochgeladene Verkäufe; verkaufen geht trotzdem).

## Später geplant
Kassenbuch mit Anfangsbestand und gezähltem Bargeld (Tagesabschluss), EÜR-Export für die Steuererklärung.
Konzept: `server/KONZEPT.md`.

## Demo (Option „Development“)
`python3 server/demo/demo-bauen.py ZIELORDNER` baut `index.html` (Kasse) und `verwaltung.html`: die echten Seiten mit
simuliertem Server (`demo-mock.js`: Beispielprodukte, Gruppen, Einkäufe, Verkäufe der letzten 14 Tage, Schalter „WLAN aus“).
Beide Seiten teilen sich die Daten im Browser. Liegt öffentlich unter semmikgs/private/schuelerfirma-kasse-demo; wird nicht ausgeliefert.
