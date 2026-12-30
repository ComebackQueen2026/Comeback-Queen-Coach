"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentMember, isAdmin, currentEmail } from "@/lib/members";
import { notifyAndrea } from "@/lib/welcome";
import { pushAdmins } from "@/lib/adminpush";
import {
  settings, saveSettings, canJoin, profiles, saveProfile, getPost, savePost, deletePost, newId, spaceOf, soundsLikeCrisis, weekKey,
  type Post, type Reply,
} from "@/lib/community";

const fresh = () => revalidatePath("/", "layout");
const clean = (v: FormDataEntryValue | null, max = 1500) => String(v ?? "").replace(/\s+\n/g, "\n").trim().slice(0, max);

/** Who is posting: Andrea (any admin) posts as "Andrea · Coach"; a member as the name she chose. */
async function actor(): Promise<{ id: string; name: string; email: string; coach: boolean }> {
  if (await isAdmin()) return { id: "andrea", name: "Andrea", email: (await currentEmail()) || "", coach: true };
  const m = await currentMember();
  if (!m) redirect("/");
  const st = await settings();
  if (!st.live || !canJoin(m) || (st.banned ?? []).includes(m.id)) redirect("/");
  const p = (await profiles())[m.id];
  if (!p) redirect("/community/join");
  return { id: m.id, name: p.name, email: m.email, coach: false };
}

async function flagToAndrea(who: { name: string; email: string }, text: string) {
  // The ding says nothing personal (lock screens); the email to Andrea carries the words so she can reach out.
  await notifyAndrea(who.name, who.email, `Her post in Our Queens sounded like she may be in crisis, so it is held from the group until you look:\n\n"${text}"\n\nOpen Admin > Our Queens to message her, or show the post to the group.`,
    "🚩 Our Queens: a post needs you", "/admin#community");
}

export async function joinAction(form: FormData) {
  fresh();
  const m = await currentMember();
  const st = await settings();
  if (!m || !canJoin(m) || !st.live || (st.banned ?? []).includes(m.id)) redirect("/");
  const name = clean(form.get("name"), 30) || m.first_name || "Queen";
  const old = (await profiles())[m.id];
  await saveProfile(m.id, { name, photo: form.get("photo") === "on", joined: old?.joined || new Date().toISOString() });
  redirect(String(form.get("back") || "/community"));
}

export async function postAction(form: FormData) {
  fresh();
  const who = await actor();
  const space = spaceOf(String(form.get("space")))?.key;
  const text = clean(form.get("text"));
  if (!space) redirect("/community");
  if (!text) redirect(`/community/${space}`);
  const held = !who.coach && soundsLikeCrisis(text);
  const p: Post = { id: newId(), space, by: who.id, name: who.name, text, at: new Date().toISOString(), coach: who.coach || undefined, cheers: [], replies: [], reports: [], status: held ? "held" : "shown", flag: held ? "crisis" : undefined };
  await savePost(p);
  if (held) { await flagToAndrea(who, text); redirect(`/community/${space}?held=1`); }
  redirect(`/community/${space}?posted=1`);
}

export async function replyAction(form: FormData) {
  fresh();
  const who = await actor();
  const p = await getPost(String(form.get("id")));
  const text = clean(form.get("text"), 1000);
  if (!p || p.status === "hidden") redirect("/community");
  if (!text) redirect(`/community/p/${p.id}`);
  const held = !who.coach && soundsLikeCrisis(text);
  const r: Reply = { id: newId(), by: who.id, name: who.name, text, at: new Date().toISOString(), coach: who.coach || undefined, held: held || undefined };
  p.replies.push(r);
  await savePost(p);
  if (held) { await flagToAndrea(who, text); redirect(`/community/p/${p.id}?held=1`); }
  redirect(`/community/p/${p.id}#r-${r.id}`);
}

export async function cheerAction(form: FormData) {
  fresh();
  const who = await actor();
  const p = await getPost(String(form.get("id")));
  if (!p) redirect("/community");
  p.cheers = p.cheers.includes(who.id) ? p.cheers.filter((x) => x !== who.id) : [...p.cheers, who.id];
  await savePost(p);
  redirect(String(form.get("back") || `/community/${p.space}`) + `#p-${p.id}`);
}

export async function reportAction(form: FormData) {
  fresh();
  const who = await actor();
  const p = await getPost(String(form.get("id")));
  if (!p) redirect("/community");
  if (!p.reports.includes(who.id)) {
    p.reports.push(who.id); p.kept = false;
    await savePost(p);
    try { await pushAdmins("⚑ A post in Our Queens was reported", "/admin#community"); } catch (e) { console.error("report ding", e); }
  }
  redirect(`/community/${p.space}?reported=1`);
}

/** A woman can take down her own post (or Andrea any post). */
export async function removeOwnAction(form: FormData) {
  fresh();
  const who = await actor();
  const p = await getPost(String(form.get("id")));
  if (p && (p.by === who.id || who.coach)) await deletePost(p.id);
  redirect(`/community/${p?.space ?? ""}`);
}

// ---------- Andrea only ----------
async function mustAdmin() { if (!(await isAdmin())) redirect("/"); }

export async function moderateAction(form: FormData) {
  fresh();
  await mustAdmin();
  const p = await getPost(String(form.get("id")));
  const what = String(form.get("do"));
  const replyId = String(form.get("reply") || "");
  if (p) {
    if (replyId) {
      const r = p.replies.find((x) => x.id === replyId);
      if (r && what === "show") r.held = undefined;
      if (r && what === "hide") p.replies = p.replies.filter((x) => x.id !== replyId);
      await savePost(p);
    } else if (what === "hide") { p.status = "hidden"; await savePost(p); }
    else if (what === "keep") { p.kept = true; await savePost(p); }
    else if (what === "show") { p.status = "shown"; p.flag = undefined; await savePost(p); }
    else if (what === "delete") await deletePost(p.id);
  }
  redirect("/admin?done=community#community");
}

export async function communitySettingsAction(form: FormData) {
  fresh();
  await mustAdmin();
  const what = String(form.get("do"));
  if (what === "live") await saveSettings({ live: form.get("on") === "true" });
  if (what === "crisisnote") await saveSettings({ crisisNote: form.get("on") === "true" });
  if (what === "question") await saveSettings({ question: clean(form.get("question"), 200), questionWeek: weekKey() });
  redirect("/admin?done=community#community");
}

/** Remove a member from Our Queens (or let her back in). Her posts are hidden while she's out; the rest of the app is untouched. */
export async function banAction(form: FormData) {
  fresh();
  await mustAdmin();
  const id = String(form.get("member") || "");
  const back = String(form.get("back") || "/admin?done=community#community");
  if (!id || id === "andrea") redirect(back);
  const banned = new Set((await settings()).banned ?? []);
  if (form.get("do") === "unban") banned.delete(id);
  else { if (form.get("sure") !== "on") redirect("/admin?done=bansure#community"); banned.add(id); }
  await saveSettings({ banned: [...banned] });
  redirect(back);
}

/** Andrea's own photo for Our Queens (shown beside her posts). */
export async function uploadCoachPhoto(form: FormData): Promise<string> {
  fresh();
  await mustAdmin();
  const file = form.get("photo");
  if (!(file instanceof File) || !file.size) return "That photo didn't come through. Please try again.";
  if (file.size > 3 * 1024 * 1024 || file.type !== "image/jpeg") return "Please choose a photo (JPG or PNG).";
  const { saveAvatar } = await import("@/lib/avatar");
  try { await saveAvatar("andrea", file); } catch (e) { console.error("coach photo", e); return "That didn't save. Please try again."; }
  return "";
}
export async function removeCoachPhoto() {
  fresh();
  await mustAdmin();
  const { removeAvatar } = await import("@/lib/avatar");
  await removeAvatar("andrea");
}
