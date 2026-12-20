# Auftrag an den Server-Claude: Schülerfirma (nur KGS Schwarmstedt) und interner Bereich /intern/

## Stand 20.12.2026 – NEU: interner Bereich `/intern/` und Umzug der Schülerfirma (Wunsch von Ole)
Ole möchte KGS-interne Tools so ablegen, dass **die Seiten selbst** nicht öffentlich abrufbar sind.
Die Schülerfirma zieht nach **`/intern/schuelerfirma/williscafe/`** (Startseite mit „Verkaufen“ und „Verwaltung“,
Kasse unter `kasse/`, Verwaltung unter `verwaltung/`). Beschreibung für alle Tools: `TOOL-VORGABEN.md` Abschnitt 12 (Plattform, entwicklung).

### A. Plattform (lehrkram-plattform `entwicklung`, Handarbeit)
1. **`sql/012_intern.sql`** einspielen (nach 011): `kern.intern_darf(p_uri)` und `kern.intern_tools()`.
   Lokal zweimal getestet: Admin alles; KGS-Lehrkraft alle Tools, nicht die Übersicht; Code-Konto nur das eigene Tool
   (`kern.tool.pfad` ist Anfang der Adresse, Zugang aktiv); `..` abgelehnt; anon ohne Ausführungsrecht.
2. **`lib/lehrkram.js`**: setzt Cookie **`lk_intern`** = Access-Token (Lehrkraft vor Code-Konto), `Path=/intern/`, `SameSite=Lax`,
   `Secure` (https), läuft mit dem Token ab, wird bei jeder Sitzungsänderung/Erneuerung neu gesetzt, beim Abmelden gelöscht.
   Neu `Lehrkram.intern.{cookie, erneuern, sitzung}`. Menüeintrag Schülerfirma zeigt auf die neue Adresse.
3. **`seite/anmelden/`** (öffentlich): `/anmelden/?weiter=/intern/…` erneuert gespeicherte Sitzungen still und leitet zurück;
   sonst Anmeldung mit Code (Tool aus `kern.tool.pfad`) oder Lehrkraft-Konto. `weiter` nur `/intern/…`. Ein `?code=` in `weiter` meldet direkt an.
4. **`intern/`** (Ordner im Plattform-Repo) = Übersicht unter `/intern/` (nur Seiten-Admin, liest `kern.intern_tools()`).
5. robots.txt (`/intern/`, `/anmelden/`), Datenschutz (Cookie `lk_intern`, Schülerfirma-Adresse), TOOL-VORGABEN Abschnitt 12.

### B. Caddy (Vorschlag – bitte nach eurem Aufbau umsetzen)
```
handle /intern/* {
    forward_auth <PostgREST/Kong intern> {
        uri /rest/v1/rpc/intern_darf?p_uri={http.request.uri.path}
        method GET
        header_up Authorization "Bearer {http.request.cookie.lk_intern}"
        header_up apikey <sb_publishable_…>
        header_up Accept-Profile kern
        @nein status 4xx 5xx
        handle_response @nein {
            redir * /anmelden/?weiter={http.request.uri} 302
        }
    }
    # /intern/ (genau) und /intern/*.js|css aus lehrkram-plattform/intern/,
    # /intern/schuelerfirma/williscafe/ aus lehrkram-tools/schuelerfirma/ (wie bisher: server/, *.md usw. sperren)
    header X-Robots-Tag "noindex, nofollow"
    header Cache-Control "private, no-store"   # Seiten nicht in geteilten Caches
}
```
- Jede Antwort ≠ 2xx von `intern_darf` = gesperrt (ohne Cookie antwortet PostgREST 401). `weiter` bitte URL-kodiert.
- `/lib/lehrkram.js`, `/anmelden/`, `/konto/` und die APIs bleiben öffentlich.
- Service Worker der Kasse (`kasse/sw.js`, Version `sf-kasse-7`) speichert umgeleitete Antworten nicht und nimmt dann die Kopie.

### C. Tool-Eintrag (Handarbeit) – Pfad ist jetzt der Tool-Ordner unter /intern/
```sql
insert into kern.tool (id, bereich, name, code_domain, pfad, bereiche, codes)
values ('schuelerfirma', 'schule', 'Schülerfirma', 'schuelerfirma.local', '/intern/schuelerfirma/williscafe/', '{schule}', true)
on conflict (id) do update set pfad = excluded.pfad;
```
Die QR-Codes der Codestreifen zeigen damit auf die Startseite, die mit `?code=` direkt zur Kasse weiterleitet.

### D. Tool-SQL
`server/setup.sql` unverändert im Ablauf (nach 011 per „Einspielen“); neu seit dem letzten Prüfstand: „An Kassen senden“
(`sf_firma.kasse_version/kasse_daten/kasse_gesendet/kasse_von`, `sf_l_kasse_senden`, `sf_l_kasse_status`, `sf_kasse_version`),
Seiten-Admin hat in jeder Firma alle Rechte (`sf_meine_firma`, `sf_rollen`, `sf_l_start`), `sf_a_lehrkraft_entfernen`,
`sf_a_lehrkraft_funktionen`, `sf_produkt.symbol`, Freischaltungen, Einkauf einfach, Tagesabschluss. Lokal zweimal (frisch + Aktualisierung) getestet.

### Reihenfolge nach Prüfung und Oles OK
011 + 012 einspielen, Edge Function ausrollen → `kern.tool` 'schuelerfirma' (C) → Caddy `/intern/` (B) →
plattform `entwicklung` nach `main` → tools `entwicklung` nach `main` → „Einrichten“ (Adresse `/intern/schuelerfirma/williscafe/`), „Einspielen“ →
Ole legt als Seiten-Admin „Willis Café“ an.

---
## Frühere Stände

Repo `semmikgs/lehrkram-tools`, Ordner `schuelerfirma/`, Adresse `/schuelerfirma/`.
Bitte erst prüfen (Branch `entwicklung`), Ergebnis in `SERVER-STATUS.md`, dann nach Oles OK einrichten.

## Stand 17.12.2026 – Befund vom 16.12. behoben (Umbau nach Absprache mit Ole)
- Die Firma hängt an **keiner** Lerngruppe mehr: `sf_firma.lerngruppe` entfällt (Übernahme-Block in setup.sql).
  Team-Gruppen stehen in `sf_firma_gruppe` mit `on delete cascade` → Lerngruppe löschen oder Konto löschen
  blockiert nichts mehr, Belege/Lager/Einkäufe bleiben bei der Firma.
- Firma legt der **Seiten-Admin** an (`sf_a_firma_anlegen`, `sf_a_lehrkraft`); Lehrkräfte mit Rollen
  `leitung`, `finanzen`, `verkauf`, `personal` (Prüfung in `sf_pruefen`; die letzte Leitung bleibt).
- Jede:r Verkäufer:in hat einen **eigenen Code** (Mitglied einer verknüpften Lerngruppe). Belege tragen, wer verkauft hat;
  Belege einer Vorgängerin am selben Gerät werden mit deren Namen angenommen, wenn deren Code zur Firma gehört.

## 1. Plattform (Handarbeit): lehrkram-plattform `entwicklung`
- **`sql/011_gemeinsame_gruppen.sql`** – gemeinsame Lerngruppen: `kern.gruppe_lehrkraft`, `kern.meine_gruppe` erweitert,
  neue Policies für `kern.lerngruppe` (lesen/ändern alle Lehrkräfte der Gruppe, löschen nur Gründerin, `update` nur `name, archiviert`),
  Funktionen `gruppe_lehrkraefte`, `gruppe_lehrkraft_hinzufuegen`, `gruppe_lehrkraft_entfernen`, `gruppe_uebergeben`,
  Trigger vor dem Löschen eines Lehrkraft-Kontos: gemeinsame Gruppen gehen an die am längsten dabei Lehrkraft.
  Lokal getestet (PostgreSQL 16, zweimal, Rechte-Tests).
- **`functions/lehrkram-codes/index.ts`** (konto_loeschen): Codes gemeinsamer Gruppen werden nicht mehr gelöscht. Edge Function neu ausrollen.
- **`/konto/`**: Karte „Lehrkräfte dieser Gruppe“ (hinzufügen, entfernen, verlassen, übergeben); „Gruppe löschen“ nur für die Gründerin.
  Nicht im Browser gegen echte Daten getestet – bitte im Testbrowser prüfen.
- Datenschutz Abschnitt 6 (gemeinsame Gruppen) und 6d (Verkäufer:innen werden gespeichert) angepasst.

## 2. Tool-Eintrag für Codes (Handarbeit)
```sql
insert into kern.tool (id, bereich, name, code_domain, pfad, bereiche, codes)
values ('schuelerfirma', 'schule', 'Schülerfirma', 'schuelerfirma.local', '/schuelerfirma/', '{schule}', true)
on conflict (id) do nothing;
```

## 3. Tool-SQL
`server/setup.sql` (Präfix `sf_`, Schema `public`), per Telegram „Einspielen“, **nach** 011.
Lokal getestet: frische Installation zweimal, Aktualisierung über den Stand vom 15./16.12., Rechte je Rolle,
Nicht-KGS-Konten, Verkäufer-Wechsel, Löschen von Lerngruppe und Konto (Firma bleibt).
Rechte: Schleife am Ende entzieht allen `sf_*`-Funktionen die Rechte und gibt nur `sf_kasse_*`, `sf_l_*`, `sf_a_*` an `authenticated`.

## 4. Sichtbarkeit „nur KGS“
`"sichtbarkeit": "nur-kgs"` im Steckbrief (X-Robots-Tag beim Einrichten), robots.txt und Datenschutz im Plattform-Repo.

## 5. Service Worker
`/schuelerfirma/sw.js` (Version `sf-kasse-2`); laut Prüfung vom 16.12. keine Serveränderung nötig.

## Reihenfolge nach Prüfung und Oles OK
011 einspielen + Edge Function ausrollen → `kern.tool` 'schuelerfirma' → plattform `entwicklung` nach `main` →
tools `entwicklung` nach `main` → Telegram „Einrichten“, „Einspielen“ → Ole legt als Seiten-Admin „Willis Café“ an.
