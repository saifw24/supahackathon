import rows from "../data/venues.json";
import enrichment from "../data/venue-enrichment.json";
import coordinates from "../data/enriched-coordinates.json";
import type { Venue } from "./types";
type Enrichment = {
  url: string;
  checked_at: string;
  details: Record<string, string>;
  fields: Partial<Venue>;
};
const additions = enrichment as Record<string, Enrichment>;
const positions = coordinates as Record<
  string,
  { latitude: number; longitude: number }
>;
export const IMPORTED_VENUES: Venue[] = (rows as Venue[]).map((v) => {
  const extra = additions[v.name];
  if (!extra) return v;
  const postcode = extra.fields.address?.match(
    /[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}/,
  )?.[0];
  const position = postcode ? positions[postcode] : undefined;
  return {
    ...v,
    ...extra.fields,
    ...(extra.fields.opening_intervals
      ? { opening_days_known: undefined }
      : {}),
    ...position,
    ...(position ? { coordinate_precision: "postcode" as const } : {}),
    official_details: extra.details,
    official_source: extra.url,
    official_checked_at: extra.checked_at,
  };
});
