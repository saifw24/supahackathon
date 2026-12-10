import type { SupabaseClient } from "@supabase/supabase-js";
import type { Preferences } from "./types";
import { readPreferences } from "./demo-preferences";
export function preferencesPayload(p: Preferences) {
  return { version: 1, preferences: p };
}
export function preferencesEqual(a: Preferences, b: Preferences) {
  return (
    a.role === b.role &&
    a.noise === b.noise &&
    a.budget === b.budget &&
    a.university_id === b.university_id &&
    a.campus_id === b.campus_id &&
    a.prefer_uncrowded === b.prefer_uncrowded &&
    a.onboarding_complete === b.onboarding_complete &&
    [...a.areas].sort().join("|") === [...b.areas].sort().join("|") &&
    [...a.categories].sort().join("|") === [...b.categories].sort().join("|")
  );
}
function syncError(error: { message: string; code?: string }) {
  return new Error(
    error.code === "42703"
      ? "Account sync needs the optional preference-sync migration. Your browser preferences are safe."
      : error.message,
  );
}
export async function loadAccountPreferences(
  client: SupabaseClient,
  expectedUserId: string,
): Promise<Preferences | null> {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || data.user.id !== expectedUserId)
    throw new Error("Your session changed. Please sign in again.");
  const result = await client
    .from("profiles")
    .select("client_preferences")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (result.error) throw syncError(result.error);
  if (!result.data?.client_preferences) return null;
  const parsed = readPreferences(
    JSON.stringify(result.data.client_preferences),
  );
  if (!parsed.onboarding_complete)
    throw new Error(
      "Account preferences could not be read. Your browser preferences are unchanged.",
    );
  return parsed;
}
export async function saveAccountPreferences(
  client: SupabaseClient,
  p: Preferences,
  expectedUserId: string,
): Promise<void> {
  if (!p.onboarding_complete) return;
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || data.user.id !== expectedUserId)
    throw new Error("Your session changed. Please sign in again.");
  const { error: writeError } = await client
    .from("profiles")
    .upsert(
      {
        user_id: data.user.id,
        client_preferences: preferencesPayload(p),
        onboarding_complete: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
  if (writeError) throw syncError(writeError);
}
