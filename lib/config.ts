// Keep the bundled catalog, browser-first preferences and local recommendations.
// Optional account preference sync is independent of this mode selection.
export const DEMO_MODE = process.env.NEXT_PUBLIC_NOOK_MODE !== "connected";
