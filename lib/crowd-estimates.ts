import type { Venue } from "./types";
import { currentCrowd } from "./discovery";
export const ESTIMATE_SOURCE = "illustrative_estimate";
export function withCrowdEstimate(v: Venue, now = new Date()): Venue {
  if (currentCrowd(v, now) !== null && v.busyness_source !== "demo") return v;
  // Generated visual estimates are deliberately separate from observations and never persisted.
  const slot = Math.floor(now.getTime() / (15 * 60_000));
  let seed = 2166136261;
  for (const c of `${v.id}:${slot}`)
    seed = Math.imul(seed ^ c.charCodeAt(0), 16777619) >>> 0;
  return {
    ...v,
    busyness_score: 10 + (seed % 81),
    busyness_source: ESTIMATE_SOURCE,
    busyness_report_count: undefined,
    busyness_observed_at: new Date(slot * 15 * 60_000).toISOString(),
    busyness_expires_at: new Date((slot + 1) * 15 * 60_000).toISOString(),
  };
}
export function isCrowdEstimate(v: Venue) {
  return v.busyness_source === ESTIMATE_SOURCE;
}
