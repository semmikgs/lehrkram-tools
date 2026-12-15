-- ============================================================
--  pruefwerk – Online-Klassenarbeiten mit Theorie und Praxis (nur KGS Schwarmstedt)
--
--  pw_vorlage     Vorlagen einer Arbeit: Aufgaben (inhalt) und Lösungen/Tests (loesung).
--                 besitzer null = für alle KGS-Lehrkräfte (wird mit pw_vorlagen.sql eingespielt)
--  pw_arbeit      eine geschriebene Arbeit: Kopie der Vorlage, Lerngruppe, Status, Notenschlüssel
--  pw_teilnahme   je Schüler (kern.mitglied): Version A/B, Antworten, Programme, Abgabe,
--                 automatische Bewertung (auto) und Korrektur der Lehrkraft (korrektur)
--
--  Schüler melden sich mit einem Code an (Tool "pruefwerk", Codes unter /konto/).
--  Sie sehen nie die Lösungen: die stehen nur in loesung und werden nur der Lehrkraft geliefert.
--  Zugang für Lehrkräfte nur mit @kgsschwarmstedt.de (oder Seiten-Admin) und aktiver Freischaltung,
--  und nur für eigene Lerngruppen. Zugriffe nur über Funktionen. Mehrfach ausführbar, ohne begin/commit.
-- ============================================================

create table if not exists public.pw_vorlage (
  id        uuid primary key default gen_random_uuid(),
  besitzer  uuid references auth.users on delete cascade,
  titel     text not null check (length(trim(titel)) between 1 and 120),
  inhalt    jsonb not null,
  loesung   jsonb not null,
  erstellt  timestamptz not null default now(),
  geaendert timestamptz not null default now()
);

create table if not exists public.pw_arbeit (
  id           uuid primary key default gen_random_uuid(),
  besitzer     uuid not null references auth.users on delete cascade,
  lerngruppe   uuid not null references kern.lerngruppe on delete cascade,
  vorlage      uuid references public.pw_vorlage on delete set null,
  titel        text not null check (length(trim(titel)) between 1 and 120),
  inhalt       jsonb not null,
  loesung      jsonb not null,
  einstellungen jsonb not null default '{}',
  status       text not null default 'vorbereitet' check (status in ('vorbereitet', 'laeuft', 'beendet')),
  erstellt     timestamptz not null default now(),
  gestartet    timestamptz,
  beendet      timestamptz
);
create index if not exists pw_arbeit_besitzer_idx on public.pw_arbeit (besitzer, erstellt desc);
create index if not exists pw_arbeit_gruppe_idx on public.pw_arbeit (lerngruppe, status);

create table if not exists public.pw_teilnahme (
  arbeit         uuid not null references public.pw_arbeit on delete cascade,
  mitglied       uuid not null references kern.mitglied on delete cascade,
  version        text not null default 'A' check (version in ('A', 'B')),
  theorie        jsonb not null default '{}',
  praxis         jsonb not null default '{}',
  begonnen       timestamptz,
  aktiv          timestamptz,                 -- letzte Änderung durch den Schüler
  theorie_fertig timestamptz,
  abgegeben      timestamptz,
  auto           jsonb,                       -- automatische Bewertung
  auto_zeit      timestamptz,
  korrektur      jsonb not null default '{}', -- Punkte/Bemerkungen der Lehrkraft
  verlauf        jsonb not null default '[]', -- Zurückgeben, Freigaben (nur Zeit und Art)
  primary key (arbeit, mitglied)
);
create index if not exists pw_teilnahme_mitglied_idx on public.pw_teilnahme (mitglied);

alter table public.pw_vorlage   enable row level security;
alter table public.pw_arbeit    enable row level security;
alter table public.pw_teilnahme enable row level security;
revoke all on public.pw_vorlage, public.pw_arbeit, public.pw_teilnahme from public, anon, authenticated;

-- ------------------------------------------------------------
-- Hilfsfunktionen
-- ------------------------------------------------------------

-- Ist Konto n eine Lehrkraft der KGS (Mail-Domain + aktive Freischaltung) oder Seiten-Admin?
create or replace function public.pw_ist_kgs(n uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from kern.admin where nutzer = n)
      or (exists (select 1 from auth.users u
                   where u.id = n and lower(split_part(u.email, '@', 2)) = 'kgsschwarmstedt.de')
          and exists (select 1 from kern.freigabe f where f.nutzer = n and f.status = 'aktiv')
          and not exists (select 1 from kern.freigabe f where f.nutzer = n and f.status = 'abgelehnt')
          and not exists (select 1 from kern.zugang z where z.id = n));
$$;

-- Lehrkraft prüfen (wirft Fehler)
create or replace function public.pw_lehrkraft() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.pw_ist_kgs(auth.uid()) then
    raise exception 'Prüfwerk ist nur für Lehrkräfte der KGS Schwarmstedt freigeschaltet.' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

-- Eigene Arbeit holen (wirft Fehler)
create or replace function public.pw_meine_arbeit(p_arbeit uuid) returns public.pw_arbeit
language plpgsql stable security definer set search_path = '' as $$
declare a public.pw_arbeit;
begin
  perform public.pw_lehrkraft();
  select * into a from public.pw_arbeit where id = p_arbeit and besitzer = auth.uid();
  if a.id is null then raise exception 'Diese Arbeit gibt es nicht.' using errcode = '42501'; end if;
  return a;
end;
$$;

-- Mitglied des angemeldeten Schüler-Codes, sonst null
create or replace function public.pw_mein_mitglied() returns uuid
language sql stable security definer set search_path = '' as $$
  select z.mitglied
    from kern.zugang z
    join kern.mitglied m on m.id = z.mitglied
    join kern.lerngruppe g on g.id = m.gruppe
   where z.id = auth.uid() and z.tool = 'pruefwerk' and z.aktiv and public.pw_ist_kgs(g.besitzer);
$$;

-- Teilnahmen für Mitglieder ergänzen, die noch keine haben (Versionen abwechselnd nach Reihenfolge)
create or replace function public.pw_teilnahmen_ergaenzen(p_arbeit uuid) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  a public.pw_arbeit;
  verteilung text;
  n integer := 0;
  r record;
  zaehler integer;
begin
  select * into a from public.pw_arbeit where id = p_arbeit;
  verteilung := coalesce(a.einstellungen->>'verteilung', 'abwechselnd');
  select count(*) into zaehler from public.pw_teilnahme where arbeit = p_arbeit;
  for r in select m.id from kern.mitglied m
            where m.gruppe = a.lerngruppe
              and not exists (select 1 from public.pw_teilnahme t where t.arbeit = p_arbeit and t.mitglied = m.id)
            order by m.position, m.erstellt loop
    insert into public.pw_teilnahme (arbeit, mitglied, version)
    values (p_arbeit, r.id, case verteilung when 'A' then 'A' when 'B' then 'B'
                                            else (case when zaehler % 2 = 0 then 'A' else 'B' end) end);
    zaehler := zaehler + 1; n := n + 1;
  end loop;
  return n;
end;
$$;

-- ------------------------------------------------------------
-- Schüler (Code-Konto)
-- ------------------------------------------------------------

-- Laufende Arbeit mit den Aufgaben der eigenen Version (ohne Lösungen) und dem eigenen Stand
create or replace function public.pw_s_start() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  m uuid := public.pw_mein_mitglied();
  a public.pw_arbeit;
  t public.pw_teilnahme;
  alias text;
begin
  if m is null then
    raise exception 'Dieser Code gehört zu keiner Lerngruppe der KGS oder ist gesperrt.' using errcode = '42501';
  end if;
  select coalesce(nullif(trim(x.alias), ''), 'ohne Namen') into alias from kern.mitglied x where x.id = m;
  select g.* into a from public.pw_arbeit g
    join kern.mitglied x on x.gruppe = g.lerngruppe and x.id = m
   where g.status = 'laeuft' order by g.gestartet desc nulls last limit 1;
  if a.id is null then
    return jsonb_build_object('arbeit', null, 'alias', alias);
  end if;
  perform public.pw_teilnahmen_ergaenzen(a.id);
  update public.pw_teilnahme set begonnen = coalesce(begonnen, now())
   where arbeit = a.id and mitglied = m returning * into t;
  return jsonb_build_object(
    'alias', alias,
    'arbeit', jsonb_build_object('id', a.id, 'titel', a.titel, 'hinweis', a.inhalt->'hinweis', 'teile', a.inhalt->'teile', 'dauer', a.inhalt->'dauer'),
    'mitglied', m,
    'version', t.version,
    'aufgaben', a.inhalt->'versionen'->t.version,
    'theorie', t.theorie,
    'praxis', t.praxis,
    'theorie_fertig', t.theorie_fertig,
    'abgegeben', t.abgegeben,
    'stand', now());
end;
$$;

-- Eine Antwort bzw. ein Programm speichern
create or replace function public.pw_s_speichern(p_arbeit uuid, p_teil text, p_aufgabe text, p_wert jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  m uuid := public.pw_mein_mitglied();
  t public.pw_teilnahme;
  st text;
begin
  if m is null then raise exception 'Nicht angemeldet.' using errcode = '42501'; end if;
  if p_teil not in ('theorie', 'praxis') or p_aufgabe !~ '^[A-Za-z0-9_-]{1,20}$' then
    raise exception 'Ungültige Aufgabe.';
  end if;
  if pg_column_size(p_wert) > 400000 then raise exception 'Das Programm ist zu groß.'; end if;
  select status into st from public.pw_arbeit where id = p_arbeit;
  select * into t from public.pw_teilnahme where arbeit = p_arbeit and mitglied = m for update;
  if t.arbeit is null then raise exception 'Du nimmst an dieser Arbeit nicht teil.' using errcode = '42501'; end if;
  if st is distinct from 'laeuft' then raise exception 'Die Arbeit ist beendet. Es kann nichts mehr gespeichert werden.' using errcode = 'P0001'; end if;
  if t.abgegeben is not null then raise exception 'Du hast die Arbeit schon abgegeben.' using errcode = 'P0001'; end if;
  if p_teil = 'theorie' and t.theorie_fertig is not null then raise exception 'Der Theorieteil ist abgeschlossen.' using errcode = 'P0001'; end if;
  if p_teil = 'theorie' then
    update public.pw_teilnahme set theorie = theorie || jsonb_build_object(p_aufgabe, p_wert), aktiv = now()
     where arbeit = p_arbeit and mitglied = m;
  else
    update public.pw_teilnahme set praxis = praxis || jsonb_build_object(p_aufgabe, p_wert), aktiv = now()
     where arbeit = p_arbeit and mitglied = m;
  end if;
  return jsonb_build_object('ok', true, 'zeit', now());
end;
$$;

-- Theorie abschließen (danach nur noch Praxis)
create or replace function public.pw_s_theorie_fertig(p_arbeit uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare m uuid := public.pw_mein_mitglied();
begin
  update public.pw_teilnahme set theorie_fertig = coalesce(theorie_fertig, now()), aktiv = now()
   where arbeit = p_arbeit and mitglied = m and abgegeben is null
     and exists (select 1 from public.pw_arbeit a where a.id = p_arbeit and a.status = 'laeuft');
  if not found then raise exception 'Das geht gerade nicht (Arbeit beendet oder schon abgegeben).' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'zeit', now());
end;
$$;

-- Arbeit abgeben
create or replace function public.pw_s_abgeben(p_arbeit uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare m uuid := public.pw_mein_mitglied();
begin
  update public.pw_teilnahme set abgegeben = now(), theorie_fertig = coalesce(theorie_fertig, now()), aktiv = now()
   where arbeit = p_arbeit and mitglied = m and abgegeben is null
     and exists (select 1 from public.pw_arbeit a where a.id = p_arbeit and a.status = 'laeuft');
  if not found then raise exception 'Abgeben ist gerade nicht möglich (Arbeit beendet oder schon abgegeben).' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'zeit', now());
end;
$$;

-- Kurzer Stand für die Schülerseite (alle paar Sekunden): wurde zurückgegeben oder beendet?
create or replace function public.pw_s_stand(p_arbeit uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('status', a.status, 'theorie_fertig', t.theorie_fertig, 'abgegeben', t.abgegeben)
    from public.pw_teilnahme t join public.pw_arbeit a on a.id = t.arbeit
   where t.arbeit = p_arbeit and t.mitglied = public.pw_mein_mitglied();
$$;

-- ------------------------------------------------------------
-- Lehrkraft
-- ------------------------------------------------------------

create or replace function public.pw_l_vorlagen() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.pw_lehrkraft();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'titel', v.titel, 'eigene', v.besitzer is not null,
            'fach', v.inhalt->'fach', 'klasse', v.inhalt->'klasse', 'dauer', v.inhalt->'dauer',
            'versionen', (select jsonb_agg(k) from jsonb_object_keys(v.inhalt->'versionen') k), 'geaendert', v.geaendert)
          order by v.besitzer nulls first, v.titel), '[]')
     from public.pw_vorlage v where v.besitzer is null or v.besitzer = auth.uid());
end;
$$;

create or replace function public.pw_l_vorlage(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform public.pw_lehrkraft();
  select jsonb_build_object('id', v.id, 'titel', v.titel, 'eigene', v.besitzer is not null, 'inhalt', v.inhalt, 'loesung', v.loesung)
    into r from public.pw_vorlage v where v.id = p_id and (v.besitzer is null or v.besitzer = auth.uid());
  if r is null then raise exception 'Diese Vorlage gibt es nicht.'; end if;
  return r;
end;
$$;

-- Eigene Vorlage anlegen oder ändern (p: { id?, titel, inhalt, loesung })
create or replace function public.pw_l_vorlage_speichern(p jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  neu uuid;
begin
  perform public.pw_lehrkraft();
  if jsonb_typeof(p->'inhalt'->'versionen') <> 'object' or jsonb_typeof(p->'loesung'->'versionen') <> 'object' then
    raise exception 'Die Vorlage hat kein gültiges Format.';
  end if;
  if pg_column_size(p) > 5000000 then raise exception 'Die Vorlage ist zu groß.'; end if;
  if p->>'id' is not null and exists (select 1 from public.pw_vorlage where id = (p->>'id')::uuid) then
    update public.pw_vorlage set titel = p->>'titel', inhalt = p->'inhalt', loesung = p->'loesung', geaendert = now()
     where id = (p->>'id')::uuid and besitzer = auth.uid() returning id into neu;
    if neu is null then raise exception 'Diese Vorlage darfst du nicht ändern (gemeinsame Vorlage: bitte als Kopie speichern).'; end if;
  else
    insert into public.pw_vorlage (besitzer, titel, inhalt, loesung)
    values (auth.uid(), coalesce(nullif(trim(p->>'titel'), ''), 'Neue Vorlage'), p->'inhalt', p->'loesung') returning id into neu;
  end if;
  return neu;
end;
$$;

create or replace function public.pw_l_vorlage_loeschen(p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.pw_lehrkraft();
  delete from public.pw_vorlage where id = p_id and besitzer = auth.uid();
end;
$$;

-- Eigene Arbeiten
create or replace function public.pw_l_arbeiten() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.pw_lehrkraft();
  return (select coalesce(jsonb_agg(jsonb_build_object(
            'id', a.id, 'titel', a.titel, 'status', a.status, 'erstellt', a.erstellt, 'gestartet', a.gestartet, 'beendet', a.beendet,
            'lerngruppe', jsonb_build_object('id', g.id, 'name', g.name),
            'teilnehmer', (select count(*) from public.pw_teilnahme t where t.arbeit = a.id),
            'abgegeben', (select count(*) from public.pw_teilnahme t where t.arbeit = a.id and t.abgegeben is not null))
          order by a.erstellt desc), '[]')
     from public.pw_arbeit a join kern.lerngruppe g on g.id = a.lerngruppe
    where a.besitzer = auth.uid());
end;
$$;

-- Neue Arbeit aus einer Vorlage für eine eigene Lerngruppe (p_verteilung: abwechselnd | A | B)
create or replace function public.pw_l_arbeit_anlegen(p_vorlage uuid, p_lerngruppe uuid, p_titel text, p_verteilung text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.pw_vorlage;
  neu uuid;
begin
  perform public.pw_lehrkraft();
  if not exists (select 1 from kern.lerngruppe g where g.id = p_lerngruppe and g.besitzer = auth.uid()) then
    raise exception 'Diese Lerngruppe gehört dir nicht.' using errcode = '42501';
  end if;
  select * into v from public.pw_vorlage where id = p_vorlage and (besitzer is null or besitzer = auth.uid());
  if v.id is null then raise exception 'Diese Vorlage gibt es nicht.'; end if;
  insert into public.pw_arbeit (besitzer, lerngruppe, vorlage, titel, inhalt, loesung, einstellungen)
  values (auth.uid(), p_lerngruppe, v.id, coalesce(nullif(trim(p_titel), ''), v.titel), v.inhalt, v.loesung,
          jsonb_build_object('verteilung', case when p_verteilung in ('A', 'B') then p_verteilung else 'abwechselnd' end,
                             'notenschluessel', coalesce(v.loesung->'notenschluessel', '[]')))
  returning id into neu;
  perform public.pw_teilnahmen_ergaenzen(neu);
  return neu;
end;
$$;

-- Alles zu einer Arbeit (für Korrektur und Export), ergänzt neue Mitglieder der Lerngruppe
create or replace function public.pw_l_arbeit(p_arbeit uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a public.pw_arbeit;
begin
  a := public.pw_meine_arbeit(p_arbeit);
  if a.status <> 'beendet' then perform public.pw_teilnahmen_ergaenzen(a.id); end if;
  return jsonb_build_object(
    'id', a.id, 'titel', a.titel, 'status', a.status, 'erstellt', a.erstellt, 'gestartet', a.gestartet, 'beendet', a.beendet,
    'inhalt', a.inhalt, 'loesung', a.loesung, 'einstellungen', a.einstellungen,
    'lerngruppe', (select jsonb_build_object('id', g.id, 'name', g.name) from kern.lerngruppe g where g.id = a.lerngruppe),
    'teilnahmen', (select coalesce(jsonb_agg(jsonb_build_object(
        'mitglied', t.mitglied, 'alias', coalesce(nullif(trim(m.alias), ''), 'ohne Namen'), 'position', m.position,
        'code', exists (select 1 from kern.zugang z where z.mitglied = m.id and z.tool = 'pruefwerk' and z.aktiv),
        'version', t.version, 'theorie', t.theorie, 'praxis', t.praxis,
        'begonnen', t.begonnen, 'aktiv', t.aktiv, 'theorie_fertig', t.theorie_fertig, 'abgegeben', t.abgegeben,
        'auto', t.auto, 'auto_zeit', t.auto_zeit, 'korrektur', t.korrektur, 'verlauf', t.verlauf)
        order by m.position, m.erstellt), '[]')
      from public.pw_teilnahme t join kern.mitglied m on m.id = t.mitglied where t.arbeit = a.id));
end;
$$;

-- Leichter Stand für die Live-Ansicht (ohne Programme)
create or replace function public.pw_l_fortschritt(p_arbeit uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a public.pw_arbeit;
begin
  a := public.pw_meine_arbeit(p_arbeit);
  if a.status <> 'beendet' then perform public.pw_teilnahmen_ergaenzen(a.id); end if;
  return jsonb_build_object('status', a.status, 'jetzt', now(), 'gestartet', a.gestartet,
    'teilnahmen', (select coalesce(jsonb_agg(jsonb_build_object(
        'mitglied', t.mitglied, 'alias', coalesce(nullif(trim(m.alias), ''), 'ohne Namen'), 'position', m.position,
        'code', exists (select 1 from kern.zugang z where z.mitglied = m.id and z.tool = 'pruefwerk' and z.aktiv),
        'version', t.version, 'begonnen', t.begonnen, 'aktiv', t.aktiv,
        'theorie_fertig', t.theorie_fertig, 'abgegeben', t.abgegeben, 'auto_zeit', t.auto_zeit,
        'theorie', (select coalesce(jsonb_agg(k), '[]') from jsonb_object_keys(t.theorie) k),
        'praxis', (select coalesce(jsonb_object_agg(k, pg_column_size(t.praxis->k)), '{}') from jsonb_object_keys(t.praxis) k))
        order by m.position, m.erstellt), '[]')
      from public.pw_teilnahme t join kern.mitglied m on m.id = t.mitglied where t.arbeit = a.id));
end;
$$;

-- Status ändern: vorbereitet → laeuft → beendet (beendet → laeuft öffnet wieder)
create or replace function public.pw_l_status(p_arbeit uuid, p_status text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a public.pw_arbeit;
begin
  a := public.pw_meine_arbeit(p_arbeit);
  if p_status not in ('vorbereitet', 'laeuft', 'beendet') then raise exception 'Ungültiger Status.'; end if;
  if p_status = 'vorbereitet' and exists (select 1 from public.pw_teilnahme where arbeit = a.id and begonnen is not null) then
    raise exception 'Die Arbeit wurde schon begonnen und kann nicht zurück in die Vorbereitung.';
  end if;
  update public.pw_arbeit set status = p_status,
    gestartet = case when p_status = 'laeuft' then coalesce(gestartet, now()) else gestartet end,
    beendet = case when p_status = 'beendet' then now() else null end
   where id = a.id;
  return jsonb_build_object('ok', true, 'status', p_status);
end;
$$;

-- Zurückgeben: 'abgabe' (Schüler kann weiterarbeiten) oder 'theorie' (Theorieteil wieder offen)
create or replace function public.pw_l_zurueckgeben(p_arbeit uuid, p_mitglied uuid, p_was text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a public.pw_arbeit;
begin
  a := public.pw_meine_arbeit(p_arbeit);
  if p_was = 'abgabe' then
    update public.pw_teilnahme set abgegeben = null,
      verlauf = verlauf || jsonb_build_array(jsonb_build_object('zeit', now(), 'art', 'Abgabe zurückgegeben'))
     where arbeit = a.id and mitglied = p_mitglied;
  elsif p_was = 'theorie' then
    update public.pw_teilnahme set theorie_fertig = null, abgegeben = null,
      verlauf = verlauf || jsonb_build_array(jsonb_build_object('zeit', now(), 'art', 'Theorie wieder geöffnet'))
     where arbeit = a.id and mitglied = p_mitglied;
  else
    raise exception 'Ungültig.';
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Version vor dem Beginn ändern
create or replace function public.pw_l_version(p_arbeit uuid, p_mitglied uuid, p_version text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a public.pw_arbeit;
begin
  a := public.pw_meine_arbeit(p_arbeit);
  if p_version not in ('A', 'B') then raise exception 'Ungültige Version.'; end if;
  update public.pw_teilnahme set version = p_version
   where arbeit = a.id and mitglied = p_mitglied and begonnen is null;
  if not found then raise exception 'Die Version lässt sich nur ändern, solange die Person noch nicht begonnen hat.'; end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Automatische Bewertung speichern (p_liste: [{ mitglied, auto }])
create or replace function public.pw_l_auto_speichern(p_arbeit uuid, p_liste jsonb) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  a public.pw_arbeit;
  e jsonb;
  n integer := 0;
begin
  a := public.pw_meine_arbeit(p_arbeit);
  for e in select x from jsonb_array_elements(p_liste) x loop
    update public.pw_teilnahme set auto = e->'auto', auto_zeit = now()
     where arbeit = a.id and mitglied = (e->>'mitglied')::uuid;
    if found then n := n + 1; end if;
  end loop;
  return n;
end;
$$;

-- Korrektur der Lehrkraft (Punkte je Aufgabe, Bemerkungen)
create or replace function public.pw_l_korrektur_speichern(p_arbeit uuid, p_mitglied uuid, p_korrektur jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a public.pw_arbeit;
begin
  a := public.pw_meine_arbeit(p_arbeit);
  if pg_column_size(p_korrektur) > 200000 then raise exception 'Zu viel Text.'; end if;
  update public.pw_teilnahme set korrektur = coalesce(p_korrektur, '{}') where arbeit = a.id and mitglied = p_mitglied;
  return jsonb_build_object('ok', true);
end;
$$;

-- Einstellungen: Titel, Notenschlüssel, Höchstpunkte je Aufgabe
create or replace function public.pw_l_einstellungen(p_arbeit uuid, p_titel text, p_einstellungen jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare a public.pw_arbeit;
begin
  a := public.pw_meine_arbeit(p_arbeit);
  update public.pw_arbeit set titel = coalesce(nullif(trim(p_titel), ''), titel),
    einstellungen = einstellungen || coalesce(p_einstellungen, '{}') where id = a.id;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.pw_l_arbeit_loeschen(p_arbeit uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare a public.pw_arbeit;
begin
  a := public.pw_meine_arbeit(p_arbeit);
  delete from public.pw_arbeit where id = a.id;
end;
$$;

-- ------------------------------------------------------------
-- Server (Korrektur ohne Browser, z. B. per Telegram) – nur für den Datenbank-Besitzer
-- ------------------------------------------------------------

-- Abgegebene Arbeiten, die noch nicht (oder vor der letzten Änderung) bewertet wurden
create or replace function public.pw_server_offen() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('arbeiten', coalesce(jsonb_agg(x), '[]')) from (
    select jsonb_build_object('id', a.id, 'titel', a.titel, 'inhalt', a.inhalt, 'loesung', a.loesung,
      'teilnahmen', jsonb_agg(jsonb_build_object('mitglied', t.mitglied, 'version', t.version, 'theorie', t.theorie, 'praxis', t.praxis))) x
      from public.pw_arbeit a join public.pw_teilnahme t on t.arbeit = a.id
     where t.abgegeben is not null and (t.auto_zeit is null or t.auto_zeit < coalesce(t.aktiv, t.abgegeben))
     group by a.id) s;
$$;

-- Ergebnis von server/korrektur.js speichern → Text für die Rückmeldung
create or replace function public.pw_server_bewertung(p jsonb) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  e jsonb;
  n integer := 0;
begin
  for e in select x from jsonb_array_elements(coalesce(p->'bewertungen', '[]')) x loop
    update public.pw_teilnahme set auto = e->'auto', auto_zeit = now()
     where arbeit = (e->>'arbeit')::uuid and mitglied = (e->>'mitglied')::uuid;
    if found then n := n + 1; end if;
  end loop;
  return coalesce(p->>'zusammenfassung', n || ' Arbeit(en) korrigiert');
end;
$$;

-- ------------------------------------------------------------
-- Rechte
-- ------------------------------------------------------------
revoke all on function public.pw_ist_kgs(uuid), public.pw_lehrkraft(), public.pw_meine_arbeit(uuid),
  public.pw_mein_mitglied(), public.pw_teilnahmen_ergaenzen(uuid),
  public.pw_s_start(), public.pw_s_speichern(uuid, text, text, jsonb), public.pw_s_theorie_fertig(uuid),
  public.pw_s_abgeben(uuid), public.pw_s_stand(uuid),
  public.pw_l_vorlagen(), public.pw_l_vorlage(uuid), public.pw_l_vorlage_speichern(jsonb), public.pw_l_vorlage_loeschen(uuid),
  public.pw_l_arbeiten(), public.pw_l_arbeit_anlegen(uuid, uuid, text, text), public.pw_l_arbeit(uuid),
  public.pw_l_fortschritt(uuid), public.pw_l_status(uuid, text), public.pw_l_zurueckgeben(uuid, uuid, text),
  public.pw_l_version(uuid, uuid, text), public.pw_l_auto_speichern(uuid, jsonb),
  public.pw_l_korrektur_speichern(uuid, uuid, jsonb), public.pw_l_einstellungen(uuid, text, jsonb),
  public.pw_l_arbeit_loeschen(uuid), public.pw_server_offen(), public.pw_server_bewertung(jsonb)
  from public, anon, authenticated;

grant execute on function
  public.pw_s_start(), public.pw_s_speichern(uuid, text, text, jsonb), public.pw_s_theorie_fertig(uuid),
  public.pw_s_abgeben(uuid), public.pw_s_stand(uuid),
  public.pw_l_vorlagen(), public.pw_l_vorlage(uuid), public.pw_l_vorlage_speichern(jsonb), public.pw_l_vorlage_loeschen(uuid),
  public.pw_l_arbeiten(), public.pw_l_arbeit_anlegen(uuid, uuid, text, text), public.pw_l_arbeit(uuid),
  public.pw_l_fortschritt(uuid), public.pw_l_status(uuid, text), public.pw_l_zurueckgeben(uuid, uuid, text),
  public.pw_l_version(uuid, uuid, text), public.pw_l_auto_speichern(uuid, jsonb),
  public.pw_l_korrektur_speichern(uuid, uuid, jsonb), public.pw_l_einstellungen(uuid, text, jsonb),
  public.pw_l_arbeit_loeschen(uuid)
  to authenticated;
