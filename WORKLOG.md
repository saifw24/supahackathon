# Nook — submission checkpoint, 10 December 2026

## Strict rules
- No Supabase/Vercel CLI, no account lists, no access to handme or handmetest. Only team supa (mtgrzqwuvisvifyscfte), project supahackathon (ggiqtygcxerqbwzjmmqk), is authorized. Verified through connector metadata before database work.
- User has authorized connecting to that project. Earlier blanket prohibition was superseded. SQL sent there must contain code only, no contextual comments.
- Do not control the user's Chrome. Local automated tests use independent temporary headless profiles; no existing windows/profiles are controlled.
- User submits and deploys themselves. Current priority: stable submission immediately. Larger master import deferred until after submission.

## Current app
134 real venues (83 original venues, 51 university libraries); 114 map positions after independently confirmed Host/Qima addresses; 20 list-only. Minimal warm MapLibre map with street names and Geist. Category icon pins with muted colours and separate crowd indicators. Location requests permission on click, centres and zooms, adds blue location marker, sorts nearest first with approximate distance labels. No coordinates are sent/stored as visitor reports.
Café category includes all 72 café-related entries, including four mixed café/work venues. Browser-first preferences remain persistent; optional account sync loads existing account preferences, uploads local choices for new accounts, preserves local edits and sign-out preferences.
Fictional venue/demo controls and seed file removed. Test-only fictional fixtures are under tests/fixtures, never imported by app.
14 reusable licensed photos with credits at /photo-credits and venue details. Missing images now use minimal coffee-mug/book/workspace SVG graphics, with no visible placeholder label. Researched official field overlays for 11 venues retain raw source reports and unknowns honestly.
Homepage metadata explains Nook; project description and features appear below the full-height app, linked from the list footer. Onboarding also explains what Nook does. User said only description/preview info is needed; do not submit or demand repository/event information.

## Supabase
Existing 134 venue_imports rows were confirmed. Applied ONLY migration 202612100005_visitor_busyness.sql to authorized project. Private raw reports have no client grants and RLS deny by default. Confirmed-account submissions, here-now confirmation, database time, 30-minute expiry, one report/minute and 20/hour. Latest report per account/venue averaged; public RPC returns score/count/times without user identity. Public reads refresh each minute, local mode still works. No paid APIs.
Transactional SQL tests passed and rolled back; no fake accounts/reports retained. Project locations has zero is_demo rows. Existing advisor warnings about public.rls_auto_enable and leaked-password protection are documented in docs/VENUE_RESEARCH.md; not changed.
App clients reject Supabase hosts other than authorized project (localhost fixtures allowed only outside production).

## Pending master workbook
/Users/saif/Downloads/Nook London Venues Master v2.xlsx read-only via bundled openpyxl. All venues!A1:T203: 202 unique rows, all existing 134 matched by name, 68 new. Original unchanged. Extract in data/venues-master-v2-source.json. Stable IDs in data/venue-id-registry.json. scripts/import-master-venues.py and supabase/venues-master-v2.sql prepared, plus migration 006 for optional catalog_record. NONE applied remotely. Runtime data/venues.json RESTORED to stable original 134 for urgent submission. Do not claim master deployed/imported. Preserve IDs, school access and report links. Some new rows have missing/outward-only postcodes and old/possibly closed venues; review before promotion. Existing field overlays must retain precedence over conflicting listing claims.

## Validation and delivery
32 unit/service tests, lint, typecheck and production build passed before final submission-description/graphics edits; final checks run again this turn. Desktop/mobile location and all-72 café browser checks passed; authenticated visitor-report and account-sync browser tests passed against intercepted localhost-only fixtures. No real email-login test or Vercel deployment was performed by assistant. docs/DEPLOY_NOW.md provides dashboard-only instructions including source push, Production env vars, Ready, stable production domain, disable Deployment Protection and incognito verification.

Main dev server session 8215 on port3000. Separate fixture server session13950 on3001 can be stopped after checks. Avoid applying new migrations during submission rush.
