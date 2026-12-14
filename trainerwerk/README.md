# trainerwerk

Werkzeuge für Handball-Trainerinnen und -Trainer (bisher „Trainer-Cockpit“ des MTV Schwarmstedt). Jeder richtet seinen Verein selbst ein: Name, Mannschaft, Logo, Farbe, Links und sichtbare Module (`einrichtung/`).

| Ordner | Inhalt |
|---|---|
| `/` | Cockpit: Heute & demnächst, Spiele/Tabelle (wenn Spielplan eingetragen), Werkzeuge, Merkliste |
| `einrichtung/` | Verein, Logo, Farbe, Links, Module, Spieler-Link fürs Heimtraining, Sicherung |
| `kader/` | Kader, Aufstellung, Wechselplan, Bewertung, Spiele, Würfe |
| `wurf/` | Wurfgeschwindigkeit per iPad-Kamera |
| `technik/` | Wurftechnik per Videoanalyse (offline über `technik/sw.js`) |
| `heimtraining/` | Heimtraining-Karten für Spieler (Link ohne Konto) |
| `shared/` | `speicher.js` (alle Speicherzugriffe), `verein.js` (Vereinsdaten), `anleitung.js` (Anleitungen), `kalender.js` |

Gespeicherte Daten (nur für den angemeldeten Trainer sichtbar, über `Lehrkram.speicher`):
Mannschaft als Lerngruppe im lehrkram-Konto (Spieler nur mit Alias); Trikotnummern, Positionen, Bewertungen und Spielnoten; Wurfgeschwindigkeiten; Technik-Auswertungen (keine Videos); Merkliste; Vereinsdaten mit Logo.
Ohne Anmeldung bleibt alles im Browser des Geräts. Heimtraining speichert nur den Fortschritt im Browser des Kindes.

## Einrichtungsassistent (`assistent/`)
Startet beim ersten Aufruf einmal automatisch (noch kein Verein und kein Kader, Gerät-Merker `trainerwerk:geraet:assistent`),
sonst über „🧭 Assistent“ im Cockpit und in der Einrichtung. Schritte: Willkommen (selbst einrichten / Beispielverein / später),
Verein, Farbe & Logo, nuLiga, Module mit Erklärung und Beispiel-Option, Zusammenfassung mit Spieler-Link.

## Verein, Farben, Dunkelmodus (Plattform sql/008, Lehrkram.verein/Lehrkram.layout)
- Angemeldet mit Verein: Name, Kurzname, Farben und Logo kommen aus dem Konto (`Lehrkram.verein()`); im Dokument „verein“
  bleiben nur Mannschaft, nuLiga, Module, Links. Ohne Verein bzw. ohne Anmeldung alles wie bisher lokal.
- Assistent, Schritt Verein: Layout-Code eingeben, neuen Verein anlegen (Vertreter stellt Farben und Logos direkt ein) oder ohne Verein weiter.
- MTV-Vorlage nur für MTV-Mitglieder (`kennung === 'mtv'`); ein altes `vorlage: 'mtv'` wird bei Nicht-Mitgliedern neutral.
- Logos nur PNG/JPEG/WebP (kein SVG-Upload).
- Alle Seiten nutzen die Variablen `--lk-*` (hell/dunkel, berechnet in /lib/lehrkram.js). Umschalter hell/dunkel/auto je Modul
  (`<span data-lk-schalter>`, gespeichert nur im Gerät unter `lehrkram:modus:trainerwerk-<modul>`). Ohne Verein: eigene Farbe als Ersatz.
- Kader: Spielfeld bleibt eine dunkle Taktiktafel; Wurfmessung: Anzeige über dem Kamerabild bleibt dunkel, Fenster/Listen/Start folgen hell/dunkel.

## Module und feste Adressen
Trainingsplanung und Taktikboard haben feste Adressen. Anwesenheit und Abrechnung brauchen ein Konto:
MTV-Mitglieder bekommen /handball/anwesenheit/trainer.html bzw. /handball/abrechnung/, alle anderen später die neutralen
Versionen (`NEUTRAL_ADR` in shared/verein.js) – bis dahin bleiben die Kacheln ausgeblendet, ohne Anmeldung immer.
Unter „Erweitert“ nur noch Seite „alle Spiele“, Adventskalender, alte Spielplan-Datei.

## Beispieldaten
`shared/beispiel.js` enthält einen erfundenen Verein „SV Musterstadt“: Kader nur mit Aliasnamen, Aufstellung,
Bewertungen, ein Spiel, Würfe, Wurftechnik-Messungen (nur Werte, kein Video), Aufgaben und eine
statische Beispiel-Tabelle (kein nuLiga-Abruf). Alles ist mit `beispiel: true` markiert.
- Je Modul zuschaltbar (Assistent, Einrichtung „Mit Beispiel starten“), aber nur, solange das Modul leer ist (Gerät und Konto).
  „Beispielverein ausprobieren“ im Assistenten startet alle leeren Module.
- Bleibt nur auf dem Gerät (`trainerwerk:geraet:beispiel` = Liste der Module, `…beispiel-daten`); nichts geht über `Lehrkram.speicher`, keine Lerngruppe.
- Gelber Hinweis in jedem Modul mit Beispiel, Knopf „Beispiel löschen“ (nur die Module der Seite); in der Einrichtung je Modul löschbar.
- Erste eigene Änderung in einem Modul fragt: OK = Beispiel dort löschen und Änderung ohne Beispielteile (auch Verweise auf `bsp-…`) speichern; Abbrechen = weiter ausprobieren.
- Wurfmessung/Wurftechnik mit Beispiel bei eigenem Kader: Beispielspieler werden nur zum Anzeigen ergänzt, der Kader bleibt unverändert.
