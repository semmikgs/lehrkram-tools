# UMZUG – trainerwerk (bisher Trainer-Cockpit)

## Steckbrief
- **Name:** trainerwerk
- **Repo / Ordner:** `semmikgs/lehrkram-tools`, Ordner `trainerwerk/`
- **Bisher:** `semmikgs/trainer-cockpit` (GitHub Pages, Supabase-Cloud-Projekt „Handball“, Tabelle `user_docs`)
- **Adresse:** `/handball/trainerwerk/`
- **Welten:** `["handball"]`
- **Datenbank:** `server/setup.sql` (Tabelle `public.tw_dokument`, Funktionen `tw_laden`, `tw_speichern`, `tw_liste`, `tw_loeschen`).
  Mehrfach ausführbar, mit PostgreSQL 16 getestet (zweimal eingespielt; fremde Dokumente unsichtbar, ohne Freigabe kein Schreiben, anon gesperrt).

## Was gespeichert wird
Alle Zugriffe laufen über `shared/speicher.js` (Schnittstelle wie das frühere `cloud.js`, dazu `Cloud.speicher` in der Form von `Lehrkram.speicher`).

| Dokument (Schlüssel) | Inhalt | Größe |
|---|---|---|
| `kader` | Spieler (Name/Spitzname, Nr., Positionen), Aufstellungen, Wechselpläne, Bewertungen, Spiele mit Noten | 20–300 KB |
| `wurf` | gemessene Würfe je Spieler (km/h, Datum, Wurfart, Hand) | 5–200 KB |
| `technik` | Technik-Auswertungen je Wurf (Körperpunkte der Schlüsselbilder, Score), keine Videos | 50 KB – einige MB |
| `todo` | Merkliste „Fürs Training“ | < 5 KB |
| `verein` | Vereinsname, Mannschaft, Farbe, Logo (als Bild-Daten, max. 256 px), Links, Module | 5–80 KB |

Nur auf dem Gerät (nie auf dem Server), Präfix `trainerwerk:geraet:`: Kamera-Einstellungen der Wurfmessung, gewählter Werfer, Staffel/Challenge, Richtung und Wurfart der Technik, Heimtraining-Fortschritt.
Lokale Kopie der Dokumente: `trainerwerk:dok:<schlüssel>`.

## Personenbezug
- Namen oder Spitznamen von Kindern, Trikotnummern, Bewertungen und Leistungsdaten (Wurfgeschwindigkeit, Technik-Score). Spitznamen bzw. Nummern sind möglich und werden in der Anleitung empfohlen.
- Videos verlassen das Gerät nicht.

## Wer sieht was
- **Nur der Trainer selbst** (Konto von lehrkram.de, Bereich Handball, freigeschaltet). Auch Admins sehen keine fremden Dokumente.
- Heimtraining: öffentlicher Link ohne Konto, speichert nur im Browser des Kindes; Vereinsname/Mannschaft/Farbe kommen aus dem Link (`?verein=…&team=…&farbe=…`).

## Nutzung ohne Anmeldung
Ja: „Ohne Anmeldung auf diesem Gerät nutzen“ in der Anmeldemaske. Beim späteren Anmelden werden die lokalen Stände hochgeladen.

## Vereinsdaten (neu)
`einrichtung/`: Vorlage (neutral oder „MTV Schwarmstedt“), Name, Kurzname, Mannschaft, Logo, Farbe, Spielplan-Datei, Links, Module. Gilt für alle Module.
Vorlage MTV verweist auf `/handball/mtv/daten.json`, `/handball/mtv/`, `/handball/mtv/advent/`, `/handball/abrechnung/` – die MTV-Seiten (`semmikgs/public`, Ordner `mtv`) müssen dafür ebenfalls umziehen.

## Für den Server (bitte beim Einrichten)
1. `server/setup.sql` einspielen (Telegram-Freigabe).
2. **Daten von Ole übernehmen:** Seine bisherigen Dokumente liegen im Supabase-Cloud-Projekt „Handball“, Tabelle `public.user_docs` (`key`, `data`, `updated_at`).
   Schlüssel `kader`, `wurf`, `technik`, `todo` → `public.tw_dokument` (`schluessel`, `daten`, `geaendert`) für Oles Konto auf lehrkram.de. Der alte Schlüssel `abrechnung` wird nicht übernommen (Abrechnung = eigenes Tool `/handball/abrechnung/`).
   Alternativ: Ole lädt im neuen trainerwerk unter Einrichtung → „Sicherung laden“ eine Datei im Format `{ "format": "trainerwerk", "version": 1, "dokumente": { "kader": …, "wurf": …, "technik": …, "todo": … } }`.
3. Abrechnung ist **nicht** mehr Teil von trainerwerk; die Kachel verlinkt auf `/handball/abrechnung/` (einstellbar).
4. Trainingsplanung und Taktikboard verlinken auf `/handball/djugend/…` (einstellbar).

## Besonderheiten
- **Offline in der Halle:** Dokumente werden lokal zwischengespeichert. Die Wurftechnik hat einen eigenen Service Worker (`technik/sw.js`, cacht auch `/lib/lehrkram.js` und `shared/*.js`).
- **Kamera** (Wurfmessung, Wurftechnik) und Erkennungsmodell (MediaPipe, lokal in `technik/lib/`, WebAssembly): Die CSP muss `wasm-unsafe-eval` für Skripte erlauben, sonst startet die Technik-Analyse nicht. Bitte beim Einrichten prüfen.
- Externe Links nur als normale Links (Google-Maps-Route im Cockpit), keine fremden Skripte oder Schriften.
