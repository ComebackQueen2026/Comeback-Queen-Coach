"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

export async function setNudgeEmails(form: FormData) {
  fresh();
  const m = await currentMember();
  if (!m) redirect("/");
  await supabaseAdmin().from("members").update({ nudge_emails: form.get("on") === "true" }).eq("id", m.id);
  redirect("/");
}
