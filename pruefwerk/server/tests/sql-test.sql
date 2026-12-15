-- Ablauf-Test gegen die nachgebaute Plattform (psql -v ON_ERROR_STOP=1)
\set QUIET on
insert into kern.tool values ('pruefwerk') on conflict do nothing;
insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'lehrer@kgsschwarmstedt.de'),
  ('22222222-2222-2222-2222-222222222222', 'fremd@example.org'),
  ('33333333-3333-3333-3333-333333333333', 'kollege@kgsschwarmstedt.de'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'code1@pruefwerk.local'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'code2@pruefwerk.local') on conflict do nothing;
insert into kern.freigabe values ('11111111-1111-1111-1111-111111111111', 'schule', 'aktiv'),
  ('22222222-2222-2222-2222-222222222222', 'schule', 'aktiv'), ('33333333-3333-3333-3333-333333333333', 'schule', 'aktiv') on conflict do nothing;
insert into kern.lerngruppe (id, besitzer, name) values ('99999999-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test 10a') on conflict do nothing;
insert into kern.mitglied (id, gruppe, alias, position) values
  ('88888888-0000-0000-0000-000000000001', '99999999-0000-0000-0000-000000000001', 'Max M.', 1),
  ('88888888-0000-0000-0000-000000000002', '99999999-0000-0000-0000-000000000001', 'Lea K.', 2),
  ('88888888-0000-0000-0000-000000000003', '99999999-0000-0000-0000-000000000001', 'Tom S.', 3) on conflict do nothing;
insert into kern.zugang values ('aaaaaaaa-0000-0000-0000-000000000001', '88888888-0000-0000-0000-000000000001', 'pruefwerk', 'TESTAAAA', true),
  ('aaaaaaaa-0000-0000-0000-000000000002', '88888888-0000-0000-0000-000000000002', 'pruefwerk', 'TESTBBBB', true) on conflict do nothing;

-- kleine Test-Vorlage (die echten Vorlagen liegen nur in der Datenbank)
insert into public.pw_vorlage (id, besitzer, titel, inhalt, loesung) values ('6f1c2a10-1c11-4c0a-9a10-ca11e0e00010', null, 'Test',
  '{"titel":"Test","versionen":{"A":{"theorie":[{"id":"T1","typ":"einfach","punkte":1,"text":"?","optionen":[{"id":"a","text":"x"},{"id":"b","text":"y"}]}],"praxis":[]},"B":{"theorie":[{"id":"T1","typ":"einfach","punkte":1,"text":"?","optionen":[{"id":"a","text":"x"},{"id":"b","text":"y"}]}],"praxis":[]}}}',
  '{"notenschluessel":[{"note":"1","ab":88}],"versionen":{"A":{"T1":{"richtig":"b"}},"B":{"T1":{"richtig":"a"}}}}') on conflict (id) do nothing;
create temp table merk (k text primary key, v text);
grant all on merk to authenticated;

set role authenticated;
-- Lehrkraft
set test.uid = '11111111-1111-1111-1111-111111111111';
select jsonb_array_length(public.pw_l_vorlagen()) as vorlagen \gset
\echo Vorlagen: :vorlagen
insert into merk select 'arbeit', public.pw_l_arbeit_anlegen('6f1c2a10-1c11-4c0a-9a10-ca11e0e00010', '99999999-0000-0000-0000-000000000001', 'Test-Arbeit', 'abwechselnd');
select v as arbeit from merk where k = 'arbeit' \gset
select string_agg(t->>'alias' || '=' || (t->>'version'), ' ') as versionen from jsonb_array_elements(public.pw_l_fortschritt(:'arbeit')->'teilnahmen') t \gset
\echo Versionen: :versionen
select public.pw_l_version(:'arbeit', '88888888-0000-0000-0000-000000000003', 'A')->>'ok' as ok \gset
-- Schüler vor dem Start: keine Arbeit
set test.uid = 'aaaaaaaa-0000-0000-0000-000000000001';
select coalesce(public.pw_s_start()->>'arbeit', 'keine') as vorher \gset
\echo Schüler vor Start: :vorher
set test.uid = '11111111-1111-1111-1111-111111111111';
select public.pw_l_status(:'arbeit', 'laeuft')->>'status' as st \gset
\echo Status: :st
-- Schüler 1
set test.uid = 'aaaaaaaa-0000-0000-0000-000000000001';
select s->>'version' as version, s->>'alias' as alias, (s->'aufgaben'->'theorie'->0->>'id') as erste,
       (s::text like '%"richtig"%') as loesung_sichtbar from (select public.pw_s_start() s) x \gset
\echo Schüler 1: :alias Version :version erste Aufgabe :erste Lösung sichtbar: :loesung_sichtbar
select public.pw_s_speichern(:'arbeit', 'theorie', 'T1', '"b"')->>'ok' as ok \gset
select public.pw_s_speichern(:'arbeit', 'theorie', 'T6', '"12"')->>'ok' as ok \gset
select public.pw_s_theorie_fertig(:'arbeit')->>'ok' as ok \gset
\set ON_ERROR_STOP off
\echo erwarteter Fehler (Theorie abgeschlossen):
select public.pw_s_speichern(:'arbeit', 'theorie', 'T2', '"a"');
\set ON_ERROR_STOP on
select public.pw_s_speichern(:'arbeit', 'praxis', 'P1', '{"format":"calliope-bloecke","workspace":{}}')->>'ok' as ok \gset
select public.pw_s_abgeben(:'arbeit')->>'ok' as ok \gset
\set ON_ERROR_STOP off
\echo erwarteter Fehler (schon abgegeben):
select public.pw_s_speichern(:'arbeit', 'praxis', 'P1', '{}');
\echo erwarteter Fehler (Tabelle direkt lesen):
select count(*) from public.pw_teilnahme;
\echo erwarteter Fehler (Lehrerfunktion als Schüler):
select public.pw_l_arbeit(:'arbeit');
\set ON_ERROR_STOP on
-- fremde Lehrkraft (nicht KGS) und Kollege (KGS, aber nicht Besitzer)
\set ON_ERROR_STOP off
set test.uid = '22222222-2222-2222-2222-222222222222';
\echo erwarteter Fehler (nicht KGS):
select public.pw_l_vorlagen();
set test.uid = '33333333-3333-3333-3333-333333333333';
\echo erwarteter Fehler (fremde Arbeit):
select public.pw_l_arbeit(:'arbeit');
\echo erwarteter Fehler (fremde Lerngruppe):
select public.pw_l_arbeit_anlegen('6f1c2a10-1c11-4c0a-9a10-ca11e0e00010', '99999999-0000-0000-0000-000000000001', 'x', 'A');
\set ON_ERROR_STOP on
-- Lehrkraft: Fortschritt, Zurückgeben, Bewertung
set test.uid = '11111111-1111-1111-1111-111111111111';
select string_agg((t->>'alias') || ': ' || coalesce(t->>'abgegeben', 'offen') || ' theorie=' || (t->'theorie')::text || ' praxis=' || (t->'praxis')::text, E'\n') as fs
  from jsonb_array_elements(public.pw_l_fortschritt(:'arbeit')->'teilnahmen') t \gset
\echo :fs
select public.pw_l_zurueckgeben(:'arbeit', '88888888-0000-0000-0000-000000000001', 'theorie')->>'ok' as ok \gset
set test.uid = 'aaaaaaaa-0000-0000-0000-000000000001';
select public.pw_s_speichern(:'arbeit', 'theorie', 'T2', '"a"')->>'ok' as nach_rueckgabe \gset
\echo Speichern nach Rückgabe: :nach_rueckgabe
select public.pw_s_stand(:'arbeit')::text as stand \gset
\echo Stand: :stand
select public.pw_s_abgeben(:'arbeit')->>'ok' as ok \gset
set test.uid = '11111111-1111-1111-1111-111111111111';
select public.pw_l_auto_speichern(:'arbeit', '[{"mitglied":"88888888-0000-0000-0000-000000000001","auto":{"T1":{"punkte":1,"max":1}}}]') as n \gset
\echo Bewertungen gespeichert: :n
select public.pw_l_korrektur_speichern(:'arbeit', '88888888-0000-0000-0000-000000000001', '{"aufgaben":{"P1":{"punkte":5,"bemerkung":"gut"}}}')->>'ok' as ok \gset
select public.pw_l_einstellungen(:'arbeit', 'Neuer Titel', '{"notenschluessel":[{"note":"1","ab":90}]}')->>'ok' as ok \gset
select a->>'titel' as titel, jsonb_array_length(a->'teilnahmen') as tn, a->'teilnahmen'->0->'korrektur'->'aufgaben'->'P1'->>'punkte' as kp,
       a->'einstellungen'->'notenschluessel'->0->>'ab' as ab, (a->'loesung'->'versionen'->'A'->'T1'->>'richtig') as loesung
  from (select public.pw_l_arbeit(:'arbeit') a) x \gset
\echo Arbeit: :titel Teilnehmer :tn Korrektur P1 :kp Schlüssel :ab Lösung T1 :loesung
-- neues Mitglied kommt automatisch dazu
reset role;
insert into kern.mitglied (id, gruppe, alias, position) values ('88888888-0000-0000-0000-000000000004', '99999999-0000-0000-0000-000000000001', 'Neu N.', 4) on conflict do nothing;
set role authenticated;
select jsonb_array_length(public.pw_l_fortschritt(:'arbeit')->'teilnahmen') as tn2 \gset
\echo Teilnehmer nach neuem Mitglied: :tn2
-- Server-Korrektur (als Datenbank-Besitzer)
reset role;
set test.uid = '';
select jsonb_array_length(public.pw_server_offen()->'arbeiten') as offen \gset
\echo Server offen (Arbeiten): :offen
select public.pw_server_bewertung(jsonb_build_object('bewertungen', jsonb_build_array(jsonb_build_object('arbeit', :'arbeit', 'mitglied', '88888888-0000-0000-0000-000000000001', 'auto', '{"T1":{"punkte":1}}'::jsonb)), 'zusammenfassung', '1 Arbeit korrigiert')) as meldung \gset
\echo Server-Meldung: :meldung
select jsonb_array_length(public.pw_server_offen()->'arbeiten') as offen2 \gset
\echo Danach offen: :offen2
set role authenticated;
\set ON_ERROR_STOP off
\echo erwarteter Fehler (Serverfunktion als Lehrkraft):
set test.uid = '11111111-1111-1111-1111-111111111111';
select public.pw_server_offen();
\set ON_ERROR_STOP on
select public.pw_l_status(:'arbeit', 'beendet')->>'status' as st \gset
\echo Status: :st
set test.uid = 'aaaaaaaa-0000-0000-0000-000000000002';
select coalesce(public.pw_s_start()->>'arbeit', 'keine') as nachher \gset
\echo Schüler 2 nach Ende: :nachher
set test.uid = '11111111-1111-1111-1111-111111111111';
select public.pw_l_arbeit_loeschen(:'arbeit');
select jsonb_array_length(public.pw_l_arbeiten()) as rest \gset
\echo Arbeiten nach Löschen: :rest
