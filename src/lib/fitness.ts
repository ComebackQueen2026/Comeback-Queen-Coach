import "server-only";
import { supabaseAdmin } from "./supabase/admin";

export type Kind = "start" | "retest";
export type Trio = [number | null, number | null, number | null];
export type Results = {
  rhr_pre?: number | null;
  rhr_true?: number | null;
  wall_sit?: Trio;
  pushups?: Trio;
  pushup_version?: string;
  dead_hang?: Trio;
  no_bar?: boolean;
  plank?: Trio;
  burpees?: Trio;
  burpee_hr?: Trio;
  mobility?: Record<string, { result: "" | "pass" | "needs work"; note: string }>;
  notes?: Record<string, string>;
  reflection?: string;
};

/** Timed tests store seconds; counts store reps. */
export const TESTS = [
  { key: "wall_sit", name: "Wall sit", unit: "time", how: "Back flat on the wall, knees at about 90 degrees. Hold until you can't. Rest only 1 minute between trials (set a timer), then go again." },
  { key: "pushups", name: "Push-ups in 1 minute", unit: "reps", how: "Full, knee or wall push-ups all count. Note which version you used." },
  { key: "dead_hang", name: "Dead hang", unit: "time", how: "Hang from a pull-up bar with straight arms, feet off the floor, for as long as you can." },
  { key: "plank", name: "Plank", unit: "time", how: "Forearms or hands, body in a straight line. Stop when your hips sag or lift." },
  { key: "burpees", name: "Burpees in 1 minute", unit: "reps", how: "Step-back burpees count. Take your pulse right after each trial." },
] as const;
export type TestKey = (typeof TESTS)[number]["key"];

export const MOBILITY = [
  { key: "shoulder_left", name: "Shoulder reach, left (opposite arm behind back)" },
  { key: "shoulder_right", name: "Shoulder reach, right" },
  { key: "toe_touch", name: "Toe touch" },
  { key: "cobra", name: "Cobra" },
  { key: "hip_left", name: "Hip flexor / quad stretch, left" },
  { key: "hip_right", name: "Hip flexor / quad stretch, right" },
] as const;

export function best(t?: Trio): number | null {
  const v = ((t ?? []) as (number | null)[]).filter((x): x is number => typeof x === "number");
  return v.length ? Math.max(...v) : null;
}

export function fmt(v: number | null | undefined, unit: "time" | "reps" | "bpm"): string {
  if (v == null) return "–";
  if (unit === "time") return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
  return unit === "bpm" ? `${v} bpm` : `${v}`;
}

/** "1:30", "90", "1.30" -> seconds. */
export function parseTime(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  const m = t.match(/^(\d{1,2})[:.](\d{1,2})$/);
  if (m) return Number(m[1]) * 60 + Math.min(59, Number(m[2]));
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

export function parseNum(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

export async function fitnessTests(memberId: string): Promise<Partial<Record<Kind, { results: Results; updated_at: string }>>> {
  const { data } = await supabaseAdmin()
    .from("fitness_tests")
    .select("kind, results, updated_at")
    .eq("member_id", memberId);
  const out: Partial<Record<Kind, { results: Results; updated_at: string }>> = {};
  (data ?? []).forEach((r) => { out[r.kind as Kind] = { results: r.results as Results, updated_at: r.updated_at }; });
  return out;
}

/** A short plain-text summary for the coach. */
export function summarize(r: Results): string {
  const parts: string[] = [];
  if (r.rhr_pre != null) parts.push(`resting HR before workout ${r.rhr_pre} bpm`);
  if (r.rhr_true != null) parts.push(`true resting HR ${r.rhr_true} bpm`);
  for (const t of TESTS) {
    if (t.key === "dead_hang" && r.no_bar) { parts.push("dead hang: no bar"); continue; }
    const b = best(r[t.key]);
    if (b != null) parts.push(`${t.name.toLowerCase()} best ${fmt(b, t.unit)}${t.key === "pushups" && r.pushup_version ? ` (${r.pushup_version})` : ""}`);
  }
  const hr = best(r.burpee_hr);
  if (hr != null) parts.push(`HR after burpees up to ${hr} bpm`);
  const needs = MOBILITY.filter((m) => r.mobility?.[m.key]?.result === "needs work").map((m) => m.name.split(" (")[0].toLowerCase());
  if (needs.length) parts.push(`mobility needs work: ${needs.join(", ")}`);
  return parts.join("; ") || "nothing recorded yet";
}
