# UMZUG – trainerwerk (bisher Trainer-Cockpit)

## Steckbrief
- **Name:** trainerwerk
- **Repo / Ordner:** `semmikgs/lehrkram-tools`, Ordner `trainerwerk/`
- **Bisher:** `semmikgs/trainer-cockpit` (GitHub Pages, Supabase-Cloud-Projekt „Handball“, Tabelle `user_docs`)
- **Adresse:** `/handball/trainerwerk/`
- **Welten:** `["handball"]`
- **Datenbank:** nur für nuLiga (`server/setup.sql`: `tw_nuliga_regel`, `tw_nuliga_staffel`, `tw_nuliga_test` – öffentliche Spielplandaten, keine persönlichen Daten). Persönliches wird über `Lehrkram.speicher('trainerwerk')` (`"speicher": true`, Eintrag in `kern.tool` legt der Server an).
  Die frühere `server/setup.sql` (Tabelle `tw_dokument`) ist entfallen.

## Was gespeichert wird
Alle Zugriffe laufen über `shared/speicher.js` (Schnittstelle `Cloud.load/save` wie bisher, die Module sind unverändert).

**Angemeldet** – `Lehrkram.speicher('trainerwerk')` (offline zuerst, Abgleich im Hintergrund):

| Art / id | Inhalt | Größe |
|---|---|---|
| `kader` / `standard` | `gruppe` (Lerngruppen-ID), Spieler `{ id, mid, nr, pos, … }` **ohne Namen**, Aufstellungen, Wechselpläne, Bewertungen, Spiele | 20–300 KB |
| `wurf` / `standard` | Würfe `{ id, pid, v, dt, ts, art, hand }`; Name nur bei Gästen | 5–200 KB |
| `technik-wurf` / Wurf-id | `{ art, wurf: { id, sid, score, werte, … } }` – ein Eintrag je Wurf (ein Eintrag höchstens 1 MB) | je 1–30 KB |
| `technik` / `standard` | `{ e, arten }` (Einstellungen, Liste der Wurfarten) | < 1 KB |
| `todo` / `standard` | Merkliste | < 5 KB |
| `verein` / `standard` | Vereinsname, Mannschaft, Farbe, Logo (max. 256 px), Links, Module | 5–80 KB |

**Mannschaft = Lerngruppe** der Welt `handball` (Name = Mannschaft aus der Einrichtung, sonst Vereinsname).
Spielernamen stehen nur dort, als Alias (`mitglied.alias`); im Kader-Eintrag verweist `mid` auf das Mitglied.
Neue Spieler → `mitgliederHinzufuegen`, Umbenennen → `mitgliedAendern`.
Eingabe überall als **Alias** beschriftet (Kader „Alias, z. B. Max M. oder Nummer“ mit Hinweis wie unter `/konto/`, Gäste in der Wurfmessung).
Vor dem ersten Hochladen eines Kaders (erstes Anmelden mit lokalem Kader, Kader-Import im Konto) zeigt `Cloud.aliasPruefen`
alle Namen mit Vorschlag „Vorname N.“ zum Prüfen. Die Wurftechnik hat keine eigene Spielerverwaltung mehr (Spieler nur aus dem Kader, CSV mit Alias). Gelöschte Spieler verschwinden aus dem Kader,
das Mitglied bleibt in der Lerngruppe (entfernen unter `/konto/`). Ohne Netz bleibt der Name im Eintrag, bis das Mitglied angelegt ist.
Konflikte zweier Geräte: `wurf` und `todo` werden nach id vereinigt, sonst gilt die zuletzt gespeicherte Fassung.

**Ohne Anmeldung:** alles nur im Gerät (`trainerwerk:dok:<schlüssel>`). Beim ersten Anmelden werden diese Dokumente ins Konto
übernommen (wenn dort noch keins liegt), danach lokal entfernt. Beim Abmelden wird die Gerätekopie des Kontos entfernt, wenn nichts mehr offen ist.

Nur auf dem Gerät (nie im Konto), Präfix `trainerwerk:geraet:`: Kamera-Einstellungen der Wurfmessung, gewählter Werfer, Staffel/Challenge, Richtung und Wurfart der Technik, Heimtraining-Fortschritt.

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
1. `kern.tool`-Eintrag `trainerwerk` anlegen (Speicher). Keine SQL im Tool.
2. **Daten von Ole übernehmen:** Seine bisherigen Dokumente liegen im Supabase-Cloud-Projekt „Handball“, Tabelle `public.user_docs` (`key`, `data`).
   Am einfachsten lädt Ole im neuen trainerwerk unter Einrichtung → „Sicherung laden“ eine Datei im Format
   `{ "format": "trainerwerk", "version": 1, "dokumente": { "kader": …, "wurf": …, "technik": …, "todo": … } }` (aus `user_docs` zusammengestellt).
   Beim Speichern legt trainerwerk die Mannschaft als Lerngruppe an und teilt Technik in Einträge je Wurf auf. Der alte Schlüssel `abrechnung` wird nicht übernommen.
3. Abrechnung ist **nicht** mehr Teil von trainerwerk; die Kachel verlinkt auf `/handball/abrechnung/` (einstellbar).
4. Trainingsplanung und Taktikboard verlinken auf `/handball/djugend/…` (einstellbar).

## Besonderheiten
- **Offline in der Halle:** Lehrkram.speicher hält alles im Gerät und gleicht ab, sobald Netz da ist.
- **Benötigt die korrigierte `lib/lehrkram.js`** (lehrkram-plattform, Branch `entwicklung`): sonst gehen Einträge verloren, die während eines laufenden Abgleichs gespeichert werden (trainerwerk speichert beim ersten Anmelden mehrere Einträge kurz nacheinander). Die Wurftechnik hat einen eigenen Service Worker (`technik/sw.js`, cacht auch `/lib/lehrkram.js` und `shared/*.js`).
- **Kamera** (Wurfmessung, Wurftechnik) und Erkennungsmodell (MediaPipe, lokal in `technik/lib/`, WebAssembly): Die CSP muss `wasm-unsafe-eval` für Skripte erlauben, sonst startet die Technik-Analyse nicht. Bitte beim Einrichten prüfen.
- Externe Links nur als normale Links (Google-Maps-Route im Cockpit), keine fremden Skripte oder Schriften.

## nuLiga (neu, 2026-12-13)
- Trainer: Einrichtung → Link der Staffel + Teamname → „Prüfen“ (Server liest nuLiga, zeigt Vorschau) → Speichern.
- Abruf nur für eingetragene Staffeln: 12:00 und 18:00, 2 h vor und 10 min nach Spielen eingetragener Teams, einmal am Tag „aktualisieren“ je Trainer (Cockpit).
  Das Cockpit zeigt dann Tabelle, nächstes/letztes Spiel und Halle aus `tw_nuliga_daten`.
- Admin: Konfigurator `nuliga/` – Leseregel (JSON) bearbeiten, mit beliebigem Link testen (auch ungespeichert), für alle speichern,
  Staffeln aller Nutzer mit Stand und Fehlern sehen, neu abrufen lassen.
- Server: Abruf-Skript `server/nuliga/abruf.py` einmal als Timer einrichten (`server/nuliga/LIESMICH.md`).
- Vorlage MTV enthält den Link der mD-Staffel; wer die Vorlage schon gespeichert hat, wird beim nächsten Öffnen des Cockpits automatisch angemeldet.

## Anwesenheit (neu)
- Kachel „Anwesenheit“ (Link einstellbar, Vorlage MTV: `/handball/anwesenheit/trainer.html`).
- Cockpit-Karte „Nächstes Training“: je Gruppe nächster Termin (3 Wochen) mit dabei/abgesagt/offen, über `anw_t_start` und `anw_t_daten` (gleiche Anmeldung, keine neue SQL).
