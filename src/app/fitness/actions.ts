"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { MOBILITY, TESTS, parseNum, parseTime, type Results, type Trio } from "@/lib/fitness";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function saveFitness(form: FormData) {
  fresh();
  const member = await currentMember();
  if (!member) redirect("/");
  const kind = str(form, "kind") === "retest" ? "retest" : "start";

  const trio = (key: string, parse: (s: string) => number | null): Trio =>
    [1, 2, 3].map((i) => parse(str(form, `${key}_${i}`))) as Trio;

  const r: Results = {
    rhr_pre: parseNum(str(form, "rhr_pre")),
    rhr_true: parseNum(str(form, "rhr_true")),
    pushup_version: str(form, "pushup_version").slice(0, 40),
    no_bar: form.get("no_bar") === "on",
    burpee_hr: trio("burpee_hr", parseNum),
    mobility: {},
    notes: {},
    reflection: str(form, "reflection").slice(0, 2000),
  };
  for (const t of TESTS) {
    r[t.key] = trio(t.key, t.unit === "time" ? parseTime : parseNum);
    r.notes![t.key] = str(form, `note_${t.key}`).slice(0, 300);
  }
  for (const m of MOBILITY) {
    const v = str(form, `mob_${m.key}`);
    r.mobility![m.key] = { result: v === "pass" || v === "needs work" ? v : "", note: str(form, `mobnote_${m.key}`).slice(0, 300) };
  }

  const { error } = await supabaseAdmin()
    .from("fitness_tests")
    .upsert({ member_id: member.id, kind, results: r, updated_at: new Date().toISOString() }, { onConflict: "member_id,kind" });
  if (error) {
    console.error("save fitness error", error.message);
    redirect(`/fitness/test?kind=${kind}&error=1`);
  }
  redirect("/fitness?saved=1");
}
