import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { overviewProgress } from "./overview";

/** When Andrea last looked at each member (kept in app_settings so no new table is needed). */
type Seen = Record<string, string>;
const KEY = "admin_seen";

export async function getSeen(): Promise<Seen> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", KEY).maybeSingle();
  try { return data ? JSON.parse(data.value) : {}; } catch { return {}; }
}

export async function markSeen(ids: string[]) {
  const seen = await getSeen();
  const now = new Date().toISOString();
  ids.forEach((id) => (seen[id] = now));
  await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: JSON.stringify(seen) }, { onConflict: "key" });
}

const LOOKBACK_DAYS = 60;

/** Short "what's new" lines per member, for anything added since Andrea last looked at her. */
export async function newSince(memberIds: string[], seen: Seen): Promise<Map<string, string[]>> {
  const db = supabaseAdmin();
  const floor = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000).toISOString();
  const since = (id: string) => (seen[id] && seen[id] > floor ? seen[id] : floor);
  const q = async (table: string, cols: string, time: string, extra?: (b: any) => any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    let b = db.from(table).select(cols).gte(time, floor).in("member_id", memberIds);
    if (extra) b = extra(b);
    const { data, error } = await b;
    return error ? [] : ((data ?? []) as unknown as Record<string, any>[]); // eslint-disable-line @typescript-eslint/no-explicit-any
  };
  const fresh = (rows: Record<string, string>[], time: string) => {
    const out = new Map<string, Record<string, string>[]>();
    rows.forEach((r) => { if (r[time] > since(r.member_id)) out.set(r.member_id, [...(out.get(r.member_id) ?? []), r]); });
    return out;
  };
  if (!memberIds.length) return new Map();
  const [ov, goals, checks, fit, plans, habits, vision, chats, myex] = await Promise.all([
    q("lifestyle_overviews", "member_id, answers, updated_at", "updated_at"),
    q("goals", "member_id, created_at", "created_at"),
    q("goal_checkins", "member_id, created_at", "created_at"),
    q("fitness_tests", "member_id, kind, updated_at", "updated_at"),
    q("weekly_plans", "member_id, updated_at", "updated_at"),
    q("habit_days", "member_id, updated_at", "updated_at"),
    q("vision_items", "member_id, created_at", "created_at"),
    q("messages", "member_id, created_at", "created_at", (b) => b.eq("role", "user").eq("hidden", false)),
    q("member_exercises", "member_id, created_at", "created_at"),
  ]);
  const out = new Map<string, string[]>();
  const add = (id: string, line: string) => out.set(id, [...(out.get(id) ?? []), line]);
  const n = (k: number, one: string, many: string) => (k === 1 ? one : `${k} ${many}`);

  fresh(ov, "updated_at").forEach((rows, id) => {
    const p = overviewProgress(rows[0].answers as never);
    add(id, p.next === null ? "📝 Finished her Lifestyle Overview" : `📝 Lifestyle Overview: ${p.done} of ${p.total} sections`);
  });
  fresh(goals, "created_at").forEach((r, id) => add(id, `🎯 ${n(r.length, "Added a goal", "new goals")}`));
  fresh(checks, "created_at").forEach((r, id) => add(id, `✅ ${n(r.length, "Goal check-in", "goal check-ins")}`));
  fresh(fit, "updated_at").forEach((r, id) => add(id, r.some((x) => x.kind === "retest") ? "💪 Week 4 retest" : "💪 Fitness test"));
  fresh(plans, "updated_at").forEach((_, id) => add(id, "🗓️ Planned her week"));
  fresh(habits, "updated_at").forEach((r, id) => add(id, `🌱 Tiny Habits (${n(r.length, "1 day", "days")})`));
  fresh(vision, "created_at").forEach((r, id) => add(id, `🖼️ Vision board (${n(r.length, "1 new piece", "new pieces")})`));
  fresh(myex, "created_at").forEach((r, id) => add(id, `🏋️ ${n(r.length, "Added her own exercise", "of her own exercises added")}`));
  fresh(chats, "created_at").forEach((r, id) => add(id, `💬 ${n(r.length, "1 message", "messages")} to the coach`));
  return out;
}
