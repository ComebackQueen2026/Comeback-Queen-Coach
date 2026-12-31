import "server-only";
import { supabaseAdmin } from "./supabase/admin";

/** Andrea's Lifestyle Overview (from her Google Form), asked inside the app. */
export type Q =
  | { id: string; label: string; kind: "short" | "long"; hint?: string }
  | { id: string; label: string; kind: "one" | "many"; options: string[]; more?: string }
  | { id: string; label: string; kind: "scale" };
export type Section = { title: string; intro?: string; questions: Q[] };

export const SECTIONS: Section[] = [
  { title: "About you", questions: [
    { id: "age", label: "Age", kind: "short" },
    { id: "occupation", label: "Occupation", kind: "short" },
    { id: "marital", label: "Marital status", kind: "short" },
    { id: "children", label: "Do you have children?", kind: "one", options: ["Yes", "No"] },
    { id: "children_list", label: "If yes, their names and ages", kind: "long" },
  ] },
  { title: "Your support system", intro: "The people around us can have a powerful influence on our health, mindset, and success.", questions: [
    { id: "support_people", label: "Who is part of your support system?", kind: "long", hint: "Name, relationship to you, and level of support (high, moderate or low)" },
    { id: "support_go_to", label: "Who do you turn to most when you need support?", kind: "short" },
    { id: "support_hard", label: "Is there anyone in your life who may unintentionally make your wellness journey more challenging?", kind: "long" },
    { id: "support_overall", label: "How would you describe your support system?", kind: "one", options: ["Very supportive", "Somewhat supportive", "Limited support", "No support"] },
    { id: "season", label: "What season of life are you in? (choose any)", kind: "many", options: ["Young professional", "New parent", "Raising young children", "Empty nester", "Caregiver", "Perimenopause", "Menopause", "Retirement transition"] },
  ] },
  { title: "Your days and your sleep", questions: [
    { id: "wake", label: "What time do you usually wake up?", kind: "short" },
    { id: "morning", label: "Describe your morning routine and responsibilities.", kind: "long" },
    { id: "morning_feel", label: "How enjoyable is your morning routine?", kind: "one", options: ["Very enjoyable", "Somewhat enjoyable", "Neutral", "Stressful"] },
    { id: "bed", label: "What time do you usually go to bed?", kind: "short" },
    { id: "sleep_quality", label: "How would you rate your sleep quality? (1 = poor, 10 = excellent)", kind: "scale" },
    { id: "sleep_hours", label: "How many hours do you sleep at night?", kind: "short" },
    { id: "rested", label: "Do you wake feeling rested?", kind: "one", options: ["Always", "Sometimes", "Rarely"] },
  ] },
  { title: "Nutrition", questions: [
    { id: "nutrition", label: "How would you describe your current nutrition?", kind: "one", options: ["Healthy most of the time", "Healthy some of the time", "Rarely healthy"] },
    { id: "diet_needs", label: "Any dietary restrictions, allergies, or special eating patterns?", kind: "long" },
  ] },
  { title: "Work and responsibilities", questions: [
    { id: "employment", label: "Employment status (choose any)", kind: "many", options: ["Full-time", "Part-time", "Self-employed", "Retired", "Student", "Other"] },
    { id: "commute", label: "Do you work from home or commute?", kind: "short" },
    { id: "work_satisfied", label: "Are you satisfied with your work environment?", kind: "one", options: ["Yes", "Somewhat", "No"] },
    { id: "commitments", label: "Outside of work and family, what other commitments do you have right now?", kind: "long" },
  ] },
  { title: "Physical activity", questions: [
    { id: "activity", label: "How physically active are you right now?", kind: "one", options: ["Very active", "Moderately active", "Somewhat active", "Sedentary"] },
    { id: "exercise", label: "What forms of exercise do you do now?", kind: "long" },
    { id: "barriers", label: "What gets in the way of being as active as you'd like?", kind: "long" },
    { id: "confidence", label: "How confident do you feel about your ability to make lifestyle changes? (1 = not at all, 10 = very)", kind: "scale" },
  ] },
  { title: "Relationships and emotional well-being", questions: [
    { id: "partner", label: "If you're in a primary relationship, how supportive is it?", kind: "one", options: ["Very supportive", "Somewhat supportive", "Not supportive", "Not in a relationship"] },
    { id: "stress", label: "What are the biggest sources of stress in your life right now?", kind: "long" },
    { id: "coping", label: "How do you usually manage stress, emotions or difficult situations?", kind: "long" },
    { id: "enjoy", label: "What do you do now for enjoyment, relaxation or self-care?", kind: "long" },
    { id: "selfcare", label: "What does self-care mean to you?", kind: "long" },
  ] },
  { title: "Habits and patterns", intro: "There is zero judgment here. Just support and problem solving.", questions: [
    { id: "sabotage", label: "What habits, behaviours or thought patterns do you feel are getting in the way of your well-being?", kind: "long" },
    { id: "struggles", label: "Do you struggle with any habits or addictions that affect your health?", kind: "long" },
    { id: "triggers", label: "What situations or emotions tend to trigger these?", kind: "long" },
  ] },
  { title: "Balance and fulfillment", questions: [
    { id: "magic_wand", label: "If you could wave a magic wand and create more balance in your life today, what would that look like?", kind: "long" },
    { id: "out_of_balance", label: "What areas of your life feel out of balance? (choose any)", kind: "many", options: ["Physical health", "Mental health", "Relationships", "Family", "Career", "Finances", "Spirituality", "Recreation and fun", "Personal growth"] },
    { id: "more_time", label: "What would you like to make more time for?", kind: "long" },
  ] },
  { title: "Health history", intro: "These questions help keep you safe as you get more active. Answer as best you can. If you answer yes to any of the first seven, please check with your doctor before starting new exercise or doing the fitness test.", questions: [
    { id: "h_heart", label: "Has a doctor ever told you that you have a heart condition or high blood pressure?", kind: "one", options: ["Yes", "No"], more: "Please tell us more: what were you told, when, and do you take anything for it?" },
    { id: "h_chest", label: "Do you feel pain in your chest at rest, during daily activities, or when you exercise?", kind: "one", options: ["Yes", "No"], more: "Please tell us more: when does it happen, and has a doctor looked at it?" },
    { id: "h_dizzy", label: "In the last 12 months, have you lost your balance because of dizziness, or lost consciousness?", kind: "one", options: ["Yes", "No"], more: "Please tell us more: what happened, and how often?" },
    { id: "h_chronic", label: "Have you been diagnosed with any other ongoing physical or mental health condition (for example diabetes, asthma, arthritis, osteoporosis, cancer, depression, anxiety)?", kind: "one", options: ["Yes", "No"], more: "Please tell us more: which condition(s), and since when?" },
    { id: "h_meds", label: "Are you taking prescribed medication for an ongoing condition?", kind: "one", options: ["Yes", "No"], more: "Please tell us more: which medication(s), and what are they for? Add any supplements you take too." },
    { id: "h_joint", label: "Do you have a bone, joint, muscle, ligament or tendon problem that could get worse if you're more active?", kind: "one", options: ["Yes", "No"], more: "Please tell us more: where, what happened, and what makes it worse?" },
    { id: "h_supervised", label: "Has a doctor ever said you should only exercise under medical supervision?", kind: "one", options: ["Yes", "No"], more: "Please tell us more: what did your doctor say?" },
    { id: "h_pregnant", label: "Are you pregnant, or have you had a baby in the last 12 months?", kind: "one", options: ["Yes", "No"], more: "Please tell us more: how far along, or how old is your baby? Any complications?" },
    { id: "h_pelvic", label: "Do you have any pelvic floor or core symptoms? (choose any)", kind: "many", options: ["Leaking", "Heaviness or pressure", "Pelvic pain", "Ab separation (diastasis)", "None"] },
    { id: "h_injuries", label: "Past injuries or surgeries (what and when)", kind: "long" },
    { id: "h_pain", label: "Any pain right now? Where, and what makes it better or worse?", kind: "long" },
    { id: "undiagnosed", label: "Any health concerns you're experiencing that haven't been looked at yet?", kind: "long" },
    { id: "h_family", label: "Family history of heart disease, stroke or diabetes?", kind: "long" },
    { id: "h_smoke", label: "Do you smoke or vape?", kind: "one", options: ["Yes", "No", "I quit"], more: "Please tell us more: what, and how much?" },
    { id: "h_doctor", label: "When did you last see your doctor for a check-up?", kind: "short" },
  ] },
  { title: "Life experiences", intro: "Share only what feels right. You can leave anything blank.", questions: [
    { id: "life_events", label: "Have there been significant life events or experiences that have affected your health, well-being, or ability to care for yourself?", kind: "long", hint: "For example trauma, abuse, accidents, illness, loss, divorce, family breakdown, grief, or major life changes" },
    { id: "event_ages", label: "Your age(s) when they happened", kind: "short" },
    { id: "event_support", label: "Did you receive treatment or support at the time?", kind: "one", options: ["Yes", "No", "Somewhat"] },
  ] },
  { title: "Celebrating your strengths", questions: [
    { id: "accomplishments", label: "What do you consider your greatest accomplishments or successes so far? List as many as you like!", kind: "long" },
    { id: "strengths", label: "What personal strengths have helped you overcome challenges in the past?", kind: "long" },
    { id: "proud_trait", label: "What personal character trait are you most proud of?", kind: "long" },
  ] },
  { title: "Final thoughts", questions: [
    { id: "anything_else", label: "Is there anything else you would like Andrea to know about you?", kind: "long" },
  ] },
];

export type Answers = Record<string, string | string[]>;

export async function getOverview(memberId: string): Promise<{ answers: Answers; updated_at: string } | null> {
  const { data } = await supabaseAdmin()
    .from("lifestyle_overviews")
    .select("answers, updated_at")
    .eq("member_id", memberId)
    .maybeSingle();
  return data ? { answers: data.answers as Answers, updated_at: data.updated_at } : null;
}

const blank = (v: unknown) => v == null || (Array.isArray(v) ? v.length === 0 : !String(v).trim() || /^n\/?a$/i.test(String(v).trim()));

export const HEALTH_TITLE = "Health history";
export const HEALTH_INDEX = SECTIONS.findIndex((s) => s.title === HEALTH_TITLE);
const isHealth = (s: Section) => s.title === HEALTH_TITLE;

/** One answer as text, with her "tell us more" added after a Yes. */
function answerText(a: Answers, q: Q): string {
  const v = a[q.id];
  const base = Array.isArray(v) ? v.join(", ") : String(v);
  const more = "more" in q && q.more ? String(a[`${q.id}_more`] ?? "").trim() : "";
  return more ? `${base} (${more})` : base;
}

/** Her Lifestyle Overview answers as plain text, by section (Health history is separate: see healthText). */
export function overviewText(a: Answers): string {
  return SECTIONS.filter((s) => !isHealth(s)).map((s) => {
    const lines = s.questions
      .filter((q) => !blank(a[q.id]))
      .map((q) => `- ${q.label.replace(/ \(.*\)$/, "")}: ${answerText(a, q)}`);
    return lines.length ? `${s.title}\n${lines.join("\n")}` : "";
  }).filter(Boolean).join("\n\n");
}

/** Her Health history answers as plain text. */
export function healthText(a: Answers): string {
  const sec = SECTIONS[HEALTH_INDEX];
  const lines = sec.questions
    .filter((q) => !blank(a[q.id]))
    .map((q) => `- ${q.label.replace(/ \(.*\)$/, "")}: ${answerText(a, q)}`);
  // Older answers from questions now asked inside the yes/no ones above (Andrea 12-31: ask medical things once).
  for (const [id, label] of Object.entries(LEGACY_HEALTH)) if (!blank(a[id])) lines.push(`- ${label} (earlier answer): ${a[id]}`);
  return lines.join("\n");
}

/** Questions that were folded into the yes/no ones; old answers are kept and prefill the "tell us more" box. */
export const LEGACY_HEALTH: Record<string, string> = { conditions: "Diagnosed physical or mental health conditions", medications: "Medications or supplements" };
export const LEGACY_FOR: Record<string, string> = { h_chronic: "conditions", h_meds: "medications" };

/** When she last saved her Health history (falls back to the overview's date for older saves). */
export function healthUpdated(a: Answers | null | undefined, overviewUpdatedAt?: string): Date | null {
  if (!healthHistoryDone(a)) return null;
  const d = typeof a?.h_updated === "string" ? a.h_updated : overviewUpdatedAt;
  return d ? new Date(d) : null;
}

/** Andrea asks members to update their Health history every 6 months. */
export const HEALTH_REFRESH_DAYS = 182;
export function healthDue(a: Answers | null | undefined, overviewUpdatedAt?: string, now = new Date()): boolean {
  const d = healthUpdated(a, overviewUpdatedAt);
  return !!d && now.getTime() - d.getTime() > HEALTH_REFRESH_DAYS * 86_400_000;
}

/** Did she share anything about hard life events? */
export function sharedLifeEvents(a: Answers): boolean {
  return !blank(a.life_events);
}

/** Health answers that mean "check with your doctor before new exercise or the fitness test". */
export function healthFlags(a: Answers | null | undefined): string[] {
  if (!a) return [];
  const yes = (id: string) => a[id] === "Yes";
  const out: string[] = [];
  if (yes("h_heart")) out.push("heart condition or high blood pressure");
  if (yes("h_chest")) out.push("chest pain");
  if (yes("h_dizzy")) out.push("dizziness or loss of consciousness");
  if (yes("h_chronic")) out.push("another ongoing medical condition");
  if (yes("h_meds")) out.push("prescribed medication for an ongoing condition");
  if (yes("h_joint")) out.push("a bone, joint or soft tissue problem");
  if (yes("h_supervised")) out.push("told to exercise only under medical supervision");
  if (yes("h_pregnant")) out.push("pregnant or had a baby in the last 12 months");
  const pelvic = Array.isArray(a.h_pelvic) ? a.h_pelvic.filter((x) => x !== "None") : [];
  if (pelvic.length) out.push(`pelvic floor or core symptoms (${pelvic.join(", ").toLowerCase()})`);
  return out;
}

/** Has she answered the health history screening questions? */
export const HEALTH_REQUIRED = ["h_heart", "h_chest", "h_dizzy", "h_chronic", "h_meds", "h_joint", "h_supervised"];
export function healthHistoryDone(a: Answers | null | undefined): boolean {
  return healthMissing(a).length === 0;
}
/** The yes/no safety questions she hasn't answered yet (all 7 are needed for Health history to count as done). */
export function healthMissing(a: Answers | null | undefined): string[] {
  return HEALTH_REQUIRED.filter((id) => !a || blank(a[id]));
}

/** How far she's got: a section counts as done once she has answered anything in it. `next` is the first section still empty. */
export function overviewProgress(a: Answers | null | undefined): { done: number; total: number; next: number | null } {
  const filled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" && v.trim() !== "");
  // Health history is its own form now, so it doesn't count here (it's treated as done).
  const flags = SECTIONS.map((s) => isHealth(s) || saidNone(a, s) || s.questions.some((q) => filled(a?.[q.id])));
  const next = flags.indexOf(false);
  return { done: flags.filter(Boolean).length - 1, total: SECTIONS.length - 1, next: next === -1 ? null : next };
}

/** Sections she may leave blank (sharing there is always optional). */
export const OPTIONAL_SECTIONS = ["Life experiences", HEALTH_TITLE];

/** Her one-tap "Nothing to add here" for a whole section (Andrea 12-28): counts as answered. */
export const noneKey = (title: string) => `_none_${title.toLowerCase().replace(/[^a-z]+/g, "_")}`;
const saidNone = (a: Answers | null | undefined, s: Section) => !!a && a[noneKey(s.title)] === "Nothing to add";

/** The whole Lifestyle Overview is done: every section except the optional ones has an answer. */
export function overviewComplete(a: Answers | null | undefined): { done: boolean; missing: string[] } {
  const filled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : typeof v === "string" && v.trim() !== "");
  const missing = SECTIONS.filter((sec) => !OPTIONAL_SECTIONS.includes(sec.title) && !saidNone(a, sec) && !sec.questions.some((q) => filled(a?.[q.id]))).map((sec) => sec.title);
  return { done: missing.length === 0, missing };
}

/** What a Gold/Premium member still needs before Andrea designs her custom program (empty = ready). */
export function programPrereqsMissing(a: Answers | null | undefined, activeGoals: number): string[] {
  const out: string[] = [];
  const ov = overviewComplete(a);
  if (!ov.done) out.push(`Lifestyle Overview (still to do: ${ov.missing.join(", ")})`);
  if (!healthHistoryDone(a)) out.push("Health history questions");
  if (activeGoals < 1) out.push("Goals");
  return out;
}
