# Auftrag an den Server-Claude: Prüfwerk (nur KGS Schwarmstedt)

Repo `semmikgs/lehrkram-tools`, Ordner `pruefwerk/`, Adresse `/pruefwerk/` (Schüler), `/pruefwerk/lehrer/` (Lehrkräfte).
Dazu im Repo `semmikgs/lehrkram-plattform` (Branch `entwicklung`): Eintrag „Prüfwerk: Arbeiten“ in `Lehrkram.verwaltungen()`
(Rolle `kgs`, wie die Schülerfirma) und Datenschutz-Abschnitt 6e.
Bitte erst prüfen (Branch `entwicklung`), Ergebnis in `SERVER-STATUS.md`, dann nach Oles OK einrichten.

## 1. Tool-Eintrag für Codes (Plattform-Handarbeit)
```sql
insert into kern.tool (id, bereich, name, code_domain, pfad, bereiche, codes)
values ('pruefwerk', 'schule', 'Prüfwerk', 'pruefwerk.local', '/pruefwerk/', '{schule}', true)
on conflict (id) do nothing;
```
Danach erscheint „Prüfwerk“ unter `/konto/#gruppen` bei den Codes. Bitte prüfen, dass `Lehrkram.mitCode('pruefwerk', …)` funktioniert.

## 2. Tool-SQL
`server/setup.sql` (Präfix `pw_` im Schema `public`), per Telegram „Einspielen“. Startet leer (keine Vorlagen im Repo,
weil das Repo öffentlich ist und Vorlagen Lösungen enthalten – Ole lädt sie im Lehrerbereich hoch).
Braucht lesend `kern.zugang`, `kern.mitglied`, `kern.lerngruppe`, `kern.freigabe`, `kern.admin`, `auth.users`
(nur in `security definer`-Funktionen mit `set search_path = ''`). Lokal zweimal gegen PostgreSQL 16 eingespielt,
Ablauf mit `server/tests/sql-test.sql` gegen nachgebaute Plattform-Tabellen (`server/tests/stub-plattform.sql`) geprüft.
Fremdschlüssel: `pw_arbeit.lerngruppe → kern.lerngruppe` und `pw_teilnahme.mitglied → kern.mitglied` jeweils `on delete cascade`.

## 3. Sichtbarkeit „nur KGS“
Wie bei der Schülerfirma: nicht in `seite/daten/tools.json`, `X-Robots-Tag: noindex, nofollow` für `/pruefwerk/`,
`robots.txt` `Disallow: /pruefwerk/`. Die Seiten haben zusätzlich `<meta name="robots" content="noindex, nofollow">`.
Absicherung der Daten in der Datenbank: Lehrerfunktionen nur für aktive Konten @kgsschwarmstedt.de (oder Seiten-Admin)
und nur für eigene Lerngruppen; Schüler-Codes gelten nur, wenn die Lerngruppe einem KGS-Konto gehört.
Schüler bekommen nie die Spalte `loesung`.

## 4. Content-Security-Policy
- Der Praxisteil läuft in einem `<iframe>` derselben Adresse (`/pruefwerk/editor/index.html`), ebenso die Auswertung
  (`/pruefwerk/lehrer/pruefer.html`) → `frame-src 'self'` (bzw. `default-src 'self'`) nötig.
- Blockly (Scratchiope) setzt Stile per `<style>`-Element und `style`-Attribut → `style-src 'self' 'unsafe-inline'` nötig
  (wie bei Scratchiope bisher). Kein `eval`, kein `unsafe-eval`.
- Blockly nutzt `data:`-Bilder (Startflagge) → `img-src 'self' data:`.
- PDF-/CSV-Export: Download über `blob:`-Adressen im Lehrerbrowser.
Bitte mit einem echten Code im Browser prüfen: Theorie beantworten, Praxis im Editor (Blöcke ziehen), Abgabe,
im Lehrerbereich Live-Ansicht, „Automatisch korrigieren“ und PDF.

## 5. Korrektur per Telegram (neu, bitte mit Ole abstimmen)
Die Korrektur läuft normalerweise im Browser der Lehrkraft (automatisch, solange die Live-Ansicht offen ist).
Für „Korrektur per Telegram starten“ gibt es eine Fassung ohne Browser: `server/korrektur.js` (Node ≥ 18, keine Pakete;
`server/vendor/xmldom` ist eingebunden, MIT). Sie bewertet alle abgegebenen, noch nicht (oder vor der letzten Änderung)
bewerteten Arbeiten aller Lehrkräfte und schreibt das Ergebnis zurück. Vorschlag für den Telegram-Befehl bzw. -Knopf
„Prüfwerk korrigieren“:
```sh
cd <checkout>/pruefwerk
psql "$DB" -At -c "select public.pw_server_offen()" | node server/korrektur.js > /tmp/pw-korrektur.json
psql "$DB" -At -v j="$(cat /tmp/pw-korrektur.json)" -c "select public.pw_server_bewertung(:'j'::jsonb)"
# → Rückmeldung an Telegram, z. B. „3 Arbeit(en) korrigiert, 1 mit Stellen zum Prüfen“
```
`pw_server_offen()` und `pw_server_bewertung()` sind für `anon`/`authenticated` gesperrt (nur Datenbank-Besitzer).
Optional zusätzlich alle 10 Minuten automatisch (ohne Telegram-Nachricht, wenn „Keine neuen Abgaben.“).
`server/` wird nicht ausgeliefert.

## 6. lib/lehrkram.js (Repo lehrkram-plattform)
Nur ein neuer Eintrag in `VERWALTUNGEN` (id `pruefwerk`, Rolle `kgs`, Adresse `/pruefwerk/lehrer/`). Kein SQL.
Reihenfolge: Plattform-Handarbeit (Punkt 1) → plattform nach `main` → lehrkram-tools nach `main` → Telegram „Einrichten“ und „Einspielen“.
