import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { supabaseAdmin } from "./supabase/admin";
import type { Member } from "./members";
import { getGoals, goalsText } from "./goals";
import { getOverview, healthFlags, healthText, overviewText } from "./overview";
import { fitnessTests, summarize } from "./fitness";
import { EXERCISES, WORKOUTS } from "./exercises";
import { getLogs } from "./workoutlog";

export type ProgramRequest = {
  focus?: string;
  days?: string;
  minutes?: string;
  equipment?: string[];
  likes?: string[];
  limits?: string;
};
export type CustomProgram = {
  member_id: string;
  request: ProgramRequest;
  draft: string;
  content: string;
  status: "requested" | "sent";
  requested_at: string;
  sent_at: string | null;
};

export const EQUIPMENT = ["Dumbbells", "Resistance band", "Sturdy chair", "Mat", "Step or stairs", "Pull-up bar", "Gym access", "Nothing yet"];
export const LIKES = ["Strength training", "Walking", "Cardio", "Yoga or stretching", "Andrea's live classes", "Dancing", "Outdoors"];

export async function getProgram(memberId: string): Promise<CustomProgram | null> {
  const { data } = await supabaseAdmin().from("custom_programs").select("*").eq("member_id", memberId).maybeSingle();
  return (data as CustomProgram) ?? null;
}

export function requestText(r: ProgramRequest): string {
  return [
    r.focus && `What she wants most: ${r.focus}`,
    r.days && `Days per week: ${r.days}`,
    r.minutes && `Minutes per session: ${r.minutes}`,
    r.equipment?.length && `Equipment: ${r.equipment.join(", ")}`,
    r.likes?.length && `Enjoys: ${r.likes.join(", ")}`,
    r.limits && `To work around: ${r.limits}`,
  ].filter(Boolean).join("\n");
}

const anthropic = new Anthropic();
const MODEL = process.env.COACH_MODEL || "claude-opus-5-5";

/** A first draft of a custom program for Andrea to edit before she sends it. */
export async function draftProgram(m: Member, p: CustomProgram | null): Promise<string> {
  const [goals, overview, tests, logs] = await Promise.all([getGoals(m.id), getOverview(m.id), fitnessTests(m.id), getLogs(m.id)]);
  const flags = healthFlags(overview?.answers);
  const library = EXERCISES.map((e) => `${e.name} [${e.group}${e.place === "gym" ? ", gym" : ""}]`).join("; ");
  const workouts = Object.entries(WORKOUTS).map(([n, w]) => `Workout ${n}: ${w}`).join("; ");
  const facts = [
    `Client: ${m.first_name || "(no name)"}, tier ${m.tier}.` + (m.tier === "premium" ? " PREMIUM: Andrea designs this with the client personally in their 1:1 sessions; this draft is her starting point, so in your notes for Andrea also list questions to explore with her in session." : ""),
    m.notes && `Andrea's notes: ${m.notes}`,
    p && `Her program request:\n${requestText(p.request)}`,
    goals.length ? `Her goals:\n${goalsText(goals)}` : "She hasn't set goals in the app yet.",
    tests.start && `Starting fitness test: ${summarize(tests.start.results)}`,
    tests.retest && `Week 4 retest: ${summarize(tests.retest.results)}`,
    flags.length && `HEALTH SCREENING FLAGS: ${flags.join("; ")}`,
    overview && `Health history:\n${healthText(overview.answers)}`,
    overview && `Lifestyle Overview:\n${overviewText(overview.answers)}`,
    logs?.length && `Her workout log with Andrea (newest first; build on what she has already done):\n${logs.slice(0, 6).map((l) => `${l.session_date}${l.title ? ` · ${l.title}` : ""}\n${l.content.slice(0, 2000)}`).join("\n\n")}`,
  ].filter(Boolean).join("\n\n");

  const res = await anthropic.beta.messages.create({
    model: MODEL,
    max_tokens: 12000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium" },
    system:
      "You draft a 4-week custom program for Andrea Page, a certified fitness coach with 27+ years' experience (The Comeback Queen Project), for one of her Gold or Premium clients. " +
      "Andrea will review and edit it before the client sees it, so write it as Andrea speaking warmly to the client (\"you\"), in plain everyday words, encouraging, never about weight loss or appearance.\n\n" +
      "Make it truly individual. Read everything you are given about her: her goals (physical, consistency and personal), her Lifestyle Overview (support, sleep, days, work, food, stress, habits, relationships, what fills her up, her strengths) and her health history. " +
      "Let those details shape the plan in specific, nuanced ways: when in her day she trains, session length on hard days, sleep and stress steps, who can support her, what she already does well, foods or habits she named, and personal steps that serve her own personal goals. Name these links so she can feel it was built for her.\n\n" +
      "Approach: calibrate how trauma- and grief-informed the language is to what she has actually shared. If she shared loss, trauma, abuse, divorce or a hard season, be gentle and trauma-informed: offer choice and control, predictable structure, body-safe options, permission to rest, and acknowledge her experience softly without dwelling on it or naming details she didn't. If she hasn't shared anything like that, don't use trauma, healing or grief words at all; write as an upbeat, practical, accountable coach. Either way, she is capable and in charge of her choices.\n\n" +
      "Health: respect every health history answer. With any screening flag, injury, pain, pregnancy/postpartum or pelvic floor item, keep exercise gentle, pick the easier options, avoid moves that conflict, and add one line asking her to check with her doctor before starting. Never diagnose or give medical or supplement advice.\n\n" +
      "Training: respect her days per week, minutes, equipment, likes and limits, and her fitness test results (start where she is, progress gently week to week). Use moves from Andrea's Exercise Directory by their exact names where you can (each name becomes a link she can tap in the app). Andrea's 10 workouts can inspire a session, but she can't open them anywhere, so never just write 'based on Workout 3': always spell out every move of every session.\n\n" +
      "Format: plain text. Use lines starting with '## ' for section headings and '- ' for bullet points, nothing else (no bold, no tables). Sections, in order: " +
      "## Your focus (tie it to her goals and her life), ## Your weekly rhythm, ## Week 1 to ## Week 4 (each: one line per training day, written exactly like '- Day A, Pull (Mon): One-arm row 3 x 10, Reverse fly 3 x 12, Bicep curl 3 x 10, Dead bug 3 x 8', so every day lists its own moves with sets and reps or time, then one consistency habit and one personal step), " +
      "## When life gets in the way (three versions so she always has one she can do, each as a bullet: '- Plan A, full workout: ...' (the session as written), '- Plan B, short version, 10 minutes: ...' (named moves), '- Plan C, just 5 minutes: ...' (for her very hardest days); tie them to what she shared), ## Check-ins (tracking her goals in the app weekly), ## A note from me. Under 1,300 words.\n\n" +
      "Then, after a line with only '---', add 'NOTES FOR ANDREA (delete before sending):' with 3 to 6 bullets: what in her overview and health history shaped the plan, anything Andrea should check or ask her, and any safety concern. These notes are for Andrea only.",
    messages: [{ role: "user", content: `Exercise Directory: ${library}\n\nAndrea's workouts: ${workouts}\n\n${facts}` }],
  });
  if (res.stop_reason === "refusal") return "";
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}

/** Plain-text program for the coach's context. */
export function programForCoach(p: CustomProgram | null): string {
  if (!p) return "";
  if (p.status === "requested" && !p.content) return "She has asked Andrea for a custom program; Andrea is preparing it. If she asks, tell her it's on its way and she'll get an email when it's ready.";
  return `Andrea's custom program for her (sent ${p.sent_at?.slice(0, 10) ?? ""}, on her "My program" page). Help her follow it, adapt a session when life gets in the way, and point her to the Exercise Directory for how-tos. Don't rewrite the program; if it needs a real change, suggest she send Andrea a note.\n${p.content.slice(0, 6000)}`;
}
