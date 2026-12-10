-- Keep an unselected budget dimension out of the ranking, including free-entry venues.
-- Apply manually AFTER the unchanged supplied initial migration.
begin;
create or replace function public.recommend_locations(include_demo boolean default false)
returns table(location_id uuid,score integer) language sql stable security invoker set search_path='' as $$
 select l.id, (
 case when l.area_id=any(p.preferred_area_ids) then 35 else 0 end +
 case when p.preferred_noise<>'any' and l.noise_level=p.preferred_noise then 25 else 0 end +
 case when p.max_price is not null and (l.price_level<=p.max_price or l.free_entry is true) then 20 else 0 end +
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
commit;
