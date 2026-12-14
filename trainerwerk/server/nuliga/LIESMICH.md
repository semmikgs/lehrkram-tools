# nuLiga-Abruf (für den Server-Claude)

Holt Tabelle, Spielplan und Hallen der Staffeln, die Trainer in trainerwerk eingetragen haben, und erledigt die
Prüfaufträge aus Einrichtung und Konfigurator. **Einmal einrichten (Handarbeit), danach läuft es von selbst.**

## Voraussetzungen
- `server/setup.sql` ist eingespielt (Tabellen `tw_nuliga_regel`, `tw_nuliga_staffel`, `tw_nuliga_test`).
- Python 3 mit `requests`, `beautifulsoup4`, `psycopg2` (z. B. `apt install python3-requests python3-bs4 python3-psycopg2`).
- Der Server darf `https://*.liga.nu` erreichen.

## Einrichten
1. Verbindung zur Datenbank als Umgebungsvariable `TW_NULIGA_DB` (Rolle mit Schreibrecht auf die drei Tabellen,
   z. B. `postgres`), z. B. in `/etc/lehrkram/nuliga.env`: `TW_NULIGA_DB=postgresql://postgres:…@127.0.0.1:5432/postgres`
2. systemd-Dienst und Timer (jede Minute; das Skript selbst entscheidet, welche Staffel fällig ist):
   ```ini
   # /etc/systemd/system/tw-nuliga.service
   [Service]
   Type=oneshot
   EnvironmentFile=/etc/lehrkram/nuliga.env
   ExecStart=/usr/bin/python3 <Pfad zu lehrkram-tools>/trainerwerk/server/nuliga/abruf.py
   TimeoutStartSec=300

   # /etc/systemd/system/tw-nuliga.timer
   [Timer]
   OnCalendar=*-*-* *:*:00
   Persistent=true
   [Install]
   WantedBy=timers.target
   ```
   `systemctl enable --now tw-nuliga.timer`
3. Probe ohne Datenbank: `python3 abruf.py --link "<Link einer Staffel>" --team "MTV Schwarmstedt"`

## Wann abgerufen wird
Nur Staffeln, die Trainer in trainerwerk eingetragen haben (und die in den letzten `aktiv_tage` genutzt wurden):
- täglich zu den festen Zeiten der Regel (`abruf.zeiten`, Standard **12:00 und 18:00**),
- **2 Stunden vor** jedem Spiel eines eingetragenen Teams (`vor_spiel_min`),
- **10 Minuten nach** jedem Spiel eines eingetragenen Teams (Spielende = Anpfiff + `spieldauer_min`, dann `nach_spiel_min`),
- wenn ein Trainer im Cockpit „aktualisieren“ tippt – **einmal am Tag** je Trainer und Staffel (`tw_nuliga_refresh`),
- wenn der Admin im Konfigurator neu abrufen lässt oder die Regel speichert.
Das Skript läuft jede Minute, holt aber nur, wenn seit dem letzten Abruf ein solcher Zeitpunkt vergangen ist.
Dazu kommen die Prüfaufträge aus Einrichtung und Konfigurator (`tw_nuliga_test`, sofort; je Konto höchstens 5 gleichzeitig).
Zwischen zwei Seiten wartet es 1 s. Bei Fehlern bleiben die alten Daten stehen, der Fehler steht in `tw_nuliga_staffel.fehler`.

## Wenn nuLiga etwas ändert
Nichts am Skript ändern: Der Admin passt im Konfigurator (`/handball/trainerwerk/nuliga/`) die Leseregel an, testet
und speichert sie für alle. Danach werden alle Staffeln neu geholt.
Die Standard-Regel liegt in `regel-standard.json` (gleich wie in `setup.sql`).
