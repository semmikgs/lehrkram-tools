-- ============================================================
--  trainerwerk (bisher Trainer-Cockpit) – Speicher für alle Module
--  Ein Dokument (JSON) je Trainer und Schlüssel: kader, wurf, technik, todo, verein, …
--  Tabelle mit Präfix "tw_" im Schema public. Mehrfach ausführbar, ohne begin/commit.
--
--  Rechte
--    Trainer : freigeschaltetes Konto von lehrkram.de (kern.hat_freigabe('handball'))
--              sieht und ändert NUR seine eigenen Dokumente
--    Admin   : wie Trainer (kein Einblick in fremde Dokumente)
--  Kein direkter Tabellenzugriff – nur über die Funktionen unten.
-- ============================================================

create table if not exists public.tw_dokument (
  nutzer     uuid        not null references auth.users on delete cascade,
  schluessel text        not null check (schluessel ~ '^[a-z0-9:_-]{1,60}$'),
  daten      jsonb       not null,
  geaendert  timestamptz not null default now(),
  primary key (nutzer, schluessel)
);

alter table public.tw_dokument enable row level security;
drop policy if exists tw_dokument_eigene on public.tw_dokument;
create policy tw_dokument_eigene on public.tw_dokument
  for all to authenticated
  using (nutzer = auth.uid()) with check (nutzer = auth.uid());
revoke all on public.tw_dokument from public, anon, authenticated;

-- ---------- Funktionen ----------

-- Ein Dokument laden (leer, wenn es keins gibt)
create or replace function public.tw_laden(p_schluessel text)
returns table (daten jsonb, geaendert timestamptz)
language sql stable security definer set search_path = '' as $$
  select d.daten, d.geaendert
  from public.tw_dokument d
  where d.nutzer = auth.uid()
    and d.schluessel = p_schluessel
    and kern.hat_freigabe('handball');
$$;

-- Ein Dokument speichern (anlegen oder ersetzen); gibt den Zeitstempel zurück
create or replace function public.tw_speichern(p_schluessel text, p_daten jsonb)
returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  t timestamptz := now();
begin
  if auth.uid() is null or not kern.hat_freigabe('handball') then
    raise exception 'Konto ist (noch) nicht freigeschaltet.' using errcode = '42501';
  end if;
  if p_schluessel is null or p_schluessel !~ '^[a-z0-9:_-]{1,60}$' then
    raise exception 'Ungültiger Schlüssel.' using errcode = '22023';
  end if;
  if p_daten is null then
    raise exception 'Keine Daten.' using errcode = '22023';
  end if;
  if pg_column_size(p_daten) > 8 * 1024 * 1024 then
    raise exception 'Dokument zu groß (höchstens 8 MB).' using errcode = '54000';
  end if;
  if (select count(*) from public.tw_dokument where nutzer = auth.uid()) >= 100
     and not exists (select 1 from public.tw_dokument where nutzer = auth.uid() and schluessel = p_schluessel) then
    raise exception 'Zu viele Dokumente (höchstens 100).' using errcode = '54000';
  end if;
  insert into public.tw_dokument (nutzer, schluessel, daten, geaendert)
  values (auth.uid(), p_schluessel, p_daten, t)
  on conflict (nutzer, schluessel) do update set daten = excluded.daten, geaendert = excluded.geaendert;
  return t;
end;
$$;

-- Alle eigenen Dokumente auflisten (ohne Inhalt)
create or replace function public.tw_liste()
returns table (schluessel text, geaendert timestamptz, groesse integer)
language sql stable security definer set search_path = '' as $$
  select d.schluessel, d.geaendert, pg_column_size(d.daten)
  from public.tw_dokument d
  where d.nutzer = auth.uid()
    and kern.hat_freigabe('handball')
  order by d.schluessel;
$$;

-- Ein eigenes Dokument löschen
create or replace function public.tw_loeschen(p_schluessel text)
returns void
language sql security definer set search_path = '' as $$
  delete from public.tw_dokument d
  where d.nutzer = auth.uid()
    and d.schluessel = p_schluessel
    and kern.hat_freigabe('handball');
$$;

revoke all on function public.tw_laden(text), public.tw_speichern(text, jsonb),
                       public.tw_liste(), public.tw_loeschen(text) from public, anon;
grant execute on function public.tw_laden(text), public.tw_speichern(text, jsonb),
                          public.tw_liste(), public.tw_loeschen(text) to authenticated;
