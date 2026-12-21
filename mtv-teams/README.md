# MTV-Teams (`/handball/teams/`)

Öffentliche Seite (ohne Anmeldung, nicht auf der Startseite gelistet) mit den nuLiga-Daten der MTV-Mannschaften:
Team wählen, als „Mein Team“ merken (nur im Gerät), nächstes Spiel mit Route und Kalender, letztes Ergebnis, Tabelle, Spiele;
darunter alle anderen MTV-Teams kurz (Tabellenplatz, nächstes Spiel mit Gegner, Heim/Auswärts, Anpfiff).

- `index.html` – Seite für Eltern, Kinder, Spieler. `?team=<Anzeigename oder Teil davon>` öffnet direkt ein Team.
- `verwaltung.html` – nur Seiten-Admin: Teams anlegen (nuLiga-Link, Teamname wie auf nuLiga, Anzeigename, Liga, Reihenfolge), ändern, entfernen.
- `server/setup.sql` – Tabelle `mtvteam_eintrag`, Funktionen `mtvteam_*`.

## Abhängigkeit
Baut auf **trainerwerk** auf: Staffeln und Daten stehen in `tw_nuliga_staffel`, abgerufen von `trainerwerk/server/nuliga/abruf.py`.
nuLiga wird nur bei Bedarf abgerufen: Der Aufruf einer Teamseite (`mtvteam_team`) setzt `angefragt`; ohne Aufrufe wird nichts geholt (kein `dauerhaft` mehr). Pausieren/Löschen einer Staffel im nuLiga-Konfigurator.
**Reihenfolge beim Einspielen:** erst SQL von trainerwerk, dann dieses.

## Gespeicherte Daten
- Server: je Team nur Staffel, Teamname, Anzeigename, Liga, Reihenfolge (keine personenbezogenen Daten).
- Gerät (localStorage): `mtv-teams:favorit` (gewähltes Team), `mtv-teams:stand` (zuletzt geladener Stand für ohne Netz).
- Kalender-Dateien (.ics) entstehen im Gerät; es gibt (noch) kein Kalender-Abo.
