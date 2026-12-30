# Laggy Legs
Dart-Zähler mit versetzten Fernduellen: Jeder wirft, wann er will, danach gibt es das Duell als Re-Live. Dazu Spiel zu zweit an einem Gerät, Computergegner und fünf Trainingsmodi. Adresse: `/laggylegs/`.

- `regeln.js` Regeln, Checkouts, Computergegner, Leg-Wertung · `training.js` Trainingsmodi (beide ohne Anzeige)
- `profil.js` Spielercode, Avatar, Foto · `netz.js` Aufrufe an den Server · `speicher.js` einziger Zugriff auf den Gerätespeicher
- `scheibe.js` Dartscheibe · `app.js` Oberfläche und Abgleich · `sw.js` Start ohne Netz (bei neuen Dateien `DATEIEN` ergänzen, `VERSION` erhöhen)
- `server/setup.sql` drei Tabellen, zwölf Funktionen. **Kein Spielprogramm, kein WebSocket nötig.** CSP: `img-src 'self' data:` (Fotos), sonst nur `'self'` und Inline-Stile

**Leg-Wertung:** Jeder spielt alle Legs bis zum Check. Weniger Aufnahmen gewinnt, bei Gleichstand der Beginner des Legs (A beginnt Leg 1, dann im Wechsel).

**Zugang:** kein Konto. Ein geheimer Spielercode (`DART-XXXX-XXXX-XXXX`) öffnet das Profil auf jedem Gerät; der Server kennt nur die Prüfsumme. Ein sechsstelliger Duellcode oder Link `/laggylegs/#CODE` lädt den Gegner ein. Die Würfe des Gegners gibt der Server erst heraus, wenn beide abgegeben haben.

**Live auf Distanz:** Beide werfen abwechselnd, die gemeinsame Wurfliste liegt in `laggylegs_live`. Jedes Gerät fragt etwa alle 1,5 Sekunden nach (im Hintergrund alle 8). Ohne Netz gilt der eigene Wurf im Gerät und wird nachgesendet. Entfernen kann man nur eigene Würfe am Ende der Liste.

**Kopfzeile:** wird wie bei der Handballschule nicht angezeigt, `/lib/lehrkram.js` wird nicht geladen. Die Ausnahme zu TOOL-VORGABEN 10 muss Ole noch bestätigen.

**Gespeichert auf dem Server:** Spitzname, Avatar oder Foto (JPEG, höchstens 256 × 256), Kurzwerte beendeter Spiele, Trainingswerte, Duelle mit Würfen, Zeitpunkte. **Nur im Gerät:** Spielercode, Einstellungen, laufende Spiele, Spiele gegen Computer und zu zweit.

**Demo:** Auf fremden Adressen läuft die App ohne Server, Profile liegen dann im Browser und Duelle gehen als Spielpaket per Nachricht.

**Tests:** `node tests/regeln.js`, `node tests/training.js`, SQL siehe Kopf von `tests/setup_test.sql`.

**Nicht geplant:** Liga (Entscheidung Ole, 30.12.2026).
