# Auftrag an den Server-Claude: Schülerfirma (nur KGS Schwarmstedt)

Repo `semmikgs/lehrkram-tools`, Ordner `schuelerfirma/`, Adresse `/schuelerfirma/`.
Bitte erst prüfen (Branch `entwicklung`), Ergebnis in `SERVER-STATUS.md`, dann nach Oles OK einrichten.

## 1. Tool-Eintrag für Codes (Plattform-Handarbeit)
Die Kassen (iPads) melden sich mit Codes an. Dafür braucht es einen Eintrag in `kern.tool`:
```sql
insert into kern.tool (id, bereich, name, code_domain, pfad, bereiche, codes)
values ('schuelerfirma', 'schule', 'Schülerfirma', 'schuelerfirma.local', '/schuelerfirma/', '{schule}', true)
on conflict (id) do nothing;
```
Danach erscheint „Schülerfirma“ unter
`/konto/#gruppen` bei den Codes. Bitte prüfen, dass `Lehrkram.mitCode('schuelerfirma', …)` funktioniert.

## 2. Tool-SQL
Stand 16.12.: zusätzlich Produktgruppen, Lager, Einkauf (Tabellen `sf_gruppe`, `sf_einkauf`, `sf_einkauf_position`,
`sf_lagerbuchung`, Spalten `sf_produkt.gruppe`/`mindestbestand`). Lokal getestet: frische Installation zweimal und
Aktualisierung über den Stand vom 15.12. Einkaufsfotos liegen als `data:image/jpeg` (max. ~900 KB) in `sf_einkauf.bild`.

`server/setup.sql` (Präfix `sf_` im Schema `public`), per Telegram „Einspielen“.
Braucht lesend `kern.zugang`, `kern.mitglied`, `kern.lerngruppe`, `kern.freigabe`, `kern.admin`, `auth.users`
(alles in `security definer`-Funktionen mit `set search_path = ''`). Lokal zweimal gegen PostgreSQL 16 getestet.

## 3. Sichtbarkeit „nur KGS“ – neue Regel für die Plattform
Ole möchte Tools haben, die **nur der KGS Schwarmstedt** zur Verfügung stehen. Die Schülerfirma ist das erste.
Vorschlag, wie es auf dem Server gelten soll (bitte mit Ole abstimmen, dann als Regel in `TOOL-VORGABEN.md`):

1. **Steckbrief:** `"sichtbarkeit": "nur-kgs"` in `server/lehrkram.json` (wie bei /pruefwerk/; X-Robots-Tag setzt der Server beim Einrichten).
2. **Nicht gelistet:** Solche Tools kommen **nicht** in `seite/daten/tools.json` bzw. die öffentliche Startseite
   und nicht in die Suche. Verlinkt sind sie nur im Kontomenü/`/konto/#tools` für KGS-Konten
   (in `lib/lehrkram.js` neue Rolle `kgs`, im selben Stand enthalten) und im KGS-Digital-Portal (IServ).
3. **Keine Suchmaschinen:** Für die Adresse `X-Robots-Tag: noindex, nofollow` setzen (Caddy) und in
   `robots.txt` `Disallow: /schuelerfirma/`.
4. **Daten nur für KGS:** Die eigentliche Absicherung liegt in der Datenbank: Jede Funktion prüft
   KGS-Konto (`@kgsschwarmstedt.de`, freigeschaltet, oder Seiten-Admin). Kassen-Codes gelten nur,
   wenn die Lerngruppe einem KGS-Konto gehört. Die statischen Seiten selbst enthalten keine Daten.
5. **Optional später:** Zugriff auf die Seiten nur aus dem Schulnetz oder nach Anmeldung (Caddy-Regel) –
   dann müsste die Kasse offline weiter starten können (Service Worker `sw.js` ist vorhanden).

## 4. Service Worker
`/schuelerfirma/sw.js` (Bereich `/schuelerfirma/`) speichert die Seiten und `/lib/lehrkram.js` für den Offline-Start.
Bitte sicherstellen, dass `sw.js` ohne lange Cache-Zeit ausgeliefert wird (`Cache-Control: no-cache`) und die
CSP `worker-src 'self'` (bzw. `script-src 'self'`) zulässt. Bilder der Produkte sind `data:image/…`-Adressen
(wie die Vereinslogos), `img-src data:` muss also erlaubt bleiben.

## 5. Hinweis zu lib/lehrkram.js (kein Muss)
`Sitzung.erneuern()` meldet die Sitzung ab, wenn das Erneuern scheitert – **auch bei Netzausfall**.
Die Kasse fängt das selbst ab (stellt die Sitzung bei Netzfehlern wieder her). Besser wäre in der lib:
bei `TypeError` (kein Netz) die Sitzung behalten und nur bei Ablehnung durch den Server löschen.
