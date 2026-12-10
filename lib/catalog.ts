import { supabase } from "./supabase";
import { Bounds, Preferences, Venue } from "./types";
export const CATEGORY_TO_DB: Record<string, string[]> = {
  Café: ["cafe"],
  Library: ["public_library", "university_library"],
  Coworking: ["coworking"],
  "Hotel lounge": ["hotel_lounge"],
  Other: ["other"],
};
const dbCategory: Record<string, string> = {
  cafe: "Café",
  public_library: "Library",
  university_library: "Library",
  coworking: "Coworking",
  hotel_lounge: "Hotel lounge",
  other: "Other",
};
const dbAccess: Record<string, Venue["access"]> = {
  public: "public",
  members_only: "membership",
  student_only: "university",
  booking_required: "booking",
  unknown: "unknown",
};
export interface AreaRow {
  id: number;
  name: string;
}
// Keep the supplied database contract isolated from the presentation model.
export async function fetchCatalog(
  bounds: Bounds,
): Promise<{ venues: Venue[]; areas: AreaRow[]; count: number }> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const [locations, areas, hours, crowd, count] = await Promise.all([
    supabase.rpc("locations_in_bounds", bounds),
    supabase.from("areas").select("id,name"),
    supabase.from("opening_intervals").select("*"),
    supabase.from("current_busyness").select("*"),
    supabase
      .from("locations")
      .select("id", { count: "exact", head: true })
      .eq("is_demo", false),
  ]);
  for (const result of [locations, areas, hours, crowd, count])
    if (result.error) throw new Error(result.error.message);
  const areaRows = areas.data as AreaRow[];
  // Supabase RPC result is untyped until generated database types are supplied.
  const venues = (locations.data ?? []).map(
    (row: Record<string, unknown>, i: number): Venue => {
      const b = crowd.data?.find((item) => item.location_id === row.id);
      const intervals = hours.data
        ?.filter((item) => item.location_id === row.id)
        .map((item) => ({
          day: item.weekday === 7 ? 0 : item.weekday,
          opens: `${Math.floor(item.start_minute / 60)}:${String(item.start_minute % 60).padStart(2, "0")}`,
          closes: `${Math.floor(item.end_minute / 60)}:${String(item.end_minute % 60).padStart(2, "0")}`,
        }));
      return {
        id: String(row.id),
        name: String(row.name),
        area:
          areaRows.find((a) => a.id === row.area_id)?.name ?? "Area unknown",
        category: dbCategory[String(row.category)] ?? "Other",
        latitude: Number(row.latitude),
        longitude: Number(row.longitude),
        address: String(row.address),
        price: row.price_level as number | null,
        free_entry: row.free_entry as boolean | null,
        noise: row.noise_level as Venue["noise"],
        loud_music: row.loud_music as boolean | null,
        laptops_allowed: row.laptops_allowed as boolean | null,
        free_wifi: row.free_wifi as boolean | null,
        stay_minutes: row.max_stay_minutes as number | null,
        no_stated_limit: row.stay_policy === "unlimited",
        access: dbAccess[String(row.access_type)] ?? "unknown",
        university_id:
          row.university_id == null ? null : String(row.university_id),
        study_notes: String(
          row.study_notes ?? "No independently sourced study notes yet.",
        ),
        source_url: row.source_url as string | null,
        verified_at: row.verified_at as string | null,
        opening_intervals: intervals?.length ? intervals : null,
        google_place_id: row.google_place_id as string | null,
        is_demo: Boolean(row.is_demo),
        image_variant: i % 6,
        busyness_score: b?.score ?? null,
        busyness_source: b?.source ?? null,
        busyness_observed_at: b?.observed_at ?? null,
        busyness_expires_at: b?.expires_at ?? null,
      };
    },
  );
  return { venues, areas: areaRows, count: count.count ?? 0 };
}
export function profileToDb(
  p: Preferences,
  areaRows: AreaRow[],
  userId: string,
) {
  return {
    user_id: userId,
    role: p.role,
    university_id: p.university_id ? Number(p.university_id) : null,
    campus_id: p.campus_id ? Number(p.campus_id) : null,
    preferred_area_ids: areaRows
      .filter((a) => p.areas.includes(a.name))
      .map((a) => a.id),
    preferred_noise: p.noise ?? "any",
    max_price: p.budget,
    preferred_categories: p.categories.flatMap((c) => CATEGORY_TO_DB[c] ?? []),
    prefer_uncrowded: p.prefer_uncrowded,
    onboarding_complete: p.onboarding_complete,
    updated_at: new Date().toISOString(),
  };
}
export function profileFromDb(
  row: Record<string, unknown>,
  areaRows: AreaRow[],
): Preferences {
  return {
    role: String(row.role ?? "other"),
    university_id: row.university_id == null ? null : String(row.university_id),
    campus_id: row.campus_id == null ? null : String(row.campus_id),
    areas: areaRows
      .filter((a) =>
        ((row.preferred_area_ids as number[]) ?? []).includes(a.id),
      )
      .map((a) => a.name),
    noise:
      row.preferred_noise === "any"
        ? null
        : (row.preferred_noise as Preferences["noise"]),
    budget: row.max_price as number | null,
    categories: Object.keys(CATEGORY_TO_DB).filter((c) =>
      CATEGORY_TO_DB[c].some((cat) =>
        ((row.preferred_categories as string[]) ?? []).includes(cat),
      ),
    ),
    prefer_uncrowded: Boolean(row.prefer_uncrowded),
    onboarding_complete: Boolean(row.onboarding_complete),
  };
}
