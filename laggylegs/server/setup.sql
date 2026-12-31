-- ============================================================
--  Laggy Legs: Spielerprofile mit geheimem Code (ohne Konto) und versetzte Dart-Duelle
--  Der Spielercode bleibt auf dem Geraet, hier liegt nur seine SHA-256-Pruefsumme (kennung).
--  Gespeichert: Spielname, Avatar (keine Fotos), Trainings- und Spielwerte, Duelle mit Wuerfen, Lobby-Nachrichten (30 Tage). Keine E-Mail, keine IP-Adresse.
--  Zugriff nur ueber die Funktionen, nie direkt auf die Tabellen.
--  Mehrfach ausfuehrbar, ohne begin/commit. Spaetere Aenderungen an Spalten/Grenzen brauchen alter table.
-- ============================================================
create table if not exists public.laggylegs_spieler (
  id        uuid primary key default gen_random_uuid(),
  kennung   text not null unique,
  name      text not null,
  bild      jsonb not null,
  stand     jsonb not null default '{}',
  angelegt  timestamptz not null default now(),
  geaendert timestamptz not null default now(),
  benutzt   timestamptz not null default now(),
  fehl      int not null default 0,          -- falsche Duellcodes in der laufenden Stunde
  fehl_seit timestamptz not null default now(),
  constraint laggylegs_kennung check (kennung ~ '^[0-9a-f]{64}$'),
  constraint laggylegs_name check (char_length(name) between 1 and 16),
  constraint laggylegs_bild check (octet_length(bild::text) <= 400),
  constraint laggylegs_stand check (octet_length(stand::text) <= 65536)
);
create index if not exists laggylegs_spieler_benutzt  on public.laggylegs_spieler (benutzt);
create index if not exists laggylegs_spieler_angelegt on public.laggylegs_spieler (angelegt);

-- Runde: ein Duell fuer 2 bis 6 Spieler. live = alle werfen reihum gleichzeitig, sonst "laggy" (jeder fuer sich, wann er will)
create table if not exists public.laggylegs_runde (
  code      text primary key,
  live      boolean not null,
  punkte    int not null,
  bo        int not null,
  gestartet boolean not null default false,    -- nur live
  anzahl    int,                               -- Spielerzahl beim Start (live)
  ev        text[] not null default '{}',      -- nur live: gemeinsame Wurfliste, je Eintrag 'platz:wurf', z. B. '0:t20'
  version   int not null default 0,
  von       uuid references public.laggylegs_spieler (id) on delete set null,
  angelegt  timestamptz not null default now(),
  zeit      timestamptz not null default now(),
  constraint laggylegs_runde_code check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  constraint laggylegs_runde_regeln check (punkte in (301, 501) and bo in (1, 3, 5)),
  constraint laggylegs_runde_ev check (cardinality(ev) <= 6000)
);
create index if not exists laggylegs_runde_zeit on public.laggylegs_runde (zeit);
create index if not exists laggylegs_runde_angelegt on public.laggylegs_runde (angelegt);
create index if not exists laggylegs_runde_von on public.laggylegs_runde (von);

create table if not exists public.laggylegs_platz (
  code    text not null references public.laggylegs_runde (code) on delete cascade,
  spieler uuid not null references public.laggylegs_spieler (id) on delete cascade,
  platz   int not null,
  bereit  boolean not null default false,
  leg     int not null default 0,              -- laggy: Leg, in dem er gerade ist (0 = noch nicht angefangen)
  ev      text,                                -- laggy: fertiges Spiel
  raus    boolean not null default false,      -- live: ausgestiegen
  weg     boolean not null default false,      -- aus der eigenen Liste genommen
  da      timestamptz not null default now(),  -- zuletzt gesehen
  primary key (code, spieler),
  constraint laggylegs_platz_nr unique (code, platz) deferrable initially deferred,
  constraint laggylegs_platz_grenzen check (platz between 0 and 99 and leg between 0 and 5 and octet_length(coalesce(ev, '')) <= 12000)
);
create index if not exists laggylegs_platz_spieler on public.laggylegs_platz (spieler);

create table if not exists public.laggylegs_chat (
  id      bigint generated always as identity primary key,
  code    text not null references public.laggylegs_runde (code) on delete cascade,
  spieler uuid not null references public.laggylegs_spieler (id) on delete cascade,
  text    text not null,
  zeit    timestamptz not null default now(),
  constraint laggylegs_chat_text check (char_length(text) between 1 and 200)
);
create index if not exists laggylegs_chat_code on public.laggylegs_chat (code, id);
create index if not exists laggylegs_chat_spieler on public.laggylegs_chat (spieler, zeit);

-- Gastkarte: Mitspieler am Geraet eines anderen. Sein Handy zeigt den Code als QR, er gilt 2 Minuten, fuer genau ein Geraet (bei) und genau ein Spiel.
-- Wer den Code einloest, sieht nur Name und Avatar und darf einmal ein Ergebnis hinterlegen; das Profil selbst bleibt zu.
create table if not exists public.laggylegs_gast (
  code     text primary key,
  spieler  uuid not null references public.laggylegs_spieler (id) on delete cascade,
  angelegt timestamptz not null default now(),
  bei      uuid references public.laggylegs_spieler (id) on delete cascade,
  geholt   timestamptz,
  punkte   int, bo int, platz int, ev text,    -- das fertige Spiel; platz = Seite des Gastes
  zeit     timestamptz,
  constraint laggylegs_gast_code check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  constraint laggylegs_gast_ev check (octet_length(ev) <= 12000)
);
create index if not exists laggylegs_gast_spieler on public.laggylegs_gast (spieler);
create index if not exists laggylegs_gast_bei on public.laggylegs_gast (bei, geholt);

-- Einmalig: Duelle der ersten Fassung (genau zwei Spieler) uebernehmen, danach alte Tabellen und Funktionen entfernen
do $$
begin
  if to_regclass('public.laggylegs_duell') is not null then
    insert into public.laggylegs_runde (code, live, punkte, bo, von, angelegt, zeit) select code, false, punkte, bo, a, angelegt, zeit from public.laggylegs_duell on conflict do nothing;
    insert into public.laggylegs_platz (code, spieler, platz, ev, weg, da) select code, a, 0, a_ev, a_weg, zeit from public.laggylegs_duell on conflict (code, spieler) do nothing;
    insert into public.laggylegs_platz (code, spieler, platz, ev, weg, da) select code, b, 1, b_ev, b_weg, zeit from public.laggylegs_duell where b is not null on conflict (code, spieler) do nothing;
    drop table public.laggylegs_duell;
  end if;
  if to_regclass('public.laggylegs_live') is not null then
    insert into public.laggylegs_runde (code, live, punkte, bo, von, gestartet, anzahl, ev, version, angelegt, zeit)
      select code, true, punkte, bo, a, b is not null, case when b is not null then 2 end, array(select case left(x, 1) when 'a' then '0' else '1' end || substr(x, 2) from unnest(ev) with ordinality u(x, n) order by n), version, angelegt, zeit
        from public.laggylegs_live on conflict do nothing;
    insert into public.laggylegs_platz (code, spieler, platz, da) select code, a, 0, a_da from public.laggylegs_live on conflict (code, spieler) do nothing;
    insert into public.laggylegs_platz (code, spieler, platz, da) select code, b, 1, coalesce(b_da, zeit) from public.laggylegs_live where b is not null on conflict (code, spieler) do nothing;
    drop table public.laggylegs_live;
  end if;
end $$;
drop function if exists public.laggylegs_duell_anlegen(text, text, int, int), public.laggylegs_duell_beitreten(text, text), public.laggylegs_duell_abgeben(text, text, text),
  public.laggylegs_duelle(text, text[]), public.laggylegs_duell_weg(text, text), public.laggylegs_live_anlegen(text, text, int, int), public.laggylegs_live_stand(text, text, int),
  public.laggylegs_live_senden(text, text, int, int, text[]), public.laggylegs_live_weg(text, text);

alter table public.laggylegs_spieler enable row level security;
alter table public.laggylegs_runde enable row level security;
alter table public.laggylegs_platz enable row level security;
alter table public.laggylegs_chat enable row level security;
alter table public.laggylegs_gast enable row level security;
revoke all on public.laggylegs_spieler, public.laggylegs_runde, public.laggylegs_platz, public.laggylegs_chat, public.laggylegs_gast from public, anon, authenticated;

-- ---------- Hilfen (von aussen nicht aufrufbar) ----------
create or replace function public.laggylegs_ms(t timestamptz) returns bigint
language sql immutable set search_path = '' as $$ select floor(extract(epoch from t) * 1000)::bigint $$;

create or replace function public.laggylegs_wer(p_kennung text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid; z timestamptz;
begin
  if p_kennung is null or p_kennung !~ '^[0-9a-f]{64}$' then return null; end if;
  select id, benutzt into i, z from public.laggylegs_spieler where kennung = p_kennung;
  if found and z < now() - interval '1 day' then update public.laggylegs_spieler set benutzt = now() where id = i; end if;
  return i;
end $$;

-- Alte Runden und Nachrichten loeschen
create or replace function public.laggylegs_putzen() returns void
language sql volatile security definer set search_path = '' as $$
  delete from public.laggylegs_runde r where zeit < now() - case when live then interval '30 days' else interval '1 year' end
     or zeit < now() - interval '2 days' and (select count(*) from public.laggylegs_platz m where m.code = r.code) < case when live then 2 when r.zeit < now() - interval '90 days' then 2 else 1 end;
  delete from public.laggylegs_chat where zeit < now() - interval '30 days';
  delete from public.laggylegs_gast where case when zeit is not null then zeit < now() - interval '90 days' when bei is not null then geholt < now() - interval '7 days' else angelegt < now() - interval '1 hour' end;
$$;

-- Mitspieler einer Runde in Platzreihenfolge; Wuerfe nur mit p_ev
create or replace function public.laggylegs_leute(p_code text, p_ev boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'platz', m.platz, 'name', s.name, 'bild', s.bild, 'bereit', m.bereit, 'leg', m.leg, 'fertig', m.ev is not null, 'raus', m.raus,
           'da', least(9999999, floor(extract(epoch from now() - m.da)))::int, 'ev', case when p_ev then m.ev end) order by m.platz), '[]')
    from public.laggylegs_platz m join public.laggylegs_spieler s on s.id = m.spieler where m.code = p_code
$$;

-- Bild: nur gezeichnete Avatare, {"art":"avatar", <Merkmal>: Zahl, ...}. Fotos werden bewusst nicht angenommen
create or replace function public.laggylegs_bild_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  return p ->> 'art' is not distinct from 'avatar' and octet_length(p::text) <= 400
     and not exists (select 1 from jsonb_each(p) e where e.key <> 'art' and (e.key !~ '^[a-z]{1,12}$' or e.value::text !~ '^[0-9]{1,2}$'));
end $$;

-- ---------- Profil ----------
create or replace function public.laggylegs_profil_holen(p_kennung text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung);
begin
  return (select jsonb_build_object('id', id, 'name', name, 'bild', bild, 'stand', stand, 'zeit', public.laggylegs_ms(geaendert))
            from public.laggylegs_spieler where id = i);
end $$;

-- p_basis = Zeitpunkt des Standes, den das Geraet zuletzt kannte; 0 = neues Profil.
-- Ergebnis: neuer Zeitpunkt; -1 = anderes Geraet war schneller; -2 = abgelehnt; -3 = gerade zu viele neue Profile; -4 = Profil gibt es nicht mehr
create or replace function public.laggylegs_profil_sichern(p_kennung text, p_name text, p_bild jsonb, p_stand jsonb, p_basis bigint) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare n text := btrim(coalesce(p_name, '')); s jsonb; alt timestamptz; neu timestamptz := clock_timestamp();
begin
  if p_kennung is null or p_kennung !~ '^[0-9a-f]{64}$' or char_length(n) not between 1 and 16 or n ~ '[[:cntrl:]]'
     or not public.laggylegs_bild_ok(p_bild) or p_stand is null or jsonb_typeof(p_stand) <> 'object' then return -2; end if;
  select coalesce(jsonb_object_agg(key, value), '{}') into s from jsonb_each(p_stand) where key in ('bilanz', 'training', 'tag') and jsonb_typeof(value) = 'object';
  if octet_length(s::text) > 60000 then return -2; end if;
  select geaendert into alt from public.laggylegs_spieler where kennung = p_kennung for update;
  if found then
    if public.laggylegs_ms(alt) > coalesce(p_basis, 0) then return -1; end if;
    update public.laggylegs_spieler set name = n, bild = p_bild, stand = s, geaendert = neu, benutzt = neu where kennung = p_kennung;
    return public.laggylegs_ms(neu);
  end if;
  if coalesce(p_basis, 0) > 0 then return -4; end if;   -- auf einem anderen Geraet geloescht: nicht heimlich neu anlegen
  -- Aufraeumen: ein Jahr unbenutzt; schon nach 30 Tagen, wer nur am Tag des Anlegens da war
  delete from public.laggylegs_spieler
   where benutzt < now() - interval '1 year' or (benutzt < now() - interval '30 days' and benutzt < angelegt + interval '1 day');
  perform public.laggylegs_putzen();
  if (select count(*) from public.laggylegs_spieler where angelegt > now() - interval '1 hour') >= 60 then return -3; end if;
  -- Voll: die aeltesten Profile weichen, die nur am Tag des Anlegens genutzt wurden (nicht juenger als eine Stunde), zuerst die ohne echtes Duell.
  -- Trifft es ein echtes Profil, kann das Geraet es unter demselben Code wieder anlegen.
  if (select count(*) from public.laggylegs_spieler) >= 3000 then
    delete from public.laggylegs_spieler where id in (
      select s.id from public.laggylegs_spieler s where s.benutzt < s.angelegt + interval '1 day' and s.angelegt < now() - interval '1 hour'
       order by exists (select 1 from public.laggylegs_platz m join public.laggylegs_platz n on n.code = m.code and n.spieler <> m.spieler where m.spieler = s.id), s.angelegt limit 100);
    if not found then return -3; end if;
  end if;
  insert into public.laggylegs_spieler (kennung, name, bild, stand, angelegt, geaendert, benutzt) values (p_kennung, n, p_bild, s, neu, neu, neu)
    on conflict (kennung) do nothing;
  if not found then return -1; end if;
  return public.laggylegs_ms(neu);
end $$;

-- loescht auch Plaetze, Wuerfe und Nachrichten dieses Spielers; aus laufenden Live-Duellen steigt er vorher aus
create or replace function public.laggylegs_profil_loeschen(p_kennung text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.laggylegs_runde r set ev = r.ev || (m.platz || ':x'), version = r.version + 1 from public.laggylegs_platz m
   where m.code = r.code and r.live and r.gestartet and not m.raus and m.spieler = (select id from public.laggylegs_spieler where kennung = p_kennung);
  delete from public.laggylegs_spieler where kennung = p_kennung;
  if not found then return false; end if;
  delete from public.laggylegs_runde r where not exists (select 1 from public.laggylegs_platz m where m.code = r.code);
  return true;
end $$;

-- ---------- Runden ----------
-- 'ok'; 'profil' = Spielercode unbekannt; 'belegt' = Code gibt es schon; 'viele' = Grenze erreicht; 'format'
create or replace function public.laggylegs_runde_anlegen(p_kennung text, p_code text, p_live boolean, p_punkte int, p_bo int) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); w uuid;
begin
  if i is null then return 'profil'; end if;
  if p_code is null or p_code !~ '^[A-HJ-NP-Z2-9]{6}$' or p_live is null or p_punkte is null or p_punkte not in (301, 501) or p_bo is null or p_bo not in (1, 3, 5) then return 'format'; end if;
  select von into w from public.laggylegs_runde where code = p_code;
  if found then return case when w = i then 'ok' else 'belegt' end; end if;
  perform 1 from public.laggylegs_spieler where id = i for update;
  if (select count(*) from public.laggylegs_runde where von = i and angelegt > now() - interval '1 day') >= 40
     or (select count(*) from public.laggylegs_platz where spieler = i) >= 300
     or (select count(*) from public.laggylegs_runde where angelegt > now() - interval '1 hour') >= 400 then return 'viele'; end if;
  -- insgesamt hoechstens 10000; ist es voll, weichen die aeltesten, die seit einem Tag ruhen und in denen niemand sonst ist
  if (select count(*) from public.laggylegs_runde) >= 10000 then
    perform public.laggylegs_putzen();
    delete from public.laggylegs_runde where code in (select r.code from public.laggylegs_runde r where r.zeit < now() - interval '1 day'
       and (select count(*) from public.laggylegs_platz m where m.code = r.code) < 2 order by r.zeit limit 200);
    if (select count(*) from public.laggylegs_runde) >= 10000 then return 'viele'; end if;
  end if;
  insert into public.laggylegs_runde (code, live, punkte, bo, von) values (p_code, p_live, p_punkte, p_bo, i) on conflict (code) do nothing;
  if not found then return 'belegt'; end if;
  insert into public.laggylegs_platz (code, spieler, platz) values (p_code, i, 0);
  return 'ok';
end $$;

-- Was steckt hinter einem Code? Falsche Codes zaehlen: hoechstens 20 je Stunde und Profil. {"fehler": 'profil' | 'warte' | 'unbekannt'} oder die Runde ohne Wuerfe
create or replace function public.laggylegs_runde_vorschau(p_kennung text, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); r public.laggylegs_runde; s public.laggylegs_spieler;
begin
  if i is null then return '{"fehler":"profil"}'; end if;
  select * into s from public.laggylegs_spieler where id = i for update;
  if s.fehl >= 20 and s.fehl_seit > now() - interval '1 hour' then return '{"fehler":"warte"}'; end if;
  select * into r from public.laggylegs_runde where code = p_code;
  if not found then
    update public.laggylegs_spieler set fehl = case when fehl_seit > now() - interval '1 hour' then fehl + 1 else 1 end,
           fehl_seit = case when fehl_seit > now() - interval '1 hour' and fehl > 0 then fehl_seit else now() end where id = i;
    return '{"fehler":"unbekannt"}';
  end if;
  return jsonb_build_object('live', r.live, 'punkte', r.punkte, 'bo', r.bo, 'gestartet', r.gestartet, 'spieler', public.laggylegs_leute(p_code, false),
    'dabei', exists (select 1 from public.laggylegs_platz where code = p_code and spieler = i));
end $$;

-- 'ok'; 'profil'; 'unbekannt'; 'voll' = schon sechs Spieler; 'gestartet' = Live-Duell laeuft schon; 'warte'
create or replace function public.laggylegs_runde_beitreten(p_kennung text, p_code text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); v jsonb := public.laggylegs_runde_vorschau(p_kennung, p_code); r public.laggylegs_runde;
begin
  if v ? 'fehler' then return v ->> 'fehler'; end if;
  select * into r from public.laggylegs_runde where code = p_code for update;
  if not found then return 'unbekannt'; end if;
  update public.laggylegs_platz set weg = false, da = now() where code = p_code and spieler = i;
  if found then return 'ok'; end if;
  if r.gestartet then return 'gestartet'; end if;
  if (select count(*) from public.laggylegs_platz where code = p_code) >= 6 then return 'voll'; end if;
  insert into public.laggylegs_platz (code, spieler, platz) select p_code, i, coalesce(max(platz), -1) + 1 from public.laggylegs_platz where code = p_code;
  update public.laggylegs_runde set zeit = now(), version = version + 1 where code = p_code;
  return 'ok';
end $$;

-- Stand fuer Lobby und Spiel. ev nur, wenn sich seit p_version etwas getan hat; Nachrichten mit id > p_chat (hoechstens 50). null = gibt es nicht (mehr)
create or replace function public.laggylegs_runde_stand(p_kennung text, p_code text, p_version int default -1, p_chat bigint default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); r public.laggylegs_runde; m public.laggylegs_platz;
begin
  select * into m from public.laggylegs_platz where code = p_code and spieler = i;
  if not found then return null; end if;
  if m.da < now() - interval '5 seconds' then update public.laggylegs_platz set da = now() where code = p_code and spieler = i; end if;
  select * into r from public.laggylegs_runde where code = p_code;
  return jsonb_build_object('live', r.live, 'punkte', r.punkte, 'bo', r.bo, 'gestartet', r.gestartet, 'anzahl', r.anzahl, 'version', r.version, 'ich', i, 'spieler', public.laggylegs_leute(p_code, false),
      'chat', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'von', c.spieler, 'text', c.text, 'zeit', public.laggylegs_ms(c.zeit)) order by c.id), '[]')
                 from (select * from public.laggylegs_chat where code = p_code and id > coalesce(p_chat, 0) order by id desc limit 50) c))
    || case when r.live and r.version is distinct from p_version then jsonb_build_object('ev', to_jsonb(r.ev)) else '{}' end;
end $$;

-- Bereitschaft setzen. Live startet, sobald mindestens zwei da und alle bereit sind; dabei werden die Plaetze lueckenlos nummeriert
create or replace function public.laggylegs_runde_bereit(p_kennung text, p_code text, p_ja boolean) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); r public.laggylegs_runde; n int;
begin
  select * into r from public.laggylegs_runde where code = p_code for update;
  if not found or r.gestartet then return found; end if;
  update public.laggylegs_platz set bereit = coalesce(p_ja, false), da = now() where code = p_code and spieler = i;
  if not found then return false; end if;
  select count(*) into n from public.laggylegs_platz where code = p_code;
  if r.live and n >= 2 and not exists (select 1 from public.laggylegs_platz where code = p_code and not bereit) then
    update public.laggylegs_platz m set platz = x.nr from (select spieler, row_number() over (order by platz) - 1 as nr from public.laggylegs_platz where code = p_code) x where m.code = p_code and m.spieler = x.spieler;
    update public.laggylegs_runde set gestartet = true, anzahl = n, version = version + 1, zeit = now() where code = p_code;
  end if;
  return true;
end $$;

-- Laggy: in welchem Leg ist man gerade?
create or replace function public.laggylegs_runde_melden(p_kennung text, p_code text, p_leg int) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung);
begin
  update public.laggylegs_platz set leg = greatest(0, least(5, coalesce(p_leg, 0))), da = now() where code = p_code and spieler = i;
  return found;
end $$;

-- Laggy: eigenes Spiel abgeben, genau einmal. 'ok'; 'schon' = liegt schon vor (nicht geaendert); 'profil'; 'unbekannt'; 'format'
create or replace function public.laggylegs_runde_abgeben(p_kennung text, p_code text, p_ev text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); alt text;
begin
  if i is null then return 'profil'; end if;
  if p_ev is null or octet_length(p_ev) > 12000 or p_ev !~ '^[sdtobcg0-9.-]+$' then return 'format'; end if;
  select m.ev into alt from public.laggylegs_platz m join public.laggylegs_runde r on r.code = m.code and not r.live where m.code = p_code and m.spieler = i for update of m;
  if not found then return 'unbekannt'; end if;
  if alt is not null then return 'schon'; end if;
  update public.laggylegs_platz set ev = p_ev, da = now() where code = p_code and spieler = i;
  update public.laggylegs_runde set zeit = now() where code = p_code;
  return 'ok';
end $$;

-- Live: Liste fortschreiben. Die ersten p_behalten Eintraege bleiben, danach kommt p_neu. Entfernen darf man nur eigene Wuerfe am Ende (Korrektur).
-- p_version muss der aktuelle Stand sein. {"ok":true,"version":n}; sonst {"ok":false} mit dem Stand des Servers; null = gibt es nicht (mehr)
create or replace function public.laggylegs_runde_senden(p_kennung text, p_code text, p_version int, p_behalten int, p_neu text[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); r public.laggylegs_runde; m public.laggylegs_platz; n int;
begin
  select * into r from public.laggylegs_runde where code = p_code for update;
  if not found then return null; end if;
  select * into m from public.laggylegs_platz where code = p_code and spieler = i;
  if not found then return null; end if;
  n := cardinality(r.ev);
  if not r.live or not r.gestartet or m.raus or p_version is distinct from r.version or p_behalten is null or p_behalten < 0 or p_behalten > n or p_neu is null or cardinality(p_neu) > 60
     or p_behalten + cardinality(p_neu) > 5990 or array_position(p_neu, null) is not null
     or exists (select 1 from unnest(p_neu) x where x !~ ('^' || m.platz || ':([sdt][0-9]{1,2}|b|o[0-9]{1,3}|c[0-9]{1,3}-[123])$'))
     or exists (select 1 from unnest(r.ev[p_behalten + 1 : n]) x where x like '%:x' or split_part(x, ':', 1) <> m.platz::text) then
    return jsonb_build_object('ok', false) || public.laggylegs_runde_stand(p_kennung, p_code, -1, 9223372036854775807);
  end if;
  update public.laggylegs_runde set ev = r.ev[1 : p_behalten] || p_neu, version = r.version + 1, zeit = now() where code = p_code;
  update public.laggylegs_platz set da = now() where code = p_code and spieler = i;
  return jsonb_build_object('ok', true, 'version', r.version + 1);
end $$;

-- Live: jemand steigt aus. Sich selbst jederzeit, andere nur, wenn sie seit einer Minute nicht mehr da sind
create or replace function public.laggylegs_runde_raus(p_kennung text, p_code text, p_platz int) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); r public.laggylegs_runde;
begin
  select * into r from public.laggylegs_runde where code = p_code for update;
  if not found or not r.live or not r.gestartet or not exists (select 1 from public.laggylegs_platz where code = p_code and spieler = i) then return false; end if;
  update public.laggylegs_platz set raus = true where code = p_code and platz = p_platz and not raus and (spieler = i or da < now() - interval '60 seconds');
  if not found then return false; end if;
  update public.laggylegs_runde set ev = ev || (p_platz || ':x'), version = version + 1, zeit = now() where code = p_code;
  return true;
end $$;

-- Nachricht in die Lobby. 'ok'; 'format'; 'viele' = hoechstens 15 je Minute; 'unbekannt'
create or replace function public.laggylegs_runde_chat(p_kennung text, p_code text, p_text text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); t text := btrim(regexp_replace(coalesce(p_text, ''), '[[:cntrl:][:space:]]+', ' ', 'g'));
begin
  if char_length(t) not between 1 and 200 then return 'format'; end if;
  update public.laggylegs_platz set da = now() where code = p_code and spieler = i;
  if not found then return 'unbekannt'; end if;
  if (select count(*) from public.laggylegs_chat where spieler = i and zeit > now() - interval '1 minute') >= 15 then return 'viele'; end if;
  insert into public.laggylegs_chat (code, spieler, text) values (p_code, i, t);
  delete from public.laggylegs_chat where code = p_code and id <= (select id from public.laggylegs_chat where code = p_code order by id desc offset 200 limit 1);
  return 'ok';
end $$;

-- Eigene Runden. Fremde Wuerfe (laggy) erst, wenn man selbst abgegeben hat. p_hat: {"CODE": Zahl der fertigen Spiele, die das Geraet schon kennt}
create or replace function public.laggylegs_runden(p_kennung text, p_hat jsonb default '{}') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung);
begin
  if i is null then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('code', r.code, 'live', r.live, 'punkte', r.punkte, 'bo', r.bo, 'gestartet', r.gestartet, 'anzahl', r.anzahl, 'version', r.version,
        'zeit', public.laggylegs_ms(r.zeit), 'ich', i, 'mein', case when not r.live and not r.gleich then r.mein end,
        'spieler', public.laggylegs_leute(r.code, not r.live and r.mein is not null and not r.gleich)) order by r.zeit desc)
      from (select r.*, m.ev as mein, coalesce(p_hat ->> r.code, '') = (select count(*) from public.laggylegs_platz f where f.code = r.code and f.ev is not null)::text as gleich
              from public.laggylegs_platz m join public.laggylegs_runde r on r.code = m.code where m.spieler = i and not m.weg order by r.zeit desc limit 100) r), '[]');
end $$;

-- Aus der eigenen Liste nehmen. Wer noch nichts gespielt hat, gibt seinen Platz frei; aus einem laufenden Live-Duell steigt man aus. Ohne Zuschauer wird die Runde geloescht
create or replace function public.laggylegs_runde_weg(p_kennung text, p_code text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); r public.laggylegs_runde; m public.laggylegs_platz;
begin
  select * into r from public.laggylegs_runde where code = p_code for update;
  if not found then return false; end if;
  select * into m from public.laggylegs_platz where code = p_code and spieler = i;
  if not found then return false; end if;
  if r.live and r.gestartet then perform public.laggylegs_runde_raus(p_kennung, p_code, m.platz); end if;
  if (r.live and r.gestartet) or m.ev is not null then update public.laggylegs_platz set weg = true where code = p_code and spieler = i;
  else delete from public.laggylegs_platz where code = p_code and spieler = i; update public.laggylegs_runde set version = version + 1 where code = p_code; end if;
  delete from public.laggylegs_runde where code = p_code and not exists (select 1 from public.laggylegs_platz where code = p_code and not weg);
  return true;
end $$;

-- ---------- Zu zweit an einem Geraet: Gast mit eigenem Profil ----------
-- Neuen Gastcode zeigen; ein frueherer, nicht eingeloester verfaellt. 'ok'; 'profil'; 'belegt'; 'format'
create or replace function public.laggylegs_gast_zeigen(p_kennung text, p_code text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung);
begin
  if i is null then return 'profil'; end if;
  if p_code is null or p_code !~ '^[A-HJ-NP-Z2-9]{8}$' then return 'format'; end if;
  perform 1 from public.laggylegs_spieler where id = i for update;
  delete from public.laggylegs_gast where spieler = i and (bei is null or zeit is null and geholt < now() - interval '7 days' or zeit < now() - interval '90 days');
  insert into public.laggylegs_gast (code, spieler) values (p_code, i) on conflict (code) do nothing;
  return case when found then 'ok' else 'belegt' end;
end $$;

-- Gastcode einloesen (Geraet, an dem gespielt wird). {"name", "bild"} oder {"fehler": 'profil' | 'warte' | 'unbekannt' | 'alt' | 'selbst' | 'viele'}
create or replace function public.laggylegs_gast_holen(p_kennung text, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); s public.laggylegs_spieler; g public.laggylegs_gast;
begin
  if i is null then return '{"fehler":"profil"}'; end if;
  select * into s from public.laggylegs_spieler where id = i for update;
  if s.fehl >= 20 and s.fehl_seit > now() - interval '1 hour' then return '{"fehler":"warte"}'; end if;
  select * into g from public.laggylegs_gast where code = p_code for update;
  if not found or (g.bei is not null and g.bei <> i) then
    update public.laggylegs_spieler set fehl = case when fehl_seit > now() - interval '1 hour' then fehl + 1 else 1 end,
           fehl_seit = case when fehl_seit > now() - interval '1 hour' and fehl > 0 then fehl_seit else now() end where id = i;
    return '{"fehler":"unbekannt"}';
  end if;
  if g.spieler = i then return '{"fehler":"selbst"}'; end if;
  if g.angelegt < now() - interval '2 minutes' or g.zeit is not null then return '{"fehler":"alt"}'; end if;
  if g.bei is null then
    if (select count(*) from public.laggylegs_gast where bei = i and geholt > now() - interval '1 day') >= 60
       or (select count(*) from public.laggylegs_gast where spieler = g.spieler and bei is not null) >= 200 then return '{"fehler":"viele"}'; end if;
    update public.laggylegs_gast set bei = i, geholt = now() where code = p_code;
  end if;
  return (select jsonb_build_object('name', name, 'bild', bild) from public.laggylegs_spieler where id = g.spieler);
end $$;

-- Fertiges Spiel fuer den Gast hinterlegen, genau einmal und nur vom Geraet, das den Code eingeloest hat. 'ok'; 'schon'; 'profil'; 'unbekannt'; 'format'
create or replace function public.laggylegs_gast_abgeben(p_kennung text, p_code text, p_punkte int, p_bo int, p_platz int, p_ev text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); z timestamptz;
begin
  if i is null then return 'profil'; end if;
  if p_punkte is null or p_punkte not in (301, 501) or p_bo is null or p_bo not in (1, 3, 5) or p_platz is null or p_platz not in (0, 1)
     or p_ev is null or octet_length(p_ev) > 12000 or p_ev !~ '^[sdtobc0-9.-]+$' then return 'format'; end if;
  select zeit into z from public.laggylegs_gast where code = p_code and bei = i for update;
  if not found then return 'unbekannt'; end if;
  if z is not null then return 'schon'; end if;
  update public.laggylegs_gast set punkte = p_punkte, bo = p_bo, platz = p_platz, ev = p_ev, zeit = now() where code = p_code;
  return 'ok';
end $$;

-- Fuer den Gast: seine fertigen Spiele (Wuerfe nur, wenn das Geraet sie noch nicht hat) und wer den Code p_code eingeloest hat
create or replace function public.laggylegs_gast_spiele(p_kennung text, p_code text default null, p_hat text[] default '{}') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung);
begin
  if i is null then return null; end if;
  return jsonb_build_object('bei', (select s.name from public.laggylegs_gast g join public.laggylegs_spieler s on s.id = g.bei where g.code = p_code and g.spieler = i),
    'spiele', (select coalesce(jsonb_agg(case when g.code = any (coalesce(p_hat, '{}')) then jsonb_build_object('code', g.code) else
        jsonb_build_object('code', g.code, 'punkte', g.punkte, 'bo', g.bo, 'platz', g.platz, 'ev', g.ev, 'zeit', public.laggylegs_ms(g.zeit), 'name', s.name, 'bild', s.bild) end order by g.zeit desc), '[]')
      from public.laggylegs_gast g join public.laggylegs_spieler s on s.id = g.bei where g.spieler = i and g.zeit is not null));
end $$;

-- Spiel aus der eigenen Liste nehmen
create or replace function public.laggylegs_gast_weg(p_kennung text, p_code text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.laggylegs_gast where code = p_code and zeit is not null and spieler = public.laggylegs_wer(p_kennung);
  return found;
end $$;

-- ---------- Rechte: nur die Funktionen fuer die App sind von aussen aufrufbar ----------
do $$
declare f record; offen text[] := array['profil_holen', 'profil_sichern', 'profil_loeschen', 'runde_anlegen', 'runde_vorschau', 'runde_beitreten', 'runde_stand', 'runde_bereit', 'runde_melden',
  'runde_abgeben', 'runde_senden', 'runde_raus', 'runde_chat', 'runden', 'runde_weg', 'gast_zeigen', 'gast_holen', 'gast_abgeben', 'gast_spiele', 'gast_weg'];
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'laggylegs\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if substr(f.proname, 11) = any (offen) then execute format('grant execute on function %s to anon, authenticated', f.sig); end if;
  end loop;
end $$;
