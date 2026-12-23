"use server";

import { notifyMember } from "@/lib/push";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin, kingIds, type Member } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ANDREA_NOTE, sendAndreaNote } from "@/lib/welcome";

/** Andrea's personal note to a member: shown in the member's coach chat (marked as from Andrea) and, if chosen, emailed. */
export async function sendPersonalNote(form: FormData) {
  revalidatePath("/", "layout");
  if (!(await isAdmin())) redirect("/");
  const id = String(form.get("id"));
  const note = String(form.get("note") ?? "").trim().slice(0, 4000);
  if (!note) redirect(`/admin/summary/${id}?note=empty#andrea-note`);
  const { data } = await supabaseAdmin().from("members").select("*").eq("id", id).maybeSingle();
  const m = data as Member | null;
  if (!m) redirect("/admin");
  const { error } = await supabaseAdmin().from("messages").insert({ member_id: m.id, role: "assistant", content: `${ANDREA_NOTE}\n\n${note}` });
  if (error) { console.error("personal note error", error.message); redirect(`/admin/summary/${id}?note=error#andrea-note`); }
  await notifyMember(m.id, "andrea");
  const emailed = form.get("email") === "on" ? await sendAndreaNote(m.email, m.first_name, note, (await kingIds()).has(m.id)) : false;
  redirect(`/admin/summary/${id}?note=${emailed ? "sent-emailed" : "sent"}#andrea-note`);
}
