-- Nook: initial Supabase migration. Run once in a fresh project.
begin;
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

create table public.areas (
 id bigint generated always as identity primary key,
 name text not null unique
);
create table public.universities (
 id bigint generated always as identity primary key,
 name text not null unique
);
create table public.campuses (
 id bigint generated always as identity primary key,
 university_id bigint not null references public.universities(id),
 name text not null,
 latitude double precision not null check(latitude between -90 and 90),
 longitude double precision not null check(longitude between -180 and 180),
 unique(university_id,name), unique(id,university_id)
);
create table public.locations (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 area_id bigint references public.areas(id),
 address text not null,
 category text not null check(category in ('cafe','public_library','university_library','coworking','hotel_lounge','other')),
 access_type text not null default 'unknown' check(access_type in ('public','members_only','student_only','booking_required','unknown')),
 access_notes text,
 university_id bigint references public.universities(id),
 latitude double precision not null check(latitude between -90 and 90),
 longitude double precision not null check(longitude between -180 and 180),
 geom extensions.geography(Point,4326) generated always as
 (extensions.st_setsrid(extensions.st_makepoint(longitude,latitude),4326)::extensions.geography) stored,
 google_place_id text unique,
 photo_url text,
 website_url text,
 noise_level text check(noise_level in ('quiet','moderate','lively')),
 loud_music boolean,
 laptops_allowed boolean,
 free_wifi boolean,
 power_sockets boolean,
 price_level smallint check(price_level between 1 and 3),
 free_entry boolean,
 stay_policy text not null default 'unknown' check(stay_policy in ('unknown','unlimited','limited')),
 max_stay_minutes integer,
 check((stay_policy='limited' and max_stay_minutes is not null and max_stay_minutes>0) or (stay_policy in ('unknown','unlimited') and max_stay_minutes is null)),
 study_notes text,
 source_url text,
 verified_at timestamptz,
 is_demo boolean not null default false,
 created_at timestamptz not null default now()
);
create index locations_geom_idx on public.locations using gist(geom);
create index locations_category_idx on public.locations(category,area_id);
-- Independent, verified local opening intervals. ISO weekdays 1=Monday; times in Europe/London.
-- Split overnight intervals into two rows; end_minute=1440 means midnight.
create table public.opening_intervals (
 location_id uuid references public.locations(id) on delete cascade,
 weekday smallint check(weekday between 1 and 7),
 start_minute smallint check(start_minute between 0 and 1439),
 end_minute smallint check(end_minute between 1 and 1440),
 check(end_minute>start_minute),
 primary key(location_id,weekday,start_minute)
);
create table public.profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text,
 role text check(role in ('student','professional','other')),
 university_id bigint references public.universities(id),
 campus_id bigint,
 foreign key(campus_id,university_id) references public.campuses(id,university_id),
 check(campus_id is null or university_id is not null),
 preferred_area_ids bigint[] not null default '{}',
 preferred_noise text check(preferred_noise in ('quiet','moderate','lively','any')),
 max_price smallint check(max_price between 1 and 3),
 preferred_categories text[] not null default '{}',
 prefer_uncrowded boolean,
 onboarding_complete boolean not null default false,
 updated_at timestamptz not null default now()
);
create table public.favourites (
 user_id uuid references auth.users(id) on delete cascade,
 location_id uuid references public.locations(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(user_id,location_id)
);
-- Only independently sourced/licensed observations or conspicuously labelled demo values.
create table public.busyness_observations (
 id bigint generated always as identity primary key,
 location_id uuid not null references public.locations(id) on delete cascade,
 score smallint not null check(score between 0 and 100),
 source text not null check(source in ('demo','manual','licensed_provider')),
 observed_at timestamptz not null default now(),
 expires_at timestamptz not null,
 check(expires_at>observed_at)
);
create index busyness_latest_idx on public.busyness_observations(location_id,observed_at desc);
-- Original editorial notes or first-party reviews only. Never persist Google review text here.
create table public.study_notes (
 id bigint generated always as identity primary key,
 location_id uuid not null references public.locations(id) on delete cascade,
 body text not null,
 source_url text,
 is_demo boolean not null default false,
 created_at timestamptz not null default now()
);
alter table public.areas enable row level security;
alter table public.universities enable row level security;
alter table public.campuses enable row level security;
alter table public.locations enable row level security;
alter table public.opening_intervals enable row level security;
alter table public.profiles enable row level security;
alter table public.favourites enable row level security;
alter table public.busyness_observations enable row level security;
alter table public.study_notes enable row level security;
do $$
declare t text;
begin
 foreach t in array array['areas','universities','campuses','locations','opening_intervals','busyness_observations','study_notes'] loop
 execute format('create policy public_read on public.%I for select to anon, authenticated using (true)',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select on public.%I to anon, authenticated',t);
 end loop;
end $$;
revoke all on public.profiles,public.favourites from anon,authenticated;
grant select,insert,update,delete on public.profiles,public.favourites to authenticated;
create policy own_profile on public.profiles for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy own_favourites on public.favourites for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create view public.current_busyness with (security_invoker=true) as
 select distinct on(location_id) location_id,score,source,observed_at,expires_at
 from public.busyness_observations where expires_at>now() and observed_at<=now()
 order by location_id,case when source='demo' then 1 else 0 end,observed_at desc,id desc;
grant select on public.current_busyness to anon,authenticated;
-- Bounding box search for map viewport. Keep coordinates independently sourced.
create function public.locations_in_bounds(west double precision,south double precision,east double precision,north double precision)
returns setof public.locations language sql stable security invoker set search_path='' as $$
 select l.* from public.locations l
 where l.geom operator(extensions.&&) extensions.st_makeenvelope(west,south,east,north,4326)::extensions.geography
 and l.longitude between west and east and l.latitude between south and north limit 300;
$$;
-- Transparent preference ranking for current account. Missing data does not earn a match.
create function public.recommend_locations(include_demo boolean default false)
returns table(location_id uuid,score integer) language sql stable security invoker set search_path='' as $$
 select l.id, (
 case when l.area_id=any(p.preferred_area_ids) then 35 else 0 end +
 case when p.preferred_noise<>'any' and l.noise_level=p.preferred_noise then 25 else 0 end +
 case when l.price_level<=p.max_price or l.free_entry is true then 20 else 0 end +
 case when l.category=any(p.preferred_categories) then 15 else 0 end +
 case when p.prefer_uncrowded and b.score<=33 and b.source<>'demo' then 5 else 0 end
 )::integer as score
 from public.profiles p cross join public.locations l
 left join public.current_busyness b on b.location_id=l.id
 left join public.campuses c on c.id=p.campus_id
 where p.user_id=(select auth.uid())
 and (include_demo or not l.is_demo)
 and (l.access_type<>'student_only' or (p.role='student' and l.university_id=p.university_id))
 order by score desc, case when c.id is not null then extensions.st_distance(l.geom,extensions.st_setsrid(extensions.st_makepoint(c.longitude,c.latitude),4326)::extensions.geography) end asc nulls last,l.name limit 100;
$$;
revoke all on function public.recommend_locations(boolean) from public;
grant execute on function public.recommend_locations(boolean) to authenticated;
revoke all on function public.locations_in_bounds(double precision,double precision,double precision,double precision) from public;
grant execute on function public.locations_in_bounds(double precision,double precision,double precision,double precision) to anon,authenticated;
insert into public.areas(name) values ('Bloomsbury'),('Soho'),('Covent Garden'),('Fitzrovia'),('Holborn'),('King’s Cross'),('Marylebone'),('Mayfair'),('Westminster'),('City of London'),('South Bank');
commit;
