import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { BUCKET } from "@/lib/vision";

export const dynamic = "force-dynamic";

/** Serves one of her own vision board photos from the private bucket (same site, so it can go into a wallpaper). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const m = await currentMember();
  if (!m) return new Response("Not signed in", { status: 401 });
  const { id } = await params;
  const db = supabaseAdmin();
  const { data } = await db.from("vision_items").select("path").eq("id", Number(id)).eq("member_id", m.id).maybeSingle();
  if (!data?.path) return new Response("Not found", { status: 404 });
  const file = await db.storage.from(BUCKET).download(data.path);
  if (file.error || !file.data) return new Response("Not found", { status: 404 });
  return new Response(file.data, { headers: { "Content-Type": file.data.type || "image/jpeg", "Cache-Control": "private, max-age=86400" } });
}
