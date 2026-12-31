# Laggy Legs
Dart-Zähler mit versetzten Fernduellen: Jeder wirft, wann er will, danach gibt es das Duell als Re-Live. Dazu Spiel zu zweit an einem Gerät, Computergegner und fünf Trainingsmodi. Adresse: `/laggylegs/`.

- `regeln.js` Regeln, Checkouts, Computergegner, Leg-Wertung · `training.js` Trainingsmodi · `tag.js` Tageschallenge (alle ohne Anzeige)
- `profil.js` Spielercode, Avatar · `netz.js` Aufrufe an den Server · `speicher.js` einziger Zugriff auf den Gerätespeicher
- `stil.css` Grunddesign · `comic.css` zweites Design „Comic“ (umschaltbar auf der Startseite, je Gerät gespeichert), Schriften Bangers und Comic Neue in `schrift/` (SIL OFL)
- `scheibe.js` Dartscheibe · `app.js` Oberfläche und Abgleich · `sw.js` Start ohne Netz (bei neuen Dateien `DATEIEN` ergänzen, `VERSION` erhöhen)
- `server/setup.sql` drei Tabellen, zwölf Funktionen. **Kein Spielprogramm, kein WebSocket nötig.** CSP: nur `'self'` und Inline-Stile

**Leg-Wertung:** Jeder spielt alle Legs bis zum Check. Weniger Aufnahmen gewinnt, bei Gleichstand der Beginner des Legs (A beginnt Leg 1, dann im Wechsel).

**Zugang:** kein Konto. Ein geheimer Spielercode (`DART-XXXX-XXXX-XXXX`) öffnet das Profil auf jedem Gerät; der Server kennt nur die Prüfsumme. Ein sechsstelliger Duellcode oder Link `/laggylegs/#CODE` lädt den Gegner ein. Die Würfe des Gegners gibt der Server erst heraus, wenn beide abgegeben haben.

**Live auf Distanz:** Beide werfen abwechselnd, die gemeinsame Wurfliste liegt in `laggylegs_live`. Jedes Gerät fragt etwa alle 1,5 Sekunden nach (im Hintergrund alle 8). Ohne Netz gilt der eigene Wurf im Gerät und wird nachgesendet. Entfernen kann man nur eigene Würfe am Ende der Liste.

**Tageschallenge:** Jeden Tag drei Aufgaben (Warmup, Mittel, Schwer) mit je höchstens drei Darts. Das Gerät simuliert Würfe auf dem geschätzten Können und wählt Aufgaben mit etwa 80, 45 und 15 % Erfolgschance; das Können wird nach jedem Tag angepasst. Schwer verlangt immer ein bestimmtes Feld, Mittel mindestens einen engen Bereich (`GENAU` in `tag.js`). Der Tag zählt, wenn alles geworfen ist, auch ohne Erfolg. Nach ausgelassenen Tagen rettet ein Treffer auf ein bestimmtes Feld den Pfeilzähler, sonst beginnt er bei 0. Der Stand liegt im Profil unter `stand.tag` (höchstens 800 Tage).

**Kopfzeile:** wird nicht angezeigt, `/lib/lehrkram.js` wird nicht geladen (Ausnahme in TOOL-VORGABEN 10, Entscheidung Ole, 30.12.2026).

**Gespeichert auf dem Server:** Spitzname, Avatar (nur Zahlen je Merkmal), Kurzwerte beendeter Spiele, Trainingswerte, Stand der Tageschallenge, Duelle mit Würfen, Zeitpunkte. **Nur im Gerät:** Spielercode, Einstellungen, laufende Spiele, Spiele gegen Computer und zu zweit.

**Demo:** Auf fremden Adressen läuft die App ohne Server, Profile liegen dann im Browser und Duelle gehen als Spielpaket per Nachricht.

**Tests:** `node tests/regeln.js`, `node tests/training.js`, `node tests/tag.js`, SQL siehe Kopf von `tests/setup_test.sql`.

**Grenzen:** 3000 Profile, 10000 versetzte Duelle, 2000 Live-Duelle; ist es voll, weichen die ältesten ungenutzten.

**Bewusst nicht drin:** Liga und Fotos (Entscheidung Ole, 30.12.2026).
