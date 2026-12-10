"use client";
import { allowedSupabaseUrl } from "./supabase-target";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { loadVisitorBusyness, type VisitorBusyness } from "./visitor-busyness";
const url = allowedSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
// Public reads never initialize an account or access its stored session.
const reader =
  url && key
    ? createClient(url, key, {
        auth: {
          storageKey: "nook.public-reports",
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : null;
export function useVisitorBusyness(enabled: boolean) {
  const [reports, setReports] = useState<VisitorBusyness[]>([]);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!enabled || !reader) return;
    let active = true;
    async function load() {
      if (document.visibilityState === "hidden") return;
      try {
        const data = await loadVisitorBusyness(reader!);
        if (active) {
          setReports(data);
          setError("");
        }
      } catch (e) {
        if (active)
          setError(e instanceof Error ? e.message : "Reports unavailable.");
      }
    }
    void load();
    const timer = setInterval(() => void load(), 60_000);
    const visible = () => void load();
    document.addEventListener("visibilitychange", visible);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [enabled, version]);
  return { reports, error, refresh, configured: Boolean(reader) };
}
