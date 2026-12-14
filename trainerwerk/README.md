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

## Beispieldaten für neue Nutzer
`shared/beispiel.js` enthält einen erfundenen Verein „SV Musterstadt“: Kader nur mit Aliasnamen, Aufstellung,
Bewertungen, ein Spiel, Würfe, eine Wurftechnik-Messung (nur Werte, kein Video), Aufgaben und eine
statische Beispiel-Tabelle (kein nuLiga-Abruf). Alles ist mit `beispiel: true` markiert.
- Erscheint nur bei leerem Start: keine `trainerwerk:dok:*` auf dem Gerät und (angemeldet) nichts im Konto.
- Bleibt nur auf dem Gerät (`trainerwerk:geraet:beispiel`, `…beispiel-daten`); nichts geht über `Lehrkram.speicher`, keine Lerngruppe.
- Gelber Hinweis in jedem Modul mit Knopf „Beispiel löschen“.
- Erste eigene Änderung fragt: OK = Beispiel löschen, Änderung ohne Beispielteile speichern; Abbrechen = weiter ausprobieren (nur Gerät).
