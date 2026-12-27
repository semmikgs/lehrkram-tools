-- ============================================================
--  Handballschule: Ablage fuer Teams mit Teamcode (ohne Konto)
--  Der Teamcode bleibt auf dem Geraet. Hier liegt nur seine SHA-256-Pruefsumme (kennung) mit dem Spielstand:
--  Fantasiename, Trikots, Kader (Fantasienamen), Karriere, Lernstand. Keine E-Mail, keine IP-Adresse.
--  Zugriff nur ueber die drei Funktionen (anon), nie direkt auf die Tabelle.
--  Mehrfach ausfuehrbar, ohne begin/commit.
-- ============================================================
create table if not exists public.handballschule_ablage (
  kennung   text primary key,
  stand     jsonb not null,
  angelegt  timestamptz not null default now(),
  geaendert timestamptz not null default now(),
  benutzt   timestamptz not null default now(),
  constraint handballschule_kennung check (kennung ~ '^[0-9a-f]{64}$'),
  constraint handballschule_groesse check (octet_length(stand::text) <= 16384)
);
create index if not exists handballschule_ablage_benutzt  on public.handballschule_ablage (benutzt);
create index if not exists handballschule_ablage_angelegt on public.handballschule_ablage (angelegt);
alter table public.handballschule_ablage enable row level security;
revoke all on public.handballschule_ablage from public, anon, authenticated;

-- Zeitpunkt als Millisekunden; daran erkennt das Geraet, welcher Stand neuer ist
create or replace function public.handballschule_ms(t timestamptz) returns bigint
language sql immutable set search_path = '' as $$ select floor(extract(epoch from t) * 1000)::bigint $$;

-- Stand lesen; null, wenn es zu dem Code nichts gibt
create or replace function public.handballschule_holen(p_kennung text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare z public.handballschule_ablage;
begin
  if p_kennung is null or p_kennung !~ '^[0-9a-f]{64}$' then return null; end if;
  select * into z from public.handballschule_ablage where kennung = p_kennung;
  if not found then return null; end if;
  if z.benutzt < now() - interval '1 day' then update public.handballschule_ablage set benutzt = now() where kennung = p_kennung; end if;
  return z.stand || jsonb_build_object('zeit', public.handballschule_ms(z.geaendert));
end $$;

-- Stand sichern. p_basis = Zeitpunkt des Standes, den das Geraet zuletzt kannte.
-- Ergebnis: neuer Zeitpunkt; -1 = auf einem anderen Geraet gibt es einen neueren Stand (nichts gespeichert);
-- -2 = abgelehnt (Format, Groesse); -3 = gerade zu viele neue Teams
create or replace function public.handballschule_sichern(p_kennung text, p_stand jsonb, p_basis bigint default 0) returns bigint
language plpgsql volatile security definer set search_path = '' as $$
declare s jsonb; alt timestamptz; neu timestamptz := clock_timestamp();
begin
  if p_kennung is null or p_kennung !~ '^[0-9a-f]{64}$' or p_stand is null or jsonb_typeof(p_stand) <> 'object'
     or jsonb_typeof(p_stand -> 'team') is distinct from 'object' then return -2; end if;
  select coalesce(jsonb_object_agg(key, value), '{}') into s from jsonb_each(p_stand)
   where key in ('team', 'liga', 'lernen', 'zuege', 'zeichen', 'rekord');
  if octet_length(s::text) > 16000 then return -2; end if;   -- ein Team nach vielen Saisons hat rund 3 KB
  select geaendert into alt from public.handballschule_ablage where kennung = p_kennung for update;
  if found then
    if public.handballschule_ms(alt) > coalesce(p_basis, 0) then return -1; end if;
    update public.handballschule_ablage set stand = s, geaendert = neu, benutzt = neu where kennung = p_kennung;
  else
    -- Schutz vor Vollschreiben: hoechstens 300 neue Teams je Stunde und 20000 insgesamt.
    -- Geloescht wird: ein Jahr unbenutzt; schon nach 30 Tagen, wer nur am Tag des Anlegens gespielt hat.
    -- Ist die Ablage voll, weichen die aeltesten dieser Eintagsteams (nicht juenger als eine Stunde). Trifft es ein echtes
    -- Team, legt dessen Geraet es beim naechsten Speichern unter demselben Code wieder an.
    delete from public.handballschule_ablage
     where benutzt < now() - interval '1 year'
        or (benutzt < now() - interval '30 days' and benutzt < angelegt + interval '1 day');
    if (select count(*) from public.handballschule_ablage where angelegt > now() - interval '1 hour') >= 300 then return -3; end if;
    if (select count(*) from public.handballschule_ablage) >= 20000 then
      delete from public.handballschule_ablage where kennung in (
        select a.kennung from public.handballschule_ablage a
         where a.benutzt < a.angelegt + interval '1 day' and a.angelegt < now() - interval '1 hour'
         order by a.angelegt limit 200);
      if not found then return -3; end if;
    end if;
    insert into public.handballschule_ablage (kennung, stand, angelegt, geaendert, benutzt) values (p_kennung, s, neu, neu, neu)
      on conflict (kennung) do nothing;
    if not found then return -1; end if;
  end if;
  return public.handballschule_ms(neu);
end $$;

-- Gespeichertes Team endgueltig loeschen (wer den Code hat, darf das)
create or replace function public.handballschule_loeschen(p_kennung text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.handballschule_ablage where kennung = p_kennung;
  return found;
end $$;

revoke all on function public.handballschule_ms(timestamptz), public.handballschule_holen(text),
  public.handballschule_sichern(text, jsonb, bigint), public.handballschule_loeschen(text) from public, anon, authenticated;
grant execute on function public.handballschule_holen(text), public.handballschule_sichern(text, jsonb, bigint),
  public.handballschule_loeschen(text) to anon, authenticated;
