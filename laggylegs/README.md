# Laggy Legs
Dart-Duelle für 2 bis 6 Freunde: **laggy** (jeder wirft, wann er will) oder **live** (alle gleichzeitig), mit Code, Lobby, Chat und Re-Live. Dazu Spiel zu zweit an einem Gerät, Computergegner, Training und Tageschallenge. Adresse: `/laggylegs/`.

- `regeln.js` Regeln, Checkouts, Computergegner, Leg-Wertung · `training.js` Trainingsmodi · `tag.js` Tageschallenge (alle ohne Anzeige)
- `profil.js` Spielercode, Avatar · `netz.js` Aufrufe an den Server · `speicher.js` einziger Zugriff auf den Gerätespeicher
- `stil.css` Grunddesign · `comic.css` und `imperial.css` weitere Designs, umschaltbar auf der Startseite, je Gerät gespeichert. Schriften in `schrift/` (SIL OFL): Bangers, Baloo 2, Libre Baskerville, Libre Caslon Display. `bilder/teak.jpg` ist selbst berechnet
- `gast.js` QR-Code zeichnen und mit der Kamera lesen; Bibliotheken in `vendor/` (jsQR, qrcode-generator, unverändert, Lizenzen in `vendor/LIZENZ.txt`), geladen erst bei Bedarf
- `scheibe.js` Dartscheibe · `app.js` Oberfläche und Abgleich · `sw.js` Start ohne Netz (bei neuen Dateien `DATEIEN` ergänzen, `VERSION` erhöhen)
- `demo.js` nachgebauter Server mit simulierten Mitspielern, nur für die Demo, auf lehrkram.de nicht eingebunden
- `server/setup.sql` fünf Tabellen (Spieler, Runde, Platz, Chat, Gast), 20 Funktionen; übernimmt beim ersten Lauf die alten Tabellen `laggylegs_duell` und `laggylegs_live` und entfernt sie. **Kein Spielprogramm, kein WebSocket nötig.** CSP: nur `'self'` und Inline-Stile

**Leg-Wertung (laggy):** Jeder spielt alle Legs bis zum Check. Weniger Aufnahmen gewinnt, bei Gleichstand wer in dem Leg früher dran war (Leg 1 beginnt Platz 1, dann im Wechsel). Zu zweit endet es mit der Mehrheit der Legs, ab drei Spielern zählen alle Legs, bei Gleichstand die wenigsten Darts.

**Zugang:** kein Konto. Ein geheimer Spielercode (`DART-XXXX-XXXX-XXXX`) öffnet das Profil auf jedem Gerät; der Server kennt nur die Prüfsumme. Ein sechsstelliger Duellcode oder Link `/laggylegs/#CODE` lädt ein; vor dem Beitritt zeigt eine Vorschau, wer dabei ist und wie weit. Fremde Würfe gibt der Server bei laggy erst heraus, wenn man selbst abgegeben hat.

**Lobby:** Spieler, Bereitschaft, Textchat (200 Zeichen, 15 Nachrichten je Minute, 30 Tage). Live startet, sobald mindestens zwei da und alle bereit sind. Wer einer laggy-Runde beitritt, bevor ein Mitspieler geworfen hat, holt ihn in die Lobby.

**Live:** Alle werfen reihum, die gemeinsame Wurfliste liegt in `laggylegs_runde.ev` (`platz:wurf`, `platz:x` = ausgestiegen). Jedes Gerät fragt etwa alle 1,5 Sekunden nach (im Hintergrund alle 8). Ohne Netz gilt der eigene Wurf im Gerät und wird nachgesendet. Entfernen kann man nur eigene Würfe am Ende der Liste. Wer länger als eine Minute fehlt, kann von den anderen aus dem Spiel genommen werden.

**Zu zweit an einem Gerät:** Der Mitspieler zeigt auf seinem Handy einen QR-Code (Link `/laggylegs/#G-XXXXXXXX`, 2 Minuten gültig, ein Gerät, ein Spiel, nicht sein Spielercode). Wer ihn scannt, bekommt nur Name und Avatar und darf einmal ein Ergebnis in `laggylegs_gast` hinterlegen (bis 7 Tage später, falls das Netz fehlt). Das Handy des Mitspielers holt das Spiel beim nächsten Abgleich und zählt es in seine Werte. Dort bleibt es höchstens 90 Tage in der Liste, die Werte bleiben. Die Kamera braucht HTTPS und darf nicht per `Permissions-Policy` gesperrt sein; sonst Code eintippen.

**Tageschallenge:** Jeden Tag drei Aufgaben (Warmup, Mittel, Schwer) mit je höchstens drei Darts. Das Gerät simuliert Würfe auf dem geschätzten Können und wählt Aufgaben mit etwa 80, 45 und 15 % Erfolgschance; das Können wird nach jedem Tag angepasst. Schwer verlangt immer ein bestimmtes Feld, Mittel mindestens einen engen Bereich (`GENAU` in `tag.js`). Der Tag zählt, wenn alles geworfen ist, auch ohne Erfolg. Nach ausgelassenen Tagen rettet ein Treffer auf ein bestimmtes Feld den Pfeilzähler, sonst beginnt er bei 0. Der Stand liegt im Profil unter `stand.tag` (höchstens 800 Tage).

**Kopfzeile:** wird nicht angezeigt, `/lib/lehrkram.js` wird nicht geladen (Ausnahme in TOOL-VORGABEN 10, Entscheidung Ole, 30.12.2026).

**Gespeichert auf dem Server:** Spitzname, Avatar (nur Zahlen je Merkmal), Kurzwerte beendeter Spiele, Trainingswerte, Stand der Tageschallenge, Duelle mit Würfen, Chat-Nachrichten, Spiele zu zweit mit gescanntem Mitspieler, Zeitpunkte. **Nur im Gerät:** Spielercode, Einstellungen, laufende Spiele, Spiele gegen Computer und zu zweit ohne gescannten Mitspieler.

**Demo:** Auf fremden Adressen läuft die App mit `demo.js`: `index.html` ohne Manifest und Symbole, dazu `<script src="demo.js">` nach `speicher.js`. Beispielcodes `DEMQ22` und beim Scannen `GASTKAY2`.

**Tests:** `node tests/regeln.js`, `node tests/training.js`, `node tests/tag.js`, SQL siehe Kopf von `tests/setup_test.sql`.

**Grenzen:** 6 Spieler je Runde, 3000 Profile, 10000 Runden; ist es voll, weichen die ältesten ungenutzten.

**Bewusst nicht drin:** Liga und Fotos (Entscheidung Ole, 30.12.2026).
