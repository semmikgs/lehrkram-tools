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

## Gruppen: Lerngruppen der Plattform nutzen (Wunsch Ole)
Eine Lehrkraft soll in allen Sport-Tools (Sprint, Hochsprung, Weitsprung, Wurf …) **dieselben Gruppen** nutzen,
und zwar Klassen aus der Schule (auch eine Informatik-Klasse) **und** Trainingsgruppen aus dem Handball.
Deshalb nach dem Umzug, wenn angemeldet:
- Gruppen kommen aus `kern.lerngruppe` / `kern.mitglied` (aus `/konto/`), das Tool speichert **keine eigene Schülerliste** mehr.
- Das Tool speichert nur noch Ergebnisse, zugeordnet zu `mitglied.id`: Art `ergebnisse` je Lerngruppe (id = Lerngruppen-ID).
- Ohne Anmeldung bleiben die lokalen Gruppen wie bisher. Beim ersten Anmelden: lokale Gruppen als Lerngruppen anlegen und Ergebnisse übernehmen (`SprintSpeicher.lokaleEintraege()`).

**Dafür fehlt auf der Plattform noch (Plattform-SQL, Handarbeit Ole + Server):**
1. `kern.mitglied` braucht ein optionales Merkmal **Geschlecht** (`m`/`w`/`d`). Bisher gibt es nur `alias` und `position`.
2. `lib/lehrkram.js` braucht eine Funktion, um **die eigenen Lerngruppen mit Mitgliedern** zu lesen (z. B. `Lehrkram.lerngruppen({ bereiche })`).
3. Tools mit `welten: ["schule", "handball"]` müssen Lerngruppen **aus beiden Bereichen** anzeigen können.
4. `Lehrkram.speicher` (TOOL-VORGABEN Abschnitt 9).

## Nutzung ohne Anmeldung
Ja, weiter vollständig lokal und offline.

## Besonderheiten
- **Offline auf dem Sportplatz:** eigener Service Worker `sw.js` im Tool-Ordner (speichert `index.html`, `lib/speicher.js`, `lib/jspdf.umd.min.js`). Er gilt nur für `/sport/sprintmessung/`.
- Kamera und Mikrofon (getUserMedia). Der AudioWorklet für den Startknall wird **als Blob geladen** (`audioWorklet.addModule(blob:…)`): Die Content-Security-Policy des Servers muss dafür `script-src blob:` erlauben, sonst funktioniert der Knallstart nicht.
- Keine Bilder oder Videos gespeichert (Fotofinish nur im Speicher während der Messung).
- Export/Import vorhanden: CSV, PDF (jsPDF lokal in `lib/`), JSON-Sicherung (Format `kgs-sprint` Version 1, unverändert).
