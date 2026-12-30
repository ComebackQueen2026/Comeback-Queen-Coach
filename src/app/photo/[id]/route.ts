import { currentMember, isAdmin } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { BUCKET } from "@/lib/vision";
import { avatarPath } from "@/lib/avatar";
import { profiles, settings, canJoin, coachPhoto } from "@/lib/community";
import { avatarVersions } from "@/lib/avatar";

export const dynamic = "force-dynamic";

/** A member's profile photo: only she and Andrea can see it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await currentMember();
  // Others in Our Queens may see it only if she chose "Show my profile photo" there.
  const shared = async () => canJoin(m) && (await profiles())[id]?.photo === true && (await settings()).live && !((await settings()).banned ?? []).includes(id);
  if (id !== "andrea" && !(m?.id === id || (await isAdmin()) || (await shared()))) return new Response("Not allowed", { status: 403 });
  let key = id;
  if (id === "andrea") {
    // Andrea's coach photo: any Gold/Premium member (or an admin) may see it.
    if (!((await isAdmin()) || canJoin(m))) return new Response("Not allowed", { status: 403 });
    const cp = await coachPhoto(await avatarVersions());
    if (!cp) return new Response("Not found", { status: 404 });
    key = cp.key;
  }
  const file = await supabaseAdmin().storage.from(BUCKET).download(avatarPath(key));
  if (file.error || !file.data) return new Response("Not found", { status: 404 });
  return new Response(file.data, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=604800" } });
}
