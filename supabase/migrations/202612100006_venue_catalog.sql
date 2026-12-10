begin;
alter table public.venue_imports add column if not exists catalog_record jsonb;
alter table public.venue_imports add constraint venue_catalog_record_id check (catalog_record is null or (jsonb_typeof(catalog_record)='object' and catalog_record ?& array['id','is_demo'] and catalog_record->>'id'=id::text and catalog_record->>'is_demo'='false'));
commit;
