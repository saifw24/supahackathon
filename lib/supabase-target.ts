export const NOOK_PROJECT_HOST = "ggiqtygcxerqbwzjmmqk.supabase.co";
export function allowedSupabaseUrl(
  value: string | undefined,
): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      return undefined;
    if (
      url.protocol === "https:" &&
      url.hostname === NOOK_PROJECT_HOST &&
      !url.port
    )
      return url.origin;
    if (
      process.env.NODE_ENV !== "production" &&
      ["localhost", "127.0.0.1"].includes(url.hostname) &&
      ["http:", "https:"].includes(url.protocol)
    )
      return url.origin;
  } catch {}
  return undefined;
}
