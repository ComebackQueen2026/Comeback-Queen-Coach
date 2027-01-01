"use server";

import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { planWeekStart, getPlan, cleanSchedule } from "@/lib/weekplan";
import { BY_ID, WEEK, type MealWeek } from "@/lib/meals";

const key = (id: string, week: string) => `meals:${id}:${week}`;
const str = (x: unknown, max = 80) => String(x ?? "").slice(0, max);

/** Saves her meal week (called by the page as she taps). Returns true only once it's really saved. */
export async function saveMeals(raw: string): Promise<boolean> {
  const m = await currentMember();
  if (!m || m.tier === "silver") return false;
  let v: MealWeek;
  try { v = JSON.parse(raw); } catch { return false; }
  const ok = (id: unknown, slot: string) => typeof id === "string" && BY_ID.get(id)?.slot === slot ? id : "";
  const days: MealWeek["days"] = {};
  for (const d of WEEK) {
    const x = v?.days?.[d];
    if (x) days[d] = { b: ok(x.b, "b"), l: ok(x.l, "l"), d: ok(x.d, "d"), s: (Array.isArray(x.s) ? x.s : []).map((s: unknown) => ok(s, "s")).filter(Boolean).slice(0, 4) };
  }
  const clean: MealWeek = {
    days,
    got: (Array.isArray(v.got) ? v.got : []).map((x) => str(x)).slice(0, 80),
    own: (Array.isArray(v.own) ? v.own : []).map((x) => str(x).trim()).filter(Boolean).slice(0, 40),
    prep: (Array.isArray(v.prep) ? v.prep : []).map((x) => str(x, 20)).slice(0, 20),
  };
  const { error } = await supabaseAdmin().from("app_settings").upsert({ key: key(m.id, planWeekStart()), value: JSON.stringify(clean) }, { onConflict: "key" });
  if (error) console.error("save meals", error.message);
  return !error;
}

/** Puts "Sunday food prep" on her micro schedule (every Sunday), keeping everything else she has. */
export async function addPrepToWeek(): Promise<boolean> {
  const m = await currentMember();
  if (!m) return false;
  const week = planWeekStart();
  const plan = await getPlan(m.id, week);
  if (plan.schedule.some((b) => /food prep/i.test(b.what))) return true;
  const schedule = cleanSchedule([...plan.schedule, { day: "Sun", start: "15:00", end: "16:00", what: "🍳 Sunday food prep" }]);
  const { error } = await supabaseAdmin().from("weekly_plans").upsert({
    member_id: m.id, week_start: week, feeling: plan.feeling, wins: plan.wins, struggles: plan.struggles, help: plan.help, steps: plan.steps, schedule, updated_at: new Date().toISOString(),
  });
  if (error) console.error("add prep", error.message);
  return !error;
}
