"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SECTIONS, HEALTH_TITLE, OPTIONAL_SECTIONS, getOverview, healthMissing, noneKey, type Answers } from "@/lib/overview";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

export async function saveOverview(form: FormData) {
  fresh();
  const member = await currentMember();
  if (!member) redirect("/");
  // Only the sections shown on the page are updated; everything else she saved stays as it was.
  const shown = String(form.get("sections") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && SECTIONS[n]);
  const old = (await getOverview(member.id))?.answers ?? {};
  const answers: Answers = { ...old };
  for (const s of (shown.length ? shown : SECTIONS.map((_, i) => i)).map((i) => SECTIONS[i])) {
    for (const q of s.questions) {
      if (q.kind === "many") answers[q.id] = form.getAll(q.id).map(String).filter((v) => q.options.includes(v));
      else answers[q.id] = String(form.get(q.id) ?? "").slice(0, 3000);
      // "Tell us more" after a Yes (kept only when the answer is Yes).
      if ("more" in q && q.more) answers[`${q.id}_more`] = answers[q.id] === "Yes" ? String(form.get(`${q.id}_more`) ?? "").slice(0, 3000) : "";
    }
    if (!OPTIONAL_SECTIONS.includes(s.title)) answers[noneKey(s.title)] = form.get(noneKey(s.title)) ? "Nothing to add" : "";
    if (s.title === HEALTH_TITLE) answers.h_updated = new Date().toISOString();
  }
  const { error } = await supabaseAdmin()
    .from("lifestyle_overviews")
    .upsert({ member_id: member.id, answers, updated_at: new Date().toISOString() }, { onConflict: "member_id" });
  if (error) {
    console.error("save overview error", error.message);
    redirect(shown.length === 1 && SECTIONS[shown[0]].title === "Health history" ? "/health?error=1" : "/overview?error=1");
  }
  const healthShown = shown.some((i) => SECTIONS[i].title === HEALTH_TITLE);
  const left = healthMissing(answers);
  if (healthShown && left.length) redirect(`/overview?part=health&missing=${left.length}#${left[0]}`);
  if (form.get("then") === "health") redirect("/?health=saved");
  const then = String(form.get("then") ?? "");
  if (/^s\d+$/.test(then)) {
    let next = Number(then.slice(1)) + 1;
    if (SECTIONS[next]?.title === HEALTH_TITLE) next++; // Health history is its own page
    redirect(`/overview?saved=1#s${next}`);
  }
  redirect(form.get("then") === "fitness" ? "/fitness?overview=1" : "/?overview=saved");
}
