import "server-only";
import { redirect } from "next/navigation";
import { currentMember, isAdmin } from "@/lib/members";
import { avatarVersions } from "@/lib/avatar";
import { settings, profiles } from "@/lib/community";

/** Everyone who may be here: Andrea always; members once Andrea opens it. Members choose a name first. */
export async function enter(needProfile = true) {
  const [admin, member, s, profs, photos] = await Promise.all([isAdmin(), currentMember(), settings(), profiles(), avatarVersions()]);
  if (!admin && !member) redirect("/");
  if (!admin && !s.live) redirect("/");
  const me = admin ? "andrea" : member!.id;
  if (needProfile && !admin && !profs[me]) redirect("/community/join");
  return { admin, member, s, profs, photos, me };
}
