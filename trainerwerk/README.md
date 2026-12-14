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

## Module und feste Adressen
Anwesenheit, Trainingsplanung, Taktikboard und Abrechnung haben feste Adressen auf lehrkram.de (`Verein.FEST`), der Haken
allein entscheidet über die Kachel. Abrechnung (MTV-Übungsleiterformular) nur mit MTV-Vorlage. Unter „Erweitert“ nur noch
Seite „alle Spiele“, Adventskalender, alte Spielplan-Datei.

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
