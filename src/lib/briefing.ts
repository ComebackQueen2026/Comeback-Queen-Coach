import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "./supabase/admin";
import { todayToronto, type Member } from "./members";
import { planWeekStart } from "./weekplan";
import { classify, type Facts, type Row } from "./briefingrules";

// The key that lets Claude read the briefing. Only its fingerprint is stored; the key is shown to Andrea once.
const KEY = "briefing_key_hash";
const DAY = 86_400_000;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function hasBriefingKey(): Promise<boolean> {
  const { data } = await supabaseAdmin().from("app_settings").select("key").eq("key", KEY).maybeSingle();
  return !!data;
}

export async function newBriefingKey(): Promise<string> {
  const key = `cqb_${randomBytes(32).toString("base64url")}`;
  const { error } = await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: sha(key) }, { onConflict: "key" });
  if (error) throw new Error(error.message);
  return key;
}

export async function removeBriefingKey() {
  const { error } = await supabaseAdmin().from("app_settings").delete().eq("key", KEY);
  if (error) throw new Error(error.message);
}

export async function validBriefingKey(given: string): Promise<boolean> {
  if (!given) return false;
  const { data, error } = await supabaseAdmin().from("app_settings").select("value").eq("key", KEY).maybeSingle();
  if (error || typeof data?.value !== "string") return false;
  const a = Buffer.from(sha(given)), b = Buffer.from(data.value);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Returns the rows, or stops the whole briefing: a failed read must never look like a quiet client. */
function rows<T>(r: { data: T[] | null; error: { message: string } | null }): T[] {
  if (r.error) throw new Error(r.error.message);
  return r.data ?? [];
}

const avg = (n: (number | null)[]) => {
  const v = n.filter((x): x is number => x !== null);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
};
const torontoDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto" });

async function facts(m: Member & { created_at: string }, now: Date): Promise<Facts> {
  const db = supabaseAdmin();
  const ago = (d: number) => new Date(now.getTime() - d * DAY).toISOString();
  const latest = (table: string, col: string) => db.from(table).select(col).eq("member_id", m.id).order(col, { ascending: false }).limit(1);
  const [msgs, checks, habits, plans, goals, notes, sessions, program, nudges, lastMsg, lastCheck, lastHabit, lastPlan] = await Promise.all([
    db.from("messages").select("created_at").eq("member_id", m.id).eq("role", "user").eq("hidden", false).gte("created_at", ago(14)).order("created_at", { ascending: false }).limit(1000),
    db.from("goal_checkins").select("goal_id, progress, created_at").eq("member_id", m.id).order("created_at", { ascending: false }).limit(500),
    db.from("habit_days").select("day, mood, energy").eq("member_id", m.id).gte("day", torontoDay(ago(13))),
    db.from("weekly_plans").select("week_start, feeling, updated_at").eq("member_id", m.id).order("week_start", { ascending: false }).limit(2),
    db.from("goals").select("status, updated_at").eq("member_id", m.id),
    db.from("andrea_notes").select("id").eq("member_id", m.id).eq("done", false),
    db.from("session_requests").select("id").eq("member_id", m.id).eq("status", "requested"),
    db.from("custom_programs").select("member_id").eq("member_id", m.id).eq("status", "requested"),
    db.from("nudges").select("sent_at").eq("member_id", m.id).gte("days_away", 0).order("sent_at", { ascending: false }).limit(20),
    db.from("messages").select("created_at").eq("member_id", m.id).eq("role", "user").eq("hidden", false).order("created_at", { ascending: false }).limit(1),
    latest("goal_checkins", "created_at"), latest("habit_days", "updated_at"), latest("weekly_plans", "updated_at"),
  ]);
  const messages = rows(msgs), checkins = rows(checks), habitDays = rows(habits), planRows = rows(plans), goalRows = rows(goals);

  const times = [...rows(lastMsg), ...rows(lastCheck), ...rows(lastHabit), ...rows(lastPlan)]
    .map((r) => { const o = r as { created_at?: string; updated_at?: string }; return new Date((o.created_at ?? o.updated_at)!).getTime(); });
  const last = times.length ? Math.max(...times) : null;

  // Different Toronto days with activity: this week (last 7 days) and the week before.
  const split = torontoDay(ago(6)), oldest = torontoDay(ago(13));
  const days = new Set([
    ...messages.map((r) => torontoDay(r.created_at)),
    ...checkins.map((r) => torontoDay(r.created_at)),
    ...planRows.map((r) => torontoDay(r.updated_at)),
    ...habitDays.map((r) => r.day as string),
  ]);
  const thisWeek = habitDays.filter((r) => r.day >= split);

  // Goals whose newest check-in is from this week and is higher than the one before it.
  const byGoal = new Map<number, { progress: number; created_at: string }[]>();
  checkins.forEach((c) => byGoal.set(c.goal_id, [...(byGoal.get(c.goal_id) ?? []), c]));
  const goalsUp = [...byGoal.values()].filter((c) => c.length > 1 && c[0].created_at >= ago(7) && c[0].progress > c[1].progress).length;
  const recentPlan = planRows.find((p) => p.feeling !== null && p.updated_at >= ago(8));

  return {
    name: [m.first_name, m.last_name ? m.last_name[0] + "." : ""].filter(Boolean).join(" ") || "Member with no name",
    tier: m.tier,
    joined: torontoDay(m.created_at),
    quietDays: last === null ? null : Math.max(0, Math.floor((now.getTime() - last) / DAY)),
    activeDays: [...days].filter((d) => d >= split).length,
    activeDaysBefore: [...days].filter((d) => d < split && d >= oldest).length,
    messages: messages.filter((r) => r.created_at >= ago(7)).length,
    goalsActive: goalRows.filter((g) => g.status === "active").length,
    goalsReached: goalRows.filter((g) => g.status === "done" && g.updated_at >= ago(7)).length,
    goalsUp,
    plannedThisWeek: planRows.some((p) => p.week_start === planWeekStart(now)),
    weekFeeling: recentPlan?.feeling ?? null,
    avgMood: avg(thisWeek.map((r) => r.mood)),
    avgEnergy: avg(thisWeek.map((r) => r.energy)),
    notesWaiting: rows(notes).length,
    sessionsWaiting: rows(sessions).length,
    programWaiting: rows(program).length > 0,
    checkinsUnanswered: last === null ? 0 : rows(nudges).filter((n) => new Date(n.sent_at).getTime() > last).length,
  };
}

export async function getBriefing(now = new Date()): Promise<{ date: string; members: Row[] }> {
  const members = rows(await supabaseAdmin().from("members").select("*").eq("active", true).order("first_name")) as (Member & { created_at: string })[];
  const out: Row[] = [];
  for (let i = 0; i < members.length; i += 5) {
    out.push(...(await Promise.all(members.slice(i, i + 5).map((m) => facts(m, now)))).map(classify));
  }
  return { date: todayToronto(), members: out };
}
