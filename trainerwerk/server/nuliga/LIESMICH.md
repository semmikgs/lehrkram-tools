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

## Was das Skript tut (je Durchlauf)
- Prüfaufträge (`tw_nuliga_test`, höchstens 5): sofort, auch nachts.
- Staffeln: nur außerhalb der Nachtruhe; nur solche, die in den letzten `aktiv_tage` genutzt wurden und deren letzter
  Abruf älter als `minuten` ist (Werte aus der Regel). Höchstens 10 je Durchlauf, 1 s Pause zwischen den Seiten.
- Bei Fehlern bleiben die alten Daten stehen, der Fehler steht in `tw_nuliga_staffel.fehler` (der Admin sieht ihn im Konfigurator).

## Wenn nuLiga etwas ändert
Nichts am Skript ändern: Der Admin passt im Konfigurator (`/handball/trainerwerk/nuliga/`) die Leseregel an, testet
und speichert sie für alle. Danach werden alle Staffeln neu geholt.
Die Standard-Regel liegt in `regel-standard.json` (gleich wie in `setup.sql`).
