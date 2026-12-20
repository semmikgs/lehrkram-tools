-- ============================================================
--  schuelerfirma – Kasse und Verwaltung für Schülerfirmen (nur KGS Schwarmstedt)
--
--  sf_firma       eine Schülerfirma (legt der Seiten-Admin an, z. B. „Willis Café“)
--  sf_lehrkraft   Lehrkräfte der Firma mit Rollen: leitung, finanzen, verkauf, personal (leitung darf alles)
--  sf_firma_gruppe Team-Gruppen: Lerngruppen (kern.lerngruppe), deren Mitglieder verkaufen.
--                 Jedes Mitglied (Schüler:in oder z. B. „Kasse 1“) bekommt einen Code für das Tool „schuelerfirma“.
--  sf_produkt     Produkte mit Bild, Preis, Seite und Platz auf der Kasse
--  sf_verkauf     Belege (Verkauf oder Storno) – werden NUR angehängt, nie geändert oder gelöscht
--  sf_position    Positionen eines Belegs (Name und Preis zum Zeitpunkt des Verkaufs)
--  sf_gruppe      Produktgruppen (Name, Farbe der Kacheln)
--  sf_einkauf     Einkäufe (Datum, Laden, Kassenzettel-Foto) mit sf_einkauf_position (Produkt, Menge, Einkaufspreis)
--  sf_lagerbuchung Korrekturen am Bestand (Inventur, verdorben, Eigenverbrauch …)
--  sf_tagesabschluss Bargeldzählung je Verkaufstag (Wechselgeld, Soll, gezählt, entnommen)
--  sf_firma.funktionen: vom Seiten-Admin freigeschaltete Funktionen (nur Anzeige; gespeichert wird immer alles)
--  Bestand = Einkäufe − Verkäufe (+ Stornos) ± Korrekturen; er wird nie gespeichert, sondern immer berechnet.
--
--  Verkäufer:innen melden sich an einem beliebigen Gerät mit ihrem Code an (Tool "schuelerfirma", Codes unter /konto/).
--  Das Gerät vergibt die Beleg-ID selbst (UUID). Doppelt gesendete Belege werden ignoriert,
--  dadurch gibt es beim Abgleich mehrerer Geräte keine Konflikte. sf_verkauf.kasse/kasse_name = wer verkauft hat.
--  Die Firma hängt an keiner Lerngruppe und keinem Konto: Löschen von Gruppen oder Konten lässt Belege bestehen.
--  Zugang nur für Konten mit @kgsschwarmstedt.de (oder Seiten-Admin) und aktiver Freischaltung.
--  Zugriffe nur über Funktionen. Mehrfach ausführbar, ohne begin/commit.
-- ============================================================

create table if not exists public.sf_firma (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 1 and 60),
  erstellt    timestamptz not null default now(),
  angelegt_von uuid references auth.users on delete set null
);

create table if not exists public.sf_lehrkraft (
  firma  uuid not null references public.sf_firma on delete cascade,
  nutzer uuid not null references auth.users on delete cascade,
  seit   timestamptz not null default now(),
  primary key (firma, nutzer)
);
alter table public.sf_firma add column if not exists funktionen text[] not null
  default array['produkte', 'kasse', 'einkauf', 'uebersicht', 'aufgaben', 'assistent', 'team', 'rollen'];
alter table public.sf_firma drop constraint if exists sf_firma_funktionen_check;
alter table public.sf_firma add constraint sf_firma_funktionen_check check (cardinality(funktionen) <= 60);
alter table public.sf_lehrkraft add column if not exists rollen text[] not null default '{}';
-- Was die Kassen zeigen: zuletzt aus der Verwaltung „an die Kassen gesendeter“ Stand (Produkte, Gruppen)
alter table public.sf_firma add column if not exists kasse_version integer not null default 0;
alter table public.sf_firma add column if not exists kasse_daten jsonb;
alter table public.sf_firma add column if not exists kasse_gesendet timestamptz;
alter table public.sf_firma add column if not exists kasse_von uuid references auth.users on delete set null;
-- eigene Freischaltungen einer Lehrkraft (null = wie die Firma), setzt nur der Seiten-Admin
alter table public.sf_lehrkraft add column if not exists funktionen text[];
alter table public.sf_lehrkraft drop constraint if exists sf_lehrkraft_rollen_check;
alter table public.sf_lehrkraft add constraint sf_lehrkraft_rollen_check
  check (rollen <@ array['leitung', 'finanzen', 'verkauf', 'personal']::text[]);

create table if not exists public.sf_firma_gruppe (
  firma      uuid not null references public.sf_firma on delete cascade,
  lerngruppe uuid not null unique references kern.lerngruppe on delete cascade,  -- Gruppe weg = nur Verknüpfung weg
  seit       timestamptz not null default now(),
  von        uuid references auth.users on delete set null,
  primary key (firma, lerngruppe)
);

-- Übernahme aus dem ersten Entwurf (Firma hing an einer Lerngruppe): Verknüpfung übernehmen, Spalte entfernen
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'sf_firma' and column_name = 'lerngruppe') then
    execute 'insert into public.sf_firma_gruppe (firma, lerngruppe) select id, lerngruppe from public.sf_firma
             where lerngruppe is not null on conflict do nothing';
    execute 'update public.sf_lehrkraft set rollen = array[''leitung''] where rollen = ''{}''';
    execute 'alter table public.sf_firma drop column lerngruppe';
  end if;
end $$;

create table if not exists public.sf_produkt (
  id        uuid primary key default gen_random_uuid(),
  firma     uuid not null references public.sf_firma on delete cascade,
  name      text not null check (length(trim(name)) between 1 and 40),
  preis_cent integer not null check (preis_cent between 0 and 100000),
  ust       smallint not null default 0 check (ust in (0, 7, 19)),
  bild      text check (bild is null or (length(bild) <= 300000 and bild ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$')),
  farbe     text check (farbe is null or farbe ~ '^#[0-9a-fA-F]{6}$'),
  seite     smallint not null default 1 check (seite between 1 and 5),
  position  integer not null default 0,
  aktiv     boolean not null default true,
  erstellt  timestamptz not null default now(),
  geaendert timestamptz not null default now()
);
create index if not exists sf_produkt_firma_idx on public.sf_produkt (firma, seite, position);

create table if not exists public.sf_gruppe (
  id       uuid primary key default gen_random_uuid(),
  firma    uuid not null references public.sf_firma on delete cascade,
  name     text not null check (length(trim(name)) between 1 and 30),
  farbe    text not null default '#e0a030' check (farbe ~ '^#[0-9a-fA-F]{6}$'),
  position integer not null default 0,
  erstellt timestamptz not null default now()
);
create index if not exists sf_gruppe_firma_idx on public.sf_gruppe (firma, position);

alter table public.sf_produkt add column if not exists gruppe uuid references public.sf_gruppe on delete set null;
alter table public.sf_produkt add column if not exists symbol text check (symbol is null or length(symbol) <= 16);
alter table public.sf_produkt add column if not exists mindestbestand integer check (mindestbestand is null or mindestbestand between 0 and 100000);

create table if not exists public.sf_einkauf (
  id         uuid primary key default gen_random_uuid(),
  firma      uuid not null references public.sf_firma on delete cascade,
  datum      date not null,
  laden      text not null default '' check (length(laden) <= 60),
  notiz      text not null default '' check (length(notiz) <= 300),
  bild       text check (bild is null or (length(bild) <= 900000 and bild ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$')),
  summe_cent integer not null default 0,
  erstellt   timestamptz not null default now(),
  von        uuid references auth.users on delete set null
);
create index if not exists sf_einkauf_firma_idx on public.sf_einkauf (firma, datum);
-- Einfacher Einkauf (Stufe 1): nur Betrag; Positionen sind freiwillig. summe_cent = Betrag laut Beleg.
alter table public.sf_einkauf add column if not exists betrag_cent integer check (betrag_cent is null or betrag_cent between 0 and 100000000);
alter table public.sf_einkauf add column if not exists rechnungsnummer text not null default '' check (length(rechnungsnummer) <= 40);
alter table public.sf_einkauf add column if not exists art text check (art is null or art in ('ware', 'material', 'ausstattung', 'gebuehr', 'sonstiges'));

create table if not exists public.sf_tagesabschluss (
  id             uuid primary key default gen_random_uuid(),
  firma          uuid not null references public.sf_firma on delete cascade,
  datum          date not null,
  anfang_cent    integer not null default 0 check (anfang_cent >= 0),        -- Wechselgeld am Morgen
  einnahmen_cent integer not null,                                           -- laut Kasse beim Abschluss
  soll_cent      integer not null,                                           -- anfang + einnahmen
  gezaehlt_cent  integer not null check (gezaehlt_cent >= 0),
  entnommen_cent integer not null default 0 check (entnommen_cent >= 0),     -- z. B. in den Tresor
  zaehlung       jsonb not null default '{}',                                -- Anzahl je Münze/Schein (Cent → Anzahl)
  notiz          text not null default '' check (length(notiz) <= 300),
  von            uuid references auth.users on delete set null,
  erstellt       timestamptz not null default now(),
  geaendert      timestamptz,
  unique (firma, datum),
  check (entnommen_cent <= gezaehlt_cent)
);

create table if not exists public.sf_einkauf_position (
  einkauf    uuid not null references public.sf_einkauf on delete cascade,
  nr         smallint not null,
  produkt    uuid references public.sf_produkt on delete set null,
  name       text not null,
  menge      integer not null check (menge between 1 and 100000),
  preis_cent integer not null check (preis_cent between 0 and 1000000),   -- Einkaufspreis je Stück
  primary key (einkauf, nr)
);
create index if not exists sf_einkauf_position_produkt_idx on public.sf_einkauf_position (produkt);

create table if not exists public.sf_lagerbuchung (
  id      uuid primary key default gen_random_uuid(),
  firma   uuid not null references public.sf_firma on delete cascade,
  produkt uuid not null references public.sf_produkt on delete cascade,
  menge   integer not null check (menge <> 0 and menge between -100000 and 100000),
  grund   text not null check (grund in ('inventur', 'verdorben', 'eigenverbrauch', 'sonstiges')),
  notiz   text not null default '' check (length(notiz) <= 200),
  zeit    timestamptz not null default now(),
  von     uuid references auth.users on delete set null
);
create index if not exists sf_lagerbuchung_produkt_idx on public.sf_lagerbuchung (produkt);

create table if not exists public.sf_verkauf (
  id          uuid primary key,                                   -- vergibt die Kasse
  firma       uuid not null references public.sf_firma on delete cascade,
  kasse       uuid references auth.users on delete set null,      -- Code-Konto der Kasse
  kasse_name  text not null default '',
  art         text not null default 'verkauf' check (art in ('verkauf', 'storno')),
  bezug       uuid references public.sf_verkauf on delete restrict, -- bei Storno: der stornierte Beleg
  zeit        timestamptz not null,                               -- Zeit an der Kasse
  eingang     timestamptz not null default now(),                 -- Zeit des Abgleichs
  summe_cent  integer not null,
  gegeben_cent integer,
  check ((art = 'storno') = (bezug is not null))
);
create index if not exists sf_verkauf_firma_zeit_idx on public.sf_verkauf (firma, zeit);
create unique index if not exists sf_verkauf_ein_storno_idx on public.sf_verkauf (bezug) where art = 'storno';

create table if not exists public.sf_position (
  verkauf    uuid not null references public.sf_verkauf on delete cascade,
  nr         smallint not null,
  produkt    uuid references public.sf_produkt on delete set null,
  name       text not null,
  preis_cent integer not null,
  menge      integer not null,
  ust        smallint not null default 0,
  primary key (verkauf, nr)
);
create index if not exists sf_position_produkt_idx on public.sf_position (produkt);

alter table public.sf_firma     enable row level security;
alter table public.sf_lehrkraft enable row level security;
alter table public.sf_firma_gruppe enable row level security;
alter table public.sf_produkt   enable row level security;
alter table public.sf_verkauf   enable row level security;
alter table public.sf_position  enable row level security;
alter table public.sf_gruppe    enable row level security;
alter table public.sf_einkauf   enable row level security;
alter table public.sf_einkauf_position enable row level security;
alter table public.sf_lagerbuchung enable row level security;
alter table public.sf_tagesabschluss enable row level security;
revoke all on public.sf_firma, public.sf_lehrkraft, public.sf_firma_gruppe, public.sf_produkt, public.sf_verkauf, public.sf_position,
  public.sf_gruppe, public.sf_einkauf, public.sf_einkauf_position, public.sf_lagerbuchung, public.sf_tagesabschluss
  from public, anon, authenticated;

-- ------------------------------------------------------------
-- Hilfsfunktionen
-- ------------------------------------------------------------

-- Ist Konto n eine Lehrkraft der KGS (Mail-Domain + aktive Freischaltung) oder Seiten-Admin?
create or replace function public.sf_ist_kgs(n uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from kern.admin where nutzer = n)
      or (exists (select 1 from auth.users u
                   where u.id = n and lower(split_part(u.email, '@', 2)) = 'kgsschwarmstedt.de')
          and exists (select 1 from kern.freigabe f where f.nutzer = n and f.status = 'aktiv')
          and not exists (select 1 from kern.freigabe f where f.nutzer = n and f.status = 'abgelehnt')
          and not exists (select 1 from kern.zugang z where z.id = n));
$$;

-- Darf das aktuelle Konto die Firma f verwalten? (Seiten-Admin: jede Firma – Rechte fallen auf ihn zurück)
create or replace function public.sf_meine_firma(f uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
     and ((public.sf_ist_kgs(auth.uid()) and exists (select 1 from public.sf_lehrkraft l where l.firma = f and l.nutzer = auth.uid()))
          or (kern.ist_admin() and exists (select 1 from public.sf_firma x where x.id = f)));
$$;

-- Firma der angemeldeten Kasse (Code-Konto), sonst null
create or replace function public.sf_kassen_firma() returns uuid
language sql stable security definer set search_path = '' as $$
  select fg.firma
    from kern.zugang z
    join kern.mitglied m on m.id = z.mitglied
    join kern.lerngruppe g on g.id = m.gruppe
    join public.sf_firma_gruppe fg on fg.lerngruppe = g.id
   where z.id = auth.uid() and z.tool = 'schuelerfirma' and z.aktiv
     -- Gruppe muss von einer KGS-Lehrkraft betreut werden (Gründerin oder weitere Lehrkraft einer gemeinsamen Gruppe)
     and (public.sf_ist_kgs(g.besitzer)
          or exists (select 1 from kern.gruppe_lehrkraft gl where gl.gruppe = g.id and public.sf_ist_kgs(gl.lehrkraft)));
$$;

-- Gehört Code-Konto v (Verkäufer:in) zur Firma f?
create or replace function public.sf_verkaeufer_der_firma(v uuid, f uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from kern.zugang z join kern.mitglied m on m.id = z.mitglied
                   join public.sf_firma_gruppe fg on fg.lerngruppe = m.gruppe
                  where z.id = v and z.tool = 'schuelerfirma' and fg.firma = f);
$$;

-- Rollen des aktuellen Kontos in Firma f (leer = nicht dabei)
-- Seiten-Admin hat in jeder Firma alle Rechte (Leitung).
create or replace function public.sf_rollen(f uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select case when kern.ist_admin() and exists (select 1 from public.sf_firma x where x.id = f)
              then array['leitung', 'finanzen', 'verkauf', 'personal']
              else coalesce((select l.rollen from public.sf_lehrkraft l where l.firma = f and l.nutzer = auth.uid()
                    and public.sf_ist_kgs(auth.uid())), '{}') end;
$$;

-- Prüft Mitgliedschaft und (falls angegeben) eine der Rollen; leitung darf immer.
create or replace function public.sf_pruefen(f uuid, p_rollen text[] default null) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  r text[] := public.sf_rollen(f);
  namen jsonb := '{"finanzen": "Finanzen", "verkauf": "Verkauf", "personal": "Personal", "leitung": "Leitung"}';
begin
  if not public.sf_meine_firma(f) then
    raise exception 'Keine Berechtigung.' using errcode = '42501';
  end if;
  if p_rollen is not null and not (r && (p_rollen || array['leitung'])) then
    raise exception 'Dafür fehlt dir die Rolle %.',
      (select string_agg(coalesce(namen->>x, x), ' oder ') from unnest(p_rollen) x) using errcode = '42501';
  end if;
end;
$$;
-- Lagerbestand eines Produkts (null, solange es nie eingekauft oder gezählt wurde = ohne Lagerführung)
create or replace function public.sf_bestand(pid uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.sf_einkauf_position where produkt = pid)
               or exists (select 1 from public.sf_lagerbuchung where produkt = pid)
    then (coalesce((select sum(menge) from public.sf_einkauf_position where produkt = pid), 0)
        - coalesce((select sum(menge) from public.sf_position where produkt = pid), 0)
        + coalesce((select sum(menge) from public.sf_lagerbuchung where produkt = pid), 0))::integer
  end;
$$;

-- Farbe der Kachel = Farbe der Produktgruppe (sonst eigene Farbe bzw. Standard)
create or replace function public.sf_produkt_json(p public.sf_produkt) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'preis_cent', p.preis_cent, 'ust', p.ust,
    'bild', p.bild, 'symbol', p.symbol, 'gruppe', p.gruppe,
    'farbe', coalesce((select g.farbe from public.sf_gruppe g where g.id = p.gruppe), p.farbe),
    'seite', p.seite, 'position', p.position, 'aktiv', p.aktiv, 'mindestbestand', p.mindestbestand,
    'bestand', public.sf_bestand(p.id), 'geaendert', p.geaendert);
$$;

-- Aktueller Stand der Produkte/Gruppen einer Firma, so wie er an die Kassen gesendet würde (ohne Bestand)
create or replace function public.sf_kassendaten_live(f uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'produkte', (select coalesce(jsonb_agg(public.sf_produkt_json(p) - 'bestand' - 'geaendert' order by p.seite, p.position, p.name), '[]')
                   from public.sf_produkt p where p.firma = f and p.aktiv),
    'gruppen', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'farbe', g.farbe)
                   order by g.position, g.name), '[]') from public.sf_gruppe g where g.firma = f));
$$;

-- ------------------------------------------------------------
-- Kasse (Code-Konto)
-- ------------------------------------------------------------

-- Alles, was die Kasse zum Arbeiten braucht (wird im Gerät zwischengespeichert)
create or replace function public.sf_kasse_start() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  f uuid := public.sf_kassen_firma();
  d jsonb;
begin
  if f is null then
    raise exception 'Dieser Code gehört zu keiner Schülerfirma oder ist gesperrt.' using errcode = '42501';
  end if;
  -- gesendeter Stand; noch nie gesendet (neue Firma) = aktueller Stand
  d := coalesce((select x.kasse_daten from public.sf_firma x where x.id = f), public.sf_kassendaten_live(f));
  return jsonb_build_object(
    'firma', (select jsonb_build_object('id', x.id, 'name', x.name) from public.sf_firma x where x.id = f),
    'funktionen', (select to_jsonb(x.funktionen) from public.sf_firma x where x.id = f),
    'kasse', (select jsonb_build_object('id', auth.uid(), 'name', coalesce(nullif(trim(m.alias), ''), 'Team ' || m.position))
                from kern.zugang z join kern.mitglied m on m.id = z.mitglied where z.id = auth.uid()),
    -- Bestand immer aktuell dazurechnen
    'produkte', (select coalesce(jsonb_agg(x || jsonb_build_object('bestand', public.sf_bestand((x->>'id')::uuid))), '[]')
                   from jsonb_array_elements(d->'produkte') x),
    'gruppen', coalesce(d->'gruppen', '[]'),
    'version', (select x.kasse_version from public.sf_firma x where x.id = f),
    'stand', now());
end;
$$;

-- Nur die Versionsnummer des gesendeten Stands (winzig; die Kasse lädt erst bei neuer Nummer alles)
create or replace function public.sf_kasse_version() returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  f uuid := public.sf_kassen_firma();
begin
  if f is null then
    raise exception 'Dieser Code gehört zu keiner Schülerfirma oder ist gesperrt.' using errcode = '42501';
  end if;
  return (select x.kasse_version from public.sf_firma x where x.id = f);
end;
$$;

-- Belege hochladen. p_liste: [{ id, art, bezug, zeit, summe_cent, gegeben_cent, positionen: [{ produkt, name, preis_cent, menge, ust }] }]
-- Antwort: { ok: [ids], fehler: [{ id, grund, spaeter }] } – ok enthält auch schon vorhandene Belege.
create or replace function public.sf_kasse_buchen(p_liste jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  f uuid := public.sf_kassen_firma();
  kname text;
  verk uuid;
  b jsonb;
  pos jsonb;
  v_id uuid;
  v_art text;
  v_bezug uuid;
  v_zeit timestamptz;
  v_summe integer;
  v_gegeben integer;
  rechnen integer;
  nr integer;
  ok jsonb := '[]';
  fehler jsonb := '[]';
  orig public.sf_verkauf;
begin
  if f is null then
    raise exception 'Dieser Code gehört zu keiner Schülerfirma oder ist gesperrt.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_liste) <> 'array' or jsonb_array_length(p_liste) > 500 then
    raise exception 'Ungültige Liste.';
  end if;

  for b in select e from jsonb_array_elements(p_liste) e order by (e->>'zeit') loop
    begin
      v_id := (b->>'id')::uuid;
      if exists (select 1 from public.sf_verkauf where id = v_id) then
        if exists (select 1 from public.sf_verkauf where id = v_id and firma = f) then
          ok := ok || to_jsonb(v_id);
        else
          fehler := fehler || jsonb_build_object('id', v_id, 'grund', 'ID schon vergeben', 'spaeter', false);
        end if;
        continue;
      end if;

      -- Wer hat verkauft? Am selben Gerät kann jemand anderes Belege der Vorgängerin hochladen.
      verk := coalesce(nullif(b->>'verkaeufer', '')::uuid, auth.uid());
      if verk <> auth.uid() and not public.sf_verkaeufer_der_firma(verk, f) then
        -- unbekannt (z. B. Code inzwischen gelöscht): Name vom Gerät übernehmen, Konto offen lassen
        -- vom Gerät übernommen und ungeprüft: im Kassenbuch mit „(Gerät)“ kenntlich
        kname := left(coalesce(nullif(trim(b->>'verkaeufer_name'), ''), 'unbekannt'), 30) || ' (Gerät)';
        verk := null;
      else
        select coalesce(nullif(trim(m.alias), ''), 'Team ' || m.position) into kname
          from kern.zugang z join kern.mitglied m on m.id = z.mitglied where z.id = verk;
      end if;
      v_art := coalesce(b->>'art', 'verkauf');
      v_zeit := (b->>'zeit')::timestamptz;
      v_gegeben := nullif(b->>'gegeben_cent', '')::integer;
      if v_zeit > now() + interval '1 day' or v_zeit < now() - interval '400 days' then
        fehler := fehler || jsonb_build_object('id', v_id, 'grund', 'Uhrzeit der Kasse unplausibel', 'spaeter', false);
        continue;
      end if;

      if v_art = 'storno' then
        v_bezug := (b->>'bezug')::uuid;
        select * into orig from public.sf_verkauf where id = v_bezug;
        if orig.id is null then
          fehler := fehler || jsonb_build_object('id', v_id, 'grund', 'Stornierter Beleg fehlt noch', 'spaeter', true);
          continue;
        end if;
        if orig.firma <> f or orig.art <> 'verkauf' then
          fehler := fehler || jsonb_build_object('id', v_id, 'grund', 'Storno passt nicht', 'spaeter', false);
          continue;
        end if;
        if exists (select 1 from public.sf_verkauf where bezug = v_bezug and art = 'storno') then
          fehler := fehler || jsonb_build_object('id', v_id, 'grund', 'Schon storniert', 'spaeter', false);
          continue;
        end if;
        insert into public.sf_verkauf (id, firma, kasse, kasse_name, art, bezug, zeit, summe_cent, gegeben_cent)
        values (v_id, f, verk, kname, 'storno', v_bezug, v_zeit, -orig.summe_cent, null);
        insert into public.sf_position (verkauf, nr, produkt, name, preis_cent, menge, ust)
        select v_id, p.nr, p.produkt, p.name, p.preis_cent, -p.menge, p.ust
          from public.sf_position p where p.verkauf = v_bezug;
        ok := ok || to_jsonb(v_id);
        continue;
      end if;

      if v_art <> 'verkauf' or jsonb_typeof(b->'positionen') <> 'array'
         or jsonb_array_length(b->'positionen') not between 1 and 100 then
        fehler := fehler || jsonb_build_object('id', v_id, 'grund', 'Beleg unvollständig', 'spaeter', false);
        continue;
      end if;

      rechnen := 0;
      for pos in select e from jsonb_array_elements(b->'positionen') e loop
        if (pos->>'menge')::integer not between 1 and 999
           or (pos->>'preis_cent')::integer not between 0 and 100000
           or length(coalesce(pos->>'name', '')) not between 1 and 40 then
          raise exception 'Position ungültig';
        end if;
        rechnen := rechnen + (pos->>'menge')::integer * (pos->>'preis_cent')::integer;
      end loop;
      v_summe := (b->>'summe_cent')::integer;
      if v_summe <> rechnen then
        fehler := fehler || jsonb_build_object('id', v_id, 'grund', 'Summe stimmt nicht', 'spaeter', false);
        continue;
      end if;

      insert into public.sf_verkauf (id, firma, kasse, kasse_name, art, bezug, zeit, summe_cent, gegeben_cent)
      values (v_id, f, verk, kname, 'verkauf', null, v_zeit, v_summe, v_gegeben);
      nr := 0;
      for pos in select e from jsonb_array_elements(b->'positionen') e loop
        nr := nr + 1;
        insert into public.sf_position (verkauf, nr, produkt, name, preis_cent, menge, ust)
        values (v_id, nr,
                (select p.id from public.sf_produkt p where p.id = nullif(pos->>'produkt', '')::uuid and p.firma = f),
                pos->>'name', (pos->>'preis_cent')::integer, (pos->>'menge')::integer,
                case when (pos->>'ust') in ('7', '19') then (pos->>'ust')::smallint else 0 end);
      end loop;
      ok := ok || to_jsonb(v_id);
    exception when others then
      fehler := fehler || jsonb_build_object('id', b->>'id', 'grund', 'Beleg fehlerhaft: ' || sqlerrm, 'spaeter', false);
    end;
  end loop;
  return jsonb_build_object('ok', ok, 'fehler', fehler,
    'version', (select x.kasse_version from public.sf_firma x where x.id = f));
end;
$$;

-- ------------------------------------------------------------
-- Verwaltung (Lehrkraft)
-- ------------------------------------------------------------

create or replace function public.sf_l_start() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (public.sf_ist_kgs(auth.uid()) or kern.ist_admin()) then
    return jsonb_build_object('darf', false);
  end if;
  if kern.ist_admin() then
    -- Seiten-Admin: alle Firmen, alle Rollen und alle Funktionen
    return jsonb_build_object('darf', true, 'admin', true,
      'firmen', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name,
                   'rollen', to_jsonb(array['leitung', 'finanzen', 'verkauf', 'personal']),
                   'funktionen', to_jsonb(f.funktionen), 'alle_funktionen', true) order by f.name), '[]')
                   from public.sf_firma f));
  end if;
  return jsonb_build_object(
    'darf', true,
    'admin', false,
    'firmen', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'rollen', to_jsonb(l.rollen),
                 'funktionen', to_jsonb(coalesce(l.funktionen, f.funktionen)), 'eigene_funktionen', l.funktionen is not null)
                 order by f.name), '[]')
                 from public.sf_firma f join public.sf_lehrkraft l on l.firma = f.id and l.nutzer = auth.uid()));
end;
$$;
-- Stand der Kassen: Version, wann/von wem gesendet, ob ungesendete Änderungen da sind
create or replace function public.sf_l_kasse_status(p_firma uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return (select jsonb_build_object('version', f.kasse_version, 'gesendet', f.kasse_gesendet,
            'von', (select coalesce(lk.anzeigename, lower(u.email)) from auth.users u left join kern.lehrkraft lk on lk.id = u.id where u.id = f.kasse_von),
            'offen', f.kasse_daten is null or f.kasse_daten <> public.sf_kassendaten_live(f.id))
          from public.sf_firma f where f.id = p_firma);
end;
$$;

-- Aktuellen Stand an die Kassen senden (Kassen holen ihn beim nächsten Kontakt)
create or replace function public.sf_l_kasse_senden(p_firma uuid) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v integer;
begin
  perform public.sf_pruefen(p_firma, array['verkauf']);
  update public.sf_firma set kasse_daten = public.sf_kassendaten_live(id), kasse_version = kasse_version + 1,
         kasse_gesendet = now(), kasse_von = auth.uid()
   where id = p_firma returning kasse_version into v;
  return v;
end;
$$;

create or replace function public.sf_l_firma_umbenennen(p_firma uuid, p_name text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma, array['leitung']);
  update public.sf_firma set name = trim(p_name) where id = p_firma;
end;
$$;
-- Kolleg:innen der Firma (Liste) und hinzufügen/entfernen (nur die Besitzerin der Kassen-Lerngruppe)
create or replace function public.sf_l_lehrkraefte(p_firma uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return (select coalesce(jsonb_agg(jsonb_build_object('nutzer', l.nutzer, 'email', lower(u.email),
            'anzeigename', lk.anzeigename, 'rollen', to_jsonb(l.rollen), 'ich', l.nutzer = auth.uid())
            order by lower(u.email)), '[]')
            from public.sf_lehrkraft l join auth.users u on u.id = l.nutzer
            left join kern.lehrkraft lk on lk.id = l.nutzer
           where l.firma = p_firma);
end;
$$;

-- Lehrkraft (per E-Mail) mit Rollen zuordnen; leere Rollen = aus der Firma entfernen.
-- Nur Leitung (oder Seiten-Admin über sf_a_lehrkraft). Die letzte Leitung bleibt.
create or replace function public.sf_lehrkraft_setzen_intern(p_firma uuid, p_email text, p_rollen text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  n uuid;
  r text[] := coalesce((select array_agg(distinct x) from unnest(p_rollen) x
                        where x in ('leitung', 'finanzen', 'verkauf', 'personal')), '{}');
begin
  select id into n from auth.users where lower(email) = lower(trim(p_email));
  if n is null then raise exception 'Zu dieser E-Mail gibt es kein Konto auf lehrkram.de. Bitte zuerst unter /konto/ registrieren.'; end if;
  if cardinality(r) > 0 and not public.sf_ist_kgs(n) then
    raise exception 'Das Konto ist kein freigeschaltetes KGS-Konto (@kgsschwarmstedt.de).';
  end if;
  if not ('leitung' = any (r))
     and exists (select 1 from public.sf_lehrkraft where firma = p_firma and nutzer = n and 'leitung' = any (rollen))
     and not exists (select 1 from public.sf_lehrkraft where firma = p_firma and nutzer <> n and 'leitung' = any (rollen)) then
    raise exception 'Die Firma braucht mindestens eine Leitung. Gib zuerst einer anderen Lehrkraft die Rolle Leitung.';
  end if;
  if cardinality(r) = 0 then
    delete from public.sf_lehrkraft where firma = p_firma and nutzer = n;
  else
    if (select count(*) from public.sf_lehrkraft where firma = p_firma and nutzer <> n) >= 12 then
      raise exception 'Höchstens 12 Lehrkräfte je Firma.';
    end if;
    insert into public.sf_lehrkraft (firma, nutzer, rollen) values (p_firma, n, r)
    on conflict (firma, nutzer) do update set rollen = excluded.rollen;
  end if;
end;
$$;

create or replace function public.sf_l_lehrkraft_setzen(p_firma uuid, p_email text, p_rollen text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma, array['leitung']);
  perform public.sf_lehrkraft_setzen_intern(p_firma, p_email, p_rollen);
end;
$$;
create or replace function public.sf_l_produkte(p_firma uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return (select coalesce(jsonb_agg(public.sf_produkt_json(p) order by p.aktiv desc, p.seite, p.position, p.name), '[]')
            from public.sf_produkt p where p.firma = p_firma);
end;
$$;

-- Produkt anlegen (ohne id) oder ändern. Preisänderungen wirken nur auf neue Verkäufe.
create or replace function public.sf_l_produkt_speichern(p_firma uuid, p_daten jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  pid uuid := nullif(p_daten->>'id', '')::uuid;
begin
  perform public.sf_pruefen(p_firma, array['verkauf']);
  if pid is null then
    if nullif(p_daten->>'gruppe', '') is not null
       and not exists (select 1 from public.sf_gruppe where id = (p_daten->>'gruppe')::uuid and firma = p_firma) then
      raise exception 'Produktgruppe nicht gefunden.';
    end if;
    insert into public.sf_produkt (firma, name, preis_cent, ust, bild, symbol, farbe, gruppe, mindestbestand, seite, position, aktiv)
    values (p_firma, trim(p_daten->>'name'), (p_daten->>'preis_cent')::integer,
            coalesce((p_daten->>'ust')::smallint, 0), nullif(p_daten->>'bild', ''), nullif(p_daten->>'symbol', ''), nullif(p_daten->>'farbe', ''),
            nullif(p_daten->>'gruppe', '')::uuid, nullif(p_daten->>'mindestbestand', '')::integer,
            coalesce((p_daten->>'seite')::smallint, 1),
            coalesce((p_daten->>'position')::integer,
                     (select coalesce(max(position), 0) + 1 from public.sf_produkt where firma = p_firma)),
            coalesce((p_daten->>'aktiv')::boolean, true))
    returning id into pid;
  else
    if nullif(p_daten->>'gruppe', '') is not null
       and not exists (select 1 from public.sf_gruppe where id = (p_daten->>'gruppe')::uuid and firma = p_firma) then
      raise exception 'Produktgruppe nicht gefunden.';
    end if;
    update public.sf_produkt set
      gruppe = nullif(p_daten->>'gruppe', '')::uuid, mindestbestand = nullif(p_daten->>'mindestbestand', '')::integer,
      name = trim(p_daten->>'name'), preis_cent = (p_daten->>'preis_cent')::integer,
      ust = coalesce((p_daten->>'ust')::smallint, 0), bild = nullif(p_daten->>'bild', ''), symbol = nullif(p_daten->>'symbol', ''),
      farbe = nullif(p_daten->>'farbe', ''), seite = coalesce((p_daten->>'seite')::smallint, seite),
      position = coalesce((p_daten->>'position')::integer, position),
      aktiv = coalesce((p_daten->>'aktiv')::boolean, aktiv), geaendert = now()
    where id = pid and firma = p_firma;
    if not found then raise exception 'Produkt nicht gefunden.'; end if;
  end if;
  return pid;
end;
$$;

-- Reihenfolge: [{ id, seite, position }]
create or replace function public.sf_l_produkte_ordnen(p_firma uuid, p_liste jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma, array['verkauf']);
  update public.sf_produkt p set seite = (e->>'seite')::smallint, position = (e->>'position')::integer, geaendert = now()
    from jsonb_array_elements(p_liste) e
   where p.id = (e->>'id')::uuid and p.firma = p_firma;
end;
$$;

-- Entfernen: schon verkaufte Produkte werden nur ausgeblendet (Belege bleiben vollständig)
create or replace function public.sf_l_produkt_entfernen(p_firma uuid, p_id uuid) returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma, array['verkauf']);
  if exists (select 1 from public.sf_position where produkt = p_id)
     or exists (select 1 from public.sf_einkauf_position where produkt = p_id)
     or exists (select 1 from public.sf_lagerbuchung where produkt = p_id) then
    update public.sf_produkt set aktiv = false, geaendert = now() where id = p_id and firma = p_firma;
    return 'ausgeblendet';
  end if;
  delete from public.sf_produkt where id = p_id and firma = p_firma;
  return 'geloescht';
end;
$$;

-- Kassen = Mitglieder der Lerngruppe; mit Code-Status und letztem Abgleich
-- Team: Mitglieder der verknüpften Gruppen mit Code-Status und Verkäufen
create or replace function public.sf_l_team(p_firma uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return jsonb_build_object(
    'gruppen', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name,
                  'zugriff', kern.meine_gruppe(g.id),
                  'mitglieder', (select coalesce(jsonb_agg(jsonb_build_object(
                      'mitglied', m.id, 'name', coalesce(nullif(trim(m.alias), ''), 'Team ' || m.position),
                      'code', z.id is not null, 'aktiv', coalesce(z.aktiv, false),
                      'letzter_verkauf', (select max(v.zeit) from public.sf_verkauf v where v.kasse = z.id),
                      'heute_cent', (select coalesce(sum(v.summe_cent), 0) from public.sf_verkauf v
                                      where v.kasse = z.id and (v.zeit at time zone 'Europe/Berlin')::date
                                            = (now() at time zone 'Europe/Berlin')::date),
                      'verkaeufe_30', (select count(*) from public.sf_verkauf v
                                        where v.kasse = z.id and v.art = 'verkauf' and v.zeit > now() - interval '30 days'))
                      order by m.position, m.alias), '[]')
                    from kern.mitglied m
                    left join kern.zugang z on z.mitglied = m.id and z.tool = 'schuelerfirma'
                   where m.gruppe = g.id))
                  order by fg.seit), '[]')
                 from public.sf_firma_gruppe fg join kern.lerngruppe g on g.id = fg.lerngruppe
                where fg.firma = p_firma));
end;
$$;

-- Team-Gruppe verknüpfen (nur eigene oder gemeinsame Lerngruppen aus dem Bereich Schule) oder lösen
create or replace function public.sf_l_team_gruppe(p_firma uuid, p_gruppe uuid, p_an boolean) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma, array['personal']);
  if p_an then
    if not kern.meine_gruppe(p_gruppe) or not exists (select 1 from kern.lerngruppe where id = p_gruppe and bereich = 'schule') then
      raise exception 'Verknüpfen geht nur mit einer eigenen oder gemeinsamen Lerngruppe (Schule).';
    end if;
    if exists (select 1 from public.sf_firma_gruppe where lerngruppe = p_gruppe and firma <> p_firma) then
      raise exception 'Diese Lerngruppe gehört schon zu einer anderen Schülerfirma.';
    end if;
    insert into public.sf_firma_gruppe (firma, lerngruppe, von) values (p_firma, p_gruppe, auth.uid()) on conflict do nothing;
  else
    delete from public.sf_firma_gruppe where firma = p_firma and lerngruppe = p_gruppe;
  end if;
end;
$$;
-- Auswertung für einen Zeitraum (Tage in Europe/Berlin, beide einschließlich)
create or replace function public.sf_l_auswertung(p_firma uuid, p_von date, p_bis date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return (
    with v as (
      select * from public.sf_verkauf
       where firma = p_firma and (zeit at time zone 'Europe/Berlin')::date between p_von and p_bis),
    p as (select p.*, v.zeit, v.kasse_name from public.sf_position p join v on v.id = p.verkauf)
    select jsonb_build_object(
      'umsatz_cent', (select coalesce(sum(summe_cent), 0) from v),
      'einkauf_cent', (select coalesce(sum(summe_cent), 0) from public.sf_einkauf
                        where firma = p_firma and datum between p_von and p_bis),
      'belege', (select count(*) from v where art = 'verkauf'),
      'stornos', (select count(*) from v where art = 'storno'),
      'storno_cent', (select coalesce(-sum(summe_cent), 0) from v where art = 'storno'),
      'je_tag', (select coalesce(jsonb_agg(t order by t->>'tag'), '[]') from (
                  select jsonb_build_object('tag', (zeit at time zone 'Europe/Berlin')::date,
                         'umsatz_cent', sum(summe_cent), 'belege', count(*) filter (where art = 'verkauf')) t
                    from v group by (zeit at time zone 'Europe/Berlin')::date) x),
      'je_produkt', (select coalesce(jsonb_agg(t order by (t->>'umsatz_cent')::int desc), '[]') from (
                  select jsonb_build_object('name', name, 'menge', sum(menge), 'umsatz_cent', sum(menge * preis_cent),
                         'ust', max(ust)) t
                    from p group by name) x),
      'je_kasse', (select coalesce(jsonb_agg(t order by t->>'kasse'), '[]') from (
                  select jsonb_build_object('kasse', kasse_name, 'umsatz_cent', sum(summe_cent),
                         'belege', count(*) filter (where art = 'verkauf')) t
                    from v group by kasse_name) x))
  );
end;
$$;

-- Einzelne Positionen für den Export (CSV, spätere Steuererklärung)
create or replace function public.sf_l_buchungen(p_firma uuid, p_von date, p_bis date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return (select coalesce(jsonb_agg(jsonb_build_object(
            'beleg', v.id, 'zeit', v.zeit, 'eingang', v.eingang, 'kasse', v.kasse_name, 'art', v.art, 'bezug', v.bezug,
            'nr', p.nr, 'name', p.name, 'menge', p.menge, 'preis_cent', p.preis_cent, 'ust', p.ust,
            'betrag_cent', p.menge * p.preis_cent) order by v.zeit, v.id, p.nr), '[]')
            from public.sf_verkauf v join public.sf_position p on p.verkauf = v.id
           where v.firma = p_firma and (v.zeit at time zone 'Europe/Berlin')::date between p_von and p_bis);
end;
$$;

-- ------------------------------------------------------------
-- Produktgruppen
-- ------------------------------------------------------------

create or replace function public.sf_l_gruppen(p_firma uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'farbe', g.farbe, 'position', g.position,
            'produkte', (select count(*) from public.sf_produkt p where p.gruppe = g.id and p.aktiv))
            order by g.position, g.name), '[]')
            from public.sf_gruppe g where g.firma = p_firma);
end;
$$;

-- Anlegen (ohne id) oder ändern: { id, name, farbe }
create or replace function public.sf_l_gruppe_speichern(p_firma uuid, p_daten jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  gid uuid := nullif(p_daten->>'id', '')::uuid;
begin
  perform public.sf_pruefen(p_firma, array['verkauf']);
  if gid is null then
    insert into public.sf_gruppe (firma, name, farbe, position)
    values (p_firma, trim(p_daten->>'name'), coalesce(nullif(p_daten->>'farbe', ''), '#e0a030'),
            (select coalesce(max(position), 0) + 1 from public.sf_gruppe where firma = p_firma))
    returning id into gid;
  else
    update public.sf_gruppe set name = trim(p_daten->>'name'), farbe = coalesce(nullif(p_daten->>'farbe', ''), farbe)
     where id = gid and firma = p_firma;
    if not found then raise exception 'Produktgruppe nicht gefunden.'; end if;
  end if;
  return gid;
end;
$$;

-- Reihenfolge: [ids]
create or replace function public.sf_l_gruppen_ordnen(p_firma uuid, p_liste jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma, array['verkauf']);
  update public.sf_gruppe g set position = e.nr
    from jsonb_array_elements_text(p_liste) with ordinality e(id, nr)
   where g.id = e.id::uuid and g.firma = p_firma;
end;
$$;

-- Löschen: Produkte der Gruppe bleiben erhalten, nur ohne Gruppe
create or replace function public.sf_l_gruppe_loeschen(p_firma uuid, p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma, array['verkauf']);
  delete from public.sf_gruppe where id = p_id and firma = p_firma;
end;
$$;

-- Mehreren Produkten eine Gruppe geben (null = ohne Gruppe)
create or replace function public.sf_l_gruppe_zuordnen(p_firma uuid, p_gruppe uuid, p_produkte jsonb) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma, array['verkauf']);
  if p_gruppe is not null and not exists (select 1 from public.sf_gruppe where id = p_gruppe and firma = p_firma) then
    raise exception 'Produktgruppe nicht gefunden.';
  end if;
  update public.sf_produkt p set gruppe = p_gruppe, geaendert = now()
    from jsonb_array_elements_text(p_produkte) e(id)
   where p.id = e.id::uuid and p.firma = p_firma;
end;
$$;

-- ------------------------------------------------------------
-- Lager und Einkauf
-- ------------------------------------------------------------

-- Lagerübersicht: je Produkt Bestand, Verkäufe der letzten p_tage Tage, Reichweite, Einkaufspreis, Marge
create or replace function public.sf_l_lager(p_firma uuid, p_tage integer default 14) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  tage integer := greatest(1, least(coalesce(p_tage, 14), 365));
begin
  perform public.sf_pruefen(p_firma);
  return (
    with pr as (select * from public.sf_produkt where firma = p_firma and aktiv),
    vk as (select p.produkt, sum(p.menge) menge
             from public.sf_position p join public.sf_verkauf v on v.id = p.verkauf
            where v.firma = p_firma and v.zeit >= now() - make_interval(days => tage)
            group by p.produkt),
    -- Verkaufstage im Zeitraum (Tage, an denen überhaupt verkauft wurde) – für den Schnitt je Verkaufstag
    vt as (select count(distinct (zeit at time zone 'Europe/Berlin')::date) n
             from public.sf_verkauf where firma = p_firma and art = 'verkauf' and zeit >= now() - make_interval(days => tage)),
    ek as (select produkt, sum(menge) menge, sum(menge * preis_cent) wert
             from public.sf_einkauf_position ep join public.sf_einkauf e on e.id = ep.einkauf
            where e.firma = p_firma group by produkt)
    select jsonb_build_object(
      'tage', tage,
      'verkaufstage', (select n from vt),
      'produkte', coalesce(jsonb_agg(x order by x->>'gruppe_pos', x->>'name'), '[]'))
    from (
      select jsonb_build_object(
        'id', pr.id, 'name', pr.name, 'gruppe', pr.gruppe,
        'gruppe_name', g.name, 'farbe', coalesce(g.farbe, pr.farbe), 'gruppe_pos', lpad(coalesce(g.position, 9999)::text, 5, '0'),
        'bestand', public.sf_bestand(pr.id), 'mindestbestand', pr.mindestbestand,
        'verkauft', coalesce(vk.menge, 0),
        'je_tag', round(coalesce(vk.menge, 0)::numeric / greatest((select n from vt), 1), 1),
        'preis_cent', pr.preis_cent,
        'ek_cent', case when ek.menge > 0 then round(ek.wert::numeric / ek.menge)::integer end,
        'letzter_ek_cent', (select ep.preis_cent from public.sf_einkauf_position ep join public.sf_einkauf e on e.id = ep.einkauf
                             where ep.produkt = pr.id order by e.datum desc, e.erstellt desc limit 1)) x
        from pr left join public.sf_gruppe g on g.id = pr.gruppe
        left join vk on vk.produkt = pr.id
        left join ek on ek.produkt = pr.id
    ) y);
end;
$$;

-- Einkauf erfassen: { datum, laden, notiz, bild, positionen: [{ produkt, menge, preis_cent }] }
-- Einkauf erfassen: { datum, laden, notiz, bild, betrag_cent, art, rechnungsnummer, positionen: [{ produkt, menge, preis_cent }] }
-- Positionen sind freiwillig (einfacher Einkauf). Ohne betrag_cent gilt die Summe der Positionen.
create or replace function public.sf_l_einkauf_speichern(p_firma uuid, p_daten jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  eid uuid;
  pos jsonb;
  nr integer := 0;
  pname text;
  summe integer := 0;
  betrag integer := nullif(p_daten->>'betrag_cent', '')::integer;
begin
  perform public.sf_pruefen(p_firma, array['finanzen', 'verkauf']);
  if p_daten->'positionen' is not null and jsonb_typeof(p_daten->'positionen') <> 'array' then raise exception 'Ungültige Positionen.'; end if;
  if jsonb_array_length(coalesce(p_daten->'positionen', '[]')) > 200 then raise exception 'Höchstens 200 Positionen.'; end if;
  if coalesce(nullif(p_daten->>'datum', '')::date, current_date) > (now() at time zone 'Europe/Berlin')::date + 1 then
    raise exception 'Das Datum liegt in der Zukunft.';
  end if;
  insert into public.sf_einkauf (firma, datum, laden, notiz, bild, rechnungsnummer, art, von)
  values (p_firma, coalesce(nullif(p_daten->>'datum', '')::date, (now() at time zone 'Europe/Berlin')::date),
          trim(coalesce(p_daten->>'laden', '')), trim(coalesce(p_daten->>'notiz', '')), nullif(p_daten->>'bild', ''),
          trim(coalesce(p_daten->>'rechnungsnummer', '')), nullif(p_daten->>'art', ''), auth.uid())
  returning id into eid;
  for pos in select e from jsonb_array_elements(coalesce(p_daten->'positionen', '[]')) e loop
    select name into pname from public.sf_produkt where id = (pos->>'produkt')::uuid and firma = p_firma;
    if pname is null then raise exception 'Produkt nicht gefunden.'; end if;
    nr := nr + 1;
    insert into public.sf_einkauf_position (einkauf, nr, produkt, name, menge, preis_cent)
    values (eid, nr, (pos->>'produkt')::uuid, pname, (pos->>'menge')::integer, (pos->>'preis_cent')::integer);
    summe := summe + (pos->>'menge')::integer * (pos->>'preis_cent')::integer;
  end loop;
  if coalesce(betrag, summe) <= 0 then raise exception 'Bitte den Betrag des Einkaufs angeben.'; end if;
  update public.sf_einkauf set betrag_cent = coalesce(betrag, summe), summe_cent = coalesce(betrag, summe) where id = eid;
  return eid;
end;
$$;
-- Einkäufe im Zeitraum (ohne Foto; hat_bild sagt, ob eins da ist)
create or replace function public.sf_l_einkaeufe(p_firma uuid, p_von date, p_bis date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return (select coalesce(jsonb_agg(jsonb_build_object(
            'id', e.id, 'datum', e.datum, 'laden', e.laden, 'notiz', e.notiz, 'summe_cent', e.summe_cent,
            'betrag_cent', coalesce(e.betrag_cent, e.summe_cent), 'art', e.art, 'rechnungsnummer', e.rechnungsnummer,
            'hat_bild', e.bild is not null, 'erstellt', e.erstellt,
            'von_email', (select lower(u.email) from auth.users u where u.id = e.von),
            'positionen', (select coalesce(jsonb_agg(jsonb_build_object('produkt', ep.produkt, 'name', ep.name,
                             'menge', ep.menge, 'preis_cent', ep.preis_cent) order by ep.nr), '[]')
                             from public.sf_einkauf_position ep where ep.einkauf = e.id))
            order by e.datum desc, e.erstellt desc), '[]')
            from public.sf_einkauf e where e.firma = p_firma and e.datum between p_von and p_bis);
end;
$$;

create or replace function public.sf_l_einkauf_bild(p_firma uuid, p_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return (select bild from public.sf_einkauf where id = p_id and firma = p_firma);
end;
$$;

-- Falsch erfassten Einkauf löschen (Bestand rechnet sich danach neu)
create or replace function public.sf_l_einkauf_loeschen(p_firma uuid, p_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma, array['finanzen']);
  delete from public.sf_einkauf where id = p_id and firma = p_firma;
end;
$$;

-- Inventur/Korrektur: [{ produkt, gezaehlt } oder { produkt, menge }, grund, notiz]
-- gezaehlt: die gezählte Menge; gebucht wird die Differenz zum berechneten Bestand.
-- menge: direkte Änderung (z. B. -3 verdorben). Antwort: Anzahl Buchungen.
create or replace function public.sf_l_lager_buchen(p_firma uuid, p_liste jsonb) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  e jsonb;
  pid uuid;
  diff integer;
  n integer := 0;
begin
  perform public.sf_pruefen(p_firma, array['verkauf']);
  for e in select x from jsonb_array_elements(p_liste) x loop
    pid := (e->>'produkt')::uuid;
    if not exists (select 1 from public.sf_produkt where id = pid and firma = p_firma) then
      raise exception 'Produkt nicht gefunden.';
    end if;
    if e ? 'gezaehlt' then
      diff := (e->>'gezaehlt')::integer - coalesce(public.sf_bestand(pid), 0);
      if diff = 0 and public.sf_bestand(pid) is null and (e->>'gezaehlt')::integer = 0 then
        continue;
      end if;
      if diff = 0 then continue; end if;
    else
      diff := (e->>'menge')::integer;
      if diff = 0 then continue; end if;
    end if;
    insert into public.sf_lagerbuchung (firma, produkt, menge, grund, notiz, von)
    values (p_firma, pid, diff, coalesce(nullif(e->>'grund', ''), case when e ? 'gezaehlt' then 'inventur' else 'sonstiges' end),
            trim(coalesce(e->>'notiz', '')), auth.uid());
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Lagerbuchungen (Korrekturen) im Zeitraum
create or replace function public.sf_l_lagerbuchungen(p_firma uuid, p_von date, p_bis date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return (select coalesce(jsonb_agg(jsonb_build_object('zeit', l.zeit, 'produkt', p.name, 'menge', l.menge,
            'grund', l.grund, 'notiz', l.notiz) order by l.zeit desc), '[]')
            from public.sf_lagerbuchung l join public.sf_produkt p on p.id = l.produkt
           where l.firma = p_firma and (l.zeit at time zone 'Europe/Berlin')::date between p_von and p_bis);
end;
$$;

-- ------------------------------------------------------------
-- Tagesabschluss (Bargeld zählen)
-- ------------------------------------------------------------

-- Einnahmen des Tages laut Kasse, Wechselgeld (= was beim letzten Abschluss in der Kasse blieb),
-- offene Verkaufstage der letzten 14 Tage ohne Abschluss
create or replace function public.sf_l_tagesabschluss_vorschlag(p_firma uuid, p_datum date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  heute date := (now() at time zone 'Europe/Berlin')::date;
begin
  perform public.sf_pruefen(p_firma);
  return jsonb_build_object(
    'datum', p_datum,
    'einnahmen_cent', (select coalesce(sum(summe_cent), 0) from public.sf_verkauf
                        where firma = p_firma and (zeit at time zone 'Europe/Berlin')::date = p_datum),
    'anfang_cent', coalesce((select gezaehlt_cent - entnommen_cent from public.sf_tagesabschluss
                              where firma = p_firma and datum < p_datum order by datum desc limit 1), 0),
    'vorhanden', exists (select 1 from public.sf_tagesabschluss where firma = p_firma and datum = p_datum),
    'offen', (select coalesce(jsonb_agg(t order by t desc), '[]') from (
                select distinct (v.zeit at time zone 'Europe/Berlin')::date t from public.sf_verkauf v
                 where v.firma = p_firma and (v.zeit at time zone 'Europe/Berlin')::date between heute - 14 and heute
                   and not exists (select 1 from public.sf_tagesabschluss a where a.firma = p_firma
                                    and a.datum = (v.zeit at time zone 'Europe/Berlin')::date)) x));
end;
$$;

-- Speichern (ein Abschluss je Tag; erneutes Speichern ersetzt ihn und vermerkt „geaendert“)
create or replace function public.sf_l_tagesabschluss_speichern(p_firma uuid, p_daten jsonb) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  d date := (p_daten->>'datum')::date;
  ein integer;
  anf integer := coalesce(nullif(p_daten->>'anfang_cent', '')::integer, 0);
  aid uuid;
begin
  perform public.sf_pruefen(p_firma, array['finanzen', 'verkauf']);
  if d is null or d > (now() at time zone 'Europe/Berlin')::date then raise exception 'Bitte einen gültigen Tag wählen.'; end if;
  if nullif(p_daten->>'gezaehlt_cent', '') is null then raise exception 'Bitte das gezählte Geld angeben.'; end if;
  select coalesce(sum(summe_cent), 0) into ein from public.sf_verkauf
   where firma = p_firma and (zeit at time zone 'Europe/Berlin')::date = d;
  insert into public.sf_tagesabschluss (firma, datum, anfang_cent, einnahmen_cent, soll_cent, gezaehlt_cent, entnommen_cent, zaehlung, notiz, von)
  values (p_firma, d, anf, ein, anf + ein, (p_daten->>'gezaehlt_cent')::integer, coalesce(nullif(p_daten->>'entnommen_cent', '')::integer, 0),
          coalesce(p_daten->'zaehlung', '{}'), trim(coalesce(p_daten->>'notiz', '')), auth.uid())
  on conflict (firma, datum) do update set anfang_cent = excluded.anfang_cent, einnahmen_cent = excluded.einnahmen_cent,
    soll_cent = excluded.soll_cent, gezaehlt_cent = excluded.gezaehlt_cent, entnommen_cent = excluded.entnommen_cent,
    zaehlung = excluded.zaehlung, notiz = excluded.notiz, von = excluded.von, geaendert = now()
  returning id into aid;
  return aid;
end;
$$;

create or replace function public.sf_l_tagesabschluesse(p_firma uuid, p_von date, p_bis date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.sf_pruefen(p_firma);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'datum', a.datum, 'anfang_cent', a.anfang_cent,
            'einnahmen_cent', a.einnahmen_cent, 'soll_cent', a.soll_cent, 'gezaehlt_cent', a.gezaehlt_cent,
            'entnommen_cent', a.entnommen_cent, 'zaehlung', a.zaehlung, 'notiz', a.notiz, 'erstellt', a.erstellt,
            'geaendert', a.geaendert, 'von', (select lower(u.email) from auth.users u where u.id = a.von))
            order by a.datum desc), '[]')
            from public.sf_tagesabschluss a where a.firma = p_firma and a.datum between p_von and p_bis);
end;
$$;

-- ------------------------------------------------------------
-- Seiten-Admin: Firmen anlegen und Lehrkräfte zuordnen
-- ------------------------------------------------------------

create or replace function public.sf_a_firmen() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Seiten-Admins.' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'erstellt', f.erstellt,
            'funktionen', to_jsonb(f.funktionen),
            'lehrkraefte', (select coalesce(jsonb_agg(jsonb_build_object('nutzer', l.nutzer, 'email', lower(u.email), 'rollen', to_jsonb(l.rollen),
                              'anzeigename', (select lk.anzeigename from kern.lehrkraft lk where lk.id = l.nutzer),
                              'funktionen', to_jsonb(l.funktionen))
                              order by lower(u.email)), '[]')
                              from public.sf_lehrkraft l join auth.users u on u.id = l.nutzer where l.firma = f.id),
            'gruppen', (select count(*) from public.sf_firma_gruppe where firma = f.id),
            'ohne_leitung', not exists (select 1 from public.sf_lehrkraft l where l.firma = f.id and 'leitung' = any (l.rollen)),
            'belege', (select count(*) from public.sf_verkauf where firma = f.id)) order by f.name), '[]')
            from public.sf_firma f);
end;
$$;

-- Neue Firma mit erster Leitung (E-Mail eines KGS-Kontos)
create or replace function public.sf_a_firma_anlegen(p_name text, p_leitung text) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  neu uuid;
begin
  if not kern.ist_admin() then raise exception 'Nur für Seiten-Admins.' using errcode = '42501'; end if;
  insert into public.sf_firma (name, angelegt_von) values (trim(p_name), auth.uid()) returning id into neu;
  perform public.sf_lehrkraft_setzen_intern(neu, p_leitung, array['leitung']);
  return neu;
end;
$$;

create or replace function public.sf_a_lehrkraft(p_firma uuid, p_email text, p_rollen text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Seiten-Admins.' using errcode = '42501'; end if;
  if not exists (select 1 from public.sf_firma where id = p_firma) then raise exception 'Firma nicht gefunden.'; end if;
  perform public.sf_lehrkraft_setzen_intern(p_firma, p_email, p_rollen);
end;
$$;

-- Lehrkraft aus der Firma entfernen; eine Lehrkraft bleibt immer (fehlende Rollen übernimmt der Seiten-Admin)
create or replace function public.sf_a_lehrkraft_entfernen(p_firma uuid, p_nutzer uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Seiten-Admins.' using errcode = '42501'; end if;
  perform 1 from public.sf_firma where id = p_firma for update;
  if not exists (select 1 from public.sf_lehrkraft where firma = p_firma and nutzer = p_nutzer) then
    raise exception 'Diese Lehrkraft gehört nicht zur Firma.';
  end if;
  if (select count(*) from public.sf_lehrkraft where firma = p_firma) <= 1 then
    raise exception 'Die letzte Lehrkraft der Firma kann nicht entfernt werden.';
  end if;
  delete from public.sf_lehrkraft where firma = p_firma and nutzer = p_nutzer;
end;
$$;

-- Freigeschaltete Funktionen setzen (Abhängigkeiten prüft die Oberfläche; hier nur gültige Namen)
create or replace function public.sf_a_funktionen(p_firma uuid, p_funktionen text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Seiten-Admins.' using errcode = '42501'; end if;
  if exists (select 1 from unnest(p_funktionen) x where x !~ '^[a-z_]{2,30}$') then raise exception 'Ungültiger Funktionsname.'; end if;
  update public.sf_firma set funktionen = coalesce((select array_agg(distinct x) from unnest(p_funktionen) x), '{}') where id = p_firma;
  if not found then raise exception 'Firma nicht gefunden.'; end if;
end;
$$;

-- Freischaltungen einer einzelnen Lehrkraft (null = Firmenvorgabe)
create or replace function public.sf_a_lehrkraft_funktionen(p_firma uuid, p_nutzer uuid, p_funktionen text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Seiten-Admins.' using errcode = '42501'; end if;
  if exists (select 1 from unnest(coalesce(p_funktionen, '{}')) x where x !~ '^[a-z_]{2,30}$') then raise exception 'Ungültiger Funktionsname.'; end if;
  update public.sf_lehrkraft set funktionen = case when p_funktionen is null then null
         else coalesce((select array_agg(distinct x) from unnest(p_funktionen) x), '{}') end
   where firma = p_firma and nutzer = p_nutzer;
  if not found then raise exception 'Diese Lehrkraft gehört nicht zur Firma.'; end if;
end;
$$;

-- Alle Daten einer Firma als Sicherung (vor dem Löschen; Belegfotos inklusive)
create or replace function public.sf_a_firma_export(p_firma uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Seiten-Admins.' using errcode = '42501'; end if;
  if not exists (select 1 from public.sf_firma where id = p_firma) then raise exception 'Firma nicht gefunden.'; end if;
  return jsonb_build_object(
    'export', now(),
    'firma', (select to_jsonb(f) - 'kasse_daten' from public.sf_firma f where f.id = p_firma),
    'lehrkraefte', (select coalesce(jsonb_agg(jsonb_build_object('email', lower(u.email), 'rollen', to_jsonb(l.rollen))), '[]')
                      from public.sf_lehrkraft l left join auth.users u on u.id = l.nutzer where l.firma = p_firma),
    'gruppen', (select coalesce(jsonb_agg(to_jsonb(g) order by g.position), '[]') from public.sf_gruppe g where g.firma = p_firma),
    'produkte', (select coalesce(jsonb_agg(to_jsonb(p) order by p.seite, p.position), '[]') from public.sf_produkt p where p.firma = p_firma),
    'verkaeufe', (select coalesce(jsonb_agg(to_jsonb(v) || jsonb_build_object('positionen',
                     (select coalesce(jsonb_agg(to_jsonb(x) - 'verkauf' order by x.nr), '[]') from public.sf_position x where x.verkauf = v.id))
                     order by v.zeit), '[]') from public.sf_verkauf v where v.firma = p_firma),
    'einkaeufe', (select coalesce(jsonb_agg(to_jsonb(e) || jsonb_build_object('positionen',
                     (select coalesce(jsonb_agg(to_jsonb(x) - 'einkauf' order by x.nr), '[]') from public.sf_einkauf_position x where x.einkauf = e.id))
                     order by e.datum), '[]') from public.sf_einkauf e where e.firma = p_firma),
    'lagerbuchungen', (select coalesce(jsonb_agg(to_jsonb(b) order by b.zeit), '[]') from public.sf_lagerbuchung b where b.firma = p_firma),
    'tagesabschluesse', (select coalesce(jsonb_agg(to_jsonb(t) order by t.datum), '[]') from public.sf_tagesabschluss t where t.firma = p_firma));
end;
$$;

-- Firma komplett löschen (nur Seiten-Admin, Name zur Bestätigung). Lerngruppen und Codes bleiben.
create or replace function public.sf_a_firma_loeschen(p_firma uuid, p_name text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  n text;
begin
  if not kern.ist_admin() then raise exception 'Nur für Seiten-Admins.' using errcode = '42501'; end if;
  select name into n from public.sf_firma where id = p_firma for update;
  if n is null then raise exception 'Firma nicht gefunden.'; end if;
  if trim(coalesce(p_name, '')) <> n then raise exception 'Der Name stimmt nicht – zur Sicherheit genau „%“ eintippen.', n; end if;
  -- Stornos zuerst (verweisen auf den stornierten Beleg), dann alles Übrige über die Firma
  delete from public.sf_verkauf where firma = p_firma and bezug is not null;
  delete from public.sf_firma where id = p_firma;
end;
$$;

create or replace function public.sf_a_firma_umbenennen(p_firma uuid, p_name text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not kern.ist_admin() then raise exception 'Nur für Seiten-Admins.' using errcode = '42501'; end if;
  update public.sf_firma set name = trim(p_name) where id = p_firma;
end;
$$;

-- Bestehende Firmen: bisherigen Stand einmalig als „gesendet“ übernehmen, damit die Kassen nichts verlieren
update public.sf_firma set kasse_daten = public.sf_kassendaten_live(id), kasse_version = 1, kasse_gesendet = now()
 where kasse_daten is null;

-- ------------------------------------------------------------
-- Alte Funktionen aus dem ersten Entwurf entfernen
-- ------------------------------------------------------------
drop function if exists public.sf_l_firma_anlegen(text, uuid);
drop function if exists public.sf_l_kollegen(uuid);
drop function if exists public.sf_l_kollege(uuid, text, boolean);
drop function if exists public.sf_l_kassen(uuid);

-- ------------------------------------------------------------
-- Rechte: Hilfsfunktionen niemandem, Schnittstellen (sf_kasse_*, sf_l_*, sf_a_*) nur angemeldeten Konten
-- ------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname like 'sf\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    if r.proname ~ '^sf_(kasse|l|a)_' then
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
  end loop;
end $$;
