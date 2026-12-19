import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { supabaseAdmin } from "./supabase/admin";
import { daysAgoIso, programWeek, type Member } from "./members";
import { fitnessTests, summarize } from "./fitness";

const anthropic = new Anthropic();
const MODEL = process.env.COACH_MODEL || "claude-opus-5-5";

/** A short weekly summary of a Gold/Premium member's coach chats, for Andrea. */
export async function weeklySummary(m: Member): Promise<string> {
  const db = supabaseAdmin();
  const { data } = await db
    .from("messages")
    .select("role, content, created_at")
    .eq("member_id", m.id)
    .eq("hidden", false)
    .gte("created_at", daysAgoIso(7))
    .order("created_at", { ascending: true })
    .limit(200);
  const rows = data ?? [];
  if (!rows.some((r) => r.role === "user")) return "She hasn't chatted with the coach in the last 7 days.";
  const tests = await fitnessTests(m.id);
  const transcript = rows
    .map((r) => `${r.role === "user" ? "Member" : "Coach"} (${new Date(r.created_at).toLocaleDateString("en-CA", { weekday: "short", timeZone: "America/Toronto" })}): ${r.content}`)
    .join("\n\n")
    .slice(-60000);
  const week = programWeek(m.program_start);

  const res = await anthropic.beta.messages.create({
    model: MODEL,
    max_tokens: 2000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system:
      "You write a short weekly briefing for Andrea Page, a fitness and wellness coach, about one of her Gold or Premium clients, based on the client's chats with Andrea's AI accountability coach. " +
      "Andrea uses it to prepare for her 20-minute private sessions. Be warm, factual and brief (under 200 words). Use these headings, each with 1 to 3 short bullet points: " +
      "Wins, Struggles, Commitments she made, Worth raising in your session. If anything suggests a safety concern (self-harm, abuse, a medical red flag), put it first under 'Please check in' and quote her words. " +
      "Don't invent anything that isn't in the chats, and don't diagnose.",
    messages: [{
      role: "user",
      content: `Client: ${m.first_name || m.email}. Tier: ${m.tier}. ${week >= 1 && week <= 4 ? `Program week ${week} of 4.` : week >= 5 ? "Finished the 4-week program." : "Program not started yet."}\n` +
        (tests.start ? `Starting fitness test: ${summarize(tests.start.results)}\n` : "") +
        (tests.retest ? `Week 4 retest: ${summarize(tests.retest.results)}\n` : "") +
        `\nThe last 7 days of chats:\n\n${transcript}`,
    }],
  });
  if (res.stop_reason === "refusal") return "The summary couldn't be written for this week. Please look in on her directly.";
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}
