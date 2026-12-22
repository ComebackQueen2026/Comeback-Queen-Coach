import type { Member } from "../members";
import { programWeek } from "../members";
import { summarize, type Results } from "../fitness";
import { healthFlags, healthText, overviewText, type Answers } from "../overview";

const TIER_NOTE: Record<Member["tier"], string> = {
  silver: "Silver (the coach and the program; no direct access to Andrea). If she wants more of Andrea's personal support, you can mention Gold once, lightly, when it genuinely fits, never as a sales push",
  gold: "Gold (also has private 20-minute online video sessions with Andrea and live classes; sessions are online only, never in person). She can request a private session on the \"Book a private session\" page and send Andrea a note with the \"A note for Andrea\" box beside this chat, and Andrea sees a short weekly summary of these chats. Help her get the most from her sessions with Andrea: suggest what to bring up, and when something needs Andrea's eyes, suggest she send a note",
  premium: "Premium (1:1 intensive with Andrea; private sessions are online by video only, never in person). She can request a private session on the \"Book a private session\" page and send Andrea a note with the \"A note for Andrea\" box beside this chat, and Andrea sees a short weekly summary of these chats. Help her prepare for her sessions with Andrea, and when something needs Andrea's eyes, suggest she send a note",
};

/** Per-member facts the coach needs on every turn. Kept out of the cached instructions. */
/** Andrea's male clients ("Kings"): same program and support, men's wording. */
const KING_NOTE = "IMPORTANT: This member is a man, one of Andrea's \"Comeback Kings\". Everything in your instructions still applies (same program, voice, safety, accountability), but adapt it for him: use he/him wherever these notes say she/her; call him King, never Queen, and say Comeback King instead of Comeback Queen (Andrea's program is still the Comeback Queen Project and her principles still apply). Don't assume motherhood, menopause, perimenopause, pregnancy or postpartum; talk about family, work, health and life the way he describes them. Pelvic floor notes apply only if he raises symptoms. Keep the same warmth, compassion and trauma-informed care, in plain, direct language that fits him.";

export function memberContext(m: Member, lastSeen: Date | null, fitness: { start?: Results; retest?: Results } = {}, overview: Answers | null = null, goals = "", program = ""): string {
  const week = programWeek(m.program_start);
  const today = new Date().toLocaleDateString("en-CA", {
    weekday: "long", month: "long", day: "numeric", timeZone: "America/Toronto",
  });
  const where =
    week === 0 ? `Her program starts on ${m.program_start}; she hasn't begun Week 1 yet.`
    : week >= 5 ? "She has finished the 4-week Silver program and is living her Comeback Plan."
    : `She is in Week ${week} of the 4-week Silver program (started ${m.program_start}).`;
  const gap = lastSeen
    ? `Her last message to you was ${Math.round((Date.now() - lastSeen.getTime()) / 3_600_000)} hours ago.`
    : "This is her first conversation with you.";
  return [
    "## This member",
    m.king ? KING_NOTE : "",
    `Name: ${m.first_name || "(not given)"}. Tier: ${TIER_NOTE[m.tier]}.`,
    where,
    gap,
    m.notes ? `Andrea's notes about her: ${m.notes}` : "",
    fitnessLine(week, fitness),
    overview
      ? `Her Lifestyle Overview (private; see "Her Lifestyle Overview" in your instructions for how to use it):\n${overviewText(overview) || "(saved, but she left it blank)"}`
      : "She hasn't filled in her Lifestyle Overview yet.",
    overview && healthText(overview) ? `Her Health history (private, separate form at [My Health history](/health); she's asked to update it every 6 months):\n${healthText(overview)}` : "",
    healthFlags(overview).length
      ? `Health screening: she answered yes to: ${healthFlags(overview).join("; ")}. Before new or harder exercise and the fitness test, make sure she has checked with her doctor or provider; keep suggestions gentle and offer modifications. Don't raise this as alarming or repeat it every time.`
      : "",
    goals
      ? `Her goals (set on her "My goals" page; see "Her goals" in your instructions):\n${goals}`
      : `She hasn't set any goals in the app yet. When it fits, help her shape one physical, one consistency and one personal goal, then suggest she adds them with the link [Set my goals](/goals).`,
    program,
    m.tier !== "silver" && !program ? `She hasn't asked for her custom program yet. When it fits, mention she can ask Andrea for one with the link [My custom program](/program), once she has filled in her Lifestyle Overview and Health history and set her goals. The page shows her what is still missing.` : "",
    `Today is ${today}.`,
    "",
    "Reply only with what the coach says to her: plain text in short paragraphs, no headings, no bullet lists unless she asks for steps. Whenever you suggest a page in the app, include its link exactly as listed in \"Guiding her around the app\" so she can tap straight to it.",
  ].filter(Boolean).join("\n");
}

export const OPENING_PROMPT =
  "(The member just opened the coach. Greet her and open the conversation. If you've talked before, follow up on her last commitment.)";

/** What the coach knows about her Self-Fitness Assessment (saved in the app's "My fitness test" page). */
function fitnessLine(week: number, f: { start?: Results; retest?: Results }): string {
  const lines: string[] = [];
  if (f.start) lines.push(`Her starting Self-Fitness Assessment (saved in the app): ${summarize(f.start)}.${f.start.reflection ? ` She wrote: "${f.start.reflection.slice(0, 300)}"` : ""}`);
  else if (week >= 1) lines.push(`She hasn't saved her starting Self-Fitness Assessment yet. When it fits, gently invite her to do it, with the link [Take my fitness test](/fitness/test?kind=start) and one simple first step.`);
  if (f.retest) lines.push(`Her Week 4 retest: ${summarize(f.retest)}. Celebrate real progress specifically, and treat any dip with compassion (sleep, stress and life matter).`);
  else if (week >= 4 && f.start) lines.push(`Her Week 4 retest is due. Encourage her to retake it with the link [Take my Week 4 retest](/fitness/test?kind=retest) so she can see how far she's come.`);
  return lines.join("\n");
}
