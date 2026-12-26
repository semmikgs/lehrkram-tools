# Kanonenbucht: Einrichtung auf dem Server

Das Tool besteht aus zwei Teilen:
1. **Seite** `/kanonenbucht/`: statisch wie jedes andere Tool.
2. **Spielprogramm** `server/spielserver.js`: läuft dauerhaft, neu für lehrkram.de. Kein SQL, keine Datenbank, keine Dateien, keine Geheimnisse, keine ausgehenden Verbindungen.

## Einrichten
1. Spielprogramm starten (Vorschlag: `docker-compose.yml` in diesem Ordner, Pfad anpassen). Ohne Docker genügt `node server/spielserver.js` (Node 18 oder neuer). `npm install` ist nicht nötig, die Bibliothek `ws` 8.23.4 (MIT) liegt in `server/ws/`.
2. Caddy: **vor** der statischen Auslieferung weiterleiten, WebSocket geht mit `reverse_proxy` von selbst:
   ```
   handle /kanonenbucht/ws {
       reverse_proxy 127.0.0.1:8790
   }
   ```
   Läuft Caddy im Container, stattdessen gemeinsames Docker-Netz und `kanonenbucht:8790`. `/gesund` nicht nach außen freigeben.
3. **Content-Security-Policy:** In `connect-src` zusätzlich `wss://lehrkram.de` eintragen (mindestens für `/kanonenbucht/`). Ältere iPads (Safari vor Version 15.4) zählen WebSockets nicht zu `'self'`. Die Seite nutzt wie andere Tools Inline-Skript und Inline-Stil.
4. Cloudflare Tunnel: WebSockets müssen in der Zone eingeschaltet sein (Network > WebSockets). Das Programm sendet alle 15 s ein Lebenszeichen.

## Prüfen
- `curl http://127.0.0.1:8790/gesund` zeigt Räume, Spieler, Rechenzeit je Schritt und Speicher.
- Lasttest, nur lokal und wenn niemand spielt: `node tests/last.js ws://127.0.0.1:8790/ws 6 40` (6 Räume mit je 8 Spielern, dazu fehlerhafte Nachrichten und ein Schummler). Dafür das Programm ohne `HERKUNFT` starten.

## Aktualisieren
Nach Änderungen an `kanonenbucht/js/regeln.js`, `bots.js`, `raum.js` oder `server/` muss das Spielprogramm **neu gestartet** werden, sonst passen Seite und Programm nicht zusammen. Laufende Runden enden dabei; am besten warten, bis `/gesund` `"runden": 0` meldet. Ändert sich das Protokoll, wird `STAND` in `server/spielserver.js` und `js/online.js` gemeinsam erhöht; alte Seiten bekommen dann die Meldung „Bitte neu laden“.

## Einstellungen (Umgebungsvariablen)
| Name | Standard | Bedeutung |
|---|---|---|
| `HOST`, `PORT` | 127.0.0.1, 8790 | Adresse |
| `HERKUNFT` | leer | erlaubte Herkunft, mit Komma getrennt; auf dem Server `https://lehrkram.de` |
| `MAX_RAEUME` | 30 | gleichzeitige Spiele |
| `FRIST` | 60 | Sekunden, die ein Platz nach Verbindungsabriss frei gehalten wird |
| `STATISCH` | aus | `1` liefert die Seite selbst mit aus, nur zum Testen |

## Schutz
Nachrichten höchstens 4 KB und 60 je Sekunde, alle Werte werden geprüft, der Server rechnet Bewegung und Treffer selbst. Codes haben 160 000 Möglichkeiten; nach 12 falschen Codes wird die Verbindung getrennt. Im Protokoll stehen weder Namen noch IP-Adressen.
