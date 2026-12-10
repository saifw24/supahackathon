# nook.

A London study-space finder built with Next.js App Router, TypeScript, Tailwind, Geist, Lucide and MapLibre.

The default experience is **browser-first**. New visitors answer preference questions; their choices and bookmarks are already saved locally without logging in. Reloading keeps them, and **Preferences** lets visitors edit them. Optional sign-in syncs preferences to their own account across devices while preserving the same catalog, local ranking and anonymous flow. Without credentials, browsing and preference storage continue normally.

## Run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Node.js 20.9+ is required. Installation and prebuild hooks prepare local font and map-worker assets. The Geist font is self-hosted; builds do not download Google Fonts.

```sh
npm test
npm run typecheck
npm run lint
npm run build
npm start
# With Google Chrome installed and the development server running:
npm run test:browser
```

Webpack is selected explicitly for predictable local builds. Anonymous browsing needs internet access only for public map tiles; optional account sync uses your configured Supabase project after sign-in. Its venue data and recommendation logic are bundled locally.

## Your supplied records

The app includes **202 real venues** from the updated master workbook, including **51 university libraries**. All 134 existing venue IDs are preserved and 68 new venues are added. Original workbook fields are retained in `data/venues-master-v2-source.json`, with prepared rows in `data/venues.json`. The library institution mappings from the original workbook remain intact.

All records remain **unverified reports**. Some sources are old, undated, conditional or contradictory. “Official” in the workbook is preserved as source wording, not treated as verification performed by this build. Conditional laptop permissions are not converted into unrestricted permission. Wi-Fi being reported does not imply free Wi-Fi. Coffee prices do not become invented budget tiers. Reported opening text is shown in detail, but is not used to claim a place is open now.

113 records have approximate postcode-centroid pins from Postcodes.io. The other 21 stay in the list without invented positions. Directions for postcode/unknown positions search the venue name and supplied address, rather than routing to a claimed entrance. Contains Ordnance Survey, Royal Mail and National Statistics data, with the required notices in [the setup guide](docs/SUPABASE_SETUP.md#coordinate-provenance).

University libraries carry institution and admission requirements. Student-only libraries are excluded from local recommendations unless the visitor selects the matching university. The choice is self-reported and does not guarantee admission. Research-only, postgraduate-only or special-collection spaces whose eligibility cannot be established from these preferences are not automatically recommended. They remain discoverable with their full reported restrictions. Public membership/day-ticket options retain their requirements.

## Local preferences and recommendations

Preferences and bookmarks are stored under versioned `nook.*` keys in local storage. Before sign-in they are specific to the current browser and origin. Optional account login synchronises preferences across devices; bookmarks remain local. Clearing browser/site data restarts onboarding. Invalid stored data safely returns to onboarding. If storage is unavailable, choices still work for the visit and a message explains they could not be persisted.

Local ranking follows area 35, noise 25, selected budget 20, category 15, independently observed low busyness 5. Missing values and unselected dimensions earn no points; simulated crowds do not earn a verified-low-busyness match. Scores remain internal. Cards explain matching traits. University access is checked before ranking.

## Discovery and crowds

Search understands categories, London neighbourhoods, UCL→Bloomsbury, noise, laptops, Wi-Fi, budget and open-now. Unknown words remain text search terms. Facets override interpreted filters, and Reset clears both. There is no external AI dependency.

Wi-Fi availability and confirmed-free Wi-Fi are separate facets. Noise and loud music are separate. Stays distinguish unknown, no stated limit and a stated duration. Independent regular opening intervals use Europe/London and DST; missing schedules remain unknown. Imported reports do not have verified schedules.

Visitor busyness is free to read without an account. Signed-in visitors with a confirmed email can report how busy a venue feels, confirming they are there now. Reports expire after 30 minutes; summaries use each visitor’s latest report, refresh every minute and never disclose account IDs or precise visitor location. Reporting is limited to one per minute and 20 per hour. No paid crowd API is used. Venues without a current observation show an illustrative crowd estimate, labelled Estimated. Values are generated locally for the visual interface, refresh every 15 minutes, never earn verified recommendation points and are never inserted as observations in Supabase. Recent visitor reports take priority. Fictional venues and crowd controls have been removed.

## Map and design

The interface uses locally bundled Geist throughout, with the original warm palette and no “A little space. A better day.” tagline. The local minimal map style is a derivative of [OpenFreeMap Positron](https://github.com/hyperknot/openfreemap-styles/tree/main/styles/positron). It removes buildings, railways, road casings and shields, while retaining street names and restrained minor streets at neighbourhood zoom. Subdued land, water, parks and district labels keep the venue data in focus. Map labels use the locally bundled Geist font too.

[OpenFreeMap](https://openfreemap.org/quick_start/) supplies public OpenMapTiles-schema vector tiles using OpenStreetMap data, with visible attribution. Its [terms](https://openfreemap.org/tos/) and best-effort availability apply. Override `NEXT_PUBLIC_MAP_STYLE_URL` for another licensed MapLibre style if needed. No Google Places content appears on this map. Original local interior illustrations remain placeholders, not venue photographs.

## Supabase — manual setup only

**The assistant has not connected to Supabase or executed any SQL.** Follow [the step-by-step transfer guide](docs/SUPABASE_SETUP.md):

1. `supabase/migrations/202612100001_initial.sql` — unchanged supplied schema, once in a fresh project.
2. `supabase/migrations/202612100002_recommendation_budget.sql` — missing-budget ranking correction.
3. `supabase/migrations/202612100003_venue_imports.sql` — read-only import staging table.
4. `supabase/venues-import.sql` — all 134 source reports, safe to rerun for their fixed IDs.
5. Optional: `supabase/migrations/202612100004_optional_preference_sync.sql` — account-backed preference payload, protected by the existing owner-only profile RLS.

The old fictional seed file has been removed. Anonymous use does not need it, authentication or credentials. Optional real sign-in requires migration 004, Email auth, redirect configuration and a public project URL/publishable key. Keep `NEXT_PUBLIC_NOOK_MODE=demo`; do not change modes for sync.

The import intentionally preserves reports in `venue_imports`; it does not silently populate a verified `locations` catalog. The original catalog/account implementation is preserved behind `NEXT_PUBLIC_NOOK_MODE=connected` for later work; it is separate from the optional preference-sync feature. No real Supabase authentication, SQL execution or RLS test has been run. Cross-device sync behavior is tested with mocked localhost responses only.

## Regenerate the import

The checked-in cache makes normal regeneration offline:

```sh
python3 scripts/import-venues.py
```

Optional `--geocode` looks up only missing postcodes in the public Postcodes.io API, in batches of at most 100. It never accesses Supabase. Review refreshed positions before updating the app or pasting regenerated SQL. The original workbook tab was extracted with a typed, read-only Excel reader; it is not rewritten.

## Browser verification

The browser smoke script allows only localhost and the public OpenFreeMap host. Supabase and all other remote hosts are blocked. It checks first-visit onboarding, stored preferences on reload, preference editing/ranking, local bookmarks, university restrictions, discovery, comparison, all café categories, geolocation and the absence of fictional places, responsive layouts, runtime errors, Geist and tagline removal. Captures go to ignored `test-results/`. `NOOK_TEST_URL` can override localhost; keep it local while following the no-Supabase workflow.

## Deferred

Independent verification of venue policies/coordinates, exact entrances, current/special opening hours, live crowd ingestion, Google reviews/Places, Realtime and an admin catalog editor. The app does not fabricate these. Google reviews are not fetched, scraped or persisted. The standard Places API does not supply Popular Times/live crowd data.

## Optional preference-sync verification

`scripts/account-sync-smoke.mjs` tests new-account upload, existing-account restore on another browser, immediate local edits, background persistence, account separation, sign-out retention, and failed-write retry using intercepted localhost fixtures. It never contacts a Supabase project. To run the isolated fixture build:

```sh
NOOK_BUILD_DIR=.next-auth-test NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=local-test-public-key npm run dev -- --port 3001
# In another terminal:
npm run test:sync
```

The dummy key and localhost URL are test-only. No auth/database server is started; every fixture response is fulfilled by the browser test. Follow [the manual setup guide](docs/SUPABASE_SETUP.md) for real sign-in.
# supahackathon

## Master workbook update

Migration 006 and `supabase/venues-master-v2.sql` have been applied to the authorized Nook project. There are 202 records with no duplicate names, and 155 positions in the source import. The app applies the previously checked Host Café address overlay for 156 map pins; 46 venues remain list-only. Coordinates are approximate postcode positions. Unavailable facts remain unknown. Straightforward reported opening schedules are parsed for filtering; days absent from a partial schedule remain unknown, rather than being labelled closed.

The source importer is `python3 scripts/import-master-venues.py`. Its optional `--geocode` flag uses only free public Postcodes.io. The generated SQL contains code only. Do not run the old source importer to replace the updated catalogue.
