import { venueFact } from "./venue-facts";
import { AREAS, EMPTY_FILTERS, Filters, Preferences, Venue } from "./types";
export function parseQuery(query: string): {
  filters: Filters;
  unknown: string;
  interpreted: string[];
} {
  const filters = { ...EMPTY_FILTERS };
  let rest = query.toLowerCase().replace(/wi[ -]?fi/g, "wifi");
  const interpreted: string[] = [];
  const take = (pattern: RegExp, label: string, apply: () => void) => {
    if (pattern.test(rest)) {
      apply();
      rest = rest.replace(pattern, " ");
      interpreted.push(label);
    }
  };
  take(
    /(?<!\p{L})(caf[eé]s?|coffee shops?)(?!\p{L})/gu,
    "Cafés",
    () => (filters.category = "Café"),
  );
  take(
    /\b(librar(?:y|ies)|reading rooms?)\b/g,
    "Libraries",
    () => (filters.category = "Library"),
  );
  take(
    /\b(coworking|co-working|workspaces?)\b/g,
    "Coworking",
    () => (filters.category = "Coworking"),
  );
  take(
    /\b(hotel lounges?|hotels?)\b/g,
    "Hotel lounges",
    () => (filters.category = "Hotel lounge"),
  );
  for (const area of AREAS) {
    const normalized = area.toLowerCase().replace("’", "'");
    if (rest.replace("’", "'").includes(normalized)) {
      filters.area = area;
      rest = rest.replace(
        new RegExp(area.toLowerCase().replace("’", "['’]"), "g"),
        " ",
      );
      interpreted.push(area);
    }
  }
  take(/\bcity\b/g, "City of London", () => (filters.area = "City of London"));
  take(
    /\b(ucl)\b/g,
    "Bloomsbury · near UCL",
    () => (filters.area = "Bloomsbury"),
  );
  take(/\b(quiet|silent)\b/g, "Quiet", () => (filters.noise = "quiet"));
  take(
    /\b(moderate|background buzz)\b/g,
    "Background buzz",
    () => (filters.noise = "moderate"),
  );
  take(/\b(lively|noisy)\b/g, "Lively", () => (filters.noise = "lively"));
  take(/\bfree\s+wifi\b/g, "Free Wi-Fi", () => (filters.wifi = true));
  take(/\bwifi\b/g, "Wi-Fi", () => (filters.wifiAvailable = true));
  take(
    /\b(laptops?(?:[ -]friendly)?|remote work)\b/g,
    "Laptops welcome",
    () => (filters.laptops = true),
  );
  take(
    /\bopen now\b/g,
    "Open now · regular hours",
    () => (filters.open = true),
  );
  take(
    /\b(no|without) (loud )?music\b/g,
    "No loud music",
    () => (filters.music = "no"),
  );
  take(/\bfree entry\b/g, "Free entry", () => (filters.price = "free"));
  take(/(?:under|max(?:imum)?|up to)?\s*£{1,3}/g, "Budget", () => {
    const match = rest.match(/£{1,3}/);
    filters.price = String(match?.[0].length ?? 3);
  });
  rest = rest
    .replace(
      /\b(with|and|a|an|the|near|in|around|for|venues?|places?|spots?|friendly|allowed|please|find|me)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  return { filters, unknown: rest, interpreted };
}
export function currentCrowd(v: Venue, now = new Date()): number | null {
  if (
    v.busyness_score == null ||
    !v.busyness_observed_at ||
    !v.busyness_expires_at
  )
    return null;
  const observed = Date.parse(v.busyness_observed_at),
    expires = Date.parse(v.busyness_expires_at);
  if (
    !Number.isFinite(observed) ||
    !Number.isFinite(expires) ||
    observed > now.getTime() ||
    expires <= now.getTime() ||
    !Number.isFinite(v.busyness_score) ||
    v.busyness_score < 0 ||
    v.busyness_score > 100
  )
    return null;
  return v.busyness_score;
}
export function crowdLabel(score: number | null) {
  return score === null
    ? "Crowd unknown"
    : score <= 33
      ? "Not too busy"
      : score <= 66
        ? "A little busy"
        : "Busy";
}
export function crowdColor(score: number | null) {
  return score === null
    ? "#A9A6A0"
    : score <= 33
      ? "#57966C"
      : score <= 66
        ? "#D6A04A"
        : "#C7564C";
}
export function openingStatus(
  v: Venue,
  now = new Date(),
): "open" | "closed" | "unknown" {
  if (!v.opening_intervals?.length) return "unknown";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (key: string) => parts.find((p) => p.type === key)?.value ?? "";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    part("weekday"),
  );
  if (v.opening_days_known && !v.opening_days_known.includes(day))
    return "unknown";
  const mins = Number(part("hour")) * 60 + Number(part("minute"));
  return v.opening_intervals.some(
    (i) =>
      i.day === day && mins >= toMinutes(i.opens) && mins < toMinutes(i.closes),
  )
    ? "open"
    : "closed";
}
function toMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
export function hasCategory(v: Venue, category: string) {
  if (v.category === category) return true;
  return (
    category === "Café" &&
    /caf[eé]/i.test(`${v.reported?.category ?? ""} ${v.name}`)
  );
}
export type UserLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
};
export function venueDistance(v: Venue, origin: UserLocation): number {
  return hasCoordinates(v)
    ? distanceKm(origin.latitude, origin.longitude, v.latitude, v.longitude)
    : Infinity;
}
export function nearestVenues(venues: Venue[], origin: UserLocation) {
  return [...venues].sort(
    (a, b) => venueDistance(a, origin) - venueDistance(b, origin),
  );
}
export function matches(v: Venue, f: Filters, unknown = "", now = new Date()) {
  if (f.category && !hasCategory(v, f.category)) return false;
  if (f.area && v.area !== f.area) return false;
  if (f.noise && v.noise !== f.noise) return false;
  if (f.price === "free" && v.free_entry !== true) return false;
  if (
    f.price &&
    f.price !== "free" &&
    v.free_entry !== true &&
    (v.price === null || v.price > Number(f.price))
  )
    return false;
  if (f.wifi && v.free_wifi !== true) return false;
  if (f.wifiAvailable && v.free_wifi !== true && v.wifi_available !== true)
    return false;
  if (f.laptops && v.laptops_allowed !== true) return false;
  if (f.open && openingStatus(v, now) !== "open") return false;
  if (f.music === "no" && v.loud_music !== false) return false;
  if (f.music === "yes" && v.loud_music !== true) return false;
  if (
    f.stay === "120" &&
    !(v.no_stated_limit || (v.stay_minutes !== null && v.stay_minutes >= 120))
  )
    return false;
  if (f.stay === "unlimited" && !v.no_stated_limit) return false;
  if (f.access && v.access !== f.access) return false;
  const crowd = currentCrowd(v, now);
  if (f.crowd === "low" && (crowd === null || crowd > 33)) return false;
  if (f.crowd === "known" && crowd === null) return false;
  if (
    unknown &&
    !unknown
      .split(" ")
      .every((t) =>
        `${v.name} ${v.area} ${v.study_notes}`.toLowerCase().includes(t),
      )
  )
    return false;
  return true;
}
export function stayLabel(v: Venue) {
  return v.no_stated_limit
    ? "No stated limit"
    : v.stay_minutes
      ? `${v.stay_minutes % 60 === 0 ? v.stay_minutes / 60 : v.stay_minutes} ${v.stay_minutes % 60 === 0 ? "hour" : "minute"} stay`
      : venueFact(v, "time_limit") || "Stay limit unknown";
}
export function priceLabel(v: Venue) {
  return v.free_entry
    ? "Free entry"
    : v.price
      ? "£".repeat(v.price)
      : venueFact(v, "price_note") || "Price unknown";
}
export const ACCESS_LABELS = {
  public: "Public access",
  membership: "Membership required",
  university: "University access only",
  booking: "Booking required",
  unknown: "Access unknown",
};
export function eligible(v: Venue, p: Preferences) {
  if (v.recommendation_block) return false;
  return (
    v.access !== "university" ||
    (p.role === "student" &&
      p.university_id !== null &&
      p.university_id === v.university_id)
  );
}
export function matchReasons(v: Venue, p: Preferences) {
  const r: string[] = [];
  if (p.areas.includes(v.area)) r.push("Your usual area");
  if (p.noise && p.noise === v.noise)
    r.push(
      `${p.noise === "moderate" ? "Background buzz" : p.noise.charAt(0).toUpperCase() + p.noise.slice(1)} atmosphere`,
    );
  if (p.budget && (v.free_entry || (v.price !== null && v.price <= p.budget)))
    r.push("Within your budget");
  if (p.categories.some((category) => hasCategory(v, category)))
    r.push("A favourite kind of space");
  const crowd = currentCrowd(v);
  if (
    p.prefer_uncrowded &&
    crowd !== null &&
    crowd <= 33 &&
    !["demo", "illustrative_estimate"].includes(v.busyness_source || "")
  )
    r.push(
      v.busyness_source === "visitor_report"
        ? "Recently reported quiet"
        : "Verified low busyness",
    );
  return r.slice(0, 3);
}
export function distanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
) {
  const rad = (n: number) => (n * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) *
      Math.cos(rad(lat2)) *
      Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
export function hasCoordinates(
  v: Venue,
): v is Venue & { latitude: number; longitude: number } {
  return (
    v.latitude !== null &&
    v.longitude !== null &&
    Number.isFinite(v.latitude) &&
    Number.isFinite(v.longitude)
  );
}
export function directionsUrl(v: Venue) {
  const destination =
    hasCoordinates(v) && v.coordinate_precision !== "postcode"
      ? `${v.latitude},${v.longitude}`
      : `${v.name}, ${v.address}`;
  const params = new URLSearchParams({ api: "1", destination });
  if (v.google_place_id) params.set("destination_place_id", v.google_place_id);
  return `https://www.google.com/maps/dir/?${params}`;
}
