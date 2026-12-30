"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin, kingIds, type Member } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SAMPLE, draftComebackPlan, getComebackPlan, publicPart, revisePlan, saveComebackPlan, writePlan } from "@/lib/comebackplan";
import { sendPlanReady } from "@/lib/welcome";
import { notifyMember } from "@/lib/push";

const fresh = () => revalidatePath("/", "layout");

async function guard() {
  if (!(await isAdmin())) redirect("/");
}

async function member(id: string): Promise<Member | null> {
  if (id === "sample") return null;
  const { data } = await supabaseAdmin().from("members").select("*").eq("id", id).maybeSingle();
  if (!data) redirect("/admin");
  return data as Member;
}

export async function makePlanDraft(form: FormData) {
  fresh();
  await guard();
  const id = String(form.get("id"));
  const m = await member(id);
  const draft = m ? await draftComebackPlan(m) : await writePlan(SAMPLE.name, "gold", "", SAMPLE.goals, SAMPLE.answers);
  if (!draft) redirect(`/admin/plan/${id}?done=nodraft`);
  await saveComebackPlan(id, { draft });
  redirect(`/admin/plan/${id}?done=drafted`);
}

/** Called from the "Ask Claude to change it" box. Saves the change as her DRAFT straight away (so nothing is lost
 *  if the phone locks), and never sends it: what the member sees only changes when Andrea taps Send. */
export async function revisePlanAction(id: string, text: string, instruction: string): Promise<{ text?: string; error?: string; sent?: boolean }> {
  await guard();
  if (!text.trim()) return { error: "Write a first draft, or type something in the box, first." };
  const out = await revisePlan(text.slice(0, 30000), instruction.slice(0, 2000)).catch((e) => { console.error("revisePlan", e); return ""; });
  if (!out) return { error: "Claude couldn’t finish that change, so nothing was changed. Please try again." };
  if (id !== "sample") await saveComebackPlan(id, { draft: out });
  revalidatePath("/", "layout");
  return { text: out, sent: (await getComebackPlan(id))?.status === "sent" };
}

export async function savePlan(form: FormData) {
  fresh();
  await guard();
  const id = String(form.get("id"));
  const m = await member(id);
  const draft = String(form.get("draft") ?? "").slice(0, 30000);
  if (form.get("send") !== "yes" || !m) {
    await saveComebackPlan(id, { draft });
    redirect(`/admin/plan/${id}?done=saved`);
  }
  const content = publicPart(draft);
  if (!content) redirect(`/admin/plan/${id}?done=empty`);
  const old = await getComebackPlan(id);
  await saveComebackPlan(id, { draft, content, status: "sent", sent_at: old?.sent_at && old.content ? old.sent_at : new Date().toISOString() });
  await notifyMember(m.id, "plan");
  const emailed = await sendPlanReady(m.email, m.first_name, (await kingIds()).has(m.id));
  redirect(`/admin/plan/${id}?done=${emailed ? "sent" : "sent-noemail"}`);
}

/** Start the next 3 months: the review date counts from now. */
export async function restartPlanClock(form: FormData) {
  fresh();
  await guard();
  const id = String(form.get("id"));
  await saveComebackPlan(id, { sent_at: new Date().toISOString() });
  redirect(`/admin/plan/${id}?done=renewed`);
}
