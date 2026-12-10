import test from "node:test";
import assert from "node:assert/strict";
import { DEMO_VENUES, simulatedScore } from "./fixtures/venues";
import {
  crowdColor,
  currentCrowd,
  directionsUrl,
  distanceKm,
  eligible,
  matchReasons,
  matches,
  openingStatus,
  parseQuery,
  stayLabel,
} from "../lib/discovery";
import { DEFAULT_PREFERENCES, EMPTY_FILTERS, Venue } from "../lib/types";
import { profileFromDb, profileToDb } from "../lib/catalog";
const base = DEMO_VENUES[0];
const blank: Venue = {
  ...base,
  noise: null,
  free_wifi: null,
  laptops_allowed: null,
  price: null,
  free_entry: null,
  opening_intervals: null,
  loud_music: null,
  stay_minutes: null,
  no_stated_limit: false,
};
test("natural language maps the example into strict filters", () => {
  const r = parseQuery("quiet cafés with free Wi-Fi near UCL under ££");
  assert.equal(r.unknown, "");
  assert.equal(r.filters.category, "Café");
  assert.equal(r.filters.noise, "quiet");
  assert.equal(r.filters.wifi, true);
  assert.equal(r.filters.area, "Bloomsbury");
  assert.equal(r.filters.price, "2");
  assert.equal(
    DEMO_VENUES.filter((v) => matches(v, r.filters, r.unknown)).length,
    2,
  );
});
test("accented singular café, libraries and city aliases parse", () => {
  assert.equal(parseQuery("quiet café").filters.category, "Café");
  assert.equal(parseQuery("libraries in city").filters.area, "City of London");
  assert.equal(parseQuery("café in King's Cross").filters.area, "King’s Cross");
  assert.equal(parseQuery("hotel lounge in City of London").unknown, "");
});
test("unrecognised terms survive and search the catalog", () => {
  assert.equal(
    parseQuery("quiet laptop-friendly café with sockets").unknown,
    "sockets",
  );
  assert.equal(matches(base, EMPTY_FILTERS, "unicorn"), false);
  assert.equal(matches(base, EMPTY_FILTERS, "paper"), true);
});
test("unknown attributes never become positive filter matches", () => {
  for (const patch of [
    { wifi: true },
    { laptops: true },
    { noise: "quiet" },
    { price: "2" },
    { price: "free" },
    { music: "no" },
    { stay: "120" },
    { stay: "unlimited" },
    { open: true },
    { crowd: "low" },
    { crowd: "known" },
  ])
    assert.equal(
      matches(blank, { ...EMPTY_FILTERS, ...patch }),
      false,
      JSON.stringify(patch),
    );
  assert.equal(matches(blank, EMPTY_FILTERS), true);
});
test("noise and loud music are distinct attributes", () => {
  const v = { ...base, noise: "quiet" as const, loud_music: true };
  assert.equal(matches(v, { ...EMPTY_FILTERS, noise: "quiet" }), true);
  assert.equal(matches(v, { ...EMPTY_FILTERS, music: "no" }), false);
});
test("unknown, unlimited, and limited stays are explicit", () => {
  assert.equal(stayLabel(blank), "Stay limit unknown");
  assert.equal(
    stayLabel({ ...blank, no_stated_limit: true }),
    "No stated limit",
  );
  assert.equal(stayLabel({ ...blank, stay_minutes: 120 }), "2 hour stay");
  assert.equal(stayLabel({ ...blank, stay_minutes: 90 }), "90 minute stay");
});
test("opening intervals use London DST and inclusive start/exclusive end", () => {
  const venue = {
    ...base,
    opening_intervals: [{ day: 1, opens: "09:00", closes: "10:00" }],
  };
  assert.equal(openingStatus(venue, new Date("2026-06-01T08:00:00Z")), "open");
  assert.equal(
    openingStatus(venue, new Date("2026-06-01T09:00:00Z")),
    "closed",
  );
  assert.equal(
    openingStatus(venue, new Date("2026-12-07T08:00:00Z")),
    "closed",
  );
  assert.equal(openingStatus(venue, new Date("2026-12-07T09:00:00Z")), "open");
  assert.equal(openingStatus(blank), "unknown");
});
test("Sunday 24:00 boundary is supported; missing day is closed only with a schedule", () => {
  const venue = {
    ...base,
    opening_intervals: [{ day: 0, opens: "22:00", closes: "24:00" }],
  };
  assert.equal(openingStatus(venue, new Date("2026-12-06T23:59:00Z")), "open");
  assert.equal(
    openingStatus(venue, new Date("2026-12-07T00:00:00Z")),
    "closed",
  );
  assert.equal(
    openingStatus(blank, new Date("2026-12-06T23:59:00Z")),
    "unknown",
  );
});
test("expired, future, malformed and missing crowd observations are unknown", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const v = {
    ...base,
    busyness_score: 20,
    busyness_observed_at: "2026-12-10T11:55:00Z",
    busyness_expires_at: "2026-12-10T12:05:00Z",
  };
  assert.equal(currentCrowd(v, now), 20);
  assert.equal(
    currentCrowd({ ...v, busyness_expires_at: now.toISOString() }, now),
    null,
  );
  assert.equal(
    currentCrowd({ ...v, busyness_observed_at: "2026-12-10T12:01:00Z" }, now),
    null,
  );
  assert.equal(
    currentCrowd({ ...v, busyness_expires_at: "invalid" }, now),
    null,
  );
  assert.equal(currentCrowd({ ...v, busyness_score: 101 }, now), null);
  assert.equal(currentCrowd(base, now), null);
});
test("crowd thresholds and simulation are deterministic", () => {
  assert.equal(crowdColor(null), "#A9A6A0");
  assert.equal(crowdColor(0), "#57966C");
  assert.equal(crowdColor(33), "#57966C");
  assert.equal(crowdColor(34), "#D6A04A");
  assert.equal(crowdColor(66), "#D6A04A");
  assert.equal(crowdColor(67), "#C7564C");
  assert.equal(simulatedScore(base.id), simulatedScore(base.id));
  assert.notEqual(simulatedScore(base.id), simulatedScore(base.id, 1));
});
test("university-only spaces require a matching student institution", () => {
  const v = { ...base, access: "university" as const, university_id: "42" };
  assert.equal(eligible(v, DEFAULT_PREFERENCES), false);
  assert.equal(
    eligible(v, {
      ...DEFAULT_PREFERENCES,
      role: "student",
      university_id: "43",
    }),
    false,
  );
  assert.equal(
    eligible(v, {
      ...DEFAULT_PREFERENCES,
      role: "student",
      university_id: "42",
    }),
    true,
  );
  assert.equal(
    eligible(
      { ...v, university_id: null },
      { ...DEFAULT_PREFERENCES, role: "student" },
    ),
    false,
  );
});
test("profile round trip follows supplied bigint and category contract", () => {
  const areas = [
    { id: 1, name: "Bloomsbury" },
    { id: 2, name: "Soho" },
  ];
  const p = {
    ...DEFAULT_PREFERENCES,
    role: "student",
    areas: ["Bloomsbury"],
    university_id: "8",
    campus_id: "9",
    noise: "quiet" as const,
    budget: 2,
    categories: ["Library", "Café"],
    onboarding_complete: true,
  };
  const row = profileToDb(p, areas, "session-user");
  assert.equal(row.user_id, "session-user");
  assert.deepEqual(row.preferred_area_ids, [1]);
  assert.deepEqual(row.preferred_categories, [
    "public_library",
    "university_library",
    "cafe",
  ]);
  assert.deepEqual(profileFromDb(row, areas), {
    ...p,
    categories: ["Café", "Library"],
  });
});
test("missing dimensions earn no explanations and demo crowds earn no verified match", () => {
  assert.deepEqual(matchReasons(base, DEFAULT_PREFERENCES), []);
  const v = {
    ...base,
    busyness_score: 5,
    busyness_source: "demo",
    busyness_observed_at: new Date(Date.now() - 60000).toISOString(),
    busyness_expires_at: new Date(Date.now() + 60000).toISOString(),
  };
  assert.deepEqual(
    matchReasons(v, { ...DEFAULT_PREFERENCES, prefer_uncrowded: true }),
    [],
  );
});
test("directions encode optional place IDs; distance is straight-line", () => {
  const url = new URL(directionsUrl({ ...base, google_place_id: "a&b" }));
  assert.equal(url.searchParams.get("destination_place_id"), "a&b");
  assert.equal(
    url.searchParams.get("destination"),
    `${base.latitude},${base.longitude}`,
  );
  assert.equal(distanceKm(51.5, -0.1, 51.5, -0.1), 0);
  assert.ok(distanceKm(51.5, -0.1, 51.51, -0.1) > 1);
});
