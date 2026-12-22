import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { BUCKET, ensureBucket } from "./vision";

// Each member's own profile photo: private (the vision bucket), seen only by her and Andrea.
// The map of who has one (and when it changed, for fresh images) lives in app_settings.
const KEY = "avatars";
export const avatarPath = (id: string) => `avatars/${id}.jpg`;

export async function avatarVersions(): Promise<Record<string, number>> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", KEY).maybeSingle();
  try { return data?.value ? JSON.parse(data.value) : {}; } catch { return {}; }
}

async function setVersion(id: string, v: number | null) {
  const all = await avatarVersions();
  if (v) all[id] = v; else delete all[id];
  await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: JSON.stringify(all) }, { onConflict: "key" });
}

export async function saveAvatar(id: string, file: File) {
  await ensureBucket();
  const up = await supabaseAdmin().storage.from(BUCKET).upload(avatarPath(id), file, { contentType: "image/jpeg", upsert: true });
  if (up.error) throw new Error(up.error.message);
  await setVersion(id, Date.now());
}

export async function removeAvatar(id: string) {
  await supabaseAdmin().storage.from(BUCKET).remove([avatarPath(id)]);
  await setVersion(id, null);
}

/** The image address for her photo, or "" if she hasn't added one. */
export function avatarUrl(id: string, versions: Record<string, number>): string {
  return versions[id] ? `/photo/${id}?v=${versions[id]}` : "";
}
