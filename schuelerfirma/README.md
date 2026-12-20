# Schülerfirma – Kasse (nur KGS Schwarmstedt)

Adresse: `/intern/schuelerfirma/williscafe/` – Startseite (Verkaufen / Verwaltung), Kasse unter `kasse/`, Verwaltung unter `verwaltung/`. Interner Bereich: der Server liefert die Seiten nur nach Anmeldung aus (KGS-Konto oder Code, siehe TOOL-VORGABEN Abschnitt 12).

## Ablauf
1. Der Seiten-Admin legt in der Verwaltung die Firma an (z. B. „Willis Café“) und nennt die erste **Leitung** (KGS-Konto).
2. Die Leitung ordnet weitere Lehrkräfte mit Rollen zu: **Leitung** (alles), **Finanzen** (Einkauf, Auswertung, Export),
   **Verkauf** (Produkte, Gruppen, Lager, Einkauf), **Personal** (Team, Codes). Ansehen dürfen alle Lehrkräfte der Firma.
3. Personal legt unter `/konto/` eine Lerngruppe „… – Team“ an (Vornamen), fügt die anderen Lehrkräfte hinzu
   (gemeinsame Gruppe, Plattform-SQL 011), erzeugt Codes für das Tool „Schülerfirma“ und verknüpft die Gruppe im Reiter **Team**.
4. Jede:r Verkäufer:in meldet sich an einem beliebigen iPad mit dem **eigenen Code** an. Für eine gemeinsame Kasse
   ein Mitglied „Kasse 1“ anlegen. Auf dem iPad „Zum Home-Bildschirm“, geführten Zugriff einschalten.

Die Firma hängt an keiner Lerngruppe und keinem Konto: Wird eine Gruppe gelöscht oder eine Lehrkraft geht, bleiben Belege, Lager und Einkäufe erhalten.

## Kasse
- Große Bildkacheln, bis zu 3 Seiten, Bon rechts mit −, „Neu“ setzt alles zurück.
- Bezahlen mit Geldknöpfen und Rückgeldanzeige, Storno des letzten Verkaufs, Tagesübersicht des Geräts.
- Jedes Produkt hat immer ein Bild: Foto oder eingebautes Symbol (`symbole.js`, Vorschlag passend zum Namen).
- Bezahlen: Geld antippen → Rückgeld wird angezeigt → Knopf „x € Rückgeld gegeben“ bestätigen → „Verkauft!“
  (ohne Rückgeld direkt „Verkauft!“). „Letzter Verkauf“ zeigt den letzten Beleg des Geräts; von dort aus stornieren.
- Anmelden mit eigenem Code, „Abmelden“ unten rechts (Schichtende). Belege tragen, wer verkauft hat.
- **Offline zuerst:** Jeder Verkauf landet sofort im Gerät (localStorage, je Gerät) und wird alle 20 s bzw. bei Netz hochgeladen.
  Wechselt die Person am Gerät, lädt die nächste Anmeldung die wartenden Belege mit hoch – mit dem Namen der ursprünglichen Verkäuferin.
  Belege haben eine UUID von der Kasse; der Server nimmt jeden genau einmal an → keine Konflikte zwischen Kassen.
  Belege werden nie geändert, ein Storno ist ein eigener Gegenbeleg.
- Service Worker (`kasse/sw.js`) startet die Seite auch ohne Netz.

## Was gespeichert wird
- Server: Firma (Name, Kassen-Lerngruppe), Lehrkräfte der Firma, Produkte (Name, Preis, USt, Bild als JPEG/PNG/WebP, Farbe, Seite, Platz),
  Belege (Zeit, Kasse mit Name „Kasse 1“, Art, Bezug bei Storno, Summe, gegebenes Geld) und Positionen (Name, Preis, Menge, USt).
  Gespeichert wird, wer verkauft hat (Vorname/Alias aus der Lerngruppe). Keine Daten über Käufer:innen.
- Gerät: zuletzt geladene Produkte, Warteschlange, Belege der letzten 14 Tage (für „Heute“ und Storno).

## Freischaltungen (Seiten-Admin)
Der Seiten-Admin legt je Firma fest, welche Funktionen die Lehrkräfte sehen (`verwaltung/funktionen.js`: Katalog mit
Stufen 1 Einfach, 2 Ordentlich, 3 Ware, 4 Abschluss und Personal; Abhängigkeiten werden beim Ein-/Ausschalten mit Meldung
mitgeschaltet). Gespeichert werden immer alle Daten – später Freigeschaltetes baut auf den vorhandenen Daten auf.
Unter „Nutzer verwalten“ bekommt jede Lehrkraft bei Bedarf eigene Freischaltungen (sonst gilt die Vorgabe der Firma).
Im Admin-Bereich lässt sich eine Firma komplett löschen (Name eintippen; vorher Buchungsliste als CSV oder komplette Sicherung als JSON herunterladen). Lerngruppen und Codes bleiben.
Dort kann der Admin Lehrkräfte auch entfernen, bis nur noch eine in der Firma ist. Der Seiten-Admin hat in jeder Firma
immer alle Rollen und Funktionen – Rollen, die keine Lehrkraft mehr hat, liegen damit bei ihm.

## Hilfen und Assistenten
- Jede Seite hat einen „?“-Knopf (`verwaltung/hilfe.js`): Was ist das? Warum? So geht’s, Beispiel.
- Assistenten (`verwaltung/assistent.js`) für **Einkauf eintragen** (Datum → Laden → Betrag → je nach Freischaltung Art, Bon-Nr.,
  Foto, Produkte → Zusammenfassung) und **Tagesabschluss** (Tag → Wechselgeld → Geld zählen nach Münzen/Scheinen → Soll/Ist mit
  Ampel und Pflicht-Notiz bei Differenz → Entnahme).
- Startseite mit großen Knöpfen, Kennzahlen des Monats und „Das ist noch zu tun“ (fehlende Tagesabschlüsse, Einkäufe ohne Foto/Art,
  lange kein Einkauf, knappe Produkte).
- Tabellen sortierbar per Klick auf die Spaltenüberschrift (`verwaltung/tabelle.js`); Verkaufszahlen mit **Spitzenreitern**
  (Gewinn = (VK − EK Ø) × Stück, Plätze 1–3 und Balken).

## Verwaltung
- **Produkte:** Foto, Preis, Seite, Mindestbestand, Umsatzsteuer; **Produktgruppen** mit Farbe (= Kachelfarbe ohne Foto),
  anlegen, umbenennen, sortieren, löschen (Produkte bleiben), Produkte zuordnen.
- **Lager:** Bestand je Produkt (Einkäufe − Verkäufe ± Korrekturen, immer berechnet), Verkäufe und Schnitt je Verkaufstag,
  Reichweite, Einkaufspreis Ø, Gewinn je Stück; Inventur (gezählte Mengen), Korrektur (verdorben, Eigenverbrauch …),
  **Einkaufsliste** mit Mengenvorschlag → „Als Einkauf übernehmen“.
- **Einkauf:** Datum, Laden, Positionen (Produkt, Menge, Preis je Stück), Foto vom Kassenzettel, CSV-Export.
- **Auswertung:** Einnahmen, Einkäufe, Überschuss, Gewinn auf Verkauftes, Balken je Tag, je Produkt und Kasse, CSV.
- **Team:** verknüpfte Lerngruppen, Code-Status, zuletzt verkauft, Verkäufe der letzten 30 Tage, heute.
- **Einstellungen:** Name, Lehrkräfte und Rollen (Leitung). Seiten-Admin: Firmen anlegen, Lehrkräfte zuordnen.
- Produktänderungen gehen erst mit „An Kassen senden“ (Reiter Produkte) an die Kassen. Die Kasse fragt nur eine
  Versionsnummer ab (beim Öffnen, beim Zurückwechseln, beim Hochladen von Verkäufen) und lädt Produkte nur bei neuer Nummer.
- Kasse zeigt „noch N“ bzw. „leer?“ auf der Kachel, wenn der Mindestbestand erreicht ist (Stand letzter Abgleich minus noch nicht hochgeladene Verkäufe; verkaufen geht trotzdem).

## Später geplant
Kassenbuch mit Anfangsbestand und gezähltem Bargeld (Tagesabschluss), EÜR-Export für die Steuererklärung.
Konzept: `server/KONZEPT.md`.

## Demo (Option „Development“)
`python3 server/demo/demo-bauen.py ZIELORDNER` baut `index.html` (Kasse) und `verwaltung.html`: die echten Seiten mit
simuliertem Server (`demo-mock.js`: Beispielfirma „Willis Café“ mit 5 Lehrkräften, Team mit 10 Verkäufer:innen, 16 Produkten,
Einkäufen und Verkäufen der letzten 4 Wochen; Schalter „WLAN aus“, Rollen-Ansicht in der Verwaltung).
Beide Seiten teilen sich die Daten im Browser. Liegt öffentlich unter semmikgs/private/schuelerfirma-kasse-demo; wird nicht ausgeliefert.
