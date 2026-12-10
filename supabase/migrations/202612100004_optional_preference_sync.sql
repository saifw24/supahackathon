-- Optional account sync for the browser-first demo.
-- Apply manually after the original schema. Existing profile RLS stays in force.
-- Name-based preferences retain all London areas and local university IDs without
-- inventing FK catalog/campus rows or changing the anonymous recommendation flow.
begin;
alter table public.profiles add column if not exists client_preferences jsonb;
alter table public.profiles drop constraint if exists client_preferences_shape;
alter table public.profiles add constraint client_preferences_shape check (
 client_preferences is null or (
  jsonb_typeof(client_preferences)='object'
  and client_preferences @> '{"version":1}'::jsonb
  and client_preferences ? 'preferences'
  and jsonb_typeof(client_preferences->'preferences')='object'
 )
);
-- The supplied own_profile policy already requires auth.uid()=user_id
-- for SELECT/INSERT/UPDATE/DELETE. No public write policy or service key is added.
commit;
