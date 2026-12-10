import type { SupabaseClient } from "@supabase/supabase-js";
import type { Venue } from "./types";
import { currentCrowd } from "./discovery";
export interface VisitorBusyness {
  venue_id: string;
  score: number;
  report_count: number;
  observed_at: string;
  expires_at: string;
}
export function validVisitorSummary(value: unknown): value is VisitorBusyness {
  if (!value || typeof value !== "object") return false;
  const v = value as VisitorBusyness;
  const observed = Date.parse(v.observed_at),
    expires = Date.parse(v.expires_at);
  return (
    typeof v.venue_id === "string" &&
    Number.isInteger(v.score) &&
    v.score >= 0 &&
    v.score <= 100 &&
    Number.isInteger(v.report_count) &&
    v.report_count > 0 &&
    Number.isFinite(observed) &&
    Number.isFinite(expires) &&
    expires > observed &&
    expires - observed <= 30 * 60_000
  );
}
export function withVisitorReports(
  venue: Venue,
  summaries: VisitorBusyness[],
): Venue {
  if (venue.is_demo) return venue;
  const report = summaries.find((r) => r.venue_id === venue.id);
  if (
    !report ||
    Date.parse(report.expires_at) <= Date.now() ||
    Date.parse(report.observed_at) > Date.now()
  )
    return venue;
  // An existing current official observation takes precedence over visitor reports.
  if (
    venue.busyness_source &&
    !["visitor_report", "demo", "illustrative_estimate"].includes(
      venue.busyness_source,
    ) &&
    currentCrowd(venue) !== null
  )
    return venue;
  return {
    ...venue,
    busyness_score: report.score,
    busyness_source: "visitor_report",
    busyness_report_count: report.report_count,
    busyness_observed_at: report.observed_at,
    busyness_expires_at: report.expires_at,
  };
}
export async function loadVisitorBusyness(client: SupabaseClient) {
  const { data, error } = await client.rpc("current_visitor_busyness");
  if (error) throw new Error("Visitor reports could not be refreshed.");
  return (Array.isArray(data) ? data : []).filter(validVisitorSummary);
}
export async function submitVisitorReport(
  client: SupabaseClient,
  venueId: string,
  score: number,
  present: boolean,
) {
  if (!present || ![20, 50, 85].includes(score))
    throw new Error("Confirm you are here and choose a crowd level.");
  const { error } = await client.rpc("submit_visitor_report", {
    p_venue_id: venueId,
    p_score: score,
    p_present: present,
  });
  if (error) throw new Error(error.message);
}
