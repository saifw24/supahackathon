"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { accountConfigured, getAccountClient } from "./supabase";
import {
  loadAccountPreferences,
  preferencesEqual,
  preferencesPayload,
  saveAccountPreferences,
} from "./preference-sync";
import type { Preferences } from "./types";
const REMEMBER_ACCOUNT = "nook.account.enabled";
type Status = "local" | "loading" | "syncing" | "synced" | "error";
const fingerprint = (p: Preferences) => JSON.stringify(preferencesPayload(p));
export function usePreferenceAccount({
  preferences,
  applyCloudPreferences,
  notify,
  enabled = true,
}: {
  preferences: Preferences;
  applyCloudPreferences: (p: Preferences) => boolean;
  notify: (s: string) => void;
  enabled?: boolean;
}) {
  const [client, setClient] = useState<SupabaseClient | null>(null),
    [user, setUser] = useState<User | null>(null),
    [status, setStatus] = useState<Status>("local"),
    [error, setError] = useState(""),
    [loadedUser, setLoadedUser] = useState<string | null>(null),
    [loadRetryVersion, setLoadRetryVersion] = useState(0),
    [saveRetryVersion, setSaveRetryVersion] = useState(0),
    [recovery, setRecovery] = useState(false);
  const currentUser = useRef<string | null>(null),
    latest = useRef(preferences),
    synced = useRef<string | null>(null),
    restorePending = useRef<string | null>(null),
    queue = useRef(Promise.resolve());
  useEffect(() => {
    latest.current = preferences;
  }, [preferences]);
  const connect = useCallback(() => {
    if (!enabled || !accountConfigured) return null;
    try {
      const next = getAccountClient();
      setClient(next);
      return next;
    } catch (e) {
      notify(
        e instanceof Error
          ? e.message
          : "Sign-in could not be started. Your browser preferences are safe.",
      );
      return null;
    }
  }, [enabled, notify]);
  useEffect(() => {
    if (!enabled || !accountConfigured) return;
    let remembered = false;
    try {
      remembered = localStorage.getItem(REMEMBER_ACCOUNT) === "true";
    } catch {}
    const url = new URL(window.location.href);
    const callback =
      url.hash.includes("access_token=") ||
      url.hash.includes("type=recovery") ||
      url.searchParams.has("code");
    if (!remembered && !callback) return;
    let active = true;
    void Promise.resolve()
      .then(async () => {
        const next = getAccountClient();
        if (!next) return;
        const { error } = await next.auth.getSession();
        if (!active) return;
        if (error) {
          setError(error.message);
          setStatus("error");
        }
        setClient(next);
        if (url.hash.includes("type=recovery")) setRecovery(true);
      })
      .catch((e) => {
        if (active) {
          setError(
            e instanceof Error
              ? e.message
              : "Sign-in could not be restored. Your browser preferences are unchanged.",
          );
          setStatus("error");
        }
      });
    return () => {
      active = false;
    };
  }, [enabled, connect]);
  useEffect(() => {
    if (!client) return;
    let active = true;
    const accept = (value: User | null) => {
      if (!active) return;
      currentUser.current = value?.id ?? null;
      setUser(value);
      if (value) {
        try {
          localStorage.setItem(REMEMBER_ACCOUNT, "true");
        } catch {}
      }
    };
    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setError(error.message);
        setStatus("error");
      }
      accept(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      accept(session?.user ?? null);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") {
        try {
          localStorage.removeItem(REMEMBER_ACCOUNT);
        } catch {}
        setLoadedUser(null);
        synced.current = null;
        restorePending.current = null;
        setStatus("local");
        setError("");
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client]);
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!client || !userId) return;
    let active = true;
    const id = userId;
    void Promise.resolve()
      .then(async () => {
        if (!active) return;
        setStatus("loading");
        setError("");
        const cloud = await loadAccountPreferences(client, id);
        if (!active || currentUser.current !== id) return;
        if (cloud) {
          synced.current = fingerprint(cloud);
          restorePending.current = fingerprint(cloud);
          const changed = !preferencesEqual(latest.current, cloud);
          const persisted = applyCloudPreferences(cloud);
          if (changed)
            notify(
              persisted
                ? "Your account preferences are saved on this device."
                : "Account preferences loaded for this visit. Browser storage is unavailable.",
            );
          setLoadedUser(id);
          setStatus("synced");
        } else {
          synced.current = null;
          restorePending.current = null;
          setLoadedUser(id);
          setStatus("local");
        }
      })
      .catch((e) => {
        if (active && currentUser.current === id) {
          setError(
            e instanceof Error
              ? e.message
              : "Preferences could not sync. They remain saved in this browser.",
          );
          setStatus("error");
        }
      });
    return () => {
      active = false;
    };
  }, [client, userId, loadRetryVersion, applyCloudPreferences, notify]);
  useEffect(() => {
    if (
      !client ||
      !userId ||
      loadedUser !== userId ||
      !preferences.onboarding_complete
    )
      return;
    const value = fingerprint(preferences);
    if (restorePending.current) {
      if (value !== restorePending.current) return;
      restorePending.current = null;
    }
    if (value === synced.current) return;
    const id = userId;
    const timer = setTimeout(() => {
      setStatus("syncing");
      setError("");
      queue.current = queue.current
        .catch(() => {})
        .then(async () => {
          if (currentUser.current !== id) return;
          await saveAccountPreferences(client, preferences, id);
          if (currentUser.current !== id) return;
          synced.current = value;
          setStatus("synced");
        })
        .catch((e) => {
          if (currentUser.current === id) {
            setError(
              e instanceof Error
                ? e.message
                : "Preferences could not sync. They remain saved locally.",
            );
            setStatus("error");
          }
        });
    }, 400);
    return () => clearTimeout(timer);
  }, [client, userId, loadedUser, preferences, saveRetryVersion]);
  const signOut = useCallback(async () => {
    if (!client) return;
    const { error } = await client.auth.signOut();
    if (error) {
      notify(error.message);
      return;
    }
    currentUser.current = null;
    setUser(null);
    setLoadedUser(null);
    setStatus("local");
    setError("");
    synced.current = null;
    restorePending.current = null;
    try {
      localStorage.removeItem(REMEMBER_ACCOUNT);
    } catch {}
    notify("Signed out. Your preferences are still saved on this device.");
  }, [client, notify]);
  return {
    client,
    user,
    status,
    error,
    connect,
    signOut,
    retry: () => {
      if (userId && loadedUser === userId) setSaveRetryVersion((v) => v + 1);
      else setLoadRetryVersion((v) => v + 1);
    },
    recovery,
    finishRecovery: () => setRecovery(false),
  };
}
