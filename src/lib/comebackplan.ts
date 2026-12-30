import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { supabaseAdmin } from "./supabase/admin";
import type { Member } from "./members";
import { COACH_INSTRUCTIONS } from "./coach/instructions.generated";
import { getGoals, goalsText } from "./goals";
import { getOverview, healthFlags, healthText, overviewText, type Answers } from "./overview";

// Andrea's Comeback Plan (Gold and Premium): her feedback and recommendations, organised by
// the 10 Principles of a Comeback. Claude drafts, Andrea edits, the member sees it only once sent.
// Kept in app_settings (one row per member), so no new table is needed.

export type ComebackPlan = { draft: string; content: string; status: "draft" | "sent"; updated_at: string; sent_at: string | null };
export const PLAN_TIERS = ["gold", "premium"];
/** Each plan covers 3 months, then Andrea and the client review it and build the next one. */
export function reviewDate(p: ComebackPlan | null): Date | null {
  if (!p?.sent_at) return null;
  const d = new Date(p.sent_at);
  d.setMonth(d.getMonth() + 3);
  return d;
}

const key = (memberId: string) => `comeback_plan:${memberId}`;

export async function getComebackPlan(memberId: string): Promise<ComebackPlan | null> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", key(memberId)).maybeSingle();
  try { return data?.value ? (JSON.parse(data.value) as ComebackPlan) : null; } catch { return null; }
}

export async function saveComebackPlan(memberId: string, fields: Partial<ComebackPlan>) {
  const old = await getComebackPlan(memberId);
  const plan: ComebackPlan = { draft: "", content: "", status: "draft", sent_at: null, ...old, ...fields, updated_at: new Date().toISOString() };
  await supabaseAdmin().from("app_settings").upsert({ key: key(memberId), value: JSON.stringify(plan) }, { onConflict: "key" });
}

/** The part the member sees: everything above a line of only '---'. */
export const publicPart = (draft: string) => draft.split(/\n-{3,}\s*\n/)[0].trim();

/**
 * Support resources Claude may list. Only these, each checked on its official page (2026-12-22).
 * Ontario/Canada, since Andrea's clients are in Niagara; Claude says to ask Andrea for local options otherwise.
 */
export const RESOURCES = `
- Crisis, thoughts of suicide or self-harm (Canada): call or text 9-8-8, 24/7, free.
- Immediate danger: 9-1-1.
- Abuse (women in Ontario): Assaulted Women's Helpline 1-866-863-0511 (TTY 1-866-863-7868), 24/7, free, anonymous; text #SAFE (#7233) on Bell, Rogers, Fido or Telus. awhl.org
- Shelters for women and children leaving abuse (Canada): sheltersafe.ca (map of shelters with 24-hour numbers; the site has a Quick Exit button).
- Mental health, addiction, problem gambling and eating disorder services (Ontario): ConnexOntario 1-866-531-2600, 24/7, free and confidential; text CONNEX to 247247; live chat at connexontario.ca. They find local programs, including free ones.
- Local community, counselling and social services (Ontario): dial 2-1-1, free.
- Her family doctor or nurse practitioner: for medications, referrals (counselling, addiction treatment, physiotherapy, pelvic health) and anything medical.`;

function principlesText(): string {
  const s = COACH_INSTRUCTIONS;
  const a = s.indexOf("**The Comeback Queen Principles**");
  const b = s.indexOf("## Andrea's Easy Eat Clean Guide");
  return a > 0 && b > a ? s.slice(a, b) : "";
}

const anthropic = new Anthropic();
const MODEL = process.env.COACH_MODEL || "claude-opus-5-5";

const SYSTEM =
  "You draft a Comeback Plan for Andrea Page (27+ years coaching women; The Comeback Queen Project) for one of her Gold or Premium clients. " +
  "It is Andrea's personal feedback and recommendations after reading the client's Lifestyle Overview, Health history and goals, organised by Andrea's 10 Principles of a Comeback (given below). " +
  "Andrea will edit it before the client sees it. Write as Andrea speaking warmly to the client (\"you\"), in plain everyday words, short sentences, compassionate and respectful but accountable. Never about weight loss or appearance.\n\n" +
  "Make it truly individual: tie each recommendation to something she actually shared (her support system, sleep, schedule, stress, habits, relationships, strengths, goals), and say so, so she can feel it was written for her. " +
  "Calibrate the language to what she shared: if she shared trauma, grief, abuse, divorce or a hard season, be gentle and trauma-informed (choice, safety, no pressure, no details she didn't give). If she didn't, don't use trauma, healing or grief words at all.\n\n" +
  "Safety (always): you are not a doctor, therapist or crisis service. " +
  "If she mentions addiction or substance use: suggest she talk to her doctor about support options, medications and referrals, list ConnexOntario, and suggest counselling (free and paid options). Never give medication, dosing or treatment advice. If alcohol or a medication is involved, say she should speak to her doctor BEFORE cutting down or stopping, because stopping suddenly can be unsafe. " +
  "If she mentions an abusive or unsafe relationship: this is never her fault and never framed as her behaviour to fix. Focus on her safety and support: list the Assaulted Women's Helpline and sheltersafe.ca, suggest counselling, and 9-1-1 if in danger. Don't tell her to leave or confront anyone; offer support and choice. " +
  "Mental health struggles: suggest her doctor and counselling, gently. Thoughts of self-harm: include 9-8-8. " +
  "Use ONLY the resources listed below, exactly as written; never invent a phone number, website or program. If she lives outside Ontario, say Andrea can help find local options instead of listing Ontario lines.\n\n" +
  "Format: plain text, lines starting with '## ' for headings and '- ' for bullets, nothing else (no bold, no tables). Sections in order:\n" +
  "## Where you are now (3 to 5 sentences: what she's carrying, what's already strong, what she wants)\n" +
  "Then one section per principle that truly applies to her, chosen from the 10 plus the bonus, in Andrea's order, headed exactly like '## Principle 3: Lead with self-compassion'. Pick the 4 to 7 that matter most for her; don't force all of them. Under each: 2 or 3 bullets, each a specific, doable recommendation, ideally naming the matching exercise from the principle.\n" +
  "## Your support team (only if relevant: professionals and resources from the list, each with why it might help her)\n" +
  "## Your 3-month plan (the big picture: this plan covers the next 3 months, then Andrea and she review it together and build the next one). Exactly three bullets, starting 'Month 1:', 'Month 2:', 'Month 3:', each a focus that builds on the last, tied to her goals and their target dates where she has them.\n" +
  "## This week (the small steps: exactly three tiny, specific steps for this week, from Month 1)\n" +
  "## A note from me (2 or 3 warm sentences from Andrea)\n" +
  "KEEP IT IN SMALL CHUNKS (Andrea's rule: long text is hard to take in; it is shown as coloured blocks and a chart). Every bullet is ONE short line, 15 words at most. No paragraphs except: Where you are now (3 short sentences) and A note from me (2 short sentences). Under 600 words in total.\n\n" +
  "Then a line with only '---' and 'NOTES FOR ANDREA (private, never sent):' with 3 to 6 bullets: what shaped the plan, anything to ask her in a session, and any safety concern Andrea should follow up personally.";

export async function draftComebackPlan(m: Member): Promise<string> {
  const [goals, overview] = await Promise.all([getGoals(m.id), getOverview(m.id)]);
  return writePlan(m.first_name || "", m.tier, m.notes || "", goals.length ? goalsText(goals) : "", overview?.answers ?? null);
}

export async function writePlan(name: string, tier: string, notes: string, goals: string, a: Answers | null): Promise<string> {
  const flags = healthFlags(a);
  const facts = [
    `Client: ${name || "(no name)"}, tier ${tier}.`,
    notes && `Andrea's notes about her: ${notes}`,
    goals ? `Her goals:\n${goals}` : "She hasn't set goals yet.",
    flags.length && `Health screening flags: ${flags.join("; ")}`,
    a && `Health history:\n${healthText(a)}`,
    a ? `Lifestyle Overview:\n${overviewText(a)}` : "She hasn't filled in her Lifestyle Overview yet.",
  ].filter(Boolean).join("\n\n");
  const res = await anthropic.beta.messages.create({
    model: MODEL,
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium" },
    system: SYSTEM,
    messages: [{ role: "user", content: `Andrea's principles:\n${principlesText()}\n\nResources you may use (only these):${RESOURCES}\n\n${facts}` }],
  });
  if (res.stop_reason === "refusal") return "";
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}

/** Andrea asks Claude to change the plan ("add a sleep section", "softer tone", "she's not in Ontario"). */
export async function revisePlan(text: string, instruction: string): Promise<string> {
  // Streamed so a long plan never times out mid-way; a cut-off answer is thrown away, never shown as the plan.
  const res = await anthropic.beta.messages.stream({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system: SYSTEM + "\n\nNow you are revising an existing plan. Follow Andrea's instruction, keep everything else she wrote (including her own edits and the private notes after '---'), and keep the same format. Output only the full revised plan.",
    messages: [{ role: "user", content: `Andrea's principles:\n${principlesText()}\n\nResources you may use (only these):${RESOURCES}\n\nThe plan:\n${text}\n\nAndrea's instruction: ${instruction || "Tidy it up and weave in the principles more clearly."}` }],
  }).finalMessage();
  if (res.stop_reason !== "end_turn") { console.error("revisePlan stop", res.stop_reason); return ""; }
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}

/** For the coach's context once Andrea has sent it. */
export function planForCoach(p: ComebackPlan | null): string {
  if (!p?.content) return "";
  return `Andrea's Comeback Plan for her (sent ${p.sent_at?.slice(0, 10) ?? ""}, on her "My Comeback Plan" page at [My Comeback Plan](/my-plan)). Help her live it one step at a time and follow up on its 'This week' steps and its current month's focus in the 3-month plan. Don't rewrite it; changes go to Andrea through a note. Treat any personal or safety details in it as private: only bring them up if she does.\n${p.content.slice(0, 6000)}`;
}

/** A made-up client so Andrea can try the plan writer safely. Not a real person. */
export const SAMPLE: { name: string; goals: string; answers: Answers } = {
  name: "Sample Sarah (made up)",
  goals: "Physical health goals:\n- 10 push-ups on my knees (by March 1)\nConsistency goals:\n- 3 walks a week (by February 1)\nPersonal goals:\n- An hour a week just for me (by February 15)",
  answers: {
    age: "47", occupation: "Office manager", marital: "Separated", children: "Yes", children_list: "Two teens, 14 and 17",
    support: "My sister, but she lives far away", sleep: "5-6 hours, I wake up at 3am a lot",
    stress: "8", nutrition: "Healthy some of the time",
    struggles: "I drink wine most nights to wind down, usually 2-3 glasses. It started after the separation.",
    out_of_balance: ["Physical health", "Mental health", "Relationships", "Recreation and fun"],
    life_events: "Separated last year after a long, controlling relationship. Things are calmer now but I still feel on edge.",
    strengths: "I'm organised and I never give up on my kids.", proud_trait: "Loyalty",
    h_heart: "No", h_chest: "No", h_dizzy: "No", h_chronic: "No", h_meds: "Yes", h_meds_more: "An antidepressant my doctor started in the fall",
    h_joint: "Yes", h_joint_more: "Left knee aches on stairs", h_supervised: "No", h_updated: new Date().toISOString(),
  },
};
