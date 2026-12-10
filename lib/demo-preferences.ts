import { DEFAULT_PREFERENCES, Preferences, Venue, CATEGORIES } from "./types";
import universities from "../data/universities.json";
import { currentCrowd, eligible, hasCategory } from "./discovery";
export const PREFERENCES_KEY = "nook.preferences.v1";
export const SAVED_KEY = "nook.saved.v1";
export function readPreferences(raw: string | null): Preferences {
  try {
    const data = JSON.parse(raw ?? "null");
    const p = data?.version === 1 ? data.preferences : null;
    if (
      !p ||
      !["student", "professional", "other"].includes(p.role) ||
      !Array.isArray(p.areas) ||
      !p.areas.every((x: unknown) => typeof x === "string") ||
      !Array.isArray(p.categories) ||
      !p.categories.every(
        (x: unknown) => typeof x === "string" && CATEGORIES.includes(x),
      ) ||
      ![null, "quiet", "moderate", "lively"].includes(p.noise) ||
      ![null, 1, 2, 3].includes(p.budget) ||
      typeof p.prefer_uncrowded !== "boolean" ||
      p.onboarding_complete !== true
    )
      return { ...DEFAULT_PREFERENCES };
    return {
      ...DEFAULT_PREFERENCES,
      role: p.role,
      university_id:
        p.role === "student" &&
        universities.some((u) => u.id === p.university_id)
          ? p.university_id
          : null,
      areas: p.areas,
      noise: p.noise,
      budget: p.budget,
      categories: p.categories,
      prefer_uncrowded: p.prefer_uncrowded,
      onboarding_complete: true,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}
export function preferenceScore(v: Venue, p: Preferences): number {
  let score = 0;
  if (p.areas.length && p.areas.includes(v.area)) score += 35;
  if (p.noise && v.noise === p.noise) score += 25;
  if (
    p.budget !== null &&
    (v.free_entry === true || (v.price !== null && v.price <= p.budget))
  )
    score += 20;
  if (
    p.categories.length &&
    p.categories.some((category) => hasCategory(v, category))
  )
    score += 15;
  const crowd = currentCrowd(v);
  if (
    p.prefer_uncrowded &&
    crowd !== null &&
    crowd <= 33 &&
    !["demo", "illustrative_estimate"].includes(v.busyness_source || "")
  )
    score += 5;
  return score;
}
export function rankDemoVenues(
  venues: Venue[],
  preferences: Preferences,
): Venue[] {
  return venues
    .filter((v) => eligible(v, preferences))
    .sort(
      (a, b) =>
        preferenceScore(b, preferences) - preferenceScore(a, preferences) ||
        a.name.localeCompare(b.name, "en-GB"),
    );
}
