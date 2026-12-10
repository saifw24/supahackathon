"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  PREFERENCES_KEY,
  SAVED_KEY,
  readPreferences,
} from "./demo-preferences";
import type { Preferences } from "./types";
const memory = new Map<string, string>();
const event = "nook:local-profile";
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(event, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(event, callback);
  };
}
function get(key: string) {
  try {
    return window.localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}
function write(key: string, value: string) {
  memory.set(key, value);
  let persistent = true;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    persistent = false;
  }
  window.dispatchEvent(new Event(event));
  return persistent;
}
const noSubscription = () => () => {};
const serverReady = () => false;
const clientReady = () => true;
const serverValue = () => null;
export function useDemoProfile() {
  const raw = useSyncExternalStore(
    subscribe,
    () => get(PREFERENCES_KEY),
    serverValue,
  );
  const savedRaw = useSyncExternalStore(
    subscribe,
    () => get(SAVED_KEY),
    serverValue,
  );
  const ready = useSyncExternalStore(noSubscription, clientReady, serverReady);
  const preferences = useMemo(() => readPreferences(raw), [raw]);
  const savedIds = useMemo<string[]>(() => {
    try {
      const data = JSON.parse(savedRaw ?? "[]");
      return Array.isArray(data)
        ? data.filter((v: unknown) => typeof v === "string")
        : [];
    } catch {
      return [];
    }
  }, [savedRaw]);
  const savePreferences = useCallback(
    (p: Preferences) =>
      write(PREFERENCES_KEY, JSON.stringify({ version: 1, preferences: p })),
    [],
  );
  const saveIds = useCallback(
    (ids: string[]) => write(SAVED_KEY, JSON.stringify(ids)),
    [],
  );
  return {
    ready,
    preferences,
    savedIds,
    savePreferences,
    saveIds,
  };
}
