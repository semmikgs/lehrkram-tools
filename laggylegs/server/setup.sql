-- ============================================================
--  Laggy Legs: Spielerprofile mit geheimem Code (ohne Konto) und versetzte Dart-Duelle
--  Der Spielercode bleibt auf dem Geraet, hier liegt nur seine SHA-256-Pruefsumme (kennung).
--  Gespeichert: Spielname, Avatar oder Foto, Trainings- und Spielwerte, Duelle mit Wuerfen. Keine E-Mail, keine IP-Adresse.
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
  constraint laggylegs_bild check (octet_length(bild::text) <= 41000),
  constraint laggylegs_stand check (octet_length(stand::text) <= 65536)
);
create index if not exists laggylegs_spieler_benutzt  on public.laggylegs_spieler (benutzt);
create index if not exists laggylegs_spieler_angelegt on public.laggylegs_spieler (angelegt);

create table if not exists public.laggylegs_duell (
  code     text primary key,
  punkte   int not null,
  bo       int not null,
  a        uuid not null references public.laggylegs_spieler (id) on delete cascade,
  b        uuid references public.laggylegs_spieler (id) on delete cascade,
  a_ev     text,
  b_ev     text,
  a_weg    boolean not null default false,   -- aus der Liste von A genommen
  b_weg    boolean not null default false,
  angelegt timestamptz not null default now(),
  zeit     timestamptz not null default now(),
  constraint laggylegs_code check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  constraint laggylegs_regeln check (punkte in (301, 501) and bo in (1, 3, 5)),
  constraint laggylegs_zwei check (a is distinct from b),
  constraint laggylegs_ev check (octet_length(coalesce(a_ev, '')) <= 12000 and octet_length(coalesce(b_ev, '')) <= 12000)
);
create index if not exists laggylegs_duell_a on public.laggylegs_duell (a);
create index if not exists laggylegs_duell_b on public.laggylegs_duell (b);
create index if not exists laggylegs_duell_zeit on public.laggylegs_duell (zeit);
alter table public.laggylegs_spieler enable row level security;
alter table public.laggylegs_duell   enable row level security;
revoke all on public.laggylegs_spieler, public.laggylegs_duell from public, anon, authenticated;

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

-- Bild: {"art":"avatar", <Merkmal>: Zahl, ...} oder {"art":"foto","daten":"data:image/jpeg;base64,..."}
create or replace function public.laggylegs_bild_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  if p ->> 'art' = 'foto' then
    return (select count(*) from jsonb_object_keys(p)) = 2 and jsonb_typeof(p -> 'daten') is not distinct from 'string'
       and octet_length(p ->> 'daten') <= 40000 and p ->> 'daten' ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$';
  end if;
  return p ->> 'art' = 'avatar' and octet_length(p::text) <= 400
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
  select coalesce(jsonb_object_agg(key, value), '{}') into s from jsonb_each(p_stand) where key in ('bilanz', 'training') and jsonb_typeof(value) = 'object';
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
  delete from public.laggylegs_duell where zeit < now() - interval '1 year' or (b is null and zeit < now() - interval '90 days');
  if (select count(*) from public.laggylegs_spieler where angelegt > now() - interval '1 hour') >= 60
     or (select count(*) from public.laggylegs_spieler) >= 3000 then return -3; end if;
  insert into public.laggylegs_spieler (kennung, name, bild, stand, angelegt, geaendert, benutzt) values (p_kennung, n, p_bild, s, neu, neu, neu)
    on conflict (kennung) do nothing;
  if not found then return -1; end if;
  return public.laggylegs_ms(neu);
end $$;

-- loescht auch alle Duelle dieses Spielers
create or replace function public.laggylegs_profil_loeschen(p_kennung text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.laggylegs_spieler where kennung = p_kennung;
  return found;
end $$;

-- ---------- Duelle ----------
-- 'ok'; 'profil' = Spielercode unbekannt; 'belegt' = Code gibt es schon; 'viele' = Grenze erreicht; 'format'
create or replace function public.laggylegs_duell_anlegen(p_kennung text, p_code text, p_punkte int, p_bo int) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); w uuid;
begin
  if i is null then return 'profil'; end if;
  if p_code is null or p_code !~ '^[A-HJ-NP-Z2-9]{6}$' or p_punkte is null or p_punkte not in (301, 501) or p_bo is null or p_bo not in (1, 3, 5) then return 'format'; end if;
  select a into w from public.laggylegs_duell where code = p_code;
  if found then return case when w = i then 'ok' else 'belegt' end; end if;
  perform 1 from public.laggylegs_spieler where id = i for update;
  if (select count(*) from public.laggylegs_duell where a = i and angelegt > now() - interval '1 day') >= 40
     or (select count(*) from public.laggylegs_duell where a = i) >= 300 then return 'viele'; end if;
  insert into public.laggylegs_duell (code, punkte, bo, a) values (p_code, p_punkte, p_bo, i) on conflict (code) do nothing;
  return case when found then 'ok' else 'belegt' end;
end $$;

-- 'ok'; 'profil'; 'unbekannt'; 'eigen'; 'voll'; 'warte' = zu viele falsche Codes in dieser Stunde
create or replace function public.laggylegs_duell_beitreten(p_kennung text, p_code text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); d public.laggylegs_duell; s public.laggylegs_spieler;
begin
  if i is null then return 'profil'; end if;
  select * into s from public.laggylegs_spieler where id = i for update;
  if s.fehl >= 20 and s.fehl_seit > now() - interval '1 hour' then return 'warte'; end if;
  select * into d from public.laggylegs_duell where code = p_code for update;
  if not found then
    update public.laggylegs_spieler set fehl = case when fehl_seit > now() - interval '1 hour' then fehl + 1 else 1 end,
           fehl_seit = case when fehl_seit > now() - interval '1 hour' and fehl > 0 then fehl_seit else now() end where id = i;
    return 'unbekannt';
  end if;
  if d.a = i then return 'eigen'; end if;
  if d.b = i then update public.laggylegs_duell set b_weg = false where code = p_code; return 'ok'; end if;
  if d.b is not null then return 'voll'; end if;
  update public.laggylegs_duell set b = i, zeit = now() where code = p_code;
  return 'ok';
end $$;

-- Eigenes Spiel abgeben, genau einmal. 'ok'; 'schon' = liegt schon vor (nicht geaendert); 'profil'; 'unbekannt'; 'format'
create or replace function public.laggylegs_duell_abgeben(p_kennung text, p_code text, p_ev text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung); d public.laggylegs_duell;
begin
  if i is null then return 'profil'; end if;
  if p_ev is null or octet_length(p_ev) > 12000 or p_ev !~ '^[sdtobcg0-9.-]+$' then return 'format'; end if;
  select * into d from public.laggylegs_duell where code = p_code and (a = i or b = i) for update;
  if not found then return 'unbekannt'; end if;
  if d.a = i then
    if d.a_ev is not null then return 'schon'; end if;
    update public.laggylegs_duell set a_ev = p_ev, zeit = now() where code = p_code;
  else
    if d.b_ev is not null then return 'schon'; end if;
    update public.laggylegs_duell set b_ev = p_ev, zeit = now() where code = p_code;
  end if;
  return 'ok';
end $$;

-- Alle eigenen Duelle. Die Wuerfe des Gegners gibt es erst, wenn beide abgegeben haben.
-- p_fertig: Codes, deren Wuerfe das Geraet schon hat (spart Daten)
create or replace function public.laggylegs_duelle(p_kennung text, p_fertig text[] default '{}') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung);
begin
  if i is null then return null; end if;
  return (with m as (
      select code, punkte, bo, zeit, a_ev is not null and b_ev is not null as beide, case when a = i then 'a' else 'b' end as ich,
             case when a = i then b else a end as er, case when a = i then a_ev else b_ev end as mein, case when a = i then b_ev else a_ev end as sein
        from public.laggylegs_duell where (a = i and not a_weg) or (b = i and not b_weg) order by zeit desc limit 200)
    select jsonb_build_object(
      'duelle', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'punkte', punkte, 'bo', bo, 'ich', ich, 'er', er, 'zeit', public.laggylegs_ms(zeit),
          'mein', case when code = any (coalesce(p_fertig, '{}')) then null else mein end, 'meinda', mein is not null, 'seinda', sein is not null,
          'sein', case when beide and not code = any (coalesce(p_fertig, '{}')) then sein end)) from m), '[]'),
      'spieler', coalesce((select jsonb_object_agg(s.id, jsonb_build_object('name', s.name, 'bild', s.bild)) from public.laggylegs_spieler s where s.id in (select er from m)), '{}')));
end $$;

-- Aus der eigenen Liste nehmen. Ganz geloescht wird, wenn niemand sonst das Duell noch sieht.
create or replace function public.laggylegs_duell_weg(p_kennung text, p_code text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid := public.laggylegs_wer(p_kennung);
begin
  update public.laggylegs_duell set a_weg = a_weg or a = i, b_weg = b_weg or b is not distinct from i where code = p_code and i is not null and (a = i or b = i);
  if not found then return false; end if;
  delete from public.laggylegs_duell where code = p_code and a_weg and (b is null or b_weg);
  return true;
end $$;

revoke all on function public.laggylegs_ms(timestamptz), public.laggylegs_wer(text), public.laggylegs_bild_ok(jsonb),
  public.laggylegs_profil_holen(text), public.laggylegs_profil_sichern(text, text, jsonb, jsonb, bigint), public.laggylegs_profil_loeschen(text),
  public.laggylegs_duell_anlegen(text, text, int, int), public.laggylegs_duell_beitreten(text, text), public.laggylegs_duell_abgeben(text, text, text),
  public.laggylegs_duelle(text, text[]), public.laggylegs_duell_weg(text, text) from public, anon, authenticated;
grant execute on function public.laggylegs_profil_holen(text), public.laggylegs_profil_sichern(text, text, jsonb, jsonb, bigint), public.laggylegs_profil_loeschen(text),
  public.laggylegs_duell_anlegen(text, text, int, int), public.laggylegs_duell_beitreten(text, text), public.laggylegs_duell_abgeben(text, text, text),
  public.laggylegs_duelle(text, text[]), public.laggylegs_duell_weg(text, text) to anon, authenticated;
