import { allowedSupabaseUrl } from "./supabase-target";
import { DEMO_MODE } from "./config";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const url = allowedSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const supabase =
  !DEMO_MODE && url && key
    ? createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

// Optional account sync is lazy. Merely supplying keys never blocks browsing or
// changes the local recommendation engine. This client is first requested by
// the sign-in action, a remembered account session, or an email auth callback.
export const accountConfigured = Boolean(url && key);
let accountClient: SupabaseClient | null = null;
export function getAccountClient(): SupabaseClient | null {
  if (!url || !key) return null;
  if (!accountClient)
    accountClient =
      supabase ??
      createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
  return accountClient;
}
