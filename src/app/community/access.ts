import "server-only";
import { redirect } from "next/navigation";
import { currentMember, isAdmin } from "@/lib/members";
import { avatarVersions } from "@/lib/avatar";
import { settings, profiles, canJoin, outsiders, coachPhoto } from "@/lib/community";

/** Everyone who may be here: Andrea always; members once Andrea opens it. Members choose a name first. */
export async function enter(needProfile = true) {
  const [admin, member, s, profs, photos] = await Promise.all([isAdmin(), currentMember(), settings(), profiles(), avatarVersions()]);
  if (!admin && !member) redirect("/");
  if (!admin && (!s.live || !canJoin(member) || (s.banned ?? []).includes(member!.id))) redirect("/");
  const me = admin ? "andrea" : member!.id;
  if (needProfile && !admin && !profs[me]) redirect("/community/join");
  const out = await outsiders();
  // Andrea's posts show her photo (served at /photo/andrea), the letter only if she has none.
  const cp = await coachPhoto(photos);
  if (cp) { photos.andrea = cp.v; profs.andrea = { name: "Andrea", photo: true, joined: "" }; }
  return { admin, member, s, profs, photos, me, out };
}
