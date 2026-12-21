import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { supabaseAdmin } from "./supabase/admin";
import type { Member } from "./members";
import { EXERCISES } from "./exercises";
import { getGoals, goalsText } from "./goals";
import { getOverview, healthFlags } from "./overview";

export type WorkoutLog = { id: number; session_date: string; title: string; content: string; shared: boolean; updated_at: string };

/** Her workout log, newest first. null = the table isn't set up yet. */
export async function getLogs(memberId: string, onlyShared = false): Promise<WorkoutLog[] | null> {
  let q = supabaseAdmin().from("workout_logs").select("id, session_date, title, content, shared, updated_at").eq("member_id", memberId);
  if (onlyShared) q = q.eq("shared", true);
  const { data, error } = await q.order("session_date", { ascending: false }).order("id", { ascending: false });
  if (error) return null;
  return (data ?? []) as WorkoutLog[];
}

export const logDate = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-CA", { weekday: "short", month: "long", day: "numeric", year: "numeric" });

export function logsText(list: WorkoutLog[] | null, n = 3): string {
  const shared = (list ?? []).filter((l) => l.shared).slice(0, n);
  return shared.map((l) => `${l.session_date}${l.title ? ` · ${l.title}` : ""}\n${l.content.split(/\n\s*---+\s*\n/)[0].slice(0, 2500)}`).join("\n\n");
}

const anthropic = new Anthropic();
const MODEL = process.env.COACH_MODEL || "claude-opus-5-5";

/** Andrea's next session for this client, built as a gentle step up from her logged workouts. */
export async function suggestNextWorkout(m: Member, logs: WorkoutLog[]): Promise<string> {
  const [goals, overview] = await Promise.all([getGoals(m.id), getOverview(m.id)]);
  const flags = healthFlags(overview?.answers);
  const recent = logs.slice(0, 6).map((l) => `${l.session_date}${l.title ? ` · ${l.title}` : ""}\n${l.content}`).join("\n\n");
  const library = EXERCISES.map((e) => `${e.name}${e.place === "gym" ? " (gym)" : ""}`).join("; ");
  const res = await anthropic.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium" },
    system:
      "You help Andrea Page, a certified fitness coach with 27+ years' experience, plan her client's NEXT 1:1 workout from the client's workout log. " +
      "Write a short, practical session plan for Andrea (not to the client): a warm-up, the main moves with sets, reps or time and the load or version, and a cool-down. " +
      "Progress gently from the most recent sessions: change one or two things at a time (a few more reps, a little more load, a harder version, slower tempo, less rest), and keep anything that looked hard where it is. " +
      "Say briefly under each changed move what you progressed and why (from the log). Respect every health flag and anything in the log notes about pain or fatigue: never progress a move that caused pain. " +
      "Use exact names from the Exercise Directory where they fit. Plain text: lines starting with '## ' for headings and '- ' for bullets. Under 400 words. End with a line '---' and 2 or 3 short notes for Andrea (things to check in session).",
    messages: [{ role: "user", content: [
      `Client: ${m.first_name || "client"}, tier ${m.tier}.`,
      m.notes && `Andrea's notes: ${m.notes}`,
      goals.length ? `Goals:\n${goalsText(goals)}` : "",
      flags.length ? `HEALTH SCREENING FLAGS: ${flags.join("; ")}` : "",
      `Exercise Directory: ${library}`,
      `Workout log, newest first:\n${recent}`,
    ].filter(Boolean).join("\n\n") }],
  });
  if (res.stop_reason === "refusal") return "";
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}

/** Turns Andrea's spoken or rough notes into a tidy workout, following anything she asks. Returns "" if it can't. */
export async function tidyWorkout(raw: string, instruction: string, name: string): Promise<string> {
  const library = EXERCISES.map((e) => e.name).join("; ");
  const res = await anthropic.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system:
      "You are Andrea Page's assistant. She is a fitness coach logging a client's 1:1 workout, often by voice-to-text, so her notes may be rambling, out of order or have speech-to-text mistakes. " +
      "Rewrite them as a clean workout log. Keep EVERY detail she gave: each exercise, sets, reps, time, weight or band, version, rest, and every note about how it felt, pain, form cues or what to try next time. Never invent exercises, numbers or notes she didn't give. " +
      "Fix obvious speech-to-text mistakes (use exact names from her Exercise Directory when it's clearly that move), and write sets as '3 x 10, 15 lb'. " +
      "Format: plain text only. Lines starting with '## ' for section headings (for example ## Warm-up, ## Main workout, ## Cool-down, ## Notes, only the ones that apply) and '- ' for each exercise or note. No bold, no tables, no intro or sign-off. " +
      "If she gives an instruction, follow it (for example: add a finisher, make it harder for next time, split it into two days, change the title). If something she asks for needs information she didn't give, make a sensible coach's choice and mark it with '(check)'. Output only the workout.",
    messages: [{ role: "user", content: `Client: ${name || "client"}\nExercise Directory: ${library}\n\nAndrea's notes:\n${raw || "(none yet)"}${instruction ? `\n\nAndrea's instruction: ${instruction}` : ""}` }],
  });
  if (res.stop_reason === "refusal") return "";
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}
