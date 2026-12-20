# nuLiga-Abruf (für den Server-Claude)

Holt Tabelle, Spielplan und Hallen der Staffeln, die Trainer in trainerwerk eingetragen haben, und erledigt die
Prüfaufträge aus Einrichtung und Konfigurator. Einmal einrichten (Server), danach läuft es von selbst.

## Voraussetzungen
- `server/setup.sql` ist eingespielt (Tabellen `tw_nuliga_regel`, `tw_nuliga_staffel`, `tw_nuliga_test`, `tw_nuliga_refresh`).
- Der Abruf darf `https://*.liga.nu` erreichen (sonst nichts).

## Betrieb auf lehrkram.de
Richtet der Server ein: eigener Container, eigene Datenbank-Rolle `tw_nuliga`, die nur die nuLiga-Tabellen
(`tw_nuliga_regel` lesen, `tw_nuliga_staffel`, `tw_nuliga_test`, `tw_nuliga_refresh` lesen/schreiben) darf – **nicht** als root und nicht mit `postgres`.
Das Skript braucht dafür nichts Besonderes: Verbindung über `TW_NULIGA_DB`, jede Minute einmal `python3 abruf.py`.
Probe ohne Datenbank: `python3 abruf.py --link "<Link einer Staffel>" --team "MTV Schwarmstedt"`

## Sicherheit
- Abgerufen wird nur `https://<Host des geprüften Links>/…` (Port 443, ohne Benutzer/Passwort) – geprüft in `Leser.seite()`
  **unabhängig von der Regel**, auch für Weiterleitungen (höchstens 3, jede einzeln geprüft). Eine fehlerhafte oder böswillige
  Regel kann den Server also keine Adressen im Heimnetz abrufen lassen.
- Links mit `@`, `\`, Leerzeichen oder Steuerzeichen werden abgelehnt (Python `link_zerlegen` und SQL `tw_nuliga_link`);
  `basis` wird aus Schema, geprüftem Host und Pfad neu zusammengesetzt.
- Erlaubte Hosts: fest `liga.nu` und Unterdomains (`ERLAUBT` in `abruf.py`, gleich in `tw_nuliga_link`). `hosts` in der Regel kann
  die Liste nur einschränken, nie erweitern. IP-Adressen als Host werden immer abgelehnt.

## Beispiel für andere Server (ohne Container)
`TW_NULIGA_DB` als Umgebungsvariable (Rolle mit Rechten nur auf die nuLiga-Tabellen) und ein Timer, der jede Minute
`python3 …/trainerwerk/server/nuliga/abruf.py` startet (z. B. systemd-Timer mit `OnCalendar=*-*-* *:*:00`).
Braucht Python 3 mit `requests`, `beautifulsoup4`, `psycopg2`.

## Wann abgerufen wird
Nur Staffeln, die Trainer in trainerwerk eingetragen haben (und die in den letzten `aktiv_tage` genutzt wurden), Staffeln der
MTV-Teamseite (`dauerhaft`) und nie pausierte. Mit `abruf.modus = "zufall"` (Standard seit 21.12.2026) so sparsam wie möglich, nie zu festen Zeiten:
- **einmal am Tag vor einem Spieltag** der Staffel (irgendein Spiel, auch zwischen fremden Teams) zu einer Uhrzeit, die **jeden Tag neu**
  ausgewürfelt wird (`abruf.fenster`, Standard 09:00–20:00); an spielfreien Tagen gar nicht,
- **nach jedem Spiel eines eingetragenen Teams**: Spielende (Anpfiff + `spieldauer_min`) plus zufällig 8–15 min (`nach_spiel_min`),
- in der **Saisonpause** (keine kommenden Spiele) einmal je `ruhe_tage` (Standard 7) an einem zufälligen Tag, damit ein neuer Spielplan auffällt,
- wenn ein Trainer im Cockpit „aktualisieren“ tippt – **einmal am Tag** je Trainer und Staffel (`tw_nuliga_refresh`),
- wenn der Admin im Konfigurator neu abrufen lässt oder die Regel speichert.
Ohne `modus` gilt das alte Verhalten (feste `zeiten`, `vor_spiel_min`). Der Zufall hängt an Staffel, Tag bzw. Spiel und einem
Geheimnis (`TW_NULIGA_ZUFALL`, sonst aus `TW_NULIGA_DB` abgeleitet) – er bleibt innerhalb eines Tages gleich, ist aber jeden Tag neu.
Das Skript läuft jede Minute, holt aber nur, wenn seit dem letzten Abruf ein solcher Zeitpunkt vergangen ist, und je Minute höchstens 2 Staffeln
(in zufälliger Reihenfolge; die übrigen kommen in den nächsten Minuten dran).
Dazu kommen die Prüfaufträge aus Einrichtung und Konfigurator (`tw_nuliga_test`, sofort; je Konto höchstens 5 gleichzeitig).
Zwischen zwei Seiten wartet es zufällig 2–6 s.
**Möglichst wenige Seiten:** zuerst der Spielplan; die Tabelle nur, wenn dort neue Ergebnisse stehen (bei „neu abrufen“ und
„aktualisieren“ immer). Hallen werden über alle Staffeln geteilt – jede Halle wird nur einmal überhaupt gelesen. Wer „Link prüfen“
und danach speichert, bekommt das Prüfergebnis als erste Daten (`tw_nuliga_aus_test`), ohne zweiten Abruf.
**Ablehnung (403/429, auch bei Prüfaufträgen):** Das Skript hört sofort auf (keine weitere Seite, keine weitere Staffel) und ruft danach **24 h gar nichts**
ab, auch keine Prüfaufträge (die bekommen „Pause bis …“). Danach zuerst nur ein einzelner Versuch mit einer Staffel.
Kennung: `Mozilla/5.0 (compatible; lehrkram.de trainerwerk; +https://lehrkram.de/kontakt/)` – die Kontaktadresse hängt das Skript immer an. Bei Fehlern bleiben die alten Daten stehen, der Fehler steht in `tw_nuliga_staffel.fehler`.

## Wenn nuLiga etwas ändert
Nichts am Skript ändern: Der Admin passt im Konfigurator (`/handball/trainerwerk/nuliga/`) die Leseregel an, testet
und speichert sie für alle. Danach werden alle Staffeln neu geholt.
Die Standard-Regel liegt in `regel-standard.json` (gleich wie in `setup.sql`).
