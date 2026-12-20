import "server-only";
import { supabaseAdmin } from "./supabase/admin";

export type VisionItem = { id: number; kind: "photo" | "words"; text: string; path: string | null };
export const BUCKET = "vision";
export const MAX_ITEMS = 16;

export const WORD_IDEAS = [
  "I deserve to thrive", "Strong", "Rested", "Calm", "Confident", "Present", "Joy",
  "Healthy and energized", "I keep my promises to myself", "Comeback Queen", "Peace", "Adventure",
];

/** Her vision board, or null if the board isn't set up in the database yet. */
export async function getVision(memberId: string): Promise<VisionItem[] | null> {
  const { data, error } = await supabaseAdmin().from("vision_items").select("id, kind, text, path").eq("member_id", memberId).order("sort").order("id");
  if (error) return null;
  return (data ?? []) as VisionItem[];
}

/** Makes the private photo bucket the first time it's needed. */
export async function ensureBucket() {
  const st = supabaseAdmin().storage;
  const { data } = await st.getBucket(BUCKET);
  if (!data) await st.createBucket(BUCKET, { public: false, fileSizeLimit: 8 * 1024 * 1024 });
}
