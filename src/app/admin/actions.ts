"use server";

import { revalidatePath } from "next/cache";
import { markSeen } from "@/lib/adminseen";
import { currentEmail, isAdmin, kingIds, setKing } from "@/lib/members";
import { getPackages, savePackages, torontoYmd } from "@/lib/custompkg";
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
  const typed = String(fd.get("testto") || "").trim().toLowerCase();
  const email = typed.includes("@") ? typed : await currentEmail();
  const subject = String(fd.get("subject") || "").trim() || "A note from Andrea 👑";
  const text = String(fd.get("text") || "").trim();
  if (!text) redirect("/admin?gm=empty#message");
  const why = email ? await sendGroupTest(email, subject, text) : "No email address to send the test to.";
  redirect(`/admin?gm=${why ? `testfail-${encodeURIComponent(why.slice(0, 160))}` : "test"}#message`);
}

export async function groupSendAction(fd: FormData) {
  revalidatePath("/", "layout");
  if (!(await isAdmin())) redirect("/");
  const to = String(fd.get("to") || "") as Audience | "one";
  const member = String(fd.get("member") || "");
  if (to !== "one" && !AUDIENCES.some((a) => a.id === to)) redirect("/admin?gm=error#message");
  if (to === "one" && !member) redirect("/admin?gm=who#message");
  const subject = String(fd.get("subject") || "").trim() || "A note from Andrea 👑";
  const text = String(fd.get("text") || "").trim();
  const app = fd.get("app") === "on", email = fd.get("email") === "on";
  if (!text) redirect("/admin?gm=empty#message");
  if (!app && !email) redirect("/admin?gm=how#message");
  if (fd.get("sure") !== "on") redirect("/admin?gm=sure#message");
  const s = await sendGroup(String(fd.get("id") || crypto.randomUUID()), to, subject, text, app, email, member);
  redirect(`/admin?gm=${s ? (s.toName ? `one-${encodeURIComponent(s.toName)}` : `sent-${s.count}`) : "dup"}#message`);
}

const back = (id: string) => redirect(`/admin#m-${id}`);

export async function savePackageAction(fd: FormData) {
  fresh();
  await guard();
  const id = String(fd.get("id") || "");
  if (!id) redirect("/admin");
  const all = await getPackages();
  const until = String(fd.get("until") || "").trim();
  const n = String(fd.get("sessions") || "").trim();
  const used = Math.max(0, Number(fd.get("used") || 0) || 0);
  const tier = String(fd.get("tier") || "");
  if (TIERS.includes(tier)) await supabaseAdmin().from("members").update({ tier }).eq("id", id);
  all[id] = {
    until: /^\d{4}-\d{2}-\d{2}$/.test(until) ? until : undefined,
    sessions: n && Number(n) > 0 ? Math.round(Number(n)) : undefined,
    used, note: String(fd.get("note") || "").trim() || undefined, warned: false,
  };
  await savePackages(all);
  back(id);
}

export async function packageStepAction(fd: FormData) {
  fresh();
  await guard();
  const id = String(fd.get("id") || "");
  const step = String(fd.get("step") || "");
  const all = await getPackages();
  const p = all[id];
  if (!p) back(id);
  if (step === "used") p.used = (p.used || 0) + 1;
  if (step === "unused") p.used = Math.max(0, (p.used || 0) - 1);
  if (step === "month") {
    const base = p.until && p.until > torontoYmd() ? p.until : torontoYmd();
    const d = new Date(base + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 1);
    p.until = d.toISOString().slice(0, 10); p.warned = false;
  }
  if (step === "more") { p.sessions = (p.sessions || 0) + 10; p.warned = false; }
  if (step === "end" || TIERS.includes(step)) {
    if (TIERS.includes(step)) await supabaseAdmin().from("members").update({ tier: step }).eq("id", id);
    delete all[id];
  }
  await savePackages(all);
  back(id);
}
