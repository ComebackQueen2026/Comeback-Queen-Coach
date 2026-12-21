"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { DAYS, planWeekStart, type Block, type Step } from "@/lib/weekplan";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

const s = (f: FormData, k: string, max = 1000) => String(f.get(k) ?? "").trim().slice(0, max);

export async function savePlan(form: FormData) {
  fresh();
  const m = await currentMember();
  if (!m) redirect("/");
  const week = planWeekStart();
  const feeling = Number(form.get("feeling"));

  const ids = form.getAll("goal_id").map(String);
  const labels = form.getAll("goal_label").map(String);
  const stepTexts = form.getAll("step").map(String);
  const steps: Step[] = stepTexts.map((t, i) => ({ goal_id: Number(ids[i]) || null, label: (labels[i] ?? "").slice(0, 200), step: t.trim().slice(0, 500) })).filter((x) => x.step);

  const days = form.getAll("b_day").map(String), starts = form.getAll("b_start").map(String), ends = form.getAll("b_end").map(String), whats = form.getAll("b_what").map(String);
  const schedule: Block[] = whats.map((w, i) => ({
    day: DAYS.includes(days[i]) ? days[i] : "Every day",
    start: /^\d\d:\d\d$/.test(starts[i] ?? "") ? starts[i] : "",
    end: /^\d\d:\d\d$/.test(ends[i] ?? "") ? ends[i] : "",
    what: w.trim().slice(0, 120),
  })).filter((b) => b.what).slice(0, 60);
  const order = (b: Block) => `${String(DAYS.indexOf(b.day)).padStart(2, "0")}${b.start || "99"}`;
  schedule.sort((a, b) => order(a).localeCompare(order(b)));

  const { error } = await supabaseAdmin().from("weekly_plans").upsert({
    member_id: m.id, week_start: week,
    feeling: feeling >= 1 && feeling <= 5 ? feeling : null,
    wins: s(form, "wins"), struggles: s(form, "struggles"), help: s(form, "help"),
    steps, schedule, updated_at: new Date().toISOString(),
  });
  if (error) { console.error("save plan error", error.message); redirect("/plan?e=save"); }
  redirect("/plan?saved=1");
}

export async function setSundayEmails(form: FormData) {
  fresh();
  const m = await currentMember();
  if (!m) redirect("/");
  await supabaseAdmin().from("members").update({ sunday_emails: form.get("on") === "1" }).eq("id", m.id);
  redirect("/plan?saved=email#emails");
}
