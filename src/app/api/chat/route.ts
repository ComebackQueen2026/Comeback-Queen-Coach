import { getPackage, pkgForCoach } from "@/lib/custompkg";
import Anthropic from "@anthropic-ai/sdk";
import { currentMember, todayToronto } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { COACH_INSTRUCTIONS } from "@/lib/coach/instructions.generated";
import { memberContext, OPENING_PROMPT } from "@/lib/coach/context";
import { fitnessTests } from "@/lib/fitness";
import { getOverview } from "@/lib/overview";
import { getGoals, goalsText } from "@/lib/goals";
import { getProgram, programForCoach } from "@/lib/program";
import { PLAN_TIERS, getComebackPlan, planForCoach } from "@/lib/comebackplan";
import { habitsText } from "@/lib/habits";
import { getPlan, planText } from "@/lib/weekplan";
import { getMyExercises, myExercisesText } from "@/lib/myexercises";
import { getLogs, logsText } from "@/lib/workoutlog";
import { sharedEntriesText } from "@/lib/dailyjournal";

export const runtime = "nodejs";
export const maxDuration = 60;

const anthropic = new Anthropic();
const MODEL = process.env.COACH_MODEL || "claude-opus-5-5";
const EFFORT = (process.env.COACH_EFFORT || "low") as "low" | "medium" | "high";
const HISTORY = 40; // messages sent to the coach each turn
const MAX_INPUT = 4000; // characters per member message

export async function POST(req: Request) {
  const member = await currentMember();
  if (!member) return new Response("Please sign in again.", { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { message?: string; start?: boolean };
  const text = (body.message ?? "").trim().slice(0, MAX_INPUT);
  if (!text && !body.start) return new Response("Empty message.", { status: 400 });

  const db = supabaseAdmin();
  const { data: past } = await db
    .from("messages")
    .select("role, content, created_at")
    .eq("member_id", member.id)
    .order("created_at", { ascending: false })
    .limit(HISTORY);
  const history = (past ?? []).reverse();
  const lastSeen = history.length ? new Date(history[history.length - 1].created_at) : null;

  const [tests, overview, goals, program, habits, weekPlan, myEx, logs, cbPlan, journalShared] = await Promise.all([
    fitnessTests(member.id), getOverview(member.id), getGoals(member.id),
    member.tier === "silver" ? Promise.resolve(null) : getProgram(member.id),
    habitsText(member.id, todayToronto()),
    getPlan(member.id),
    getMyExercises(member.id),
    member.tier === "silver" ? Promise.resolve(null) : getLogs(member.id, true),
    PLAN_TIERS.includes(member.tier) ? getComebackPlan(member.id) : Promise.resolve(null),
    sharedEntriesText(member.id, todayToronto()).catch(() => ""),
  ]);
  const fitness = { start: tests.start?.results, retest: tests.retest?.results };

  const userTurn = text || OPENING_PROMPT;
  await db.from("messages").insert({ member_id: member.id, role: "user", content: userTurn, hidden: !text });

  // History must start with a user turn.
  while (history.length && history[0].role !== "user") history.shift();
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
    { role: "user", content: userTurn },
  ];

  const stream = anthropic.beta.messages.stream({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: EFFORT },
    system: [
      { type: "text", text: COACH_INSTRUCTIONS, cache_control: { type: "ephemeral", ttl: "1h" } },
      { type: "text", text: memberContext(member, lastSeen, fitness, overview?.answers ?? null, goalsText(goals), [pkgForCoach(await getPackage(member.id)), programForCoach(program), planForCoach(cbPlan), habits, journalShared, planText(weekPlan) && `Her week plan (from the "Plan my week" page, /plan):\n${planText(weekPlan)}`, logsText(logs) && `Her recent workouts with Andrea (from Andrea's workout log, on her "My workouts" page, /workouts). She can repeat these on her own; don't change them, but you can suggest an easier version on a hard day:\n${logsText(logs)}`, myExercisesText(myEx) && `Her own exercises (she added these under "My exercises" in the Exercise Directory; you can suggest them, but you have no pictures for them):\n${myExercisesText(myEx)}`].filter(Boolean).join("\n")) },
    ],
    messages,
  });

  const encoder = new TextEncoder();
  const out = new ReadableStream<Uint8Array>({
    async start(controller) {
      let reply = "";
      try {
        stream.on("text", (delta) => {
          reply += delta;
          controller.enqueue(encoder.encode(delta));
        });
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" && !reply) {
          reply = "I'm not able to help with that one here. If something feels urgent or unsafe, please call or text 9-8-8, or call 911 if you're in danger. I'm still here for your comeback whenever you're ready.";
          controller.enqueue(encoder.encode(reply));
        }
      } catch (err) {
        console.error("coach error", err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : err);
        const sorry = "\n\nSorry, I lost my train of thought there. Please send that again in a moment.";
        controller.enqueue(encoder.encode(sorry));
      } finally {
        if (reply.trim()) {
          await db.from("messages").insert({ member_id: member.id, role: "assistant", content: reply });
        }
        controller.close();
      }
    },
  });

  return new Response(out, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
