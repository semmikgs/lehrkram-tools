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
   Caddy läuft im Container: stattdessen gemeinsames internes Docker-Netz und `kanonenbucht:8790`; `ports` in der `docker-compose.yml` entfällt dann. Caddy muss `X-Forwarded-For` setzen (Standard), das Programm nimmt den letzten Eintrag als Absender. `/gesund` nicht nach außen freigeben.
3. **Content-Security-Policy:** In `connect-src` zusätzlich `wss://lehrkram.de` eintragen (mindestens für `/kanonenbucht/`). Ältere iPads (Safari vor Version 15.4) zählen WebSockets nicht zu `'self'`. Die Seite nutzt wie andere Tools Inline-Skript und Inline-Stil.
4. Router/Portfreigabe: nichts Neues, WebSockets laufen über dieselbe HTTPS-Adresse. Das Programm sendet alle 15 s ein Lebenszeichen.

## Prüfen
- `curl http://127.0.0.1:8790/gesund` zeigt Räume, Spieler, Rechenzeit je Schritt und Speicher.
- `node tests/grenzen.js` prüft Limits, Code-Bremse und Datenformat (startet das Programm selbst auf Port 8795).
- Lasttest: Programm mit `MAX_SPIELER=48 MAX_RAEUME=10 JE_IP=100` und ohne `HERKUNFT` starten, dann `node tests/last.js ws://127.0.0.1:8790/ws 6 40` (mindestens 3 Räume).

## Aktualisieren
Nach Änderungen an `kanonenbucht/js/regeln.js`, `bots.js`, `raum.js`, `packen.js` oder `server/` muss das Spielprogramm **neu gestartet** werden, sonst passen Seite und Programm nicht zusammen. Laufende Runden enden dabei; am besten warten, bis `/gesund` `"runden": 0` meldet. Ändert sich das Protokoll, wird `STAND` in `server/spielserver.js` und `js/online.js` gemeinsam erhöht; alte Seiten bekommen dann die Meldung „Bitte neu laden“.

## Einstellungen (Umgebungsvariablen)
| Name | Standard | Bedeutung |
|---|---|---|
| `HOST`, `PORT` | 127.0.0.1, 8790 | Adresse |
| `HERKUNFT` | leer | erlaubte Herkunft, mit Komma getrennt; auf dem Server `https://lehrkram.de` |
| `MAX_SPIELER` | 8 | Spieler insgesamt über alle Räume (Computergegner zählen nicht) |
| `MAX_RAEUME` | 4 | gleichzeitige Spiele |
| `JE_IP` | 12 | Verbindungen je Anschluss (IPv6 je /64); muss für 8 Spieler im selben WLAN reichen |
| `FALSCH_IP`, `FALSCH_ALLE` | 12, 60 | falsche Codes in 10 Minuten je Anschluss und insgesamt, danach ist Beitreten gesperrt |
| `FRIST` | 60 | Sekunden, die ein Platz nach Verbindungsabriss frei gehalten wird |
| `STATISCH` | aus | `1` liefert die Seite selbst mit aus, nur zum Testen |

## Schutz
Nachrichten höchstens 4 KB und 60 je Sekunde, alle Werte werden geprüft, der Server rechnet Bewegung und Treffer selbst. Codes haben 160 000 Möglichkeiten; falsche Codes zählen über alle Verbindungen gemeinsam. Jedes Gerät belegt nur einen Platz (Zufallskennung im Browser; wer sie löscht, zählt als neues Gerät, dann greift noch die Grenze je Anschluss). Verbindungen ohne Platz werden nach spätestens 35 s getrennt, einsame Lobbys nach 10 Minuten geschlossen. Im Protokoll stehen weder Namen noch IP-Adressen.

## Bandbreite
Gemessen rund 7 kB/s je Spieler bei 8 Schiffen, dazu etwa 1 kB/s Verpackung. 8 Spieler brauchen damit etwa 0,5 Mbit/s Upload. Der erste Aufruf der Seite lädt einmalig rund 0,8 MB (ungepackt), Zwischenspeichern und Komprimieren durch Caddy helfen hier.
