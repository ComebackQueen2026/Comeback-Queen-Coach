"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SECTIONS, type Answers } from "@/lib/overview";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

export async function saveOverview(form: FormData) {
  fresh();
  const member = await currentMember();
  if (!member) redirect("/");
  const answers: Answers = {};
  for (const s of SECTIONS) {
    for (const q of s.questions) {
      if (q.kind === "many") answers[q.id] = form.getAll(q.id).map(String).filter((v) => q.options.includes(v));
      else answers[q.id] = String(form.get(q.id) ?? "").slice(0, 3000);
    }
  }
  const { error } = await supabaseAdmin()
    .from("lifestyle_overviews")
    .upsert({ member_id: member.id, answers, updated_at: new Date().toISOString() }, { onConflict: "member_id" });
  if (error) {
    console.error("save overview error", error.message);
    redirect("/overview?error=1");
  }
  const then = String(form.get("then") ?? "");
  if (/^s\d+$/.test(then)) redirect(`/overview?saved=1#s${Number(then.slice(1)) + 1}`);
  redirect(form.get("then") === "fitness" ? "/fitness?overview=1" : "/?overview=saved");
}
