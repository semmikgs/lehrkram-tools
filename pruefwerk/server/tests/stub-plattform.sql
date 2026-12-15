-- Nachbau der Plattform-Teile, die Prüfwerk braucht (nur für lokale Tests, nicht einspielen)
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema if not exists auth;
create schema if not exists kern;
create table if not exists auth.users (id uuid primary key, email text);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
grant usage on schema auth, kern, public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
create table if not exists kern.admin (nutzer uuid primary key);
create table if not exists kern.lehrkraft (id uuid primary key references auth.users, email text);
create table if not exists kern.freigabe (nutzer uuid, bereich text, status text, primary key (nutzer, bereich));
create table if not exists kern.tool (id text primary key);
create table if not exists kern.lerngruppe (id uuid primary key default gen_random_uuid(), besitzer uuid not null default auth.uid(), bereich text default 'schule', name text not null, archiviert boolean default false, erstellt timestamptz default now());
create table if not exists kern.mitglied (id uuid primary key default gen_random_uuid(), gruppe uuid not null references kern.lerngruppe on delete cascade, alias text, position int default 0, erstellt timestamptz default now());
create table if not exists kern.zugang (id uuid primary key, mitglied uuid references kern.mitglied on delete cascade, tool text, code text, aktiv boolean default true);
