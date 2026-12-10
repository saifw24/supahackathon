begin;
create schema if not exists nook_private;
revoke all on schema nook_private from public;
grant usage on schema nook_private to anon, authenticated;
create table nook_private.visitor_reports (
 id bigint generated always as identity primary key,
 venue_id uuid not null references public.venue_imports(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 score smallint not null check (score in (20,50,85)),
 observed_at timestamptz not null default now(),
 expires_at timestamptz not null default (now() + interval '30 minutes'),
 check (expires_at = observed_at + interval '30 minutes')
);
alter table nook_private.visitor_reports enable row level security;
revoke all on nook_private.visitor_reports from public, anon, authenticated;
create index visitor_reports_user_time on nook_private.visitor_reports(user_id, observed_at desc);
create index visitor_reports_venue_time on nook_private.visitor_reports(venue_id, observed_at desc);
create function nook_private.submit_visitor_report(p_venue_id uuid, p_score smallint, p_present boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
 if v_user is null or not exists (select 1 from auth.users where id=v_user and email_confirmed_at is not null) then
  raise exception 'Sign in with a confirmed email to report busyness.' using errcode='42501';
 end if;
 if p_present is distinct from true then raise exception 'Only report a place you are visiting now.'; end if;
 if p_score is null or p_score not in (20,50,85) then raise exception 'Choose a valid crowd level.'; end if;
 if not exists (select 1 from public.venue_imports where id=p_venue_id) then raise exception 'Venue not found.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
 if exists (select 1 from nook_private.visitor_reports where user_id=v_user and observed_at > now()-interval '1 minute') then
  raise exception 'Please wait a minute before another report.';
 end if;
 if (select count(*) from nook_private.visitor_reports where user_id=v_user and observed_at > now()-interval '1 hour') >= 20 then
  raise exception 'Reporting limit reached. Please try again later.';
 end if;
 insert into nook_private.visitor_reports(venue_id,user_id,score) values(p_venue_id,v_user,p_score);
 delete from nook_private.visitor_reports where observed_at < now()-interval '24 hours';
end;
$$;
revoke all on function nook_private.submit_visitor_report(uuid,smallint,boolean) from public,anon;
grant execute on function nook_private.submit_visitor_report(uuid,smallint,boolean) to authenticated;
create function public.submit_visitor_report(p_venue_id uuid, p_score smallint, p_present boolean)
returns void language sql security invoker set search_path = '' as $$
 select nook_private.submit_visitor_report(p_venue_id,p_score,p_present);
$$;
revoke all on function public.submit_visitor_report(uuid,smallint,boolean) from public,anon;
grant execute on function public.submit_visitor_report(uuid,smallint,boolean) to authenticated;
create function nook_private.current_visitor_busyness()
returns table(venue_id uuid,score integer,report_count integer,observed_at timestamptz,expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
 with latest as (
  select distinct on (r.venue_id,r.user_id) r.venue_id,r.user_id,r.score,r.observed_at,r.expires_at
  from nook_private.visitor_reports r
  where r.observed_at <= now() and r.expires_at > now()
  order by r.venue_id,r.user_id,r.observed_at desc,r.id desc
 )
 select l.venue_id,round(avg(l.score))::integer,count(*)::integer,max(l.observed_at),min(l.expires_at)
 from latest l group by l.venue_id;
$$;
revoke all on function nook_private.current_visitor_busyness() from public;
grant execute on function nook_private.current_visitor_busyness() to anon,authenticated;
create function public.current_visitor_busyness()
returns table(venue_id uuid,score integer,report_count integer,observed_at timestamptz,expires_at timestamptz)
language sql stable security invoker set search_path = '' as $$
 select * from nook_private.current_visitor_busyness();
$$;
revoke all on function public.current_visitor_busyness() from public;
grant execute on function public.current_visitor_busyness() to anon,authenticated;
commit;
