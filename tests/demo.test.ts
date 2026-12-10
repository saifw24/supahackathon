import test from "node:test";
import assert from "node:assert/strict";
import {
  readPreferences,
  preferenceScore,
  rankDemoVenues,
} from "../lib/demo-preferences";
import { IMPORTED_VENUES } from "../lib/imported-venues";
import universities from "../data/universities.json";
import { DEFAULT_PREFERENCES, EMPTY_FILTERS } from "../lib/types";
import {
  directionsUrl,
  hasCoordinates,
  matches,
  parseQuery,
} from "../lib/discovery";
import { DEMO_MODE } from "../lib/config";
import { supabase } from "../lib/supabase";
test("demo defaults to no Supabase client", () => {
  assert.equal(DEMO_MODE, true);
  assert.equal(supabase, null);
});
test("bad browser preferences safely restart onboarding", () => {
  for (const value of [
    null,
    "broken",
    "{}",
    JSON.stringify({ version: 99 }),
    JSON.stringify({
      version: 1,
      preferences: {
        ...DEFAULT_PREFERENCES,
        onboarding_complete: true,
        budget: 0,
      },
    }),
  ])
    assert.equal(readPreferences(value).onboarding_complete, false);
});
test("valid preferences preserve university, selections and completion", () => {
  const p = {
    ...DEFAULT_PREFERENCES,
    role: "student",
    university_id: universities.find((u) => u.name === "UCL")!.id,
    areas: ["Bloomsbury"],
    noise: "quiet" as const,
    categories: ["Library"],
    budget: 2,
    onboarding_complete: true,
  };
  assert.deepEqual(
    readPreferences(JSON.stringify({ version: 1, preferences: p })),
    p,
  );
});
test("imports include both source tabs without duplicate venues", () => {
  assert.equal(IMPORTED_VENUES.length, 202);
  assert.equal(
    IMPORTED_VENUES.filter((v) => v.reported?.university).length,
    51,
  );
  assert.equal(new Set(IMPORTED_VENUES.map((v) => v.id)).size, 202);
  assert.equal(IMPORTED_VENUES.filter(hasCoordinates).length, 156);
  assert.equal(IMPORTED_VENUES.filter((v) => !hasCoordinates(v)).length, 46);
  assert.ok(IMPORTED_VENUES.every((v) => !v.is_demo && v.verified_at === null));
});
test("missing positions stay unknown; postcode directions target the venue address", () => {
  const missing = IMPORTED_VENUES.find(
    (v) => v.name === "WeWork 8 Devonshire Square",
  )!;
  assert.equal(missing.latitude, null);
  assert.equal(missing.longitude, null);
  assert.equal(hasCoordinates(missing), false);
  const v = IMPORTED_VENUES[0];
  assert.equal(v.coordinate_precision, "postcode");
  assert.equal(
    new URL(directionsUrl(v)).searchParams.get("destination"),
    `${v.name}, ${v.address}`,
  );
});
test("conditional policies, prices and reported schedules do not become verified facts", () => {
  const v = IMPORTED_VENUES.find((v) => v.name === "Caffe Presto")!;
  assert.equal(v.stay_minutes, null);
  assert.equal(v.no_stated_limit, false);
  assert.equal(v.laptops_allowed, null);
  assert.match(v.reported!.time_limit ?? "", /suggested/);
  const library = IMPORTED_VENUES.find(
    (v) => v.name === "Westminster Reference Library",
  )!;
  assert.equal(library.free_wifi, true);
  assert.equal(library.free_entry, true);
  assert.ok(library.opening_intervals?.length);
  const unknown = IMPORTED_VENUES.find((v) => v.name === "PROJECT68")!;
  assert.equal(unknown.opening_intervals, null);
});
test("Wi-Fi availability is distinct from confirmed-free Wi-Fi", () => {
  const v = IMPORTED_VENUES[0];
  assert.equal(matches(v, { ...EMPTY_FILTERS, wifiAvailable: true }), true);
  assert.equal(matches(v, { ...EMPTY_FILTERS, wifi: true }), false);
  assert.equal(parseQuery("cafés with wifi").filters.wifiAvailable, true);
  assert.equal(parseQuery("cafés with free wifi").filters.wifi, true);
});
test("preferences change rankings without inventing missing dimensions", () => {
  const p = { ...DEFAULT_PREFERENCES, areas: ["Soho"], categories: ["Café"] };
  const r = rankDemoVenues(IMPORTED_VENUES, p);
  assert.equal(r[0].area, "Soho");
  assert.equal(r[0].category, "Café");
  assert.equal(preferenceScore(IMPORTED_VENUES[0], DEFAULT_PREFERENCES), 0);
  const a = rankDemoVenues(IMPORTED_VENUES, { ...p, areas: ["Fitzrovia"] });
  assert.equal(a[0].area, "Fitzrovia");
  assert.notEqual(a[0].id, r[0].id);
});
test("university recommendations require matching affiliation and known eligibility", () => {
  const uni = universities.find((u) => u.name === "UCL")!;
  const p = {
    ...DEFAULT_PREFERENCES,
    role: "student",
    university_id: uni.id,
    categories: ["Library"],
  };
  const r = rankDemoVenues(IMPORTED_VENUES, p);
  assert.ok(r.some((v) => v.name === "UCL Main Library"));
  assert.ok(!r.some((v) => v.name === "Maughan Library"));
  assert.ok(!r.some((v) => v.recommendation_block));
  const publicResults = rankDemoVenues(IMPORTED_VENUES, DEFAULT_PREFERENCES);
  assert.ok(!publicResults.some((v) => v.access === "university"));
  assert.ok(
    publicResults.some(
      (v) => v.name === "Senate House Library" && v.access === "membership",
    ),
  );
});
