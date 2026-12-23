import "server-only";
import { supabaseAdmin } from "./supabase/admin";

// The digital Comeback Queen Journal (a paid product): kept in a private Storage bucket and
// handed out only to signed-in members through a short-lived link. Andrea replaces it from Admin.
export const FILES_BUCKET = "member-files";
export const JOURNAL_PATH = "journal/comeback-queen-journal.pdf";
const KEY = "journal_file";

export async function ensureFilesBucket() {
  const st = supabaseAdmin().storage;
  const { data } = await st.getBucket(FILES_BUCKET);
  if (!data) await st.createBucket(FILES_BUCKET, { public: false, fileSizeLimit: 60 * 1024 * 1024 });
}

export async function journalInfo(): Promise<{ uploaded_at: string; size: number } | null> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", KEY).maybeSingle();
  try { return data?.value ? JSON.parse(data.value) : null; } catch { return null; }
}

export async function setJournalInfo(size: number) {
  await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: JSON.stringify({ uploaded_at: new Date().toISOString(), size }) }, { onConflict: "key" });
}

/** A download link that works for 10 minutes. */
export async function journalLink(): Promise<string | null> {
  const { data } = await supabaseAdmin().storage.from(FILES_BUCKET).createSignedUrl(JOURNAL_PATH, 600, { download: "Comeback Queen Journal.pdf" });
  return data?.signedUrl ?? null;
}
