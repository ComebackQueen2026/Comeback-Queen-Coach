import "server-only";
import { kingIds } from "./members";
import { supabaseAdmin } from "./supabase/admin";
import { pushTo } from "./push";
import { thisWeekStart, type Block } from "./weekplan";

const hm = (d: Date, tz: string) => {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return { day: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour")}:${g("minute")}` };
};
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Runs every 15 minutes: nudges each habit whose reminder time just passed, unless she's already done it today. */
export async function runReminders(now = new Date()): Promise<number> {
  const db = supabaseAdmin();
  const fromPlans = await scheduleReminders(now).catch((e) => { console.error("schedule reminders", e); return 0; });
  const { data: habits } = await db.from("habits").select("id, member_id, title, detail, remind_times").eq("active", true).neq("remind_times", "{}");
  if (!habits?.length) return fromPlans;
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
  return sent + fromPlans;
}

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const onDay = (b: Block, d: string) => b.day === d || b.day === "Every day" || (b.day === "Weekdays" && !["Sat", "Sun"].includes(d)) || (b.day === "Weekend" && ["Sat", "Sun"].includes(d));

/** Micro schedule items she asked to be reminded about ("🔔 Remind me"). The ding never shows what she wrote (privacy). */
async function scheduleReminders(now: Date): Promise<number> {
  const db = supabaseAdmin();
  const week = thisWeekStart(now);
  const old = new Date(Date.parse(week + "T12:00:00Z") - 56 * 86_400_000).toISOString().slice(0, 10);
  const { data: plans } = await db.from("weekly_plans").select("member_id, week_start, schedule").lte("week_start", week).gte("week_start", old).order("week_start", { ascending: false });
  if (!plans?.length) return 0;
  const latest = new Map<string, { week_start: string; schedule: Block[] }>();
  for (const p of plans) if (!latest.has(p.member_id)) latest.set(p.member_id, p);
  const want = [...latest.entries()].filter(([, p]) => (p.schedule ?? []).some((b) => typeof b.remind === "number"));
  if (!want.length) return 0;
  const ids = want.map(([id]) => id);
  const [{ data: members }, { data: subs }, { data: logs }] = await Promise.all([
    db.from("members").select("id, active").in("id", ids),
    db.from("push_subscriptions").select("member_id, tz").in("member_id", ids).order("created_at", { ascending: false }),
    db.from("app_settings").select("key, value").in("key", ids.map((id) => `sr:${id}`)),
  ]);
  const active = new Set((members ?? []).filter((m) => m.active).map((m) => m.id));
  const tzOf = new Map<string, string>();
  (subs ?? []).forEach((s) => { if (!tzOf.has(s.member_id)) tzOf.set(s.member_id, s.tz || "America/Toronto"); });
  const logOf = new Map((logs ?? []).map((r) => [String(r.key).slice(3), (() => { try { return JSON.parse(r.value) as { day: string; sent: string[] }; } catch { return null; } })()]));
  let sent = 0;
  for (const [id, p] of want) {
    if (!active.has(id) || !tzOf.has(id)) continue;
    const tz = tzOf.get(id)!;
    const { day, time } = hm(now, tz);
    const wd = WD[new Date(day + "T12:00:00Z").getUTCDay()];
    const log = logOf.get(id);
    const done = log?.day === day ? log.sent : [];
    const fresh: string[] = [];
    for (const b of (p.schedule ?? [])) {
      if (typeof b.remind !== "number" || !/^\d\d:\d\d$/.test(b.start) || !onDay(b, wd)) continue;
      if (b.once && p.week_start !== week) continue;
      const at = mins(b.start) - b.remind;
      const key = `${b.start}|${b.what}`;
      if (at < 0 || mins(time) < at || mins(time) - at >= 30 || done.includes(key)) continue;
      fresh.push(key);
      const when = b.remind === 0 ? "now" : b.remind === 60 ? "in 1 hour" : `in ${b.remind} minutes`;
      sent += await pushTo(id, "👑 Time for you", `Something you planned for yourself starts ${when}. Tap to see it.`, "/plan?tab=week");
    }
    if (fresh.length) await db.from("app_settings").upsert({ key: `sr:${id}`, value: JSON.stringify({ day, sent: [...done, ...fresh] }) }, { onConflict: "key" });
  }
  return sent;
}

/** Habits whose reminder time has passed today and aren't ticked yet, for the in-app banner. */
export function dueNow(habits: { id: number; title: string; detail: string; remind_times?: string[] }[], doneIds: number[], tz = "America/Toronto") {
  const { time } = hm(new Date(), tz);
  return habits.filter((h) => !doneIds.includes(h.id) && (h.remind_times ?? []).some((t) => mins(t) <= mins(time)));
}
