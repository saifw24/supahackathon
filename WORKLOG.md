# Nook — current delivery checkpoint

10 December 2026. Workspace: /Users/saif/Documents/draftnook.

## Persistent user instructions

- NEVER connect directly to Supabase or execute SQL. The user pastes and runs SQL themselves. No Supabase project has been accessed or modified by the assistant.
- Latest change: login is OPTIONAL, while preferences must still save in the browser before login and the current anonymous catalog/recommendation flow must remain the same. Existing account preferences win over different local choices on sign-in (explicit user answer). New accounts upload the completed local profile. Signing out retains browser choices. This supersedes the earlier request to disable sign-in. Preferences appear on first visit only, persist in the browser, and can be edited later. The user clarified that hard refresh should NOT restart completed onboarding.
- Use Geist throughout; remove the “A little space. A better day.” tagline completely. Keep the warm palette and make the map quiet and minimal.
- Include all 83 CSV venues and the 51 University libraries workbook entries, without duplicating the Venues worksheet.
- Keep product copy polished: avoid “imports” and “sandbox” on the main interface. Source/verification details belong in the lower information section. Simulated crowds and fictional places still carry a compact Demo label rather than claiming official/live observations.

## Implementation

- Next.js / TypeScript / Tailwind / Lucide. Geist is self-hosted from the geist npm package via next/font/local.
- MapLibre replaced Leaflet. Nook's local Positron-derived style removes buildings, railways, road casings/shields/labels; minor streets appear only at close zoom. Map labels also use local Geist via MapLibre font-faces.
- prepare-assets.mjs copies the matching MapLibre worker and font from locked dependencies on install/predev/prebuild. Generated files are ignored by lint and git. Font/style/provider licence credits are supplied in public/map-notices.html and license files.
- data/venues-source.csv is the untouched supplied venue CSV. data/libraries-source.csv was extracted read-only using bundled openpyxl from the University libraries worksheet, not the duplicated Venues worksheet.
- data/venues.json contains 134 records. 113 have independent Postcodes.io postcode-centroid coordinates, explicitly approximate; 21 remain null and stay list-only. Original fields and qualification/source wording are retained under reported. No current policies or exact entrances were invented.
- data/universities.json drives the optional local student affiliation question. Recommendations exclude mismatched student-only libraries and research/postgraduate/special-collection places whose eligibility cannot be established. Membership/booking access stays labelled.
- lib/config.ts defaults to DEMO_MODE for the bundled catalog/local engine. The main Supabase catalog client remains off in this mode. A separate optional preference-account client is created lazily by sign-in, a remembered account session, or an email auth return. Merely adding keys does not gate or change anonymous browsing.
- lib/use-demo-profile.ts uses versioned browser storage with useSyncExternalStore; validates stored preferences, supports first-visit onboarding, preference editing and local bookmarks. Storage failures allow session-only use with a truthful message.
- Optional account sync: lib/use-preference-account.ts loads existing cloud preferences into browser storage, uploads browser choices for new accounts, serialises background saves, isolates session IDs, preserves local edits on errors, and retries failed writes without replacing them with old server values. lib/preference-sync.ts obtains and checks the current authenticated user for every profile read/write.
- Local recommendation scores: area 35, noise 25, selected budget 20, category 15, verified independent low crowd 5. No missing-dimension or simulated-crowd points. Original connected-account code is preserved behind connected mode for later use.
- Crowds on real entries remain unknown. “Try crowd demo” opens the separate 12 fictional venues. “Demo crowds” enables deterministic local simulation with three unknowns and expiry; no samples are written to a database.

## Manual Supabase transfer

The user has been told they may run files 1–3 while we work, then the completed 134-row import. No success from the user's project has yet been reported. Do not assume any file ran.

1. supabase/migrations/202612100001_initial.sql — unchanged supplied schema; once in a fresh project. Skip if already successfully applied.
2. supabase/migrations/202612100002_recommendation_budget.sql — missing-budget correction.
3. supabase/migrations/202612100003_venue_imports.sql — read-only, nullable-coordinate staging table. Safe to rerun.
4. supabase/venues-import.sql — 134 records, fixed IDs, safe to rerun without duplicates.
5. Optional login/sync: supabase/migrations/202612100004_optional_preference_sync.sql — adds profiles.client_preferences under existing owner-only RLS. The user was given this file and told to paste it themselves.

Skip the original supabase/seed.sql for the present transfer; it is fictional data. Imported reports intentionally live in venue_imports, not the verified locations catalog. docs/SUPABASE_SETUP.md has full paste order, expected count query (134 / 51 university libraries / 113 mapped / 21 unmapped), Vercel demo mode and future connected-mode notes. Anonymous use requires no auth/keys. To enable optional sign-in the USER configures Email Auth, redirect origins and public project URL/publishable key, while keeping NEXT_PUBLIC_NOOK_MODE=demo. Do NOT switch to connected mode just for preference sync.

## Verification

- 27 domain/service tests pass, including first-visit storage validation, university affiliation, ranking changes, unknown fields, coordinates and both source tabs.
- Browser smoke flows pass for first-visit onboarding, refresh without repetition, prefilled edits/ranking, local bookmarks, university restrictions, all 134 cards / 113 pins, comparison, separate crowd demo, Geist/tagline, desktop/mobile layouts. No Supabase requests occurred.
- Production build and TypeScript passed after fixing the heterogeneous source-field type. The final UI copy/pin-size polish also passes lint, production build and desktop/mobile browser checks.
- Cross-device account-sync browser test passed using fully intercepted localhost fixtures: new-account upload, different-browser account restore, background edits, two-account separation, sign-out retention, offline failure and retry. These are application tests, NOT proof of live Supabase RLS/email/SQL execution. The isolated test server on port 3001 has been stopped.
- Browser test permits only localhost and tiles.openfreemap.org. Captures are in ignored test-results/. Public map requests are ordinary interactive rendering, not bulk download.
- Live SQL execution, authentication and database RLS have not been tested, respecting the user's restriction.
- Vercel has NOT been deployed by the assistant. Changes are local; the user will need an updated deployment to see them publicly.

## Commands

npm ci; npm run dev; npm test; npm run lint; npm run typecheck; npm run build; npm run test:browser (Chrome installed). npm run test:sync uses a separate localhost fixture build described in README; never point it at a real Supabase project.
python3 scripts/import-venues.py regenerates JSON/SQL OFFLINE from source CSVs and cache. Optional --geocode calls public Postcodes.io for missing postcodes only, never Supabase.
python3 scripts/prepare-map-style.py regenerates local style from the retained OpenFreeMap source under data/map.
