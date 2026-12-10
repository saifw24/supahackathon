import test from "node:test";
import assert from "node:assert/strict";
import { withCrowdEstimate, isCrowdEstimate } from "../lib/crowd-estimates";
import { currentCrowd, matchReasons, openingStatus } from "../lib/discovery";
import { IMPORTED_VENUES } from "../lib/imported-venues";
import { DEFAULT_PREFERENCES } from "../lib/types";
import { preferenceScore } from "../lib/demo-preferences";
import { withVisitorReports } from "../lib/visitor-busyness";
const now = new Date("2026-12-10T12:01:00Z");
test("every venue has a deterministic, expiring estimate without changing the catalog", () => {
  const results = IMPORTED_VENUES.map((v) => withCrowdEstimate(v, now));
  assert.equal(results.length, 202);
  assert.ok(
    results.every((v) => isCrowdEstimate(v) && currentCrowd(v, now) !== null),
  );
  assert.deepEqual(
    results,
    IMPORTED_VENUES.map((v) =>
      withCrowdEstimate(v, new Date("2026-12-10T12:14:59Z")),
    ),
  );
  assert.ok(new Set(results.map((v) => v.busyness_score)).size > 30);
  assert.equal(
    currentCrowd(results[0], new Date("2026-12-10T12:15:00Z")),
    null,
  );
  assert.notEqual(
    withCrowdEstimate(IMPORTED_VENUES[0], new Date("2026-12-10T12:15:00Z"))
      .busyness_observed_at,
    results[0].busyness_observed_at,
  );
  assert.ok(IMPORTED_VENUES.every((v) => v.busyness_score === undefined));
});
test("current visitor reports take priority and expired reports revert to estimates", () => {
  const time = Date.now();
  const v = withCrowdEstimate(IMPORTED_VENUES[0]);
  const r = {
    venue_id: v.id,
    score: 85,
    report_count: 2,
    observed_at: new Date(time - 60_000).toISOString(),
    expires_at: new Date(time + 60_000).toISOString(),
  };
  const real = withCrowdEstimate(withVisitorReports(v, [r]));
  assert.equal(real.busyness_source, "visitor_report");
  assert.equal(real.busyness_score, 85);
  const stale = withCrowdEstimate(
    withVisitorReports(IMPORTED_VENUES[0], [
      { ...r, expires_at: new Date(time - 1000).toISOString() },
    ]),
  );
  assert.equal(isCrowdEstimate(stale), true);
});
test("illustrative crowd levels do not earn factual recommendation points", () => {
  const v = { ...withCrowdEstimate(IMPORTED_VENUES[0]), busyness_score: 10 };
  const prefs = { ...DEFAULT_PREFERENCES, prefer_uncrowded: true };
  assert.deepEqual(matchReasons(v, prefs), []);
  assert.equal(preferenceScore(v, prefs), 0);
});
test("reported schedules distinguish unrecorded days from explicitly closed days", () => {
  const v = IMPORTED_VENUES.find(
    (v) => v.name === "Westminster Reference Library",
  )!;
  assert.equal(openingStatus(v, new Date("2026-12-07T12:00:00Z")), "open");
  assert.equal(openingStatus(v, new Date("2026-12-06T12:00:00Z")), "closed");
  const partial = {
    ...v,
    opening_days_known: [1],
    opening_intervals: [{ day: 1, opens: "09:00", closes: "17:00" }],
  };
  assert.equal(
    openingStatus(partial, new Date("2026-12-06T12:00:00Z")),
    "unknown",
  );
});
