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
