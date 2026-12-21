import "server-only";
import { kingIds } from "./members";
import { supabaseAdmin } from "./supabase/admin";
import { pushTo } from "./push";

const hm = (d: Date, tz: string) => {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return { day: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour")}:${g("minute")}` };
};
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Runs every 15 minutes: nudges each habit whose reminder time just passed, unless she's already done it today. */
export async function runReminders(now = new Date()): Promise<number> {
  const db = supabaseAdmin();
  const { data: habits } = await db.from("habits").select("id, member_id, title, detail, remind_times").eq("active", true).neq("remind_times", "{}");
  if (!habits?.length) return 0;
  const { data: members } = await db.from("members").select("id, active").in("id", [...new Set(habits.map((h) => h.member_id))]);
  const activeIds = new Set((members ?? []).filter((m) => m.active).map((m) => m.id));
  const { data: subs } = await db.from("push_subscriptions").select("member_id, tz").order("created_at", { ascending: false });
  const tzOf = new Map<string, string>();
  (subs ?? []).forEach((s) => { if (!tzOf.has(s.member_id)) tzOf.set(s.member_id, s.tz); });

  const kings = await kingIds();
  let sent = 0;
  for (const h of habits) {
    if (!activeIds.has(h.member_id) || !tzOf.has(h.member_id)) continue;
    const { day, time } = hm(now, tzOf.get(h.member_id)!);
    const due = (h.remind_times as string[]).filter((t) => mins(time) >= mins(t) && mins(time) - mins(t) < 30);
    for (const at of due) {
      const { data: done } = await db.from("habit_days").select("done").eq("member_id", h.member_id).eq("day", day).maybeSingle();
      if (done?.done?.includes(h.id)) continue;
      const { error } = await db.from("reminder_log").insert({ habit_id: h.id, day, at });
      if (error) continue; // already reminded for this time today
      sent += await pushTo(h.member_id, `Tiny habit: ${h.title}`, h.detail || `One tiny step for you, ${kings.has(h.member_id) ? "King" : "Queen"}. Tap to tick it off.`);
    }
  }
  return sent;
}

/** Habits whose reminder time has passed today and aren't ticked yet, for the in-app banner. */
export function dueNow(habits: { id: number; title: string; detail: string; remind_times?: string[] }[], doneIds: number[], tz = "America/Toronto") {
  const { time } = hm(new Date(), tz);
  return habits.filter((h) => !doneIds.includes(h.id) && (h.remind_times ?? []).some((t) => mins(t) <= mins(time)));
}
