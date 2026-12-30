-- psql -v ON_ERROR_STOP=1 -f setup.sql -f setup.sql -f setup_test.sql  (Rollen anon, authenticated muessen existieren)
set role anon;
do $$
declare a text := repeat('a', 64); b text := repeat('b', 64); c text := repeat('c', 64); av jsonb := '{"art":"avatar","haut":2}'; z bigint; y bigint; j jsonb;
begin
  begin perform 1 from public.laggylegs_spieler; raise exception 'Tabelle offen'; exception when insufficient_privilege then null; end;
  begin perform public.laggylegs_wer(a); raise exception 'Hilfsfunktion offen'; exception when insufficient_privilege then null; end;
  z := public.laggylegs_profil_sichern(a, ' Ole ', av, '{"bilanz":{},"boese":1}', 0); assert z > 0;
  assert public.laggylegs_profil_holen(a) ->> 'name' = 'Ole' and public.laggylegs_profil_holen(a) -> 'stand' = '{"bilanz":{}}';
  assert public.laggylegs_profil_sichern(a, 'X', av, '{}', 0) = -1, 'neuerer Stand';
  y := public.laggylegs_profil_sichern(a, 'Ole', '{"art":"foto","daten":"data:image/jpeg;base64,/9j/AAAA"}', '{}', z); assert y >= z;
  assert public.laggylegs_profil_sichern(b, 'Kai', '{"art":"foto","daten":"data:image/svg+xml;base64,AAAA"}', '{}', 0) = -2, 'SVG';
  assert public.laggylegs_profil_sichern(b, 'Kai', '{"art":"avatar","haut":"<b>"}', '{}', 0) = -2;
  assert public.laggylegs_profil_sichern(b, 'Kai', null, '{}', 0) = -2 and public.laggylegs_profil_sichern(b, '', av, '{}', 0) = -2 and public.laggylegs_profil_sichern(b, repeat('x', 17), av, '{}', 0) = -2;
  assert public.laggylegs_profil_sichern(b, 'Kai', av, jsonb_build_object('bilanz', jsonb_build_object('x', repeat('x', 61000))), 0) = -2;
  assert public.laggylegs_profil_sichern(b, 'Kai', av, '{}', 5) = -4, 'geloescht';
  perform public.laggylegs_profil_sichern(b, 'Kai', av, '{}', 0), public.laggylegs_profil_sichern(c, 'Mia', av, '{}', 0);
  assert public.laggylegs_duell_anlegen(a, 'ABC234', 501, 3) = 'ok' and public.laggylegs_duell_anlegen(a, 'ABC234', 501, 3) = 'ok' and public.laggylegs_duell_anlegen(b, 'ABC234', 501, 3) = 'belegt';
  assert public.laggylegs_duell_anlegen(a, 'ABC235', 701, 3) = 'format' and public.laggylegs_duell_anlegen(repeat('f', 64), 'ABC235', 501, 3) = 'profil';
  assert public.laggylegs_duell_beitreten(a, 'ABC234') = 'eigen' and public.laggylegs_duell_beitreten(b, 'ABC234') = 'ok' and public.laggylegs_duell_beitreten(c, 'ABC234') = 'voll';
  assert public.laggylegs_duell_abgeben(c, 'ABC234', 't20') = 'unbekannt' and public.laggylegs_duell_abgeben(a, 'ABC234', '<x>') = 'format';
  assert public.laggylegs_duell_abgeben(a, 'ABC234', 't20.t20') = 'ok' and public.laggylegs_duell_abgeben(a, 'ABC234', 's1') = 'schon';
  j := public.laggylegs_duelle(b); assert j -> 'duelle' -> 0 ->> 'seinda' = 'true' and j -> 'duelle' -> 0 ->> 'sein' is null, 'Wuerfe zu frueh sichtbar';
  assert j::text not like '%aaaaaaaa%', 'Kennung sichtbar';
  assert public.laggylegs_duell_abgeben(b, 'ABC234', 's20') = 'ok'; j := public.laggylegs_duelle(b); assert j -> 'duelle' -> 0 ->> 'sein' = 't20.t20' and j -> 'duelle' -> 0 ->> 'mein' = 's20';
  assert public.laggylegs_duelle(b, array['ABC234']) -> 'duelle' -> 0 ->> 'sein' is null;
  assert public.laggylegs_duelle(c) = '{"duelle":[],"spieler":{}}' and public.laggylegs_duelle(repeat('f', 64)) is null;
  for i in 1..20 loop assert public.laggylegs_duell_beitreten(c, 'ZZZZZ' || (2 + i % 8)) = 'unbekannt'; end loop;
  assert public.laggylegs_duell_beitreten(c, 'ZZZZZZ') = 'warte';
  assert not public.laggylegs_duell_weg(c, 'ABC234') and public.laggylegs_duell_weg(a, 'ABC234');
  assert jsonb_array_length(public.laggylegs_duelle(a) -> 'duelle') = 0 and jsonb_array_length(public.laggylegs_duelle(b) -> 'duelle') = 1;
  -- Live
  assert public.laggylegs_live_anlegen(a, 'LLLLL2', 501, 3) = 'ok' and public.laggylegs_live_anlegen(b, 'LLLLL2', 501, 3) = 'belegt' and public.laggylegs_duell_anlegen(b, 'LLLLL2', 501, 3) = 'belegt';
  assert not (public.laggylegs_live_senden(a, 'LLLLL2', 0, 0, '{a:t20}') ->> 'ok')::boolean, 'ohne Gegner';
  assert public.laggylegs_live_stand(b, 'LLLLL2') is null and public.laggylegs_duell_beitreten(b, 'LLLLL2') = 'live' and public.laggylegs_duell_beitreten(b, 'LLLLL2') = 'live';
  assert public.laggylegs_live_senden(a, 'LLLLL2', 1, 0, '{a:t20,a:t20,a:s5}') = '{"ok":true,"version":2}';
  j := public.laggylegs_live_senden(b, 'LLLLL2', 1, 0, '{b:t20}'); assert j ->> 'ok' = 'false' and j ->> 'version' = '2' and jsonb_array_length(j -> 'ev') = 3, 'veraltet';
  assert (public.laggylegs_live_senden(b, 'LLLLL2', 2, 2, '{b:s1}') ->> 'ok') = 'false', 'fremden Wurf loeschen';
  assert (public.laggylegs_live_senden(b, 'LLLLL2', 2, 3, '{a:s1}') ->> 'ok') = 'false' and (public.laggylegs_live_senden(b, 'LLLLL2', 2, 3, '{b:<x>}') ->> 'ok') = 'false' and (public.laggylegs_live_senden(b, 'LLLLL2', 2, 3, array[null]::text[]) ->> 'ok') = 'false';
  assert (public.laggylegs_live_senden(a, 'LLLLL2', 2, 2, '{a:s20}') ->> 'ok') = 'true', 'Korrektur';
  assert public.laggylegs_live_stand(b, 'LLLLL2', 2) -> 'ev' = '["a:t20","a:t20","a:s20"]' and public.laggylegs_live_stand(b, 'LLLLL2', 3) -> 'ev' is null and public.laggylegs_live_stand(b, 'LLLLL2') -> 'gegner' ->> 'name' = 'Ole';
  assert public.laggylegs_live_stand(c, 'LLLLL2') is null and not public.laggylegs_live_weg(c, 'LLLLL2') and public.laggylegs_live_weg(b, 'LLLLL2') and public.laggylegs_live_stand(a, 'LLLLL2') is null;
  assert public.laggylegs_profil_loeschen(a) and jsonb_array_length(public.laggylegs_duelle(b) -> 'duelle') = 0;
  for i in 1..40 loop assert public.laggylegs_duell_anlegen(b, 'BBBB' || chr(65 + i % 8) || (2 + i / 8), 501, 1) = 'ok', i; end loop;
  assert public.laggylegs_duell_anlegen(b, 'CCCCCC', 501, 1) = 'viele';
  for i in 1..70 loop z := public.laggylegs_profil_sichern(lpad(i::text, 64, '0'), 'N', av, '{}', 0); end loop; assert z = -3, 'Bremse';
end $$;
reset role;
update public.laggylegs_spieler set angelegt = now() - interval '40 days', benutzt = now() - interval '40 days' where kennung = lpad('1', 64, '0');
update public.laggylegs_spieler set angelegt = now() - interval '60 days', benutzt = now() - interval '40 days' where kennung = lpad('2', 64, '0');
update public.laggylegs_spieler set angelegt = now() - interval '2 hours' where kennung !~ '^0+[12]$';
set role anon; select public.laggylegs_profil_sichern(repeat('d', 64), 'D', '{"art":"avatar"}', '{}', 0) > 0 as neu; reset role;
do $$ begin assert not exists (select 1 from public.laggylegs_spieler where kennung = lpad('1', 64, '0')) and exists (select 1 from public.laggylegs_spieler where kennung = lpad('2', 64, '0')), 'Aufraeumen'; end $$;
truncate public.laggylegs_spieler cascade;
\echo 'SQL: alles ok'
