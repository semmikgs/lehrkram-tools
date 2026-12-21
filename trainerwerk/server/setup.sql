-- ============================================================
--  trainerwerk – nuLiga-Spielpläne (Tabelle, Spiele, Hallen)
--  Nur gemeinsame, öffentliche nuLiga-Daten. Persönliche Daten speichert trainerwerk
--  weiter über Lehrkram.speicher (keine eigene Tabelle dafür).
--
--  tw_nuliga_regel   eine Zeile (id 1): Leseregel als JSON – nur Admins ändern sie
--  tw_nuliga_staffel je nuLiga-Staffel (aus dem Link der Trainer): abgerufene Daten, eingetragene Teams
--  tw_nuliga_refresh  wer hat wann selbst aktualisiert (einmal am Tag je Trainer und Staffel)
--  tw_nuliga_test    Prüfaufträge (Einrichtung, Konfigurator) – erledigt server/nuliga/abruf.py
--
--  Abgerufen wird nur vom Skript server/nuliga/abruf.py (läuft auf dem Server, liest und schreibt direkt),
--  und zwar nur für Staffeln, die Trainer eingetragen haben: täglich zu festen Zeiten (Regel: 12:00 und 18:00),
--  2 h vor und 10 min nach jedem Spiel eines eingetragenen Teams, außerdem einmal am Tag auf Wunsch des Trainers.
--  Mehrfach ausführbar, ohne begin/commit.
-- ============================================================

create table if not exists public.tw_nuliga_regel (
  id         int primary key default 1 check (id = 1),
  regel      jsonb not null,
  vorher     jsonb,
  geaendert  timestamptz not null default now(),
  von        uuid references auth.users on delete set null
);

create table if not exists public.tw_nuliga_staffel (
  id           text primary key,                 -- md5(host|championship|group)
  link         text not null,
  host         text not null,
  basis        text not null,                    -- …/wa/
  championship text not null,                    -- wie im Link (URL-kodiert)
  gruppe       text not null,
  verband      text,                             -- federation, falls im Link
  daten        jsonb,                            -- { stand, tabelle, spiele, hallen }
  fehler       text,
  abgerufen    timestamptz,                      -- letzter Versuch
  stand        timestamptz,                      -- letzter erfolgreicher Abruf
  angefragt    timestamptz not null default now(),  -- zuletzt von einem Trainer genutzt
  angelegt_von uuid references auth.users on delete set null,
  angelegt     timestamptz not null default now()
);

alter table public.tw_nuliga_staffel add column if not exists teams text[] not null default '{}';
alter table public.tw_nuliga_staffel add column if not exists jetzt_abrufen boolean not null default false;
-- pausiert: Admin hat den Abruf angehalten (Skript überspringt die Staffel, Daten bleiben lesbar)
-- dauerhaft: von einer öffentlichen Teamseite genutzt (MTV-Teams) – wird auch ohne Trainer-Nutzung weiter abgerufen
alter table public.tw_nuliga_staffel add column if not exists pausiert boolean not null default false;
alter table public.tw_nuliga_staffel add column if not exists dauerhaft boolean not null default false;

create table if not exists public.tw_nuliga_refresh (
  nutzer  uuid not null references auth.users on delete cascade,
  staffel text not null references public.tw_nuliga_staffel on delete cascade,
  tag     date not null default (now() at time zone 'Europe/Berlin')::date,
  primary key (nutzer, staffel, tag)
);

create table if not exists public.tw_nuliga_test (
  id          uuid primary key default gen_random_uuid(),
  link        text not null,
  team        text,
  regel       jsonb,                             -- null = aktuelle Regel
  von         uuid references auth.users on delete cascade,
  angefragt   timestamptz not null default now(),
  fertig      timestamptz,
  ergebnis    jsonb,
  fehler      text,
  protokoll   text
);
create index if not exists tw_nuliga_test_offen on public.tw_nuliga_test (angefragt) where fertig is null;

alter table public.tw_nuliga_regel   enable row level security;
alter table public.tw_nuliga_staffel enable row level security;
alter table public.tw_nuliga_test    enable row level security;
alter table public.tw_nuliga_refresh enable row level security;
revoke all on public.tw_nuliga_regel, public.tw_nuliga_staffel, public.tw_nuliga_test, public.tw_nuliga_refresh from public, anon, authenticated;

-- Standard-Regel (gleiches Lesen wie bisher für den MTV-Spielplan); vorhandene Regel bleibt unverändert
insert into public.tw_nuliga_regel (id, regel) values (1, $json${
  "version": 1,
  "hosts": ["liga.nu"],
  "urls": {
    "tabelle": "{basis}groupPage?championship={championship}&group={group}",
    "spielplan": "{basis}groupPage?displayTyp=vorrunde&displayDetail=meetings&championship={championship}&group={group}",
    "halle": "{basis}courtInfo?federation={verband}&roundTyp=0&championship={championship}&location={location}"
  },
  "verband": { "aus_host": "^([a-z]+)-" },
  "tabelle": { "team_link": "teamPortrait", "min_spalten": 8,
               "felder": { "rang": -1, "team": 0, "spiele": 1, "s": 2, "u": 3, "n": 4, "tore": 5, "diff": 6, "punkte": 7 } },
  "spielplan": { "min_spalten": 6, "datum": "^\\d{2}\\.\\d{2}\\.\\d{4}$", "zeit": "^\\d{1,2}:\\d{2}",
                 "halle_link": "courtInfo", "location": "location=(\\d+)", "erg": "^\\d+:\\d+$",
                 "felder": { "hallenNr": 0, "nr": 1, "heim": 2, "gast": 3, "erg": 4 } },
  "halle": { "titel": "h1", "titel_weg": ["\\s*Hallenspielplan\\s*$", "\\s*\\(\\d+\\)\\s*$"],
             "adresse_ueberschrift": "hallenadresse", "plz": "\\b\\d{5}\\b" },
  "abruf": { "modus": "zufall", "fenster": ["09:00", "20:00"], "nach_spiel_min": [8, 15], "ruhe_tage": 7, "spieldauer_min": 60,
             "aktiv_tage": 14, "timeout": 30, "user_agent": "Mozilla/5.0 (compatible; lehrkram.de trainerwerk; +https://lehrkram.de/kontakt/)" }
}$json$::jsonb)
on conflict (id) do nothing;

-- Einmalig (21.12.2026): vorhandene Regel auf zufällige, sparsame Abrufe umstellen – nur wenn sie noch keinen modus hat.
-- Statt fester Zeiten (12/18 Uhr) und 2 h vor jedem Spiel: einmal am Tag vor einem Spieltag der Staffel zu einer täglich
-- neu gewürfelten Uhrzeit (09–20 Uhr), 8–15 min nach dem Ende eigener Spiele, in der Saisonpause einmal pro Woche.
-- Der Admin kann die Werte danach im Konfigurator ändern; die übrigen Teile der Regel bleiben unverändert.
update public.tw_nuliga_regel
   set vorher = regel,
       regel = jsonb_set(regel, '{abruf}',
         ((coalesce(regel -> 'abruf', '{}'::jsonb) - 'zeiten' - 'vor_spiel_min' - 'nach_spiel_min')
          || '{"modus": "zufall", "fenster": ["09:00", "20:00"], "nach_spiel_min": [8, 15], "ruhe_tage": 7,
               "user_agent": "Mozilla/5.0 (compatible; lehrkram.de trainerwerk; +https://lehrkram.de/kontakt/)"}'::jsonb)),
       geaendert = now()
 where id = 1 and not coalesce(regel -> 'abruf' ? 'modus', false);

-- Einmalig (21.12.2026 abends, Entscheidung Ole): nuLiga NUR NOCH AUF BEDARF – kein Zeitplan mehr.
-- Abgerufen wird eine Staffel nur, wenn jemand ihre Daten aktiv aufruft (trainerwerk, Anwesenheit, Teamseite; Kalender-Abos
-- zählen nicht) und dann nur, wenn nötig: Stand älter als zufällig 12–36 h, am Tag vor einem eigenen Spiel, oder nach
-- Ende eines eigenen Spiels (+10–12 min). Ausgeführt 3–15 min nach dem Aufruf, nur 08–23 Uhr (sonst am Morgen).
-- Der Admin kann die Werte danach im Konfigurator ändern; die übrigen Teile der Regel bleiben unverändert.
alter table public.tw_nuliga_staffel add column if not exists geplant timestamptz;   -- vom Skript gesetzt: Abruf um …
update public.tw_nuliga_regel
   set vorher = regel,
       regel = jsonb_set(regel, '{abruf}', coalesce(regel -> 'abruf', '{}'::jsonb)
         || '{"modus": "bedarf", "bedarf_seit": "2026-12-21", "alter_std": [12, 36], "verzoegerung_min": [3, 15],
              "fenster": ["08:00", "23:00"], "nach_spiel_min": [10, 12], "spieldauer_min": 60}'::jsonb),
       geaendert = now()
 where id = 1 and not coalesce(regel -> 'abruf' ? 'bedarf_seit', false);

-- ---------- Hilfsfunktionen ----------

-- Link zerlegen; Fehler mit verständlicher Meldung
create or replace function public.tw_nuliga_link(p_link text)
returns table (id text, link text, host text, basis text, championship text, gruppe text, verband text)
language plpgsql stable security definer set search_path = '' as $$
declare
  l text := trim(coalesce(p_link, ''));
  m text[]; h text; b text; c text; g text; v text;
  hosts jsonb := coalesce((select r.regel -> 'hosts' from public.tw_nuliga_regel r where r.id = 1), '["liga.nu"]');
begin
  if length(l) > 600 then raise exception 'Der Link ist zu lang.' using errcode = '22023'; end if;
  -- Zeichen, die Parser unterschiedlich lesen (@, \, Leerzeichen, Steuerzeichen), gar nicht erst annehmen
  if l ~ '[@\\[:space:][:cntrl:]]' then
    raise exception 'Der Link enthält unzulässige Zeichen (z. B. @, \ oder Leerzeichen).' using errcode = '22023';
  end if;
  if l !~* '^https://' then raise exception 'Bitte den vollständigen Link (beginnt mit https://) einfügen.' using errcode = '22023'; end if;
  -- Host nur aus Buchstaben, Ziffern, Punkt, Bindestrich; Port höchstens 443
  m := regexp_match(l, '^https://([A-Za-z0-9.-]+)(:443)?(/[^?#]*)?([?#].*)?$');
  if m is null then raise exception 'Unzulässiger Link (Hostname oder Port).' using errcode = '22023'; end if;
  h := lower(m[1]);
  -- keine IP-Adressen; Grundmenge liga.nu fest, die Regel darf nur einschränken
  if h ~ '^[0-9.]+$' then raise exception 'Bitte den Namen des nuLiga-Servers verwenden, keine IP-Adresse.' using errcode = '22023'; end if;
  if not (h = 'liga.nu' or h like '%.liga.nu')
     or (exists (select 1 from jsonb_array_elements_text(hosts) x where x = 'liga.nu' or x like '%.liga.nu')
         and not exists (select 1 from jsonb_array_elements_text(hosts) x
                         where (x = 'liga.nu' or x like '%.liga.nu') and (h = x or h like '%.' || x))) then
    raise exception 'Das ist kein nuLiga-Link (%).', h using errcode = '22023';
  end if;
  -- basis aus geprüften Teilen neu zusammensetzen (Schema + Host + Pfad bis /wa/)
  b := substring(coalesce(m[3], '') from '^(/.*?/wa/)');
  if b is not null then b := 'https://' || h || b; end if;
  c := substring(l from '[?&]championship=([^&#]+)');
  g := substring(l from '[?&]group=([0-9]+)');
  v := substring(l from '[?&]federation=([A-Za-z0-9]+)');
  if b is null or c is null or g is null then
    raise exception 'Im Link fehlt die Staffel (championship und group). Bitte den Link der Tabellen-Seite deiner Staffel nehmen.' using errcode = '22023';
  end if;
  return query select md5(h || '|' || c || '|' || g), l, h, b, c, g, v;
end $$;

create or replace function public.tw_nuliga_darf() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (kern.hat_freigabe('handball') or kern.ist_admin())
$$;

-- Ergebnis eines frischen Prüfauftrags (≤ 2 h, aktuelle Regel, ohne Fehler) als erste Daten einer noch leeren Staffel
-- übernehmen – so wird nach „Link prüfen“ + Speichern nicht gleich ein zweites Mal bei nuLiga abgerufen.
create or replace function public.tw_nuliga_aus_test(p_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare t record; sid text;
begin
  if not exists (select 1 from public.tw_nuliga_staffel where id = p_id and daten is null) then return false; end if;
  for t in select x.link, x.ergebnis, x.fertig from public.tw_nuliga_test x
            where x.fertig > now() - interval '2 hours' and x.fehler is null and x.ergebnis is not null and x.regel is null
            order by x.fertig desc limit 20 loop
    begin
      select l.id into sid from public.tw_nuliga_link(t.link) l;
    exception when others then sid := null;
    end;
    if sid = p_id then
      update public.tw_nuliga_staffel
         set daten = t.ergebnis, stand = t.fertig, abgerufen = t.fertig, fehler = null, jetzt_abrufen = false
       where id = p_id;
      return true;
    end if;
  end loop;
  return false;
end $$;

-- ---------- Für Trainer ----------

-- Staffel anmelden (oder vorhandene finden) und das eigene Team merken (für die Abrufe rund um eigene Spiele)
drop function if exists public.tw_nuliga_anmelden(text);
create or replace function public.tw_nuliga_anmelden(p_link text, p_team text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s record; t text := nullif(trim(coalesce(p_team, '')), '');
begin
  if not public.tw_nuliga_darf() then raise exception 'Konto ist (noch) nicht freigeschaltet.' using errcode = '42501'; end if;
  if length(t) > 80 then raise exception 'Teamname zu lang.' using errcode = '22023'; end if;
  select * into s from public.tw_nuliga_link(p_link);
  insert into public.tw_nuliga_staffel (id, link, host, basis, championship, gruppe, verband, angelegt_von, teams)
  values (s.id, s.link, s.host, s.basis, s.championship, s.gruppe, s.verband, auth.uid(), case when t is null then '{}' else array[t] end)
  on conflict (id) do update set angefragt = now(),
    teams = case when t is null or t = any (public.tw_nuliga_staffel.teams) then public.tw_nuliga_staffel.teams
                 else public.tw_nuliga_staffel.teams || t end;
  perform public.tw_nuliga_aus_test(s.id);      -- frisch geprüft? dann kein zweiter Abruf
  return jsonb_build_object('id', s.id, 'championship', s.championship, 'gruppe', s.gruppe);
end $$;

-- Selbst aktualisieren: einmal am Tag je Trainer und Staffel (Admins ohne Grenze); holt beim nächsten Durchlauf (≤ 1 min)
create or replace function public.tw_nuliga_aktualisieren(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not public.tw_nuliga_darf() then raise exception 'Konto ist (noch) nicht freigeschaltet.' using errcode = '42501'; end if;
  if not exists (select 1 from public.tw_nuliga_staffel where id = p_id) then raise exception 'Staffel unbekannt.' using errcode = '22023'; end if;
  if exists (select 1 from public.tw_nuliga_staffel where id = p_id and pausiert) then
    raise exception 'Der Abruf dieser Staffel ist vom Admin angehalten.' using errcode = '54000';
  end if;
  if not kern.ist_admin() then
    insert into public.tw_nuliga_refresh (nutzer, staffel) values (auth.uid(), p_id) on conflict do nothing;
    get diagnostics n = row_count;
    if n = 0 then raise exception 'Heute schon aktualisiert – morgen wieder möglich.' using errcode = '54000'; end if;
  end if;
  update public.tw_nuliga_staffel set jetzt_abrufen = true, angefragt = now() where id = p_id;
  delete from public.tw_nuliga_refresh where tag < (now() at time zone 'Europe/Berlin')::date - 7;
  return jsonb_build_object('ok', true);
end $$;

-- Daten einer Staffel (hält sie zugleich aktiv)
create or replace function public.tw_nuliga_daten(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.tw_nuliga_staffel;
begin
  if not public.tw_nuliga_darf() then raise exception 'Konto ist (noch) nicht freigeschaltet.' using errcode = '42501'; end if;
  update public.tw_nuliga_staffel set angefragt = now() where id = p_id returning * into r;
  if r.id is null then return null; end if;
  return jsonb_build_object('daten', r.daten, 'stand', r.stand, 'abgerufen', r.abgerufen, 'fehler', r.fehler, 'wartet', r.jetzt_abrufen and not r.pausiert, 'pausiert', r.pausiert,
    'selbst_heute', exists (select 1 from public.tw_nuliga_refresh x where x.nutzer = auth.uid() and x.staffel = r.id
                            and x.tag = (now() at time zone 'Europe/Berlin')::date));
end $$;

-- Prüfauftrag: Link (und Team) mit der aktuellen Regel lesen; Admins können eine eigene Regel mitgeben
create or replace function public.tw_nuliga_test_anfordern(p_link text, p_team text default null, p_regel jsonb default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare i uuid;
begin
  if not public.tw_nuliga_darf() then raise exception 'Konto ist (noch) nicht freigeschaltet.' using errcode = '42501'; end if;
  if p_regel is not null and not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  perform public.tw_nuliga_link(p_link);
  if (select count(*) from public.tw_nuliga_test t where t.von = auth.uid() and t.fertig is null) >= 5 then
    raise exception 'Es laufen schon mehrere Prüfungen. Bitte kurz warten.' using errcode = '54000';
  end if;
  insert into public.tw_nuliga_test (link, team, regel, von) values (trim(p_link), nullif(trim(p_team), ''), p_regel, auth.uid())
  returning id into i;
  delete from public.tw_nuliga_test where angefragt < now() - interval '7 days';
  return i;
end $$;

create or replace function public.tw_nuliga_test_ergebnis(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('fertig', t.fertig, 'ergebnis', t.ergebnis, 'fehler', t.fehler, 'protokoll', t.protokoll,
                            'wartet', (select count(*) from public.tw_nuliga_test x where x.fertig is null and x.angefragt < t.angefragt))
  from public.tw_nuliga_test t
  where t.id = p_id and (t.von = auth.uid() or kern.ist_admin());
$$;

-- ---------- Für Admins (Konfigurator) ----------

create or replace function public.tw_nuliga_regel_lesen() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  return (select jsonb_build_object('regel', r.regel, 'vorher', r.vorher, 'geaendert', r.geaendert)
          from public.tw_nuliga_regel r where r.id = 1);
end $$;

create or replace function public.tw_nuliga_regel_speichern(p_regel jsonb) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare t timestamptz := now();
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  if jsonb_typeof(p_regel) <> 'object' or p_regel -> 'urls' is null or p_regel -> 'tabelle' is null or p_regel -> 'spielplan' is null then
    raise exception 'Regel unvollständig (urls, tabelle, spielplan fehlen).' using errcode = '22023';
  end if;
  update public.tw_nuliga_regel set vorher = regel, regel = p_regel, geaendert = t, von = auth.uid() where id = 1;
  update public.tw_nuliga_staffel set jetzt_abrufen = true where not pausiert;   -- mit neuer Regel gleich neu abrufen
  return t;
end $$;

create or replace function public.tw_nuliga_uebersicht() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', s.id, 'link', s.link, 'gruppe', s.gruppe, 'championship', s.championship, 'fehler', s.fehler, 'teams', s.teams,
      'stand', s.stand, 'abgerufen', s.abgerufen, 'angefragt', s.angefragt,
      'pausiert', s.pausiert, 'dauerhaft', s.dauerhaft, 'angelegt', s.angelegt,
      'tabelle', coalesce(jsonb_array_length(s.daten -> 'tabelle'), 0),
      'spiele', coalesce(jsonb_array_length(s.daten -> 'spiele'), 0)) order by s.angefragt desc)
    from public.tw_nuliga_staffel s), '[]'::jsonb);
end $$;

create or replace function public.tw_nuliga_neu_abrufen(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  update public.tw_nuliga_staffel set jetzt_abrufen = true, angefragt = now() where not pausiert and (p_id is null or id = p_id);
end $$;

-- Letzte Ablehnung durch nuLiga (403/429) – das Abruf-Skript ruht danach 24 h (für den Hinweis im Konfigurator)
create or replace function public.tw_nuliga_sperre() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t timestamptz;
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  select max(x) into t from (
    select abgerufen as x from public.tw_nuliga_staffel where fehler ~ 'Status (403|429)'
    union all
    select fertig from public.tw_nuliga_test where fehler ~ 'Status (403|429)') q;
  return jsonb_build_object('ablehnung', t, 'bis', t + interval '24 hours');
end $$;

-- Abruf einer Staffel anhalten bzw. fortsetzen (Daten bleiben für Trainer lesbar)
create or replace function public.tw_nuliga_pausieren(p_id text, p_pausiert boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  update public.tw_nuliga_staffel
     set pausiert = coalesce(p_pausiert, true),
         jetzt_abrufen = case when coalesce(p_pausiert, true) then false else jetzt_abrufen end
   where id = p_id;
  if not found then raise exception 'Staffel unbekannt.' using errcode = '22023'; end if;
end $$;

-- Staffel ganz löschen (Daten, Aktualisieren-Zähler; Einträge einer Teamseite fallen mit weg).
-- Trägt ein Trainer den Link später wieder ein, wird sie neu angelegt.
create or replace function public.tw_nuliga_loeschen(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  delete from public.tw_nuliga_staffel where id = p_id;
  if not found then raise exception 'Staffel unbekannt.' using errcode = '22023'; end if;
end $$;

-- offene Prüfaufträge, die hängen geblieben sind, abbrechen (Admin)
create or replace function public.tw_nuliga_tests_abbrechen() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  if not kern.ist_admin() then raise exception 'Nur für Admins.' using errcode = '42501'; end if;
  update public.tw_nuliga_test set fertig = now(), fehler = 'Vom Admin abgebrochen.' where fertig is null;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.tw_nuliga_link(text), public.tw_nuliga_darf(), public.tw_nuliga_aus_test(text) from public, anon, authenticated;
revoke all on function public.tw_nuliga_anmelden(text, text), public.tw_nuliga_aktualisieren(text), public.tw_nuliga_daten(text),
  public.tw_nuliga_test_anfordern(text, text, jsonb), public.tw_nuliga_test_ergebnis(uuid),
  public.tw_nuliga_regel_lesen(), public.tw_nuliga_regel_speichern(jsonb), public.tw_nuliga_uebersicht(),
  public.tw_nuliga_neu_abrufen(text), public.tw_nuliga_pausieren(text, boolean), public.tw_nuliga_loeschen(text),
  public.tw_nuliga_tests_abbrechen(), public.tw_nuliga_sperre() from public, anon;
grant execute on function public.tw_nuliga_anmelden(text, text), public.tw_nuliga_aktualisieren(text), public.tw_nuliga_daten(text),
  public.tw_nuliga_test_anfordern(text, text, jsonb), public.tw_nuliga_test_ergebnis(uuid),
  public.tw_nuliga_regel_lesen(), public.tw_nuliga_regel_speichern(jsonb), public.tw_nuliga_uebersicht(),
  public.tw_nuliga_neu_abrufen(text), public.tw_nuliga_pausieren(text, boolean), public.tw_nuliga_loeschen(text),
  public.tw_nuliga_tests_abbrechen(), public.tw_nuliga_sperre() to authenticated;
