"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { notifyAndrea } from "@/lib/welcome";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

/** Gold and Premium members can send Andrea a short note from the app. */
export async function sendNoteToAndrea(form: FormData) {
  fresh();
  const member = await currentMember();
  if (!member || member.tier === "silver") redirect("/");
  const content = String(form.get("note") ?? "").trim().slice(0, 2000);
  if (!content) redirect("/");
  const { error } = await supabaseAdmin().from("andrea_notes").insert({ member_id: member.id, content });
  if (error) {
    console.error("save note error", error.message);
    redirect("/?note=error");
  }
  await notifyAndrea(member.first_name, member.email, content);
  redirect("/?note=sent");
}
