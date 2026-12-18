/** The Supabase project address, trimmed to just https://<project>.supabase.co even if a longer API address was pasted. */
export function supabaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  try {
    return new URL(raw).origin;
  } catch {
    return raw;
  }
}
