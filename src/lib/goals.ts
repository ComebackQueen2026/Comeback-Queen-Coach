import "server-only";
import { supabaseAdmin } from "./supabase/admin";

export type GoalKind = "physical" | "consistency" | "personal";
export type Goal = {
  id: number;
  kind: GoalKind;
  title: string;
  measure: string;
  why: string;
  target_date: string | null;
  status: "active" | "done" | "paused";
  created_at: string;
  checkins: { progress: number; note: string; created_at: string }[];
};

export const KINDS: { key: GoalKind; name: string; blurb: string; examples: string; scale: string[] }[] = [
  {
    key: "physical",
    name: "Physical health goals",
    blurb: "Something concrete you can measure in your body or fitness.",
    examples: "e.g. 10 push-ups on my toes, a 1-minute plank, walk 5 km without stopping, lower my resting heart rate",
    scale: ["Just starting", "Getting going", "Halfway", "Nearly there", "Reached it!"],
  },
  {
    key: "consistency",
    name: "Consistency goals",
    blurb: "The habits you show up for, week after week. Progress over perfection.",
    examples: "e.g. 3 workouts a week, in bed by 10:30 on weeknights, water with every meal, 5-minute gratitude each morning",
    scale: ["Missed it this week", "A few days", "About half", "Most days", "Every day!"],
  },
  {
    key: "personal",
    name: "Personal goals",
    blurb: "The life you're coming back to: confidence, relationships, boundaries, joy.",
    examples: "e.g. say no without apologizing, call a friend every Sunday, an hour a week just for me, start a new hobby",
    scale: ["Just starting", "Getting going", "Halfway", "Nearly there", "Reached it!"],
  },
];

export const LEVELS = [0, 25, 50, 75, 100];

export function levelName(kind: GoalKind, progress: number): string {
  const k = KINDS.find((x) => x.key === kind)!;
  return k.scale[Math.max(0, Math.min(4, Math.round(progress / 25)))];
}

export async function getGoals(memberId: string): Promise<Goal[]> {
  const db = supabaseAdmin();
  const { data: goals } = await db
    .from("goals")
    .select("id, kind, title, measure, why, target_date, status, created_at")
    .eq("member_id", memberId)
    .order("created_at", { ascending: true });
  if (!goals?.length) return [];
  const { data: checks } = await db
    .from("goal_checkins")
    .select("goal_id, progress, note, created_at")
    .eq("member_id", memberId)
    .order("created_at", { ascending: false })
    .limit(500);
  return goals.map((g) => ({
    ...(g as Omit<Goal, "checkins">),
    checkins: (checks ?? []).filter((c) => c.goal_id === g.id).map(({ progress, note, created_at }) => ({ progress, note, created_at })),
  }));
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Toronto" });

/** Plain-text list of her goals, for the coach, Andrea and the program writer. */
export function goalsText(goals: Goal[]): string {
  if (!goals.length) return "";
  return KINDS.map((k) => {
    const list = goals.filter((g) => g.kind === k.key && g.status !== "paused");
    if (!list.length) return "";
    return `${k.name}:\n` + list.map((g) => {
      const last = g.checkins[0];
      const bits = [
        g.status === "done" ? "REACHED" : "",
        g.measure && `measure: ${g.measure}`,
        g.target_date && `by ${g.target_date}`,
        g.why && `why it matters: ${g.why}`,
        last ? `latest check-in ${day(last.created_at)}: ${levelName(g.kind, last.progress)}${last.note ? ` ("${last.note.slice(0, 200)}")` : ""}` : "no check-ins yet",
      ].filter(Boolean);
      return `- ${g.title} (${bits.join("; ")})`;
    }).join("\n");
  }).filter(Boolean).join("\n");
}
