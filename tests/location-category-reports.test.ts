import test from "node:test";
import assert from "node:assert/strict";
import { IMPORTED_VENUES } from "../lib/imported-venues";
import { EMPTY_FILTERS } from "../lib/types";
import {
  matches,
  nearestVenues,
  venueDistance,
  hasCategory,
} from "../lib/discovery";
import {
  validVisitorSummary,
  withVisitorReports,
} from "../lib/visitor-busyness";
import { venueFact } from "../lib/venue-facts";
import { allowedSupabaseUrl } from "../lib/supabase-target";
import { DEMO_VENUES } from "./fixtures/venues";
test("café filter includes every source café, including all mixed work cafés", () => {
  const expected = IMPORTED_VENUES.filter(
    (v) =>
      v.category === "Café" ||
      /caf[eé]/i.test(`${v.reported?.category ?? ""} ${v.name}`),
  );
  const actual = IMPORTED_VENUES.filter((v) =>
    matches(v, { ...EMPTY_FILTERS, category: "Café" }),
  );
  assert.equal(expected.length, 93);
  assert.deepEqual(
    new Set(actual.map((v) => v.id)),
    new Set(expected.map((v) => v.id)),
  );
  for (const name of [
    "Santander Work Cafe Triton Square",
    "Santander Work Cafe Cheapside",
    "Santander Work Cafe Kensington",
    "artFix Greenwich",
  ]) {
    const v = IMPORTED_VENUES.find((v) => v.name === name)!;
    assert.equal(hasCategory(v, "Café"), true);
    assert.equal(hasCategory(v, "Coworking"), true);
  }
});
test("nearest sort uses location and leaves unmapped venues at the end without inventing distances", () => {
  const origin = { latitude: 51.52, longitude: -0.13, accuracy: 20 };
  const ranked = nearestVenues(IMPORTED_VENUES, origin);
  const ds = ranked.map((v) => venueDistance(v, origin));
  assert.ok(ds.every((d, i) => !i || d >= ds[i - 1]));
  assert.equal(ds.at(-1), Infinity);
  assert.equal(IMPORTED_VENUES.length, 202);
});
test("visitor summaries validate timestamps/counts and never contaminate fictional venues", () => {
  const now = Date.now();
  const r = {
    venue_id: IMPORTED_VENUES[0].id,
    score: 20,
    report_count: 1,
    observed_at: new Date(now).toISOString(),
    expires_at: new Date(now + 1800000).toISOString(),
  };
  assert.equal(validVisitorSummary(r), true);
  assert.equal(validVisitorSummary({ ...r, report_count: 0 }), false);
  assert.equal(validVisitorSummary({ ...r, score: NaN }), false);
  assert.equal(validVisitorSummary({ ...r, expires_at: "broken" }), false);
  assert.equal(
    withVisitorReports(IMPORTED_VENUES[0], [r]).busyness_source,
    "visitor_report",
  );
  assert.equal(
    withVisitorReports({ ...DEMO_VENUES[0], id: r.venue_id }, [r])
      .busyness_source,
    DEMO_VENUES[0].busyness_source,
  );
});

test("Supabase clients are restricted to the authorized Nook project", () => {
  assert.equal(
    allowedSupabaseUrl("https://ggiqtygcxerqbwzjmmqk.supabase.co"),
    "https://ggiqtygcxerqbwzjmmqk.supabase.co",
  );
  assert.equal(
    allowedSupabaseUrl("https://another-project.supabase.co"),
    undefined,
  );
  assert.equal(
    allowedSupabaseUrl("https://ggiqtygcxerqbwzjmmqk.supabase.co.evil.invalid"),
    undefined,
  );
  assert.equal(
    allowedSupabaseUrl("http://ggiqtygcxerqbwzjmmqk.supabase.co"),
    undefined,
  );
});

test("official venue fields override older reports without marking all attributes verified", () => {
  const host = IMPORTED_VENUES.find((v) => v.name === "Host Cafe")!;
  assert.equal(host.free_wifi, true);
  assert.match(venueFact(host, "time_limit")!, /90 minutes/);
  assert.equal(host.verified_at, null);
  const qima = IMPORTED_VENUES.find((v) => v.name === "Qima Cafe")!;
  assert.match(qima.address, /W1T 5LT/);
  assert.equal(venueFact(qima, "noise"), qima.reported?.noise);
  assert.equal(qima.laptops_allowed, null);
});
