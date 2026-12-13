# UMZUG – Sprintmessung

## Steckbrief
- **Name:** Sprintmessung (Sprint-Zeitmessung mit Fotofinish)
- **Repo / Ordner:** `semmikgs/lehrkram-tools`, Ordner `sprintmessung/`
- **Adresse:** `/sport/sprintmessung/`
- **Welten:** `["handball", "schule"]` (Sportunterricht und Training)
- Bisherige Adresse auf GitHub Pages: `sport/tools/sprint-zeitmessung.html` zeigt (Branch `entwicklung`, vom Server-Claude) einen Hinweis mit Link auf lehrkram.de und bietet alte Daten als Sicherung an. Erst nach `main`, wenn das Tool auf lehrkram.de live ist.
- Daten ziehen nicht von selbst mit (andere Adresse = anderer Browser-Speicher): Sicherung herunterladen und im Tool unter „Sicherung laden“ einspielen. Innerhalb derselben Adresse übernimmt `lib/speicher.js` das alte Format `kgs-sprint-v1` einmal automatisch.

## Was gespeichert wird
Alle Zugriffe laufen über `lib/speicher.js` (Form wie `Lehrkram.speicher`). Schlüssel im Browser:

| Schlüssel | Inhalt | Größe |
|---|---|---|
| `sprintmessung:klasse:<id>` | `{ titel, geaendert, daten: { name, schueler: [{id, nn, vn, g}], ergebnisse: [{id, sid, klasse, strecke, zeit, datum, start, lauf}] } }` | ca. 3–30 KB je Gruppe |
| `sprintmessung:rest:ergebnisse` | Ergebnisse ohne passende Gruppe (Sicherheitsnetz, normal leer) | – |
| `sprintmessung-einstellungen` | Geräte-Einstellungen (Temperatur, Mikrofon-Schwelle, Versatz, Ziellinie, eigene Strecken, gewählte Gruppe) | < 1 KB |
| `kgs-sprint-v1` | altes Format: wird beim ersten Öffnen **einmal** übernommen und bleibt unverändert liegen (Hochsprung- und Wurf-Analyse lesen daraus Klassenlisten) | wie früher |
| `sprintmessung-uebernommen` | Merker, dass die Übernahme gelaufen ist | – |

Beispiel Ergebnis: `{ "id": "r1", "sid": "s1", "klasse": "7a", "strecke": 50, "zeit": 8.13, "datum": "2026-12-01", "start": "knall", "lauf": 1 }`

## Arten von Einträgen
- `klasse` – eine Lerngruppe mit ihren Ergebnissen. Erwartet: 2–15 je Lehrkraft, je 20–30 Personen, bis zu einigen hundert Zeiten.
- Einstellungen sind **keine** Einträge, sie bleiben immer auf dem Gerät (hängen vom Gerät und Ort ab).

## Personenbezug
- `nn`, `vn`: Namen von Schülerinnen, Schülern bzw. Spielern (Kinder). Alias oder Nummer ist möglich und sollte empfohlen werden.
- `g`: Geschlecht (m/w/d), nötig für die Auswertung (Bewertung/Vergleich).
- `zeit` mit `datum`: Leistungsdaten.

## Wer soll was sehen
- **Nur die Lehrkraft bzw. der Trainer**, der die Daten angelegt hat. Kein Teilen, keine Schülercodes.
- Weitergabe nur über den vorhandenen Export (CSV, PDF-Bericht, JSON-Sicherung).

## Konto-Speicher (umgesetzt 2026-12-13, Branch `entwicklung`)
Angemeldet (`Lehrkram.angemeldet()`) arbeitet das Tool mit dem Konto, sonst wie bisher lokal. Der Konto-Teil steht in
`lib/speicher.js` (`SprintKonto`), die Seite wählt beim Start.
- **Gruppen** = `Lehrkram.lerngruppen({ bereiche: ['schule','handball'] })`. Keine eigene Schülerliste im Konto.
  Neue Gruppe / neues Mitglied über `lerngruppeAnlegen` / `mitgliederHinzufuegen` (nur Alias + Geschlecht).
  Umbenennen, Löschen, Archivieren nur unter `/konto/`. Bei schwachem Netz: zuletzt geladene Gruppen (Kopie `sprintmessung-gruppen.<nutzer>`).
- **Ergebnisse** = `Lehrkram.speicher('sprintmessung')`, Art `ergebnisse`, id = Lerngruppen-ID,
  `daten = { ergebnisse: [{ id, sid = mitglied.id, strecke, zeit, datum, ts, start, lauf }], geloescht: [{ id, am }] }`.
  `geloescht: [{ id, am }]` merkt gelöschte Zeiten (90 Tage). Konflikt: `zusammenfuehren` vereinigt beide Fassungen nach `id`
  und beide `geloescht`-Listen; gelöschte Zeiten bleiben gelöscht.
- **Import** (WebUntis/Excel/Text) im Konto: Namen werden zu Alias „Vorname N.“ gekürzt (Rückfrage vorher).
- **Übernahme beim ersten Anmelden:** Box unter „Gruppen“ listet die lokalen Klassen; Aliasnamen vorbelegt und änderbar.
  Je Klasse `lerngruppeAnlegen` + Ergebnisse auf die neuen `mitglied.id` umschlüsseln + `speichern`.
  Die lokale Kopie bleibt; „Alte Kopie entfernen“ geht erst bei `offen: 0`. „Nicht übernehmen“ merkt sich das je Konto
  (`sprintmessung-uebernahme.<nutzer>`). Eine JSON-Sicherung läuft im Konto über dieselbe Box.
- **Einstellungen** bleiben immer lokal (`sprintmessung-einstellungen`).
- **Kopf:** „angemeldet als … · N Änderungen warten auf Netz“ bzw. „nur auf diesem Gerät · anmelden“ (Link `/konto/`).
- **Offline:** `sw.js` speichert auch `/lib/lehrkram.js` (Netz zuerst). Fehlt die Bibliothek, startet die Seite lokal.
- Getestet gegen einen nachgebauten Server (Übernahme, Alias, Hochladen, Konflikt, schwaches Netz, Import, ohne Bibliothek).
  **Nicht** gegen den echten Server getestet.

## Nutzung ohne Anmeldung
Ja, weiter vollständig lokal und offline. Mit Anmeldung ebenfalls offline nutzbar (Abgleich, sobald Netz da ist).

## Besonderheiten
- **Offline auf dem Sportplatz:** eigener Service Worker `sw.js` im Tool-Ordner (speichert `index.html`, `lib/speicher.js`, `lib/jspdf.umd.min.js`). Er gilt nur für `/sport/sprintmessung/`.
- Kamera und Mikrofon (getUserMedia). Der AudioWorklet für den Startknall wird **als Blob geladen** (`audioWorklet.addModule(blob:…)`): Die Content-Security-Policy des Servers muss dafür `script-src blob:` erlauben, sonst funktioniert der Knallstart nicht.
- Keine Bilder oder Videos gespeichert (Fotofinish nur im Speicher während der Messung).
- Export/Import vorhanden: CSV, PDF (jsPDF lokal in `lib/`), JSON-Sicherung (Format `kgs-sprint` Version 1, unverändert).
