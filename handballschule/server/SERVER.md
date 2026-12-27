# Handballschule: Einrichtung auf dem Server

Drei Teile:
1. **Seite** `/handball/handballschule/`: statisch wie jedes andere Tool. Karriere, Training und Spiele gegen den Computer laufen ganz im Browser.
2. **Spielprogramm** `server/spielserver.js`: Direktspiel zu zweit mit Code. Aufbau wie bei der Kanonenbucht: keine Dateien, keine Geheimnisse, keine ausgehenden Verbindungen, keine Datenbank.
3. **SQL** `server/setup.sql`: Ablage für Teams mit Teamcode. Die Seite ruft sie direkt über `/rest/v1/rpc/handballschule_*` auf, das Spielprogramm hat damit nichts zu tun.

Die Teile sind unabhängig: Ohne Spielprogramm meldet nur „Online mit Code“, dass der Server fehlt; ohne SQL meldet nur der Teamcode einen Fehler.

## Einrichten
1. Spielprogramm starten (Vorschlag: `docker-compose.yml`, gleiches internes Netz wie `kanonenbucht`). Node 18 oder neuer, `npm install` ist nicht nötig, `ws` 8.23.4 (MIT) liegt in `server/ws/` (gleiche Kopie wie bei der Kanonenbucht).
2. Caddy, **vor** der statischen Auslieferung:
   ```
   handle /handball/handballschule/ws {
       reverse_proxy handballschule:8791
   }
   ```
   Das Programm nimmt den letzten Eintrag aus `X-Forwarded-For` als Absender. `/gesund` nicht nach außen freigeben.
3. Content-Security-Policy: `connect-src 'self' wss://lehrkram.de` wie bei `/kanonenbucht/`. Die Seite nutzt Inline-Stile und einen Worker (`js/klangwerk.js`, `worker-src 'self'`), keine `blob:`-Adressen und kein `eval`.
4. `setup.sql` per Telegram „Einspielen“. Läuft als `postgres`, braucht keine `kern`-Rechte.

## Prüfen
- `node tests/grenzen.js`: Plätze, Codebremse, Abriss, Fristen, Unsinn, Datenmenge (startet das Programm selbst, Port 8796, dauert etwa 25 s).
- `node tests/raum.js`: ganze Spiele mit 0, 50 und 120 ms Verzögerung.
- `python3 tests/server.py`: zwei Browser gegen das Programm, Teamcode gegen eine Testdatenbank (`PGHOST`/`PGPORT`, Rolle `anon` und `setup.sql` vorher anlegen).
- `/gesund` zeigt Spiele, Rechenzeit je Schritt und Speicher.

## Aktualisieren
Nach Änderungen an `js/raum.js`, `vollspiel.js`, `regeln.js`, `training.js`, `team.js`, `sponsoren.js` oder `server/` das Programm **neu starten** (am besten bei `"laufend": 0`). Ändert sich das Protokoll, wird `STAND` in `server/spielserver.js` und `js/netz.js` gemeinsam erhöht.

## Einstellungen (Umgebungsvariablen)
| Name | Standard | Bedeutung |
|---|---|---|
| `HOST`, `PORT` | 127.0.0.1, 8791 | Adresse |
| `HERKUNFT` | leer | erlaubte Herkunft; auf dem Server `https://lehrkram.de` |
| `MAX_SPIELE` | 8 | gleichzeitige Spiele (je 2 Personen) |
| `JE_IP` | 24 | Verbindungen je Anschluss (IPv6 je /64), passt für 8 Spiele im selben WLAN |
| `FALSCH_IP`, `FALSCH_ALLE` | 40, 120 | falsche Codes in 10 Minuten je Anschluss und insgesamt |
| `STATISCH` | aus | `1` liefert die Seite selbst mit aus, nur zum Testen |

## Schutz
- Nachrichten höchstens 16 KB (auch entpackt) und 60 je Sekunde, alle Werte werden geprüft, das Programm rechnet das Spiel selbst.
- Spielcode: vier Zeichen, 923 521 Möglichkeiten, gemeinsame Bremse. Zurück auf den eigenen Platz kommt nur, wer die Zufallskennung des Fensters hat; sie wird nie an andere geschickt.
- Teamcode: 12 Zufallszeichen aus 31 (rund 59 Bit), erzeugt mit `crypto.getRandomValues`. Er bleibt auf dem Gerät, übertragen wird nur die SHA-256-Prüfsumme.
- Ablage: höchstens 16 KB je Team (üblich sind rund 3 KB), nur bekannte Felder, höchstens 300 neue Teams je Stunde und 20 000 insgesamt. Gelöscht wird nach einem Jahr ohne Nutzung, Teams, die nur am Tag des Anlegens gespielt wurden, schon nach 30 Tagen. Ist die Ablage voll, weichen die ältesten dieser Eintagsteams; sie bleibt damit auch bei Missbrauch benutzbar. Obergrenze der Tabelle: rund 330 MB, bei üblicher Größe rund 60 MB. Die Seite prüft jeden geladenen Stand, bevor sie ihn übernimmt; Namen erscheinen nur per `textContent` oder auf Canvas.
- Im Protokoll stehen weder Namen noch IP-Adressen.

## Bandbreite
Gemessen 4,2 kB/s je Person (WebSocket-Kompression, ungepackt 22 kB/s). 8 Spiele brauchen etwa 0,55 Mbit/s Upload. Der erste Aufruf der Seite lädt einmalig rund 1 MB (ungepackt).
