import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { EXERCISES, GROUPS } from "./exercises";

// Andrea's short demo clips for the Exercise Directory, plus new moves she adds from Admin.
// Clips live in a private Storage bucket; the list lives in app_settings (no new table needed).
// Hidden from members until Andrea turns "live" on. Andrea always sees everything.
export const VIDEO_BUCKET = "exercise-videos";
const KEY = "exercise_videos";

export const SECTIONS = [...GROUPS, "Combo movements"] as const;
export type Section = (typeof SECTIONS)[number];

export type Clip = { path: string; v: number };
export type NewMove = { slug: string; name: string; group: Section; place: "home" | "gym"; how: string; added: string };
export type VideoState = { live: boolean; clips: Record<string, Clip>; moves: NewMove[] };

export async function getVideos(): Promise<VideoState> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", KEY).maybeSingle();
  try {
    const v = data?.value ? JSON.parse(data.value) : {};
    return { live: !!v.live, clips: v.clips ?? {}, moves: v.moves ?? [] };
  } catch { return { live: false, clips: {}, moves: [] }; }
}

export async function saveVideos(s: VideoState) {
  await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: JSON.stringify(s) }, { onConflict: "key" });
}

export async function ensureVideoBucket() {
  const st = supabaseAdmin().storage;
  const { data } = await st.getBucket(VIDEO_BUCKET);
  if (!data) await st.createBucket(VIDEO_BUCKET, { public: false, fileSizeLimit: 50 * 1024 * 1024 });
}

/** A link to play the clip, good for 2 hours. */
export async function clipUrl(c: Clip | undefined): Promise<string | null> {
  if (!c) return null;
  const { data } = await supabaseAdmin().storage.from(VIDEO_BUCKET).createSignedUrl(c.path, 7200);
  return data?.signedUrl ?? null;
}

export function slugify(name: string) {
  return name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "move";
}

/** A slug nobody else uses yet. */
export function freeSlug(name: string, s: VideoState) {
  const base = slugify(name);
  const used = new Set([...EXERCISES.map((e) => e.slug), ...s.moves.map((m) => m.slug)]);
  let slug = base, n = 2;
  while (used.has(slug)) slug = `${base}-${n++}`;
  return slug;
}

/** Can this viewer see the videos and new moves? */
export const canSee = (s: VideoState, admin: boolean) => admin || s.live;
