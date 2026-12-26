# Kanonenbucht

Piraten-Seegefecht für 2 bis 8 Spieler im Browser (Handy, Tablet, PC). Einer erstellt ein Spiel, die anderen kommen mit Code oder Link dazu. Kein Konto.

- **Modi:** Schatzjagd (einzeln oder 2 Teams), Deathmatch, Teamkampf, Inselkampf. Computergegner füllen auf. Auf dem Server spielen höchstens 8 Menschen gleichzeitig (langsame Leitung).
- **Gespeichert wird:** auf dem Server nichts dauerhaft (Name, Schiff und Spielstand nur im Arbeitsspeicher bis zum Ende). Im Browser: Name, Schiff, Einstellungen (`localStorage` `kanonenbucht`) eine zufällige Gerätekennung (`kanonenbucht-geraet`) und der Platz im laufenden Spiel (`sessionStorage` `kanonenbucht-platz`).
- **Abweichung von den Vorgaben:** Die gemeinsame Kopfzeile erscheint nur im Startbild, nicht in Lobby und Spiel (Vollbild auf dem Handy).

| Datei | Aufgabe |
|---|---|
| `js/regeln.js` | Spielregeln und Simulation, läuft in Browser und Server |
| `js/bots.js` | Computergegner |
| `js/raum.js` | Lobbyregeln, läuft in Browser und Server |
| `js/packen.js` | kompaktes Datenformat, läuft in Browser und Server |
| `js/online.js` | Verbindung zum Spielprogramm |
| `js/netz.js`, `js/lobby.js` | Demo ohne Server (auf fremden Adressen automatisch) |
| `js/modelle.js`, `js/anzeige.js` | 3D-Figuren und Darstellung (three.js 0.146) |
| `js/spiel.js`, `js/menue.js` | Ablauf, Bedienung, Menü |
| `server/spielserver.js` | Spielprogramm, siehe `server/SERVER.md` |

Lokal ausprobieren: `STATISCH=1 HOST=0.0.0.0 node server/spielserver.js`, dann `http://<Rechner>:8790/kanonenbucht/` im selben WLAN öffnen.
Tests: `node tests/modi.js`, `node tests/last.js`, `python3 tests/online.py`.
