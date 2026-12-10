-- Preserve the original user CSV and coordinate provenance without promoting
-- unverified reports into the authoritative locations catalog.
begin;
create table if not exists public.venue_imports (
 id uuid primary key,
 raw_record jsonb not null,
 latitude double precision check(latitude between -90 and 90),
 longitude double precision check(longitude between -180 and 180),
 coordinate_precision text not null default 'unknown' check(coordinate_precision in ('unknown','postcode','exact')),
 coordinate_source text,
 imported_at timestamptz not null default now(),
 check((latitude is null)=(longitude is null)),
 check((coordinate_precision='unknown' and latitude is null) or (coordinate_precision in ('postcode','exact') and latitude is not null))
);
alter table public.venue_imports enable row level security;
revoke all on public.venue_imports from anon,authenticated;
grant select on public.venue_imports to anon,authenticated;
drop policy if exists public_read on public.venue_imports;
create policy public_read on public.venue_imports for select to anon,authenticated using(true);
commit;
