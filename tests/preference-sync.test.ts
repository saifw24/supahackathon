import test from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_PREFERENCES } from "../lib/types";
import {
  loadAccountPreferences,
  preferencesEqual,
  preferencesPayload,
  saveAccountPreferences,
} from "../lib/preference-sync";
const p = {
  ...DEFAULT_PREFERENCES,
  areas: ["Soho", "Fitzrovia"],
  categories: ["Café", "Library"],
  onboarding_complete: true,
};
test("preference equality ignores selection order without dropping dimensions", () => {
  assert.equal(
    preferencesEqual(p, {
      ...p,
      areas: [...p.areas].reverse(),
      categories: [...p.categories].reverse(),
    }),
    true,
  );
  assert.equal(preferencesEqual(p, { ...p, noise: "quiet" }), false);
});
test("profile sync refuses an auth/session mismatch before any profile request", async () => {
  let calls = 0;
  const client = {
    auth: {
      getUser: async () => ({
        data: { user: { id: "account-b" } },
        error: null,
      }),
    },
    from: () => {
      calls++;
      throw new Error("Profile access must not happen");
    },
  } as unknown as SupabaseClient;
  await assert.rejects(
    loadAccountPreferences(client, "account-a"),
    /session changed/,
  );
  await assert.rejects(
    saveAccountPreferences(client, p, "account-a"),
    /session changed/,
  );
  assert.equal(calls, 0);
});
test("sync upserts the authenticated owner and preserves the versioned local payload", async () => {
  let row: Record<string, unknown> | null = null;
  const client = {
    auth: {
      getUser: async () => ({ data: { user: { id: "owner" } }, error: null }),
    },
    from: (table: string) => {
      assert.equal(table, "profiles");
      return {
        upsert: async (value: Record<string, unknown>) => {
          row = value;
          return { error: null };
        },
      };
    },
  } as unknown as SupabaseClient;
  await saveAccountPreferences(client, p, "owner");
  assert.equal(row!.user_id, "owner");
  assert.deepEqual(row!.client_preferences, preferencesPayload(p));
});
test("malformed cloud preferences fail instead of replacing browser choices", async () => {
  const client = {
    auth: {
      getUser: async () => ({ data: { user: { id: "owner" } }, error: null }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              client_preferences: { version: 1, preferences: { budget: 0 } },
            },
            error: null,
          }),
        }),
      }),
    }),
  } as unknown as SupabaseClient;
  await assert.rejects(
    loadAccountPreferences(client, "owner"),
    /browser preferences are unchanged/,
  );
});
