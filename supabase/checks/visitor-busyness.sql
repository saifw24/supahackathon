begin;
set local role anon;
select * from public.current_visitor_busyness();
reset role;
do $$
declare v_user uuid := gen_random_uuid(); v_venue uuid; v_count integer;
begin
 if has_table_privilege('anon','nook_private.visitor_reports','select') or has_table_privilege('authenticated','nook_private.visitor_reports','select') then raise exception 'Raw reports exposed'; end if;
 if has_function_privilege('anon','public.submit_visitor_report(uuid,smallint,boolean)','execute') then raise exception 'Anonymous submission allowed'; end if;
 select id into v_venue from public.venue_imports limit 1;
 insert into auth.users(id,email,email_confirmed_at) values(v_user,v_user::text || '@example.invalid',now());
 perform set_config('request.jwt.claim.sub',v_user::text,true);
 perform public.submit_visitor_report(v_venue,20::smallint,true);
 select report_count into v_count from public.current_visitor_busyness() where venue_id=v_venue;
 if v_count is null or v_count < 1 then raise exception 'Report did not appear'; end if;
 begin
  perform public.submit_visitor_report(v_venue,85::smallint,true);
  raise exception 'Rate limit failed';
 exception when raise_exception then
  if sqlerrm not like 'Please wait a minute%' then raise; end if;
 end;
 update nook_private.visitor_reports set observed_at=now()-interval '31 minutes',expires_at=now()-interval '1 minute' where user_id=v_user;
 if exists(select 1 from public.current_visitor_busyness() where venue_id=v_venue) then raise exception 'Expired fixture visible'; end if;
 perform set_config('request.jwt.claim.sub','',true);
 begin
  perform nook_private.submit_visitor_report(v_venue,20::smallint,true);
  raise exception 'Missing user allowed';
 exception when insufficient_privilege then null;
 end;
end;
$$;
rollback;
