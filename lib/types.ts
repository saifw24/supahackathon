import importedVenues from "../data/venues.json";
export const AREAS = Array.from(
  new Set([
    "Bloomsbury",
    "Fitzrovia",
    "Soho",
    "Covent Garden",
    "Holborn",
    "King’s Cross",
    "Marylebone",
    "Mayfair",
    "Westminster",
    "City of London",
    "South Bank",
    ...importedVenues.map((v) => v.area),
  ]),
);
export const CATEGORIES = [
  "Café",
  "Library",
  "Coworking",
  "Hotel lounge",
  "Other",
];
export type Noise = "quiet" | "moderate" | "lively";
export type Access =
  "public" | "membership" | "university" | "booking" | "unknown";
export interface OpeningInterval {
  day: number;
  opens: string;
  closes: string;
}
export interface Venue {
  id: string;
  name: string;
  area: string;
  category: string;
  latitude: number | null;
  longitude: number | null;
  address: string;
  price: number | null;
  free_entry: boolean | null;
  noise: Noise | null;
  loud_music: boolean | null;
  laptops_allowed: boolean | null;
  free_wifi: boolean | null;
  wifi_available?: boolean | null;
  coordinate_precision?: "postcode" | "exact" | "unknown" | "fictional";
  coordinate_source?: string | null;
  source_urls?: string[];
  official_details?: Record<string, string>;
  official_source?: string;
  official_checked_at?: string;
  reported?: Partial<Record<string, string>>;
  recommendation_block?: string | null;
  stay_minutes: number | null;
  no_stated_limit: boolean;
  access: Access;
  university_id: string | null;
  study_notes: string;
  source_url: string | null;
  verified_at: string | null;
  opening_days_known?: number[] | null;
  opening_intervals: OpeningInterval[] | null;
  google_place_id: string | null;
  is_demo: boolean;
  image_variant: number;
  busyness_report_count?: number;
  busyness_score?: number | null;
  busyness_source?: string | null;
  busyness_observed_at?: string | null;
  busyness_expires_at?: string | null;
}
export interface Preferences {
  role: string;
  areas: string[];
  university_id: string | null;
  campus_id: string | null;
  noise: Noise | null;
  budget: number | null;
  categories: string[];
  prefer_uncrowded: boolean;
  onboarding_complete: boolean;
}
export const DEFAULT_PREFERENCES: Preferences = {
  role: "other",
  areas: [],
  university_id: null,
  campus_id: null,
  noise: null,
  budget: null,
  categories: [],
  prefer_uncrowded: false,
  onboarding_complete: false,
};
export interface Filters {
  category: string;
  area: string;
  noise: string;
  price: string;
  wifi: boolean;
  wifiAvailable: boolean;
  laptops: boolean;
  open: boolean;
  music: string;
  stay: string;
  access: string;
  crowd: string;
}
export const EMPTY_FILTERS: Filters = {
  category: "",
  area: "",
  noise: "",
  price: "",
  wifi: false,
  wifiAvailable: false,
  laptops: false,
  open: false,
  music: "",
  stay: "",
  access: "",
  crowd: "",
};
export interface Campus {
  id: string;
  name: string;
  university_id: string;
  latitude: number | null;
  longitude: number | null;
}
export interface University {
  id: string;
  name: string;
}
export interface Bounds {
  south: number;
  west: number;
  north: number;
  east: number;
}
