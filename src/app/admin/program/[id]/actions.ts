"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { isAdmin, kingIds, type Member } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { draftProgram, getProgram } from "@/lib/program";
import { sendProgramReady } from "@/lib/welcome";
import { notifyMember } from "@/lib/push";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

async function member(id: string): Promise<Member> {
  if (!(await isAdmin())) redirect("/");
  const { data } = await supabaseAdmin().from("members").select("*").eq("id", id).maybeSingle();
  if (!data) redirect("/admin");
  return data as Member;
}

async function save(memberId: string, fields: Record<string, unknown>) {
  const now = new Date().toISOString();
  const db = supabaseAdmin().from("custom_programs");
  const existing = await getProgram(memberId);
  if (existing) await db.update({ ...fields, updated_at: now }).eq("member_id", memberId);
  else await db.insert({ member_id: memberId, status: "requested", ...fields, updated_at: now });
}

const PREV = (id: string) => `program_prev:${id}`;
/** The draft she had before Claude wrote a new one, so "Write a new draft" can always be undone. */
export async function previousDraft(id: string): Promise<string> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", PREV(id)).maybeSingle();
  return data?.value ?? "";
}

export async function makeDraft(form: FormData) {
  fresh();
  const m = await member(String(form.get("id")));
  const before = (await getProgram(m.id))?.draft;
  if (before?.trim()) await supabaseAdmin().from("app_settings").upsert({ key: PREV(m.id), value: before }, { onConflict: "key" });
  const draft = await draftProgram(m, await getProgram(m.id));
  if (!draft) redirect(`/admin/program/${m.id}?done=nodraft`);
  await save(m.id, { draft });
  redirect(`/admin/program/${m.id}?done=drafted`);
}

export async function saveDraft(form: FormData) {
  fresh();
  const m = await member(String(form.get("id")));
  const draft = String(form.get("draft") ?? "").slice(0, 30000);
  if (form.get("send") !== "yes") {
    await save(m.id, { draft });
    redirect(`/admin/program/${m.id}?done=saved`);
  }
  // Her notes stay with Andrea: everything from a line of only '---' down is left out.
  const content = draft.split(/\n-{3,}\s*\n/)[0].trim();
  if (!content) redirect(`/admin/program/${m.id}?done=empty`);
  await save(m.id, { draft, content, status: "sent", sent_at: new Date().toISOString() });
  await notifyMember(m.id, "program");
  const emailed = await sendProgramReady(m.email, m.first_name, (await kingIds()).has(m.id));
  redirect(`/admin/program/${m.id}?done=${emailed ? "sent" : "sent-noemail"}`);
}

/** Saves the box as her draft while Andrea types. Never sends anything. */
export async function autosaveProgram(id: string, draft: string): Promise<boolean> {
  const m = await member(id);
  await save(m.id, { draft: draft.slice(0, 30000) });
  fresh();
  return true;
}

/** Puts back the draft from before the last "Write a new draft" (and keeps the newer one, so she can swap back). */
export async function restorePrevious(form: FormData) {
  fresh();
  const m = await member(String(form.get("id")));
  const prev = await previousDraft(m.id);
  if (prev) {
    const now = (await getProgram(m.id))?.draft ?? "";
    await save(m.id, { draft: prev });
    if (now.trim()) await supabaseAdmin().from("app_settings").upsert({ key: PREV(m.id), value: now }, { onConflict: "key" });
  }
  redirect(`/admin/program/${m.id}?done=restored`);
}
