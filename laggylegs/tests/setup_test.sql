-- psql -v ON_ERROR_STOP=1 -f setup.sql -f setup.sql -f setup_test.sql  (Rollen anon, authenticated muessen existieren)
set role anon;
do $$
declare a text := repeat('a', 64); b text := repeat('b', 64); c text := repeat('c', 64); av jsonb := '{"art":"avatar","haut":2}'; z bigint; y bigint; j jsonb;
begin
  begin perform 1 from public.laggylegs_spieler; raise exception 'Tabelle offen'; exception when insufficient_privilege then null; end;
  begin perform public.laggylegs_wer(a); raise exception 'Hilfsfunktion offen'; exception when insufficient_privilege then null; end;
  z := public.laggylegs_profil_sichern(a, ' Ole ', av, '{"bilanz":{},"boese":1,"tag":{"zaehler":27}}', 0); assert z > 0;
  assert public.laggylegs_profil_holen(a) ->> 'name' = 'Ole' and public.laggylegs_profil_holen(a) -> 'stand' = '{"bilanz":{},"tag":{"zaehler":27}}';
  assert public.laggylegs_profil_sichern(a, 'X', av, '{}', 0) = -1, 'neuerer Stand';
  y := public.laggylegs_profil_sichern(a, 'Ole', '{"art":"avatar","haut":3}', '{}', z); assert y >= z;
  assert public.laggylegs_profil_sichern(b, 'Kai', '{"art":"foto","daten":"data:image/jpeg;base64,/9j/AAAA"}', '{}', 0) = -2, 'Foto';
  assert public.laggylegs_profil_sichern(b, 'Kai', '{"haut":1}', '{}', 0) = -2, 'ohne Art';
  assert public.laggylegs_profil_sichern(b, 'Kai', '{"art":"avatar","haut":"<b>"}', '{}', 0) = -2;
  assert public.laggylegs_profil_sichern(b, 'Kai', null, '{}', 0) = -2 and public.laggylegs_profil_sichern(b, '', av, '{}', 0) = -2 and public.laggylegs_profil_sichern(b, repeat('x', 17), av, '{}', 0) = -2;
  assert public.laggylegs_profil_sichern(b, 'Kai', av, jsonb_build_object('bilanz', jsonb_build_object('x', repeat('x', 61000))), 0) = -2;
  assert public.laggylegs_profil_sichern(b, 'Kai', av, '{}', 5) = -4, 'geloescht';
  perform public.laggylegs_profil_sichern(b, 'Kai', av, '{}', 0), public.laggylegs_profil_sichern(c, 'Mia', av, '{}', 0);
  -- Laggy
  assert public.laggylegs_runde_anlegen(a, 'ABC234', false, 501, 3) = 'ok' and public.laggylegs_runde_anlegen(a, 'ABC234', false, 501, 3) = 'ok' and public.laggylegs_runde_anlegen(b, 'ABC234', true, 501, 3) = 'belegt';
  assert public.laggylegs_runde_anlegen(a, 'ABC235', false, 701, 3) = 'format' and public.laggylegs_runde_anlegen(repeat('f', 64), 'ABC235', false, 501, 3) = 'profil';
  assert public.laggylegs_runde_melden(a, 'ABC234', 2) and not public.laggylegs_runde_melden(b, 'ABC234', 2);
  j := public.laggylegs_runde_vorschau(b, 'ABC234'); assert j -> 'spieler' -> 0 ->> 'leg' = '2' and j -> 'spieler' -> 0 ->> 'fertig' = 'false' and j ->> 'dabei' = 'false' and j ->> 'live' = 'false';
  assert public.laggylegs_runde_stand(b, 'ABC234') is null, 'fremde Runde'; assert public.laggylegs_runde_chat(b, 'ABC234', 'hi') = 'unbekannt';
  assert public.laggylegs_runde_beitreten(b, 'ABC234') = 'ok' and public.laggylegs_runde_beitreten(b, 'ABC234') = 'ok' and public.laggylegs_runde_beitreten(c, 'ABC234') = 'ok';
  assert public.laggylegs_runde_abgeben(repeat('9', 64), 'ABC234', 't20') = 'profil' and public.laggylegs_runde_abgeben(a, 'ABC234', '<x>') = 'format' and public.laggylegs_runde_abgeben(a, 'ABC999', 't20') = 'unbekannt';
  assert public.laggylegs_runde_abgeben(a, 'ABC234', 't20.t20') = 'ok' and public.laggylegs_runde_abgeben(a, 'ABC234', 's1') = 'schon';
  j := public.laggylegs_runden(b); assert j -> 0 -> 'spieler' -> 0 ->> 'fertig' = 'true' and j::text not like '%t20%' and public.laggylegs_runde_stand(b, 'ABC234')::text not like '%t20%', 'Wuerfe zu frueh sichtbar';
  assert j::text not like '%aaaaaaaa%' and public.laggylegs_runde_vorschau(b, 'ABC234')::text not like '%aaaaaaaa%', 'Kennung sichtbar';
  assert public.laggylegs_runde_abgeben(b, 'ABC234', 's20') = 'ok'; j := public.laggylegs_runden(b); assert j -> 0 -> 'spieler' -> 0 ->> 'ev' = 't20.t20' and j -> 0 ->> 'mein' = 's20' and j -> 0 -> 'spieler' -> 2 ->> 'ev' is null;
  assert public.laggylegs_runden(b, '{"ABC234":2}')::text not like '%t20%' and public.laggylegs_runden(b, '{"ABC234":1}')::text like '%t20%';
  assert public.laggylegs_runden(c)::text not like '%t20%', 'Dritter hat noch nicht abgegeben'; assert public.laggylegs_runden(repeat('f', 64)) is null;
  -- Chat
  assert public.laggylegs_runde_chat(a, 'ABC234', E'  Gut\n Wurf!  ') = 'ok' and public.laggylegs_runde_chat(a, 'ABC234', '  ') = 'format' and public.laggylegs_runde_chat(a, 'ABC234', repeat('x', 201)) = 'format';
  j := public.laggylegs_runde_stand(b, 'ABC234'); assert j -> 'chat' -> 0 ->> 'text' = 'Gut Wurf!' and j -> 'chat' -> 0 ->> 'von' = j -> 'spieler' -> 0 ->> 'id' and j ->> 'ich' = j -> 'spieler' -> 1 ->> 'id';
  assert jsonb_array_length(public.laggylegs_runde_stand(b, 'ABC234', -1, (j -> 'chat' -> 0 ->> 'id')::bigint) -> 'chat') = 0;
  for i in 1..14 loop assert public.laggylegs_runde_chat(a, 'ABC234', 'x') = 'ok'; end loop; assert public.laggylegs_runde_chat(a, 'ABC234', 'x') = 'viele';
  -- Verlassen: mit Spiel bleibt es fuer andere, ohne wird der Platz frei
  assert public.laggylegs_runde_weg(a, 'ABC234') and public.laggylegs_runde_weg(c, 'ABC234') and not public.laggylegs_runde_weg(c, 'ABC234');
  assert public.laggylegs_runden(a) = '[]' and jsonb_array_length(public.laggylegs_runden(b) -> 0 -> 'spieler') = 2;
  -- Falsche Codes
  for i in 1..20 loop assert public.laggylegs_runde_vorschau(c, 'ZZZZZ' || (2 + i % 8)) = '{"fehler":"unbekannt"}'; end loop;
  assert public.laggylegs_runde_vorschau(c, 'ABC234') = '{"fehler":"warte"}' and public.laggylegs_runde_beitreten(c, 'ABC234') = 'warte';
  -- Gast am selben Geraet
  begin perform 1 from public.laggylegs_gast; raise exception 'Tabelle offen'; exception when insufficient_privilege then null; end;
  assert public.laggylegs_gast_zeigen(repeat('9', 64), 'GASTAAA2') = 'profil' and public.laggylegs_gast_zeigen(b, 'gast') = 'format';
  assert public.laggylegs_gast_zeigen(b, 'GASTAAA2') = 'ok' and public.laggylegs_gast_zeigen(b, 'GASTAAA3') = 'ok' and public.laggylegs_gast_zeigen(a, 'GASTAAA3') = 'belegt';
  assert public.laggylegs_gast_holen(a, 'GASTAAA2') = '{"fehler":"unbekannt"}', 'alter Code verfaellt'; assert public.laggylegs_gast_holen(b, 'GASTAAA3') = '{"fehler":"selbst"}';
  assert public.laggylegs_gast_abgeben(a, 'GASTAAA3', 501, 1, 1, 't20') = 'unbekannt', 'nicht eingeloest';
  j := public.laggylegs_gast_holen(a, 'GASTAAA3'); assert j ->> 'name' = 'Kai' and (select count(*) from jsonb_object_keys(j)) = 2, 'nur Name und Bild';
  assert public.laggylegs_gast_holen(a, 'GASTAAA3') = j, 'wiederholbar'; assert public.laggylegs_gast_spiele(b, 'GASTAAA3') = '{"bei":"Ole","spiele":[]}'; assert public.laggylegs_gast_spiele(a, 'GASTAAA3') ->> 'bei' is null;
  assert public.laggylegs_gast_abgeben(b, 'GASTAAA3', 501, 1, 1, 't20') = 'unbekannt' and public.laggylegs_gast_abgeben(a, 'GASTAAA3', 501, 1, 2, 't20') = 'format' and public.laggylegs_gast_abgeben(a, 'GASTAAA3', 501, 1, 1, '<b>') = 'format';
  assert public.laggylegs_gast_abgeben(a, 'GASTAAA3', 501, 1, 1, 't20.s5') = 'ok' and public.laggylegs_gast_abgeben(a, 'GASTAAA3', 501, 1, 1, 's1') = 'schon'; assert public.laggylegs_gast_holen(a, 'GASTAAA3') = '{"fehler":"alt"}', 'nur ein Spiel';
  j := public.laggylegs_gast_spiele(b) -> 'spiele' -> 0; assert j ->> 'ev' = 't20.s5' and j ->> 'name' = 'Ole' and j ->> 'platz' = '1'; assert public.laggylegs_gast_spiele(b, null, '{GASTAAA3}') -> 'spiele' = '[{"code":"GASTAAA3"}]';
  assert not public.laggylegs_gast_weg(a, 'GASTAAA3') and public.laggylegs_gast_weg(b, 'GASTAAA3') and jsonb_array_length(public.laggylegs_gast_spiele(b) -> 'spiele') = 0;
  assert public.laggylegs_gast_zeigen(c, 'GASTCCC2') = 'ok' and public.laggylegs_gast_zeigen(b, 'GASTAAA4') = 'ok' and public.laggylegs_gast_holen(a, 'GASTAAA4') ->> 'name' = 'Kai';
  reset role; update public.laggylegs_gast set angelegt = now() - interval '121 seconds'; set role anon;
  assert public.laggylegs_gast_holen(a, 'GASTCCC2') = '{"fehler":"alt"}', 'zwei Minuten'; assert public.laggylegs_gast_abgeben(a, 'GASTAAA4', 301, 3, 0, 't20') = 'ok', 'Spiel darf laenger dauern';
  reset role; update public.laggylegs_gast set zeit = zeit - interval '91 days', angelegt = now() - interval '2 hours'; perform public.laggylegs_putzen(); assert (select count(*) from public.laggylegs_gast) = 0, 'Gast aufraeumen'; set role anon;
  -- Live
  assert public.laggylegs_runde_anlegen(a, 'LLLLL2', true, 501, 3) = 'ok'; assert public.laggylegs_runde_bereit(a, 'LLLLL2', true); assert (public.laggylegs_runde_stand(a, 'LLLLL2') ->> 'gestartet') = 'false', 'allein startet nicht';
  for i in 1..6 loop z := public.laggylegs_profil_sichern(lpad(i::text, 64, '7'), 'P' || i, av, '{}', 0); end loop;
  for i in 1..5 loop assert public.laggylegs_runde_beitreten(lpad(i::text, 64, '7'), 'LLLLL2') = 'ok'; end loop; assert public.laggylegs_runde_beitreten(lpad('6', 64, '7'), 'LLLLL2') = 'voll';
  assert public.laggylegs_runde_weg(lpad('1', 64, '7'), 'LLLLL2') and public.laggylegs_runde_weg(lpad('2', 64, '7'), 'LLLLL2') and public.laggylegs_runde_weg(lpad('3', 64, '7'), 'LLLLL2');
  assert not (public.laggylegs_runde_senden(a, 'LLLLL2', 9, 0, '{0:t20}') ->> 'ok')::boolean, 'noch nicht gestartet';
  assert public.laggylegs_runde_bereit(lpad('4', 64, '7'), 'LLLLL2', true) and (public.laggylegs_runde_stand(a, 'LLLLL2') ->> 'gestartet') = 'false'; assert public.laggylegs_runde_bereit(lpad('5', 64, '7'), 'LLLLL2', true);
  j := public.laggylegs_runde_stand(a, 'LLLLL2'); assert j ->> 'gestartet' = 'true' and j ->> 'anzahl' = '3' and j -> 'spieler' -> 2 ->> 'platz' = '2' and j -> 'spieler' -> 1 ->> 'name' = 'P4', 'lueckenlos'; y := (j ->> 'version')::int;
  assert public.laggylegs_runde_beitreten(b, 'LLLLL2') = 'gestartet' and public.laggylegs_runde_abgeben(a, 'LLLLL2', 't20') = 'unbekannt';
  assert public.laggylegs_runde_senden(a, 'LLLLL2', y::int, 0, '{0:t20,0:t20,0:s5}') = jsonb_build_object('ok', true, 'version', y + 1);
  j := public.laggylegs_runde_senden(lpad('4', 64, '7'), 'LLLLL2', y::int, 0, '{1:t20}'); assert j ->> 'ok' = 'false' and jsonb_array_length(j -> 'ev') = 3, 'veraltet'; y := y + 1;
  assert (public.laggylegs_runde_senden(lpad('4', 64, '7'), 'LLLLL2', y::int, 2, '{1:s1}') ->> 'ok') = 'false', 'fremden Wurf loeschen';
  assert (public.laggylegs_runde_senden(lpad('4', 64, '7'), 'LLLLL2', y::int, 3, '{0:s1}') ->> 'ok') = 'false' and (public.laggylegs_runde_senden(lpad('4', 64, '7'), 'LLLLL2', y::int, 3, '{1:x}') ->> 'ok') = 'false' and (public.laggylegs_runde_senden(a, 'LLLLL2', y::int, 3, array[null]::text[]) ->> 'ok') = 'false';
  assert (public.laggylegs_runde_senden(a, 'LLLLL2', y::int, 2, '{0:s20}') ->> 'ok') = 'true', 'Korrektur'; y := y + 1;
  assert public.laggylegs_runde_stand(a, 'LLLLL2', y::int) -> 'ev' is null and public.laggylegs_runde_stand(a, 'LLLLL2', 1) -> 'ev' = '["0:t20","0:t20","0:s20"]';
  assert not public.laggylegs_runde_raus(a, 'LLLLL2', 1), 'noch da'; assert not public.laggylegs_runde_raus(b, 'LLLLL2', 0), 'fremd';
  assert public.laggylegs_runde_weg(lpad('4', 64, '7'), 'LLLLL2'); j := public.laggylegs_runde_stand(a, 'LLLLL2'); assert j -> 'ev' ->> 3 = '1:x' and j -> 'spieler' -> 1 ->> 'raus' = 'true';
  assert public.laggylegs_profil_loeschen(lpad('5', 64, '7')); j := public.laggylegs_runde_stand(a, 'LLLLL2'); assert j -> 'ev' ->> 4 = '2:x' and jsonb_array_length(j -> 'spieler') = 2;
  assert public.laggylegs_profil_loeschen(a); assert jsonb_array_length(public.laggylegs_runden(b) -> 0 -> 'spieler') = 1;
  for i in 1..40 loop assert public.laggylegs_runde_anlegen(b, 'BBBB' || chr(65 + i % 8) || (2 + i / 8), false, 501, 1) = 'ok', i; end loop;
  assert public.laggylegs_runde_anlegen(b, 'CCCCCC', false, 501, 1) = 'viele';
  for i in 1..70 loop z := public.laggylegs_profil_sichern(lpad(i::text, 64, '0'), 'N', av, '{}', 0); end loop; assert z = -3, 'Bremse';
end $$;
reset role;
update public.laggylegs_spieler set angelegt = now() - interval '40 days', benutzt = now() - interval '40 days' where kennung = lpad('1', 64, '0');
update public.laggylegs_spieler set angelegt = now() - interval '60 days', benutzt = now() - interval '40 days' where kennung = lpad('2', 64, '0');
update public.laggylegs_spieler set angelegt = now() - interval '2 hours' where kennung !~ '^0+[12]$';
set role anon; select public.laggylegs_profil_sichern(repeat('d', 64), 'D', '{"art":"avatar"}', '{}', 0) > 0 as neu; reset role;
do $$ begin assert not exists (select 1 from public.laggylegs_spieler where kennung = lpad('1', 64, '0')) and exists (select 1 from public.laggylegs_spieler where kennung = lpad('2', 64, '0')), 'Aufraeumen'; end $$;
truncate public.laggylegs_spieler cascade;
-- volle Ablagen: Profile
insert into public.laggylegs_spieler (kennung, name, bild, angelegt, benutzt) select lpad(i::text, 64, '0'), 'N', '{"art":"avatar"}', now() - interval '3 hours' + i * interval '1 second', now() - interval '2 hours' from generate_series(1, 3000) i;
insert into public.laggylegs_runde (code, live, punkte, bo) values ('AAAAAA', false, 501, 1);
insert into public.laggylegs_platz (code, spieler, platz) select 'AAAAAA', id, right(kennung, 1)::int from public.laggylegs_spieler where kennung in (lpad('1', 64, '0'), lpad('2', 64, '0'));
do $$ declare e text := repeat('e', 64); begin
  assert public.laggylegs_profil_sichern(e, 'E', '{"art":"avatar"}', '{}', 0) > 0; assert (select count(*) from public.laggylegs_spieler) = 2901, 'Platz schaffen';
  assert (select count(*) from public.laggylegs_platz where code = 'AAAAAA') = 2, 'echtes Duell bleibt';
  update public.laggylegs_spieler set angelegt = now() - interval '9 days', benutzt = now() - interval '2 hours';
  insert into public.laggylegs_spieler (kennung, name, bild, angelegt) select lpad(i::text, 64, 'c'), 'N', '{"art":"avatar"}', now() - interval '9 days' from generate_series(1, 99) i;
  assert public.laggylegs_profil_sichern(repeat('f', 64), 'F', '{"art":"avatar"}', '{}', 0) = -3; assert (select count(*) from public.laggylegs_spieler) = 3000, 'nur echte Profile: nichts loeschen';
  -- Runden
  insert into public.laggylegs_runde (code, live, punkte, bo, angelegt, zeit) select translate(lpad(i::text, 6, 'Z'), '01', 'XY'), false, 501, 1, now() - interval '30 hours', now() - interval '30 hours' from generate_series(1, 9999) i;
  insert into public.laggylegs_platz (code, spieler, platz) select code, s.id, 0 from public.laggylegs_runde, (select id from public.laggylegs_spieler limit 1) s where code <> 'AAAAAA';
  assert public.laggylegs_runde_anlegen(e, 'BCDEFG', false, 501, 1) = 'ok'; assert (select count(*) from public.laggylegs_runde) = 9801 and exists (select 1 from public.laggylegs_runde where code = 'AAAAAA'), 'Runden voll';
  insert into public.laggylegs_chat (code, spieler, text, zeit) select 'AAAAAA', id, 'alt', now() - interval '31 days' from public.laggylegs_spieler limit 1; perform public.laggylegs_putzen(); assert (select count(*) from public.laggylegs_chat) = 0, 'alter Chat';
end $$;
truncate public.laggylegs_spieler cascade;
\echo 'SQL: alles ok'
