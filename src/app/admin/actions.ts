"use server";

import { revalidatePath } from "next/cache";
import { markSeen } from "@/lib/adminseen";
import { currentEmail, isAdmin, kingIds, setKing } from "@/lib/members";
import { AUDIENCES, sendGroup, sendGroupTest, type Audience } from "@/lib/groupmsg";
import { sendBroadcastTest } from "@/lib/broadcast";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { sendWelcome } from "@/lib/welcome";
import { setGoldPass, validGoldPass } from "@/lib/goldpass";
import { pushTo } from "@/lib/push";
import { setPushNudges } from "@/lib/pushnudge";
import { redirect } from "next/navigation";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

const TIERS = ["silver", "gold", "premium"];

async function guard() {
  if (!(await isAdmin())) throw new Error("Not allowed");
}

export async function saveMember(form: FormData) {
  fresh();
  await guard();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const tier = String(form.get("tier") ?? "silver");
  if (!email.includes("@") || !TIERS.includes(tier)) return;
  const row = {
    email,
    first_name: String(form.get("first_name") ?? "").trim(),
    last_name: String(form.get("last_name") ?? "").trim(),
    tier,
    program_start: String(form.get("program_start") || new Date().toISOString().slice(0, 10)),
    notes: String(form.get("notes") ?? "").trim(),
    active: form.get("active") !== "off",
  };
  const db = supabaseAdmin();
  const { data: existing } = await db.from("members").select("id").eq("email", email).maybeSingle();
  const { error } = await db.from("members").upsert(row, { onConflict: "email" });
  if (error) throw new Error(error.message);
  let note = existing ? "updated" : "added";
  if (!existing && form.get("welcome") === "on") {
    note = (await sendWelcome(email, row.first_name, tier)) ? "welcomed" : "added-no-email";
  }
  revalidatePath("/admin");
  redirect(`/admin?done=${note}`);
}

export async function resendWelcome(_: { sent?: string; error?: string }, form: FormData): Promise<{ sent?: string; error?: string }> {
  await guard();
  const id = String(form.get("id"));
  const { data } = await supabaseAdmin().from("members").select("email, first_name, tier").eq("id", id).maybeSingle();
  if (!data) return { error: "Couldn't find this member." };
  const ok = await sendWelcome(data.email, data.first_name, data.tier, (await kingIds()).has(id));
  if (!ok) return { error: "That didn't send. Please try again in a minute." };
  const t = new Date().toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });
  return { sent: `✅ Sent to ${data.email} at ${t}` };
}

export async function setActive(form: FormData) {
  fresh();
  await guard();
  const id = String(form.get("id"));
  const active = form.get("active") === "true";
  await supabaseAdmin().from("members").update({ active }).eq("id", id);
  revalidatePath("/admin");
}

export async function noteDone(form: FormData) {
  fresh();
  await guard();
  await supabaseAdmin().from("andrea_notes").update({ done: true }).eq("id", Number(form.get("id")));
  revalidatePath("/admin");
}

export async function sessionStatus(form: FormData) {
  fresh();
  await guard();
  const status = String(form.get("status"));
  if (!["booked", "done", "cancelled"].includes(status)) return;
  await supabaseAdmin().from("session_requests").update({ status }).eq("id", Number(form.get("id")));
  revalidatePath("/admin");
}

/** "Seen" on a member's card (or "Mark all as seen"): clears her "new" flags. */
export async function markSeenAction(form: FormData) {
  fresh();
  if (!(await isAdmin())) redirect("/");
  const ids = String(form.get("ids") ?? "").split(",").filter(Boolean);
  if (ids.length) await markSeen(ids);
  redirect("/admin#members");
}

/** Mark a member as a King (men's wording) or back to Queen. */
export async function setKingAction(form: FormData) {
  fresh();
  if (!(await isAdmin())) redirect("/");
  await setKing(String(form.get("id")), form.get("king") === "true");
  redirect("/admin#members");
}

export async function saveGoldPassAction(form: FormData) {
  fresh();
  await guard();
  const url = String(form.get("url") ?? "").trim();
  if (url && !validGoldPass(url)) redirect("/admin?done=goldpass-bad#goldpass");
  await setGoldPass(url);
  redirect("/admin?done=goldpass#goldpass");
}

export async function testDingAction(form: FormData) {
  await guard();
  const n = await pushTo(String(form.get("id")), "Comeback Queen", "🔔 This is a test ding from Andrea. Notifications work!", "/").catch(() => 0);
  redirect(`/admin?done=${n ? "ding" : "ding-none"}`);
}

export async function togglePushNudges(form: FormData) {
  fresh();
  await guard();
  await setPushNudges(form.get("on") === "on");
  redirect("/admin#dings");
}

/** Andrea's Boxing Day message: a test copy to Andrea only. */
export async function broadcastTestAction() {
  revalidatePath("/", "layout");
  if (!(await isAdmin())) redirect("/");
  const email = await currentEmail();
  const ok = email ? await sendBroadcastTest(email) : false;
  redirect(`/admin?bc=${ok ? "sent" : "error"}#boxing`);
}

export async function groupTestAction(fd: FormData) {
  revalidatePath("/", "layout");
  if (!(await isAdmin())) redirect("/");
  const email = await currentEmail();
  const subject = String(fd.get("subject") || "").trim() || "A note from Andrea 👑";
  const text = String(fd.get("text") || "").trim();
  if (!text) redirect("/admin?gm=empty#message");
  const ok = email ? await sendGroupTest(email, subject, text) : false;
  redirect(`/admin?gm=${ok ? "test" : "error"}#message`);
}

export async function groupSendAction(fd: FormData) {
  revalidatePath("/", "layout");
  if (!(await isAdmin())) redirect("/");
  const to = String(fd.get("to") || "") as Audience;
  if (!AUDIENCES.some((a) => a.id === to)) redirect("/admin?gm=error#message");
  const subject = String(fd.get("subject") || "").trim() || "A note from Andrea 👑";
  const text = String(fd.get("text") || "").trim();
  const app = fd.get("app") === "on", email = fd.get("email") === "on";
  if (!text) redirect("/admin?gm=empty#message");
  if (!app && !email) redirect("/admin?gm=how#message");
  if (fd.get("sure") !== "on") redirect("/admin?gm=sure#message");
  const s = await sendGroup(String(fd.get("id") || crypto.randomUUID()), to, subject, text, app, email);
  redirect(`/admin?gm=${s ? `sent-${s.count}` : "dup"}#message`);
}
