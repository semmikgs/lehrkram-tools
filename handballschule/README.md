# Handballschule

3D-Handballspiel im Browser (Handy, Tablet, PC). Eine Person steuert ein ganzes Team. Kein Konto.

- **Karriere** (offline), **Direktspiel** gegen den Computer oder zu zweit mit Code, **Training** mit Spielzügen in acht Stufen, **eigenes Team**. Freundesliga folgt.
- **Gespeichert wird im Browser:** Team, Karriere, Lernstand, Einstellungen, Teamcode (`localStorage` `handballschule`), eigene Torhymne (IndexedDB `handballschule`), Fensterkennung und laufendes Spiel (`sessionStorage` `hbs-fenster`, `hbs-laeuft`).
- **Gespeichert wird auf dem Server:** nur wer einen Teamcode erstellt: Prüfsumme des Codes, Team mit Fantasienamen, Karriere, Lernstand (`handballschule_ablage`). Mit „Gespeichertes Team löschen“ entfernbar, sonst nach einem Jahr ohne Nutzung (nur am ersten Tag gespielt: nach 30 Tagen). Online-Spiele liegen nur im Arbeitsspeicher.
- **Abweichung von den Vorgaben:** Keine gemeinsame Kopfzeile und kein Kontomenü, `/lib/lehrkram.js` wird nicht geladen (Ausnahme in TOOL-VORGABEN, Abschnitt 10). Impressum und Datenschutz stehen im Hauptmenü. Farben sind fest (Vollbildspiel). Kein `Lehrkram.speicher`, weil das Spiel ohne Konto auskommt.

| Datei | Aufgabe |
|---|---|
| `js/regeln.js`, `js/vollspiel.js` | Spielregeln und Simulation (Kurzform, ganzes Spiel), läuft in Browser und Node |
| `js/training.js`, `js/taktik.js`, `js/brett.js`, `js/spielplan.js` | Übungen, Spielzüge, Taktikbrett, Wahl vor dem Spiel |
| `js/raum.js` | Raum für zwei: Einigung, Takt, Pausen, Abbruch, Übertragung; läuft in Browser und Node |
| `js/fern.js`, `js/netz.js`, `js/online.js` | Gegenstelle, Verbindung, Lobby |
| `js/raumwerk.js` | Demo ohne Server (auf fremden Adressen automatisch) |
| `js/teamcode.js` | Teamcode und Abgleich |
| `js/liga.js`, `js/ligaansicht.js`, `js/fragen.js` | Karriere und Taktikquiz |
| `js/team.js`, `js/sponsoren.js`, `js/hymne.js` | eigenes Team, erfundene Sponsoren, Torhymnen |
| `js/figuren.js`, `js/halle.js`, `js/anzeige.js` | 3D-Darstellung (three.js 0.146) |
| `js/ton.js`, `js/publikum.js`, `js/klang.js`, `js/klangwerk.js` | alle Klänge werden berechnet, keine fremden Aufnahmen |
| `js/app.js` | Ablauf und Bedienung |

Lokal ausprobieren: `STATISCH=1 HOST=0.0.0.0 node server/spielserver.js`, dann `http://<Rechner>:8791/handball/handballschule/` im selben WLAN.
