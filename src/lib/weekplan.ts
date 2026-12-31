import "server-only";
import { supabaseAdmin } from "./supabase/admin";

export type Step = { goal_id: number | null; label: string; step: string };
/** once = just this week (dropped when it carries over); remind = minutes before start for a phone ding (absent = none). */
export type Block = { day: string; start: string; end: string; what: string; once?: boolean; remind?: number };
export type WeekPlan = {
  week_start: string;
  feeling: number | null;
  wins: string;
  struggles: string;
  help: string;
  steps: Step[];
  schedule: Block[];
  saved: boolean; // false = nothing saved for this week yet
  carried: boolean; // schedule copied from her last plan
};

export const DAYS = ["Every day", "Weekdays", "Weekend", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const FEELINGS = ["Really hard", "Hard", "Okay", "Good", "Great"];
export const IDEAS = [
  "Morning bookend: water, breathe, top 3",
  "Workout",
  "Walk after dinner",
  "Prep tomorrow's food",
  "Screens off",
  "Bedtime routine",
  "Time just for me",
];

/** Today's date and weekday (0 = Sunday) in Toronto. */
export function torontoToday(now = new Date()): { ymd: string; dow: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { ymd: `${get("year")}-${get("month")}-${get("day")}`, dow, hour: Number(get("hour")) };
}

function addDays(ymd: string, n: number): string {
  const d = new Date(ymd + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The Monday of the week she is planning. On Sunday she plans the week that starts tomorrow. */
export function planWeekStart(now = new Date()): string {
  const { ymd, dow } = torontoToday(now);
  return dow === 0 ? addDays(ymd, 1) : addDays(ymd, 1 - dow);
}

export function weekLabel(weekStart: string): string {
  const f = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });
  return `${f(weekStart)} to ${f(addDays(weekStart, 6))}`;
}

const empty = (week_start: string): WeekPlan => ({ week_start, feeling: null, wins: "", struggles: "", help: "", steps: [], schedule: [], saved: false, carried: false });

/** This week's plan. If she hasn't saved one yet, her micro schedule carries forward from her last plan. */
export async function getPlan(memberId: string, weekStart = planWeekStart()): Promise<WeekPlan> {
  try {
    const { data, error } = await supabaseAdmin().from("weekly_plans").select("*").eq("member_id", memberId)
      .lte("week_start", weekStart).order("week_start", { ascending: false }).limit(1);
    if (error || !data?.length) return empty(weekStart);
    const r = data[0];
    if (r.week_start === weekStart) {
      return { week_start: weekStart, feeling: r.feeling, wins: r.wins ?? "", struggles: r.struggles ?? "", help: r.help ?? "", steps: r.steps ?? [], schedule: r.schedule ?? [], saved: true, carried: false };
    }
    const sched = ((r.schedule ?? []) as Block[]).filter((b) => !b.once);
    return { ...empty(weekStart), schedule: sched, carried: sched.length > 0 };
  } catch {
    return empty(weekStart);
  }
}

/** Has she saved a plan for this week since a given time? */
export async function plannedSince(memberId: string, weekStart: string, since: Date): Promise<boolean> {
  const { data } = await supabaseAdmin().from("weekly_plans").select("updated_at").eq("member_id", memberId).eq("week_start", weekStart).maybeSingle();
  return !!data && new Date(data.updated_at) >= since;
}

/** Short summary for the coach. */
export function planText(p: WeekPlan): string {
  if (!p.saved && !p.schedule.length) return "";
  const lines: string[] = [`Week of ${weekLabel(p.week_start)}${p.saved ? "" : " (not planned yet; her micro schedule from last time carries over)"}:`];
  if (p.feeling) lines.push(`- Sunday check-in, how last week went: ${FEELINGS[p.feeling - 1]}`);
  if (p.wins) lines.push(`- Wins: ${p.wins}`);
  if (p.struggles) lines.push(`- What got in the way: ${p.struggles}`);
  if (p.help) lines.push(`- She'd like help with: ${p.help}`);
  for (const s of p.steps) if (s.step) lines.push(`- Step this week${s.label ? ` (for "${s.label}")` : ""}: ${s.step}`);
  if (p.schedule.length) lines.push(`- Micro schedule: ${p.schedule.map((b) => `${b.day} ${b.start}${b.end ? "-" + b.end : ""} ${b.what}${b.once ? " (this week only)" : ""}`).join("; ")}`);
  return lines.join("\n");
}

const BYDAY: Record<string, string> = { "Every day": "MO,TU,WE,TH,FR,SA,SU", Weekdays: "MO,TU,WE,TH,FR", Weekend: "SA,SU", Mon: "MO", Tue: "TU", Wed: "WE", Thu: "TH", Fri: "FR", Sat: "SA", Sun: "SU" };
const FIRST: Record<string, number> = { "Every day": 0, Weekdays: 0, Weekend: 5, Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

/** A calendar file with each block as a weekly repeating event, for Apple, Google or Outlook calendars. */
export function scheduleIcs(p: WeekPlan, stamp = new Date()): string {
  const esc = (s: string) => s.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
  const t = (hm: string) => hm.replace(":", "") + "00";
  const dt = stamp.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const ev = p.schedule.filter((b) => b.what && /^\d\d:\d\d$/.test(b.start) && BYDAY[b.day]).map((b, i) => {
    const day = addDays(p.week_start, FIRST[b.day]).replace(/-/g, "");
    const plus30 = () => { const m = Math.min(23 * 60 + 59, Number(b.start.slice(0, 2)) * 60 + Number(b.start.slice(3)) + 30); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
    const end = /^\d\d:\d\d$/.test(b.end) && b.end > b.start ? b.end : plus30();
    return ["BEGIN:VEVENT", `UID:cq-${p.week_start}-${i}@coach.comebackqueen.ca`, `DTSTAMP:${dt}`, `DTSTART;TZID=America/Toronto:${day}T${t(b.start)}`, `DTEND;TZID=America/Toronto:${day}T${t(end)}`, ...(b.once ? [] : [`RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[b.day]}`]), `SUMMARY:${esc("👑 " + b.what)}`, "DESCRIPTION:From my Comeback Queen micro schedule", "END:VEVENT"].join("\r\n");
  });
  const tz = ["BEGIN:VTIMEZONE", "TZID:America/Toronto", "BEGIN:DAYLIGHT", "TZOFFSETFROM:-0500", "TZOFFSETTO:-0400", "TZNAME:EDT", "DTSTART:19700308T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU", "END:DAYLIGHT", "BEGIN:STANDARD", "TZOFFSETFROM:-0400", "TZOFFSETTO:-0500", "TZNAME:EST", "DTSTART:19701101T020000", "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU", "END:STANDARD", "END:VTIMEZONE"].join("\r\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Comeback Queen//Micro schedule//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:My Comeback Queen week", tz, ...ev, "END:VCALENDAR", ""].join("\r\n");
}

/** The Monday of the week today is in (Toronto). Unlike planWeekStart, Sunday belongs to the week that is ending. */
export function thisWeekStart(now = new Date()): string {
  const { ymd, dow } = torontoToday(now);
  return addDays(ymd, dow === 0 ? -6 : 1 - dow);
}

/** Clean a schedule sent from the week planner. */
export function cleanSchedule(raw: unknown): Block[] {
  if (!Array.isArray(raw)) return [];
  const t = (x: unknown) => (typeof x === "string" && /^\d\d:\d\d$/.test(x) ? x : "");
  const out: Block[] = raw.slice(0, 80).map((b: Record<string, unknown>) => {
    const day = DAYS.includes(String(b?.day)) ? String(b.day) : "Every day";
    const r = Number(b?.remind);
    return {
      day, start: t(b?.start), end: t(b?.end), what: String(b?.what ?? "").trim().slice(0, 120),
      ...(b?.once && DAYS.indexOf(day) >= 3 ? { once: true } : {}),
      ...([0, 15, 60].includes(r) && t(b?.start) ? { remind: r } : {}),
    };
  }).filter((b) => b.what);
  const order = (b: Block) => `${String(DAYS.indexOf(b.day)).padStart(2, "0")}${b.start || "99"}`;
  return out.sort((a, b) => order(a).localeCompare(order(b)));
}
