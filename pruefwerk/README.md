# Prüfwerk – Online-Arbeiten mit Theorie und Praxis (nur KGS Schwarmstedt)

Adresse: `/pruefwerk/` (Schüler, Anmeldung mit Code) · `/pruefwerk/lehrer/` (Lehrkräfte mit KGS-Konto).

## Ablauf
1. Lehrkraft lädt eine **Vorlage** hoch (Datei `.json` mit Aufgaben, Startprogrammen, Lösungen, Tests) – sie liegt nur in der Datenbank.
2. **Neue Arbeit**: Vorlage + eigene Lerngruppe (nur Aliasnamen), Gruppen A/B abwechselnd oder fest.
   Codes für das Tool „Prüfwerk“ unter `/konto/#gruppen`.
3. **Arbeit starten** → Schüler melden sich mit Code an: Teil 1 Theorie (Einfach-/Mehrfachauswahl, Zuordnen, Reihenfolge,
   Lückentext, Wert eingeben), nach „Theorie abschließen“ Teil 2 Praxis in der Prüfungsfassung von Scratchiope
   (ohne Erweiterungen, ohne Dateimenü/USB). Alles wird automatisch gespeichert (bei Netzausfall im Gerät zwischengespeichert).
   „Arbeit abgeben“ beendet; die Lehrkraft kann zurückgeben oder den Theorieteil wieder öffnen.
4. **Live**: Stand aller Teilnehmer alle 5 Sekunden. Abgegebene Arbeiten werden automatisch korrigiert, solange die Seite offen ist.
5. **Korrektur**: Theorie nach Regeln, Praxis durch Ausführen der Programme im Simulator mit virtueller Zeit
   (Knöpfe, Sensoren, Schütteln, fester Zufall). Unsichere Fälle sind mit „prüfen“ markiert. Eigene Punkte und Bemerkungen
   je Aufgabe; Programme ansehen, ausprobieren und als `.calliope.json` herunterladen.
6. **Noten & Export**: Notenschlüssel (Prozentgrenzen), Höchstpunkte je Aufgabe (Gewichtung), Notenspiegel,
   CSV-Notenliste, PDF je Person mit Korrektur und Programm, alle Arbeiten als ein PDF.
7. **Ohne Browser** (Telegram): `server/korrektur.js`, siehe `server/SERVER-AUFTRAG.md`.

## Dateien
- `index.html`, `schueler.js`, `stil.css` – Schülerseite
- `lehrer/` – Lehrerbereich (`lehrer.js`), PDF (`pdf.js`), unsichtbarer Auswerte-Rahmen (`pruefer.html/.js`)
- `editor/` – Prüfungsfassung von Scratchiope (`bruecke.js` von Hand, Rest erzeugt)
- `lib/blockly.js`, `lib/calliope.js` – aus Scratchiope erzeugt (`server/editor-bauen.py`), `lib/bewertung.js` – Bewertung (Browser + Node),
  `lib/jspdf.umd.min.js` – jsPDF 2.5.2 (MIT)
- `server/` (nicht ausgeliefert): `setup.sql`, `lehrkram.json`, `SERVER-AUFTRAG.md`, `korrektur.js`, `editor-bauen.py`,
  `vorlagen/bloecke.js` (Hilfen zum Schreiben von Startprogrammen), `demo/` (Demo mit simuliertem Server), `tests/`

## Scratchiope aktualisieren
Neue Fassung von Scratchiope (kgs-digital `informatik/tools/Scratchiope.html`) übernehmen:
`python3 server/editor-bauen.py /pfad/zu/Scratchiope.html` – danach Bewertungstest der Vorlage laufen lassen.

## Vorlagen
**Vorlagen gehören nie in dieses Repo** (öffentlich, enthalten Lösungen). Format: `{ titel, inhalt: { titel, dauer, teile, versionen: { A: { theorie: [], praxis: [] }, B: … } },
loesung: { notenschluessel, versionen: { A: { T1: { richtig }, P1: { kriterien: [...] } }, B: … } } }`.
Praxis-Kriterien sind Testschritte (`warte`, `knopf`, `schuetteln`, `sensor`, `pruefe` mit `anzeige`, `anzeigeNeu`, `variable`,
`rgb`, `ton`, `laeuft`, `wenn/dann/sonst` …), siehe `lib/bewertung.js`.

## Gespeicherte Daten (Datenschutz Abschnitt 6e)
Je Arbeit: Kopie der Vorlage, Lerngruppe, Status, Notenschlüssel. Je Teilnehmer (Mitglied, nur Alias): Gruppe A/B, Antworten,
Programme, Zeitpunkte (Beginn, letzte Änderung, Theorie abgeschlossen, Abgabe), automatische Bewertung, Korrektur der Lehrkraft,
Verlauf (Zurückgeben). Im Browser der Schüler: noch nicht gesendete Antworten (`pw.warte.*`). Lehrkraft löscht Arbeiten selbst.

## Tests
- `server/tests/sql-test.sql` gegen `server/tests/stub-plattform.sql` (PostgreSQL 16, `setup.sql` zweimal einspielen)
- Demo bauen und im Browser durchspielen: `python3 server/demo/demo-bauen.py /tmp/pw-demo VORLAGE.json`,
  `python3 server/tests/demo-test.py /tmp/pw-demo VORLAGE-ORDNER` (Playwright)
- Bewertungstest der Calliope-Vorlage liegt mit der Vorlage außerhalb des Repos.
