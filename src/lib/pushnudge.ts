import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import type { Member } from "./members";
import { getOverview, healthHistoryDone, overviewComplete } from "./overview";
import { pushTo } from "./push";

// One gentle phone nudge a day at most (around noon in her own time zone), only for members
// who turned notifications on, and only once Andrea switches it on in Admin.
// Lock-screen words are warm, no guilt, and never personal. Logged in nudges as -50.

export const PUSH_NUDGES = [
  { key: "connect", when: "No message to her coach in 2 days (comes first: connection matters most)", body: "👑 How are you, really? Your coach would love to hear how today is going.", url: "/#chat" },
  { key: "overview", when: "Lifestyle Overview not finished", body: "☕ 5 minutes for you today? Pick up your Lifestyle Overview where you left off.", url: "/overview" },
  { key: "health", when: "Health history not answered", body: "🩺 3 minutes keeps you safe: please answer your Health history.", url: "/health" },
  { key: "goals", when: "No goals set yet", body: "🎯 What would make this year yours? Set your first goal.", url: "/goals" },
  { key: "checkin", when: "No goal check-in or habit ticked in 5 days", body: "💪 Did you move today? Tick it off, even 5 minutes counts.", url: "/habits" },
] as const;

const KEY = "push_nudges";
export async function pushNudgesOn(): Promise<boolean> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", KEY).maybeSingle();
  return data?.value === "on";
}
export async function setPushNudges(on: boolean) {
  await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: on ? "on" : "off" }, { onConflict: "key" });
}

const hourIn = (tz: string, now: Date) => {
  try { return Number(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(now)); } catch { return -1; }
};

/** Runs hourly from the nudge cron. */
export async function runPushNudges(members: Member[], now = new Date()): Promise<number> {
  if (!(await pushNudgesOn())) return 0;
  const db = supabaseAdmin();
  const { data: subs } = await db.from("push_subscriptions").select("member_id, tz");
  const tzOf = new Map<string, string>();
  (subs ?? []).forEach((s) => { if (!tzOf.has(s.member_id)) tzOf.set(s.member_id, s.tz || "America/Toronto"); });
  let sent = 0;
  const day = 86_400_000;
  for (const m of members) {
    const tz = tzOf.get(m.id);
    if (!tz || hourIn(tz, now) !== 12) continue;
    const { data: today } = await db.from("nudges").select("id").eq("member_id", m.id).eq("days_away", -50).gt("sent_at", new Date(now.getTime() - 20 * 3_600_000).toISOString());
    if (today?.length) continue;
    const since = (d: number) => new Date(now.getTime() - d * day).toISOString();
    const [ov, { count: goals }, { count: chats }, { count: checks }, { count: ticks }] = await Promise.all([
      getOverview(m.id),
      db.from("goals").select("id", { count: "exact", head: true }).eq("member_id", m.id).eq("status", "active"),
      db.from("messages").select("id", { count: "exact", head: true }).eq("member_id", m.id).eq("role", "user").eq("hidden", false).gt("created_at", since(2)),
      db.from("goal_checkins").select("id", { count: "exact", head: true }).eq("member_id", m.id).gt("created_at", since(5)),
      db.from("habit_days").select("member_id", { count: "exact", head: true }).eq("member_id", m.id).gt("updated_at", since(5)),
    ]);
    const pick =
      !chats ? "connect"
      : !overviewComplete(ov?.answers).done ? "overview"
      : !healthHistoryDone(ov?.answers) ? "health"
      : !goals ? "goals"
      : !checks && !ticks ? "checkin"
      : null;
    if (!pick) continue;
    const n = PUSH_NUDGES.find((x) => x.key === pick)!;
    const got = await pushTo(m.id, "Comeback Queen", m.king ? n.body.replace("Queen", "King") : n.body, n.url).catch(() => 0);
    await db.from("nudges").insert({ member_id: m.id, days_away: -50, emailed: false });
    if (got) sent++;
  }
  return sent;
}
