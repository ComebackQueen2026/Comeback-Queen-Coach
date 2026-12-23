"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { FILES_BUCKET, JOURNAL_PATH, ensureFilesBucket, setJournalInfo } from "@/lib/journal";

/** A one-time upload link, so the big PDF goes straight from Andrea's computer to private storage. */
export async function journalUploadUrl(): Promise<{ path?: string; token?: string; error?: string }> {
  if (!(await isAdmin())) redirect("/");
  await ensureFilesBucket();
  const { data, error } = await supabaseAdmin().storage.from(FILES_BUCKET).createSignedUploadUrl(JOURNAL_PATH, { upsert: true });
  if (error || !data) return { error: "Couldn't start the upload. Please try again." };
  return { path: data.path, token: data.token };
}

export async function journalUploaded(size: number) {
  if (!(await isAdmin())) redirect("/");
  await setJournalInfo(size);
  revalidatePath("/", "layout");
}
