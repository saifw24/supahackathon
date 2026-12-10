# Set up Supabase yourself

Nook is **browser-first**. It bundles your 83 venues and 51 university-library records, ranks them locally and saves preferences/bookmarks before login. Onboarding appears on the first visit, not every refresh. Optional sign-in synchronises preferences across devices; anonymous use stays the same.

The following steps prepare the data import and optional account preference sync. No project has been connected to or modified by the assistant. You perform every paste and execution.

## 1. Create or open the right project

Open the [Supabase dashboard](https://supabase.com/dashboard). Use a fresh development project for the initial migration. Choose a project name and region and keep the database password private. Wait for the project to finish starting.

If you already ran the original migration successfully in your Nook project, start at file 2. Do not rerun the original migration: its table and policy creation statements are intentionally not idempotent. Do not apply it to a production database containing unrelated tables.

## 2. Paste these SQL files in order

In **SQL Editor → New query**, open each local file below, copy its full contents, paste it into the query editor and select **Run**. Wait for success before moving to the next file. Use a separate query tab for each file so any error has a clear source.

| Order | File                                                                                                      | Result                                                                                                                                            |
| ----- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | [`202612100001_initial.sql`](../supabase/migrations/202612100001_initial.sql)                             | Unchanged supplied schema: tables, read policies, private account policies, map bounds and recommendation functions. Run once in a fresh project. |
| 2     | [`202612100002_recommendation_budget.sql`](../supabase/migrations/202612100002_recommendation_budget.sql) | Budget ranking correction: no budget points when the person has selected no budget.                                                               |
| 3     | [`202612100003_venue_imports.sql`](../supabase/migrations/202612100003_venue_imports.sql)                 | Read-only import table that can preserve unknown coordinates and all original report wording.                                                     |
| 4     | [`venues-import.sql`](../supabase/venues-import.sql)                                                      | All **134 source records**, including **51 university libraries**. Updates the same deterministic IDs if rerun, rather than making duplicates.    |

**5. Optional account sync:** after the files above, run [`202612100004_optional_preference_sync.sql`](../supabase/migrations/202612100004_optional_preference_sync.sql). It adds `profiles.client_preferences`; the original owner-only RLS policy still protects it. This step does not change your imported venue data. It is safe to rerun.

The fictional seed dataset has been removed. Do not restore old demo seed files.

If a query errors, stop and copy its error text. Do not continue with later files, drop tables, disable RLS or paste a different schema to work around an unexplained error. No passwords or API keys are needed to discuss the error.

## 3. Check the imported data

In **Table Editor**, you should see `areas`, `universities`, `campuses`, `locations`, `opening_intervals`, `profiles`, `favourites`, `busyness_observations`, `study_notes` and `venue_imports`.

Run this **yourself** in a new SQL query:

```sql
select
  count(*) as total_records,
  count(*) filter (where raw_record ? 'university') as university_libraries,
  count(*) filter (where latitude is not null) as approximate_postcode_positions,
  count(*) filter (where latitude is null) as positions_to_confirm
from public.venue_imports;
```

For an otherwise empty import table, expect:

| total_records | university_libraries | approximate_postcode_positions | positions_to_confirm |
| ------------: | -------------------: | -----------------------------: | -------------------: |
|           134 |                   51 |                            113 |                   21 |

If you already have other import records, the totals can be higher. The SQL import does not delete unrelated rows.

`locations` may still be empty. This is intentional: `venue_imports` contains supplied reports, some dated or incomplete. Importing them is not independent verification. We have not silently promoted all of their policies into the authoritative catalog or fabricated coordinates to satisfy `locations`' non-null constraint.

Library admission wording is preserved inside `raw_record`, including institution, public access, other-university access, advance application and membership requirements. A row labelled “official” in the source workbook is still an imported claim; this build has not independently checked that page or its current admission policy.

## 4. Enable optional login without changing the demo

Keep this setting, or leave it absent (demo is the default):

```dotenv
NEXT_PUBLIC_NOOK_MODE=demo
```

**Do not change it to connected mode for preference sync.** That is a separate, older catalog/account implementation. The current demo continues to use the bundled venues, local ranking and local bookmarks.

For anonymous use you do not need any keys. To enable optional sign-in after running migration 004, copy the project URL and **publishable key** from your Supabase **Connect** dialog / **Settings → API Keys** into your local `.env.local` or Vercel project's Environment Variables:

```dotenv
NEXT_PUBLIC_NOOK_MODE=demo
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

Never use secret or service-role keys in public variables. [Supabase API key documentation](https://supabase.com/docs/guides/getting-started/api-keys)

In Supabase **Authentication**, enable Email/password. Under **URL Configuration**, set the Site URL to your deployed HTTPS URL and allow your deployed origin and `http://localhost:3000` as redirect URLs. Signup and recovery links return to the origin where the visitor started. Use a configured email provider before relying on public signup/recovery at scale. [Redirect URL documentation](https://supabase.com/docs/guides/auth/redirect-urls)

Restart locally or redeploy Vercel after changing these public variables; Next.js includes them in the browser build. [Next.js environment variable documentation](https://nextjs.org/docs/app/guides/environment-variables#bundling-environment-variables-for-the-browser)

## 5. What account sync does

- **Before login:** preferences are already stored in the browser and recommendations work normally. No account is required. Opening optional sign-in is not a successful login or a profile save.
- **New account:** after authentication, completed browser preferences are uploaded to that user's own profile.
- **Existing account:** the account's saved preferences win. They are copied into this browser, so a login on another device restores the same choices.
- **Later edits:** browser storage updates immediately; a background save then updates the signed-in account. Network or database errors do not prevent using the local choices.
- **Sync retry:** pending local edits are retried rather than replaced by the previous server value. The account menu shows sync state/errors.
- **Logout:** preferences remain saved in this browser. No browsing or recommendation capability is removed. Bookmarks remain local in this version; optional login currently synchronises preferences only.

A browser client is created only when the visitor starts sign-in, returns via an email auth callback, or restores an account they previously signed into. Anonymous visitors do not fetch profiles or write preferences to Supabase. All profile writes obtain the current authenticated user and require its ID to match the expected session; existing `auth.uid() = user_id` RLS remains the database enforcement boundary.

## 6. Check it yourself after setup

1. Open a private window, finish preferences without signing in, then refresh. Confirm the same choices remain and recommendations work.
2. Sign up/sign in. Complete email confirmation if required. In Table Editor, confirm your own `profiles` row has the versioned `client_preferences` payload.
3. Use a second browser/device, choose different local preferences, then sign into the same account. The account's saved choices should replace those local choices and remain after refresh.
4. Edit preferences while signed in. Confirm the browser changes immediately, then the profile updates. Sign out and confirm those browser preferences are still present.
5. Use a second account to check isolation. Each must see/change only its own profile through its authenticated session. SQL Editor runs with administrative access and is not a valid test of RLS user isolation.

The assistant has **not** run any SQL, signed into your project or tested actual email delivery/RLS. Local automated sync tests use browser-intercepted localhost fixtures; they verify application behavior without contacting any Supabase project.

## Coordinate provenance

The 113 available positions are **postcode centroids**, not exact entrances. They were retrieved from the public [Postcodes.io API](https://postcodes.io/docs/overview/); missing/invalid postcodes remain null. The source cache and original files are retained under `data/`.

Contains Ordnance Survey data © Crown copyright and database right 2025. Contains Royal Mail data © Royal Mail copyright and database right 2025. Contains National Statistics data © Crown copyright and database right 2025. [Licence details](https://postcodes.io/docs/licences/)

## Visitor busyness reports

Migration `202612100005_visitor_busyness.sql` is already installed in `team supa → supahackathon` (project `ggiqtygcxerqbwzjmmqk`). Do not paste it a second time. For a fresh copy, apply it after migrations 001–004 and `venues-import.sql`. The app uses the same public URL/publishable key as optional sign-in and keeps `NEXT_PUBLIC_NOOK_MODE=demo` for browser-first preferences.

Visitors read summaries without signing in. To submit they sign in with a confirmed email and confirm they are at the venue. Reports expire after 30 minutes. No visitor coordinates are sent. SQL permission, rate-limit and expiry checks are in `supabase/checks/visitor-busyness.sql`; they roll back their fixtures. No fake reports were left behind.

Only the authorized project host is accepted by the application clients; localhost fixtures are allowed outside production. No provider CLI or account list is needed.

## Updated master list (current)

Migration `202612100006_venue_catalog.sql` and `venues-master-v2.sql` have now been applied in the verified team supa / supahackathon project. Do not paste migration 006 again. There are 202 rows, including 51 university libraries, with all original 134 IDs preserved. `venues-master-v2.sql` can be rerun safely to update its fixed IDs; it does not modify accounts or visitor reports.

The original 134-row count/paste order above documents the first transfer. For a fresh project, follow the schema migrations, then use migration 006 and the master upsert for the current catalogue. Keep browser-first mode and the existing public environment variables. The app bundle must be pushed/redeployed to expose the new catalogue.

Crowd estimates are generated in the browser, labelled Estimated and not stored as observed busyness. No paid API is used.
