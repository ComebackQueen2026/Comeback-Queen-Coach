"use server";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function setNudgeEmails(form: FormData) {
  const m = await currentMember();
  if (!m) redirect("/");
  await supabaseAdmin().from("members").update({ nudge_emails: form.get("on") === "true" }).eq("id", m.id);
  redirect("/");
}
