-- ============================================================
--  MTV-Teamseite (/handball/teams/) – öffentliche Seite mit den nuLiga-Daten der MTV-Mannschaften
--  Baut auf trainerwerk auf: Staffeln und Daten stehen in public.tw_nuliga_staffel (Abruf: trainerwerk/server/nuliga/abruf.py).
--  Voraussetzung: trainerwerk/server/setup.sql ist eingespielt (Spalten pausiert/dauerhaft, tw_nuliga_aus_test).
--
--  mtvteam_eintrag  je Mannschaft der Seite: Staffel, Teamname wie auf nuLiga, Anzeigename, Reihenfolge – pflegt nur der Seiten-Admin
--  Öffentlich (anon): mtvteam_liste() Kurzinfo aller Teams, mtvteam_team(id) alle Daten eines Teams, mtvteam_termine(tage) Spiele aller Teams
--  – nur öffentliche nuLiga-Daten; mtvteam_layout() Farben/Logo des MTV aus kern.verein (liest kern.verein, braucht select-Recht für postgres).
--  Mehrfach ausführbar, ohne begin/commit.
-- ============================================================

create table if not exists public.mtvteam_eintrag (
  id          uuid primary key default gen_random_uuid(),
  staffel     text not null references public.tw_nuliga_staffel on delete cascade,
  team        text not null,                 -- Name wie auf nuLiga, z. B. „MTV Schwarmstedt“
  name        text not null,                 -- Anzeige, z. B. „männliche D-Jugend“
  liga        text,                          -- optional, z. B. „Regionsliga D Süd“
  reihenfolge int  not null default 0,
  angelegt    timestamptz not null default now(),
  constraint mtvteam_laengen check (length(team) between 1 and 80 and length(name) between 1 and 60
                                    and (liga is null or length(liga) <= 80))
);
create index if not exists mtvteam_eintrag_staffel on public.mtvteam_eintrag (staffel);

alter table public.mtvteam_eintrag enable row level security;
revoke all on public.mtvteam_eintrag from public, anon, authenticated;

-- ---------- Hilfsfunktionen ----------

-- Anpfiff eines Spiels (Europe/Berlin) oder null, wenn Datum/Zeit nicht lesbar sind
create or replace function public.mtvteam_anpfiff(s jsonb) returns timestamp
language plpgsql stable set search_path = '' as $$
begin
  if coalesce(s ->> 'datum', '') !~ '^\d{2}\.\d{2}\.\d{4}$' or coalesce(s ->> 'zeit', '') !~ '^\d{1,2}:\d{2}' then return null; end if;
  return to_timestamp((s ->> 'datum') || ' ' || substring(s ->> 'zeit' from '^\d{1,2}:\d{2}'), 'DD.MM.YYYY HH24:MI')::timestamp;
exception when others then return null;
end $$;

-- Gehört ein Name zum Team? Gibt es den Teamnamen in der Staffel genau so (ohne Groß-/Kleinschreibung),
-- zählt nur Gleichheit (sonst träfe „MTV Schwarmstedt“ auch „MTV Schwarmstedt 2“), sonst „enthält“.
create or replace function public.mtvteam_exakt(daten jsonb, team text) returns boolean
language sql immutable set search_path = '' as $$
  select exists (select 1 from jsonb_array_elements(coalesce(daten -> 'tabelle', '[]')) z
                 where lower(trim(z ->> 'team')) = lower(trim(team)))
      or exists (select 1 from jsonb_array_elements(coalesce(daten -> 'spiele', '[]')) s
                 where lower(trim(s ->> 'heim')) = lower(trim(team)) or lower(trim(s ->> 'gast')) = lower(trim(team)))
$$;

create or replace function public.mtvteam_passt(name text, team text, exakt boolean) returns boolean
language sql immutable set search_path = '' as $$
  select case when exakt then lower(trim(coalesce(name, ''))) = lower(trim(team))
              else strpos(lower(coalesce(name, '')), lower(trim(team))) > 0 end
$$;

-- Kurzinfo eines Eintrags: Platz, Punkte, nächstes Spiel
create or replace function public.mtvteam_kurz(e public.mtvteam_eintrag, st public.tw_nuliga_staffel) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  ex boolean := public.mtvteam_exakt(st.daten, e.team);
  z jsonb; n jsonb; heim boolean; jetzt timestamp := (now() at time zone 'Europe/Berlin')::timestamp;
begin
  select x into z from jsonb_array_elements(coalesce(st.daten -> 'tabelle', '[]')) x
   where public.mtvteam_passt(x ->> 'team', e.team, ex) limit 1;
  select x into n from jsonb_array_elements(coalesce(st.daten -> 'spiele', '[]')) x
   where (public.mtvteam_passt(x ->> 'heim', e.team, ex) or public.mtvteam_passt(x ->> 'gast', e.team, ex))
     and coalesce(x ->> 'erg', '') = '' and public.mtvteam_anpfiff(x) > jetzt - interval '2 hours'
   order by public.mtvteam_anpfiff(x) limit 1;
  heim := n is not null and public.mtvteam_passt(n ->> 'heim', e.team, ex);
  return jsonb_build_object(
    'id', e.id, 'name', e.name, 'liga', e.liga, 'team', e.team,
    'stand', st.stand, 'daten', st.daten is not null,
    'platz', z -> 'rang', 'punkte', z ->> 'punkte', 'spiele', z ->> 'spiele',
    'teams', coalesce(jsonb_array_length(st.daten -> 'tabelle'), 0),
    'naechstes', case when n is null then null else jsonb_build_object(
      'datum', n ->> 'datum', 'zeit', n ->> 'zeit', 'heim', heim,
      'gegner', case when heim then n ->> 'gast' else n ->> 'heim' end) end);
end $$;

-- „dauerhaft“ entfällt (Entscheidung 21.12.2026): eine Teamseite hält ihre Staffel nur durch Aufrufe im Abruf
-- (mtvteam_team setzt angefragt). Funktion bleibt für ältere Aufrufer erhalten und schaltet dauerhaft nur aus.
create or replace function public.mtvteam_dauerhaft(p_staffel text) returns void
language sql security definer set search_path = '' as $$
  update public.tw_nuliga_staffel s set dauerhaft = false where s.id = p_staffel and s.dauerhaft;
$$;
update public.tw_nuliga_staffel set dauerhaft = false where dauerhaft;

-- ---------- Öffentlich ----------

create or replace function public.mtvteam_liste() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('teams', coalesce(jsonb_agg(public.mtvteam_kurz(e, s) order by e.reihenfolge, e.name), '[]'::jsonb))
    from public.mtvteam_eintrag e join public.tw_nuliga_staffel s on s.id = e.staffel
$$;

-- Aufruf einer Teamseite = aktiver Zugriff: setzt nur angefragt (höchstens alle 10 min), sonst nichts
create or replace function public.mtvteam_team(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.tw_nuliga_staffel s set angefragt = now()
    from public.mtvteam_eintrag e
   where e.id = p_id and s.id = e.staffel and s.angefragt < now() - interval '10 minutes';
  return (select jsonb_build_object('id', e.id, 'name', e.name, 'liga', e.liga, 'team', e.team,
           'exakt', public.mtvteam_exakt(s.daten, e.team),
           'link', s.link, 'stand', s.stand, 'daten', s.daten)
    from public.mtvteam_eintrag e join public.tw_nuliga_staffel s on s.id = e.staffel
   where e.id = p_id);
end $$;

-- Wie mtvteam_team, aber über die nuLiga-Gruppe (für ältere Einzelseiten wie /handball/mtv/ „Schwarmstedt - MJD“)
create or replace function public.mtvteam_gruppe(p_gruppe text, p_team text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare i uuid;
begin
  select e.id into i from public.mtvteam_eintrag e join public.tw_nuliga_staffel s on s.id = e.staffel
   where s.gruppe = p_gruppe and lower(e.team) = lower(trim(coalesce(p_team, ''))) order by e.reihenfolge limit 1;
  if i is null then return null; end if;
  return public.mtvteam_team(i);
end $$;

-- Spiele aller Teams in den nächsten p_tage Tagen (für „Heim“ / „Auswärts“), sortiert nach Anpfiff
create or replace function public.mtvteam_termine(p_tage int default 14) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  jetzt timestamp := (now() at time zone 'Europe/Berlin')::timestamp;
  t int := least(greatest(coalesce(p_tage, 14), 1), 60);
begin
  return coalesce((
    select jsonb_agg(q.x order by q.anpfiff, q.x ->> 'name') from (
      select public.mtvteam_anpfiff(sp) as anpfiff, jsonb_build_object(
          'id', e.id, 'name', e.name, 'datum', sp ->> 'datum', 'zeit', sp ->> 'zeit',
          'heim', public.mtvteam_passt(sp ->> 'heim', e.team, z.ex),
          'gegner', case when public.mtvteam_passt(sp ->> 'heim', e.team, z.ex) then sp ->> 'gast' else sp ->> 'heim' end,
          'halle', coalesce(st.daten -> 'hallen' -> (sp ->> 'location') ->> 'name', sp ->> 'hallenTitel'),
          'adresse', st.daten -> 'hallen' -> (sp ->> 'location') ->> 'adresse') as x
        from public.mtvteam_eintrag e
        join public.tw_nuliga_staffel st on st.id = e.staffel
        cross join lateral (select public.mtvteam_exakt(st.daten, e.team) as ex) z
        cross join lateral jsonb_array_elements(coalesce(st.daten -> 'spiele', '[]'::jsonb)) sp
       where (public.mtvteam_passt(sp ->> 'heim', e.team, z.ex) or public.mtvteam_passt(sp ->> 'gast', e.team, z.ex))
         and coalesce(sp ->> 'erg', '') = ''
         and public.mtvteam_anpfiff(sp) between jetzt - interval '2 hours' and jetzt + make_interval(days => t)
    ) q), '[]'::jsonb);
end $$;

-- Farben und Layout-Logo des MTV (wie unter /konto/#verein eingestellt) – öffentlich, nur Aussehen, kein Code
create or replace function public.mtvteam_layout() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', v.name, 'kurz', v.kurz, 'farben', v.farben, 'logo', v.logo_layout, 'geaendert', v.geaendert)
    from kern.verein v where v.kennung = 'mtv'
$$;

-- ---------- Seiten-Admin ----------

create or replace function public.mtvteam_admin_liste() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', e.id, 'name', e.name, 'liga', e.liga, 'team', e.team, 'reihenfolge', e.reihenfolge,
      'staffel', e.staffel, 'link', s.link, 'stand', s.stand, 'abgerufen', s.abgerufen, 'fehler', s.fehler, 'pausiert', s.pausiert,
      'kurz', public.mtvteam_kurz(e, s)) order by e.reihenfolge, e.name)
    from public.mtvteam_eintrag e join public.tw_nuliga_staffel s on s.id = e.staffel), '[]'::jsonb);
end $$;

-- Anlegen (p_id null) oder ändern; legt die Staffel bei Bedarf an (wie trainerwerk)
create or replace function public.mtvteam_speichern(p_id uuid, p_link text, p_team text, p_name text,
                                                    p_liga text default null, p_reihenfolge int default 0) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  l record; t text := trim(coalesce(p_team, '')); n text := trim(coalesce(p_name, ''));
  g text := nullif(trim(coalesce(p_liga, '')), ''); alt text; i uuid;
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  if t = '' or length(t) > 80 then raise exception 'Bitte den Teamnamen wie auf nuLiga angeben (max. 80 Zeichen).' using errcode = '22023'; end if;
  if n = '' or length(n) > 60 then raise exception 'Bitte einen Anzeigenamen angeben (max. 60 Zeichen).' using errcode = '22023'; end if;
  if length(g) > 80 then raise exception 'Liga zu lang (max. 80 Zeichen).' using errcode = '22023'; end if;
  select * into l from public.tw_nuliga_link(p_link);
  insert into public.tw_nuliga_staffel (id, link, host, basis, championship, gruppe, verband, angelegt_von, teams, jetzt_abrufen)
  values (l.id, l.link, l.host, l.basis, l.championship, l.gruppe, l.verband, auth.uid(), array[t], true)
  on conflict (id) do update set angefragt = now(),
    teams = case when t = any (public.tw_nuliga_staffel.teams) then public.tw_nuliga_staffel.teams
                 else public.tw_nuliga_staffel.teams || t end,
    jetzt_abrufen = public.tw_nuliga_staffel.jetzt_abrufen or public.tw_nuliga_staffel.daten is null;
  perform public.tw_nuliga_aus_test(l.id);      -- frisch geprüft? dann Prüfergebnis übernehmen, kein zweiter Abruf
  if p_id is null then
    insert into public.mtvteam_eintrag (staffel, team, name, liga, reihenfolge)
    values (l.id, t, n, g, coalesce(p_reihenfolge, 0)) returning id into i;
  else
    select staffel into alt from public.mtvteam_eintrag where id = p_id;
    if alt is null then raise exception 'Eintrag unbekannt.' using errcode = '22023'; end if;
    update public.mtvteam_eintrag set staffel = l.id, team = t, name = n, liga = g, reihenfolge = coalesce(p_reihenfolge, 0)
     where id = p_id returning id into i;
  end if;
  return i;
end $$;

create or replace function public.mtvteam_entfernen(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare alt text;
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  delete from public.mtvteam_eintrag where id = p_id returning staffel into alt;
  if alt is null then raise exception 'Eintrag unbekannt.' using errcode = '22023'; end if;
  -- Staffel bleibt (für Trainer); abgerufen wird sie nur noch bei Bedarf
end $$;

-- ---------- Rechte ----------
revoke all on function public.mtvteam_anpfiff(jsonb), public.mtvteam_exakt(jsonb, text), public.mtvteam_passt(text, text, boolean),
  public.mtvteam_kurz(public.mtvteam_eintrag, public.tw_nuliga_staffel), public.mtvteam_dauerhaft(text),
  public.mtvteam_liste(), public.mtvteam_team(uuid), public.mtvteam_gruppe(text, text), public.mtvteam_termine(int), public.mtvteam_layout(), public.mtvteam_admin_liste(),
  public.mtvteam_speichern(uuid, text, text, text, text, int), public.mtvteam_entfernen(uuid) from public, anon, authenticated;
grant execute on function public.mtvteam_liste(), public.mtvteam_team(uuid), public.mtvteam_gruppe(text, text), public.mtvteam_termine(int), public.mtvteam_layout() to anon, authenticated;
grant execute on function public.mtvteam_admin_liste(), public.mtvteam_speichern(uuid, text, text, text, text, int),
  public.mtvteam_entfernen(uuid) to authenticated;
