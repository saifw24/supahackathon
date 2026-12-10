import type { Venue } from "./types";
export function venueFact(v: Venue, field: string): string | undefined {
  const value = v.official_details?.[field] || v.reported?.[field];
  return value && !/^(unknown|not supplied|n\/a)$/i.test(value.trim())
    ? value
    : undefined;
}
