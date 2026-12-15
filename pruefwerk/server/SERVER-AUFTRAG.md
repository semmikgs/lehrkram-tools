# Auftrag an den Server-Claude: Prüfwerk (nur KGS Schwarmstedt)

Repo `semmikgs/lehrkram-tools`, Ordner `pruefwerk/`, Adresse `/pruefwerk/` (Schüler), `/pruefwerk/lehrer/` (Lehrkräfte).
Dazu im Repo `semmikgs/lehrkram-plattform`: Datenschutz-Abschnitt 6e und `seite/robots.txt` (`Disallow: /pruefwerk/`).
Geprüft wird jeweils der Branch **`pruefwerk`** (liegt direkt auf `main`, ohne die Schülerfirma aus `entwicklung`).

## 1. Tool-Eintrag für Codes (Plattform-Handarbeit, vor main)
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
Nicht in `seite/daten/tools.json`. `robots.txt` liegt im Plattform-Repo (`seite/robots.txt`), die Seiten haben
`<meta name="robots" content="noindex, nofollow">`; bitte zusätzlich `X-Robots-Tag: noindex, nofollow` für `/pruefwerk/` (Caddy).
Absicherung der Daten in der Datenbank: Lehrerfunktionen nur für aktive Konten @kgsschwarmstedt.de (oder Seiten-Admin)
und nur für eigene Lerngruppen; Schüler-Codes gelten nur, wenn die Lerngruppe einem KGS-Konto gehört.
Schüler bekommen nie die Spalte `loesung`. Die Lehrkraft erreicht den Lehrerbereich über `/pruefwerk/lehrer/`
(Link auf der Anmeldeseite von `/pruefwerk/`).

## 4. Content-Security-Policy
- Der Praxisteil läuft in einem `<iframe>` derselben Adresse (`/pruefwerk/editor/index.html`), ebenso die Auswertung
  (`/pruefwerk/lehrer/pruefer.html`) → `frame-src 'self'` (bzw. `default-src 'self'`) nötig.
- Blockly (Scratchiope) setzt Stile per `<style>`-Element und `style`-Attribut → `style-src 'self' 'unsafe-inline'` nötig.
  Kein `eval`, kein `unsafe-eval`.
- Blockly nutzt `data:`-Bilder (Startflagge) → `img-src 'self' data:`.
- PDF-/CSV-Export: Download über `blob:`-Adressen im Lehrerbrowser.
Bitte mit einem echten Code im Browser prüfen: Theorie beantworten, Praxis im Editor (Blöcke ziehen), Abgabe,
im Lehrerbereich Live-Ansicht, „Automatisch korrigieren“ und PDF.

## 5. Reihenfolge
Punkt 1 → lehrkram-plattform `pruefwerk` nach `main` → lehrkram-tools `pruefwerk` nach `main` → Telegram „Einrichten“ und „Einspielen“.
Danach wird `main` in `entwicklung` zurückgeführt (macht die App), damit `entwicklung` wieder auf `main` aufbaut.
