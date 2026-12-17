# Auftrag an den Server-Claude: Schülerfirma (nur KGS Schwarmstedt)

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
