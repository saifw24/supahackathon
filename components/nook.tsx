"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  Coffee,
  Compass,
  GitCompareArrows,
  Info,
  List,
  LogOut,
  Map,
  MapPin,
  RotateCcw,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  VolumeX,
  Wifi,
  X,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import {
  AREAS,
  Bounds,
  CATEGORIES,
  DEFAULT_PREFERENCES,
  Filters,
  Preferences,
  Venue,
} from "@/lib/types";
import { DEMO_VENUES, simulatedScore } from "@/lib/demo";
import {
  currentCrowd,
  eligible,
  matchReasons,
  matches,
  parseQuery,
} from "@/lib/discovery";
import {
  AreaRow,
  fetchCatalog,
  profileFromDb,
  profileToDb,
} from "@/lib/catalog";
import { supabase } from "@/lib/supabase";
import { DEMO_MODE } from "@/lib/config";
import { IMPORTED_VENUES } from "@/lib/imported-venues";
import { useDemoProfile } from "@/lib/use-demo-profile";
import { usePreferenceAccount } from "@/lib/use-preference-account";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rankDemoVenues } from "@/lib/demo-preferences";
import VenueCard from "./venue-card";
import VenueDetail from "./venue-detail";
import Compare from "./compare";
import AuthDialog from "./auth-dialog";
import Onboarding from "./onboarding";
const VenueMap = dynamic(() => import("./venue-map"), {
  ssr: false,
  loading: () => (
    <div className="map-loading">
      <Map size={30} />
      <span>Finding our bearings…</span>
    </div>
  ),
});
const CENTRAL: Bounds = {
  west: -0.18,
  south: 51.485,
  east: -0.07,
  north: 51.55,
};
type Tab = "discover" | "for-you" | "saved";
function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
export default function Nook() {
  const [clock, setClock] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const [tab, setTab] = useState<Tab>("discover");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query, 220);
  const [filters, setFilters] = useState<Partial<Filters>>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [view, setView] = useState<"list" | "map">("list");
  const [bounds, setBounds] = useState<Bounds>(CENTRAL);
  const debouncedBounds = useDebounced(bounds, 350);
  const [catalog, setCatalog] = useState<Venue[]>([]);
  const [areas, setAreas] = useState<AreaRow[]>([]);
  const [coverage, setCoverage] = useState(0);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [catalogError, setCatalogError] = useState("");
  const [preview, setPreview] = useState(!DEMO_MODE && !supabase);
  const [simulated, setSimulated] = useState(false);
  const [simulation, setSimulation] = useState({
    step: 0,
    observed: "",
    expires: "",
  });
  const [heat, setHeat] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [accountPrefs, setPrefs] = useState<Preferences>({
    ...DEFAULT_PREFERENCES,
  });
  const [onboardingRequested, setOnboarding] = useState(false);
  const [introDismissed, setIntroDismissed] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountSavedIds, setSavedIds] = useState<string[]>([]);
  const [saveBusy, setSaveBusy] = useState<string[]>([]);
  const [accountError, setAccountError] = useState("");
  const [rankedIds, setRankedIds] = useState<string[]>([]);
  const [rankLoading, setRankLoading] = useState(false);
  const [rankError, setRankError] = useState("");
  const [profileVersion, setProfileVersion] = useState(0);
  const [toast, setToast] = useState("");
  const [legacyRecovery, setRecovery] = useState(false);
  const demoProfile = useDemoProfile();
  const prefs = DEMO_MODE ? demoProfile.preferences : accountPrefs;
  const savedIds = DEMO_MODE ? demoProfile.savedIds : accountSavedIds;
  const onboarding =
    onboardingRequested ||
    (DEMO_MODE &&
      demoProfile.ready &&
      !prefs.onboarding_complete &&
      !introDismissed);
  const closeOnboarding = useCallback(() => {
    setOnboarding(false);
    setIntroDismissed(true);
  }, []);
  const root = useRef<HTMLDivElement>(null);
  const currentUserId = useRef<string | null>(null);
  useEffect(() => {
    currentUserId.current = user?.id ?? null;
  }, [user]);
  const saveLock = useRef(new Set<string>());
  const parsed = useMemo(() => parseQuery(debouncedQuery), [debouncedQuery]);
  const effectiveFilters = useMemo(
    () => ({ ...parsed.filters, ...filters }),
    [filters, parsed],
  );
  const activeCount = Object.values(effectiveFilters).filter(Boolean).length;
  const notify = useCallback((message: string) => setToast(message), []);
  const account = usePreferenceAccount({
    preferences: demoProfile.preferences,
    applyCloudPreferences: demoProfile.savePreferences,
    notify,
    enabled: DEMO_MODE,
  });
  const recovery = legacyRecovery || account.recovery;
  function openOptionalSignIn() {
    account.connect();
    setAuthOpen(true);
    setAccountOpen(false);
  }
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) notify(error.message);
      setUser(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") {
        setSavedIds([]);
        setPrefs({ ...DEFAULT_PREFERENCES });
        setOnboarding(false);
        setAccountOpen(false);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [notify]);
  useEffect(() => {
    if (!supabase || preview) return;
    let active = true;
    const fetchBounds = tab === "discover" ? debouncedBounds : CENTRAL;
    void fetchCatalog(fetchBounds)
      .then((result) => {
        if (!active) return;
        setCatalog(result.venues);
        setAreas(result.areas);
        setCoverage(result.count);
        setCatalogError("");
      })
      .catch((err) => {
        if (active)
          setCatalogError(
            err instanceof Error ? err.message : "Unable to load spaces.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedBounds, preview, tab]);
  // Account reads are scoped by the authenticated ID; database RLS is the enforcement boundary.
  useEffect(() => {
    if (!supabase || !user) return;
    let active = true;
    const client = supabase;
    const userId = user.id;
    void Promise.all([
      client.from("profiles").select("*").eq("user_id", userId).maybeSingle(),
      client.from("favourites").select("location_id").eq("user_id", userId),
      client.from("areas").select("id,name"),
    ])
      .then(([profile, favourites, areaResult]) => {
        if (!active) return;
        for (const result of [profile, favourites, areaResult])
          if (result.error) throw result.error;
        const areaRows = areaResult.data ?? [];
        setAreas(areaRows);
        setSavedIds((favourites.data ?? []).map((r) => r.location_id));
        const preferences = profile.data
          ? profileFromDb(profile.data, areaRows)
          : { ...DEFAULT_PREFERENCES };
        setPrefs(preferences);
        setOnboarding(!preferences.onboarding_complete);
        setAccountError("");
      })
      .catch((err) => {
        if (active)
          setAccountError(`Account data could not be loaded: ${err.message}`);
      });
    return () => {
      active = false;
    };
  }, [user, profileVersion]);
  useEffect(() => {
    if (!supabase || !user || !prefs.onboarding_complete || tab !== "for-you")
      return;
    let active = true;
    void supabase
      .rpc("recommend_locations", { include_demo: preview })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setRankError(error.message);
          setRankedIds([]);
        } else {
          setRankedIds(
            (data ?? []).map((r: { location_id: string }) => r.location_id),
          );
          setRankError("");
        }
        setRankLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, user, prefs, preview, profileVersion]);
  const venues = useMemo(() => {
    const source = preview
      ? DEMO_VENUES
      : DEMO_MODE
        ? IMPORTED_VENUES
        : catalog.filter((v) => !v.is_demo);
    return source.map((v) => {
      if (preview && simulated && simulation.observed) {
        const known = !["007", "008", "011"].includes(v.id.slice(-3));
        return {
          ...v,
          busyness_score: known ? simulatedScore(v.id, simulation.step) : null,
          busyness_source: known ? "demo" : null,
          busyness_observed_at: known ? simulation.observed : null,
          busyness_expires_at: known ? simulation.expires : null,
        };
      }
      // Never allow simulated observations to appear on real catalog rows.
      return v.busyness_source === "demo" ||
        (clock > 0 && currentCrowd(v, new Date(clock)) === null)
        ? { ...v, busyness_score: null, busyness_source: null }
        : v;
    });
  }, [catalog, preview, simulated, simulation, clock]);
  const visible = useMemo(() => {
    let result = venues.filter((v) =>
      matches(v, effectiveFilters, parsed.unknown),
    );
    if (tab === "saved") result = result.filter((v) => savedIds.includes(v.id));
    if (tab === "for-you") {
      if (!prefs.onboarding_complete) return [];
      if (DEMO_MODE) return rankDemoVenues(result, prefs);
      if (!user) return [];
      result = result
        .filter((v) => rankedIds.includes(v.id) && eligible(v, prefs))
        .sort((a, b) => rankedIds.indexOf(a.id) - rankedIds.indexOf(b.id));
    }
    return result;
  }, [
    venues,
    effectiveFilters,
    parsed.unknown,
    tab,
    savedIds,
    user,
    prefs,
    rankedIds,
  ]);
  const detailVenue = venues.find((v) => v.id === detailId);
  const comparedVenues = venues.filter((v) => compareIds.includes(v.id));
  const reset = () => {
    setQuery("");
    setFilters({});
  };
  const selectVenue = useCallback((id: string) => {
    setSelected(id);
    setDetailId(id);
    document
      .getElementById(`venue-${id}`)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);
  const updateFilter = (key: keyof Filters, value: string | boolean) =>
    setFilters((f) => ({ ...f, [key]: value }));
  function toggleCompare(id: string) {
    if (compareIds.includes(id)) {
      const next = compareIds.filter((v) => v !== id);
      setCompareIds(next);
      if (next.length < 2) setCompareOpen(false);
    } else if (compareIds.length < 3) setCompareIds([...compareIds, id]);
    else notify("Three is a good shortlist. Remove a space to add another.");
  }
  async function saveVenue(id: string) {
    if (DEMO_MODE) {
      const exists = savedIds.includes(id);
      const persistent = demoProfile.saveIds(
        exists ? savedIds.filter((value) => value !== id) : [...savedIds, id],
      );
      notify(
        persistent
          ? exists
            ? "Removed from saved places."
            : "Saved on this device."
          : "Saved for this visit. Browser storage is unavailable.",
      );
      return;
    }
    if (!supabase || !user) {
      setAuthOpen(true);
      return;
    }
    if (saveLock.current.has(id)) return;
    saveLock.current.add(id);
    setSaveBusy((ids) => [...ids, id]);
    const exists = savedIds.includes(id);
    try {
      const result = exists
        ? await supabase
            .from("favourites")
            .delete()
            .eq("user_id", user.id)
            .eq("location_id", id)
        : await supabase
            .from("favourites")
            .insert({ user_id: user.id, location_id: id });
      if (result.error) throw result.error;
      if (currentUserId.current !== user.id) return;
      setSavedIds((ids) =>
        exists ? ids.filter((v) => v !== id) : [...ids, id],
      );
      notify(
        exists
          ? "Removed from your saved spaces."
          : preview
            ? "Fictional sample saved to your demo shortlist."
            : "A good spot, saved for later.",
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save this space.");
    } finally {
      saveLock.current.delete(id);
      setSaveBusy((ids) => ids.filter((v) => v !== id));
    }
  }
  async function savePreferences(p: Preferences) {
    if (DEMO_MODE) {
      const persistent = demoProfile.savePreferences(p);
      setTab("for-you");
      reset();
      notify(
        persistent
          ? "Preferences saved on this device."
          : "Preferences applied for this visit. Browser storage is unavailable.",
      );
      return;
    }
    if (!supabase || !user)
      throw new Error("Sign in to save your preferences.");
    const { data, error: sessionError } = await supabase.auth.getUser();
    if (sessionError || !data.user || data.user.id !== user.id)
      throw new Error("Please sign in again.");
    const { error } = await supabase
      .from("profiles")
      .upsert(profileToDb(p, areas, data.user.id), { onConflict: "user_id" });
    if (error) throw error;
    if (currentUserId.current !== data.user.id) return;
    setPrefs(p);
    setProfileVersion((v) => v + 1);
    setRankLoading(true);
    setTab("for-you");
    notify("Your preferences are saved. Let’s find your kind of space.");
  }
  function switchTab(next: Tab) {
    setTab(next);
    setAccountOpen(false);
    if (!DEMO_MODE && next === "for-you" && tab !== next && user)
      setRankLoading(true);
  }
  function togglePreview() {
    setPreview((v) => !v);
    setSimulated(false);
    setCompareIds([]);
    setDetailId(null);
    setSelected(null);
    setLoading(Boolean(supabase) && preview);
    reset();
  }
  function startSimulation() {
    const now = new Date();
    setSimulation((s) => ({
      step: s.step + 1,
      observed: now.toISOString(),
      expires: new Date(now.getTime() + 15 * 60000).toISOString(),
    }));
    setSimulated(true);
  }
  const modalOpen =
    authOpen ||
    onboarding ||
    compareOpen ||
    Boolean(detailVenue) ||
    recovery ||
    filterOpen;
  // Shared keyboard focus containment and restoration for all modal surfaces.
  useEffect(() => {
    if (!modalOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const panel = root.current?.querySelector<HTMLElement>('[role="dialog"]');
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'button:not(:disabled),a[href],input,select,[tabindex="0"]',
        ) ?? [],
      ).filter((el) => el.getClientRects().length > 0);
    focusable()[0]?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setAuthOpen(false);
        closeOnboarding();
        setCompareOpen(false);
        setDetailId(null);
        setFilterOpen(false);
      }
      if (e.key === "Tab") {
        const items = focusable();
        const first = items[0],
          last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = originalOverflow;
      previous?.focus();
    };
  }, [
    modalOpen,
    authOpen,
    onboarding,
    compareOpen,
    detailId,
    recovery,
    filterOpen,
    closeOnboarding,
  ]);
  return (
    <div className="nook-app" ref={root}>
      <a href="#results" className="skip-link">
        Skip to spaces
      </a>
      <header className="site-header">
        <Link className="wordmark" href="/" aria-label="Nook home">
          <BookOpen size={27} strokeWidth={1.55} />
          <span>
            nook<span className="wordmark-dot">.</span>
          </span>
        </Link>
        <nav aria-label="Main navigation">
          {(
            [
              ["discover", "Discover", Compass],
              ["for-you", "For You", Sparkles],
              ["saved", "Saved", Bookmark],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              className={tab === id ? "nav-item active" : "nav-item"}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => switchTab(id)}
            >
              <Icon size={16} />
              {label}
              {id === "saved" && savedIds.length > 0 && (
                <span className="saved-count">{savedIds.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="header-right">
          <span className="header-location">
            <MapPin size={14} /> London
          </span>
          {DEMO_MODE ? (
            <>
              <button
                className="account-button preferences-button"
                onClick={() => setOnboarding(true)}
              >
                <Settings2 size={16} />
                <span>Preferences</span>
              </button>
              {account.user ? (
                <div className="account-menu-wrap">
                  <button
                    className="account-button"
                    aria-label="Account menu"
                    aria-expanded={accountOpen}
                    onClick={() => setAccountOpen(!accountOpen)}
                  >
                    <span className="avatar">
                      {account.user.email?.slice(0, 1).toUpperCase()}
                    </span>
                    <ChevronDown size={14} />
                  </button>
                  {accountOpen && (
                    <div className="account-menu">
                      <small>{account.user.email}</small>
                      <div className="account-sync-status" role="status">
                        {account.status === "synced"
                          ? "Preferences synced"
                          : account.status === "syncing"
                            ? "Saving preferences…"
                            : account.status === "loading"
                              ? "Loading account preferences…"
                              : account.status === "error"
                                ? "Saved on this device · sync needs attention"
                                : "Saved on this device"}
                      </div>
                      {account.error && (
                        <div className="account-sync-error">
                          <p>{account.error}</p>
                          <button onClick={account.retry}>Retry sync</button>
                        </div>
                      )}
                      <button
                        onClick={() => {
                          void account.signOut();
                          setAccountOpen(false);
                        }}
                      >
                        <LogOut size={16} /> Sign out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  className="account-button optional-signin"
                  onClick={openOptionalSignIn}
                >
                  <UserRound size={15} />
                  <span>Sign in</span>
                </button>
              )}
            </>
          ) : user ? (
            <div className="account-menu-wrap">
              <button
                className="account-button"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen(!accountOpen)}
              >
                <span className="avatar">
                  {user.email?.slice(0, 1).toUpperCase()}
                </span>
                <ChevronDown size={14} />
              </button>
              {accountOpen && (
                <div className="account-menu">
                  <small>{user.email}</small>
                  <button
                    onClick={() => {
                      setOnboarding(true);
                      setAccountOpen(false);
                    }}
                  >
                    <Settings2 size={16} /> My preferences
                  </button>
                  <button
                    onClick={async () => {
                      const { error } = await supabase!.auth.signOut();
                      if (error) notify(error.message);
                      else {
                        setUser(null);
                        setAccountOpen(false);
                        setSavedIds([]);
                        notify("You’re signed out.");
                      }
                    }}
                  >
                    <LogOut size={16} /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              className="account-button"
              onClick={() => setAuthOpen(true)}
            >
              <UserRound size={16} />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </header>
      <section className="discovery-toolbar" aria-label="Find a space">
        <div className="toolbar-intro">
          <h1>
            {tab === "discover"
              ? "Find a place to focus."
              : tab === "saved"
                ? "Saved places."
                : "Places for you."}
          </h1>
          <p>
            {tab === "discover"
              ? "Cafés, reading rooms and spaces to settle in."
              : tab === "saved"
                ? "The spaces you want to come back to."
                : "A shortlist based on your preferences."}
          </p>
        </div>
        <div className="search-and-filters">
          <form
            className="search-box"
            onSubmit={(e) => e.preventDefault()}
            role="search"
          >
            <Search size={20} />
            <input
              aria-label="Search venues, areas, or what you need"
              placeholder="Try “quiet cafés near UCL with Wi-Fi”"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setFilters({});
              }}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <X size={17} />
              </button>
            )}
            <span className="search-shortcut">London</span>
          </form>
          <div className="quick-filters">
            <button
              className={`filter-chip ${effectiveFilters.noise === "quiet" ? "active" : ""}`}
              aria-pressed={effectiveFilters.noise === "quiet"}
              onClick={() =>
                updateFilter(
                  "noise",
                  effectiveFilters.noise === "quiet" ? "" : "quiet",
                )
              }
            >
              <VolumeX size={14} /> Quiet
            </button>
            <button
              className={`filter-chip ${effectiveFilters.wifiAvailable ? "active" : ""}`}
              aria-pressed={effectiveFilters.wifiAvailable}
              onClick={() =>
                updateFilter("wifiAvailable", !effectiveFilters.wifiAvailable)
              }
            >
              <Wifi size={14} /> Wi-Fi
            </button>
            <button
              className={`filter-chip ${effectiveFilters.open ? "active" : ""}`}
              aria-pressed={effectiveFilters.open}
              onClick={() => updateFilter("open", !effectiveFilters.open)}
            >
              <span className="tiny-dot" /> Open now
            </button>
            <button
              className={`filter-chip ${effectiveFilters.category === "Café" ? "active" : ""}`}
              aria-pressed={effectiveFilters.category === "Café"}
              onClick={() =>
                updateFilter(
                  "category",
                  effectiveFilters.category === "Café" ? "" : "Café",
                )
              }
            >
              <Coffee size={14} /> Cafés
            </button>
            <button
              className="filter-chip all-filters"
              onClick={() => setFilterOpen(true)}
            >
              <SlidersHorizontal size={14} /> All filters
              {activeCount > 0 && <span>{activeCount}</span>}
            </button>
            {(activeCount > 0 || query) && (
              <button className="reset-filters" onClick={reset}>
                Reset
              </button>
            )}
          </div>
        </div>
      </section>
      {(parsed.interpreted.length > 0 || parsed.unknown) && (
        <div className="query-interpretation">
          <Search size={13} />
          <span>
            {parsed.interpreted.join(" · ")}
            {parsed.unknown && (
              <>
                {parsed.interpreted.length > 0 ? " · " : ""}Text: “
                {parsed.unknown}”
              </>
            )}
          </span>
          <button onClick={reset}>Clear</button>
        </div>
      )}
      <div className={`preview-banner ${simulated ? "simulation-active" : ""}`}>
        <div>
          <Info size={15} />
          <span>
            {preview ? (
              <>
                <strong>Demo places</strong>
                <span className="banner-extra">
                  {" "}
                  · A preview of crowd levels.
                </span>
              </>
            ) : (
              <>
                <strong>
                  {DEMO_MODE
                    ? `${IMPORTED_VENUES.length} places in London`
                    : "Curated, not comprehensive."}
                </strong>
                <span className="banner-extra">
                  {" "}
                  Cafés, libraries and workspaces.
                </span>
              </>
            )}
          </span>
        </div>
        <div className="preview-actions">
          {preview && (
            <>
              <label className="simulation-toggle">
                <input
                  type="checkbox"
                  checked={simulated}
                  onChange={(e) => {
                    if (e.target.checked) startSimulation();
                    else setSimulated(false);
                  }}
                />
                <span className="switch" /> Demo crowds
              </label>
              {simulated && (
                <button
                  onClick={startSimulation}
                  aria-label="Advance crowd simulation"
                >
                  <RotateCcw size={14} />
                  <span>Next sample</span>
                </button>
              )}
            </>
          )}
          {(supabase || DEMO_MODE) && (
            <button onClick={togglePreview}>
              {preview ? "London guide" : "Try crowd demo"}
              <ArrowRight size={13} />
            </button>
          )}
          {!supabase && !DEMO_MODE && (
            <button className="setup-link" onClick={() => setAuthOpen(true)}>
              Setup <ArrowRight size={13} />
            </button>
          )}
        </div>
      </div>
      <main className={`split-layout mobile-${view}`}>
        <section
          className="results-panel"
          id="results"
          aria-label="Venue results"
        >
          <div className="results-heading">
            <div>
              <strong>
                {tab === "for-you"
                  ? "Picked with you in mind"
                  : tab === "saved"
                    ? "Saved spaces"
                    : `${visible.length} spaces to settle in`}
              </strong>
              <span>
                {preview
                  ? "Demo collection"
                  : DEMO_MODE
                    ? "Cafés, libraries and workspaces"
                    : `${coverage} curated venues across Central London`}
              </span>
            </div>
            <span className="results-sort">
              {tab === "for-you" ? "For your preferences" : "Curated selection"}
              <ChevronDown size={13} />
            </span>
          </div>
          {accountError && (
            <div className="inline-error" role="alert">
              {accountError}
              <button onClick={() => setProfileVersion((v) => v + 1)}>
                Try again
              </button>
            </div>
          )}
          {catalogError && !preview ? (
            <div className="empty-state">
              <Info size={30} />
              <h2>These spaces are taking a moment.</h2>
              <p>{catalogError}</p>
              <button
                className="secondary"
                onClick={() => setBounds({ ...bounds })}
              >
                Try again
              </button>
              <button className="text-button" onClick={togglePreview}>
                Explore fictional preview
              </button>
            </div>
          ) : tab !== "discover" && !user && !DEMO_MODE ? (
            <div className="empty-state">
              <div className="empty-icon">
                {tab === "saved" ? (
                  <Bookmark size={28} />
                ) : (
                  <Sparkles size={28} />
                )}
              </div>
              <h2>
                {tab === "saved"
                  ? "Keep your good finds close."
                  : "Let’s find your kind of space."}
              </h2>
              <p>
                {tab === "saved"
                  ? "Sign in to save your favourite spots and find them here next time."
                  : "Tell us what helps you focus. We’ll look for spaces that fit."}
              </p>
              <button className="primary" onClick={() => setAuthOpen(true)}>
                {supabase ? "Sign in to get started" : "Set up your account"}
                <ArrowRight size={16} />
              </button>
              <small>Browsing and comparing are always open to everyone.</small>
            </div>
          ) : tab === "for-you" && !prefs.onboarding_complete ? (
            <div className="empty-state">
              <Sparkles size={30} />
              <h2>Make a little space for you.</h2>
              <p>Set your preferences to get personalised suggestions.</p>
              <button className="primary" onClick={() => setOnboarding(true)}>
                Set my preferences
                <ArrowRight size={16} />
              </button>
            </div>
          ) : loading || (tab === "for-you" && rankLoading) ? (
            <div className="loading-state" role="status">
              <div className="loading-dot" /> Finding a good spot…
            </div>
          ) : rankError && tab === "for-you" ? (
            <div className="empty-state">
              <Info size={28} />
              <h2>We couldn’t load your suggestions.</h2>
              <p>{rankError}</p>
              <button
                className="secondary"
                onClick={() => setProfileVersion((v) => v + 1)}
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              {tab === "for-you" && (
                <div className="personalisation-note">
                  <Sparkles size={16} />
                  <span>Based on the preferences you’ve shared.</span>
                  <button onClick={() => setOnboarding(true)}>Edit</button>
                </div>
              )}
              {visible.length === 0 ? (
                <div className="empty-state">
                  <Search size={28} />
                  <h2>
                    {tab === "saved"
                      ? "A little empty, for now."
                      : "A little more room to search."}
                  </h2>
                  <p>
                    {tab === "saved"
                      ? "Use the bookmark on any card. Saved places stay on this device in the demo."
                      : activeCount || query
                        ? "Try fewer filters or another area. Unknown attributes don’t count as a match."
                        : "No independently sourced spaces in this view yet. Try moving the map or explore the fictional preview."}
                  </p>
                  {activeCount > 0 || query ? (
                    <button className="secondary" onClick={reset}>
                      Clear filters
                    </button>
                  ) : (
                    <button
                      className="secondary"
                      onClick={() => switchTab("discover")}
                    >
                      Discover spaces
                    </button>
                  )}
                </div>
              ) : (
                <div className="venue-list">
                  {visible.map((v) => (
                    <VenueCard
                      key={v.id}
                      venue={v}
                      selected={selected === v.id}
                      saved={savedIds.includes(v.id)}
                      compared={compareIds.includes(v.id)}
                      onSelect={() => selectVenue(v.id)}
                      onSave={() => {
                        if (!saveBusy.includes(v.id)) void saveVenue(v.id);
                      }}
                      onCompare={() => toggleCompare(v.id)}
                      onHover={(hover) => setHovered(hover ? v.id : null)}
                      reasons={tab === "for-you" ? matchReasons(v, prefs) : []}
                    />
                  ))}
                </div>
              )}
              <div className="list-footer">
                <BookOpen size={16} />
                <p>
                  A good space makes all the difference.
                  <br />
                  <span>
                    {preview
                      ? "Original illustrations · Fictional venues"
                      : "Curated guide · Details may change"}
                  </span>
                </p>
              </div>
            </>
          )}
        </section>
        <aside className="map-panel" aria-label="Map view">
          <VenueMap
            venues={visible}
            selected={selected}
            hovered={hovered}
            onSelect={selectVenue}
            onBounds={setBounds}
            heat={heat}
            onHeat={setHeat}
            simulated={simulated}
          />
          {heat && preview && !simulated && (
            <div className="heat-empty">
              <Info size={16} />
              <span>
                No current crowd data.
                <br />
                <small>Enable “Demo crowds” to preview the heatmap.</small>
              </span>
            </div>
          )}
        </aside>
      </main>
      <button
        className="mobile-view-toggle"
        onClick={() => setView(view === "list" ? "map" : "list")}
      >
        {view === "list" ? <Map size={17} /> : <List size={17} />}{" "}
        {view === "list" ? "Show map" : "Show list"}
        <span>{visible.length}</span>
      </button>
      {comparedVenues.length > 0 && !compareOpen && (
        <div className="compare-tray">
          <GitCompareArrows size={19} />
          <div>
            <strong>{comparedVenues.length} of 3 spaces</strong>
            <span>
              {comparedVenues.length < 2
                ? "Add one more to compare"
                : "Your little shortlist"}
            </span>
          </div>
          <button
            className="primary"
            disabled={comparedVenues.length < 2}
            onClick={() => {
              setDetailId(null);
              setCompareOpen(true);
            }}
          >
            Compare <ArrowRight size={15} />
          </button>
          <button
            className="icon-button"
            aria-label="Clear comparison"
            onClick={() => setCompareIds([])}
          >
            <X size={17} />
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={14} />
          </button>
        </div>
      )}
      {detailVenue && !authOpen && !onboarding && !compareOpen && !recovery && (
        <VenueDetail
          venue={detailVenue}
          saved={savedIds.includes(detailVenue.id)}
          compared={compareIds.includes(detailVenue.id)}
          onClose={() => setDetailId(null)}
          onSave={() => void saveVenue(detailVenue.id)}
          onCompare={() => toggleCompare(detailVenue.id)}
        />
      )}
      {compareOpen && !recovery && comparedVenues.length >= 2 && (
        <Compare
          venues={comparedVenues}
          onClose={() => setCompareOpen(false)}
          onRemove={toggleCompare}
        />
      )}
      {authOpen && !onboarding && !recovery && (
        <AuthDialog
          optional={DEMO_MODE}
          client={DEMO_MODE ? account.client : supabase}
          onClose={() => setAuthOpen(false)}
        />
      )}
      {onboarding && (user || DEMO_MODE) && !recovery && (
        <Onboarding
          initial={prefs}
          local={DEMO_MODE}
          onSignIn={
            DEMO_MODE && !account.user
              ? () => {
                  closeOnboarding();
                  openOptionalSignIn();
                }
              : undefined
          }
          onClose={closeOnboarding}
          onSave={savePreferences}
        />
      )}
      {recovery && (
        <Recovery
          client={DEMO_MODE ? account.client : supabase}
          onDone={() => {
            setRecovery(false);
            account.finishRecovery();
            notify("Password updated. You’re ready to go.");
          }}
        />
      )}
      {filterOpen && !recovery && (
        <div className="modal-backdrop" onClick={() => setFilterOpen(false)}>
          <section
            className="filter-dialog dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="filter-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="filter-dialog-heading">
              <div>
                <p className="eyebrow">MAKE IT YOURS</p>
                <h2 id="filter-title">A space that fits.</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setFilterOpen(false)}
                aria-label="Close filters"
              >
                <X size={21} />
              </button>
            </div>
            <p className="filter-note">
              Only known attributes match. Missing details are always unknown.
            </p>
            <div className="filter-grid">
              {(
                [
                  ["category", "Kind of space", CATEGORIES.map((v) => [v, v])],
                  ["area", "Neighbourhood", AREAS.map((v) => [v, v])],
                  [
                    "noise",
                    "Background noise",
                    [
                      ["quiet", "Quiet"],
                      ["moderate", "Moderate buzz"],
                      ["lively", "Lively"],
                    ],
                  ],
                  [
                    "price",
                    "Budget",
                    [
                      ["free", "Free entry"],
                      ["1", "Up to £"],
                      ["2", "Up to ££"],
                      ["3", "Up to £££"],
                    ],
                  ],
                  [
                    "music",
                    "Loud music",
                    [
                      ["no", "No loud music"],
                      ["yes", "Loud music"],
                    ],
                  ],
                  [
                    "stay",
                    "Time to settle in",
                    [
                      ["120", "At least 2 hours"],
                      ["unlimited", "No stated limit"],
                    ],
                  ],
                  [
                    "access",
                    "Access",
                    [
                      ["public", "Public"],
                      ["membership", "Membership required"],
                      ["university", "University only"],
                      ["booking", "Booking required"],
                      ["unknown", "Unknown"],
                    ],
                  ],
                  [
                    "crowd",
                    "Current busyness",
                    [
                      ["low", "Known low busyness"],
                      ["known", "Any known busyness"],
                    ],
                  ],
                ] as [keyof Filters, string, string[][]][]
              ).map(([key, label, options]) => (
                <label key={key}>
                  {label}
                  <select
                    aria-label={label}
                    value={String(effectiveFilters[key])}
                    onChange={(e) => updateFilter(key, e.target.value)}
                  >
                    <option value="">Any</option>
                    {options.map(([value, text]) => (
                      <option key={value} value={value}>
                        {text}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="filter-checkboxes">
              {(
                [
                  ["wifiAvailable", "Wi-Fi reported"],
                  ["wifi", "Free Wi-Fi"],
                  ["laptops", "Laptops welcome"],
                  ["open", "Open now (regular schedule)"],
                ] as const
              ).map(([key, label]) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={Boolean(effectiveFilters[key])}
                    onChange={(e) => updateFilter(key, e.target.checked)}
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="filter-dialog-footer">
              <button className="text-button" onClick={reset}>
                Reset all
              </button>
              <button className="primary" onClick={() => setFilterOpen(false)}>
                Show {visible.length} spaces
                <ArrowRight size={16} />
              </button>
            </div>
            {parsed.interpreted.length > 0 && (
              <small>
                Search filters are shown above. You can override them here or
                reset everything.
              </small>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
function Recovery({
  onDone,
  client,
}: {
  onDone: () => void;
  client: SupabaseClient | null;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="modal-backdrop">
      <section
        className="auth-dialog dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-title"
      >
        <h2 id="reset-title">Choose a new password.</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            if (!client) {
              setError("Please reopen your recovery email link.");
              setBusy(false);
              return;
            }
            const result = await client.auth.updateUser({ password });
            setBusy(false);
            if (result.error) setError(result.error.message);
            else onDone();
          }}
        >
          <label>
            New password
            <input
              autoFocus
              type="password"
              minLength={8}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="primary full" disabled={busy}>
            {busy ? "Updating…" : "Update password"}
          </button>
        </form>
      </section>
    </div>
  );
}
