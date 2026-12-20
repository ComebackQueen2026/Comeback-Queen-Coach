import "server-only";
import { supabaseAdmin } from "./supabase/admin";

export type Habit = { id: number; title: string; detail: string; remind_times: string[] };
export type HabitDay = { day: string; done: number[]; energy: number | null; mood: number | null; note: string };

/** Andrea's favourite tiny habits: new members start with the first four. */
export const STARTERS = [
  { title: "Morning protein", detail: "Protein at breakfast, within an hour of waking", remind_times: ["08:30"] },
  { title: "Walk after meals", detail: "5–10 minutes after any meal", remind_times: ["18:30"] },
  { title: "Hydration", detail: "A full glass of water before coffee", remind_times: [] as string[] },
  { title: "Breathing", detail: "5 slow breaths, longer exhale", remind_times: [] as string[] },
];
export const IDEAS = [
  ...STARTERS,
  { title: "Gratitude", detail: "Write down one thing you're grateful for" },
  { title: "Screens off", detail: "Phone down 30 minutes before bed" },
  { title: "Move 10", detail: "10 minutes of movement, any kind" },
  { title: "Veggies first", detail: "A vegetable with lunch and dinner" },
  { title: "Stretch", detail: "2 minutes of stretching before bed" },
  { title: "Sunlight", detail: "A few minutes outside in the morning" },
];
export const ENERGY = ["Drained", "Low", "Okay", "Good", "Strong"];
export const MOOD = ["Heavy", "Flat", "Steady", "Hopeful", "Proud"];

/** Her active habits; gives her Andrea's four starters the first time. */
export async function getHabits(memberId: string, seed = true): Promise<Habit[]> {
  const db = supabaseAdmin();
  let res = await db.from("habits").select("id, title, detail, active, remind_times", { count: "exact" }).eq("member_id", memberId).order("sort").order("id");
  // Before the reminders column exists, read the habits without it.
  if (res.error) res = await db.from("habits").select("id, title, detail, active", { count: "exact" }).eq("member_id", memberId).order("sort").order("id") as typeof res;
  if (res.error) return [];
  if (res.count === 0 && seed) {
    await db.from("habits").insert(STARTERS.map((s, i) => ({ member_id: memberId, ...s, sort: i })));
    return getHabits(memberId, false);
  }
  return (res.data ?? []).filter((h) => h.active).map((h) => ({ id: h.id, title: h.title, detail: h.detail, remind_times: h.remind_times ?? [] }));
}

export async function getDays(memberId: string, from: string, to: string): Promise<HabitDay[]> {
  const { data } = await supabaseAdmin().from("habit_days").select("day, done, energy, mood, note").eq("member_id", memberId).gte("day", from).lte("day", to);
  return (data ?? []) as HabitDay[];
}

export function shiftDay(day: string, n: number): string {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Last 7 days of habits, energy and mood, for the coach and Andrea. */
export async function habitsText(memberId: string, today: string): Promise<string> {
  const habits = await getHabits(memberId, false);
  if (!habits.length) return "";
  const days = await getDays(memberId, shiftDay(today, -6), today);
  if (!days.length) return `Her tiny habits (Tiny Habits page): ${habits.map((h) => h.title).join(", ")}. No days tracked in the last week.`;
  const lines = days.sort((a, b) => a.day.localeCompare(b.day)).map((d) => {
    const done = habits.filter((h) => d.done.includes(h.id)).map((h) => h.title);
    return `- ${d.day}: ${done.length}/${habits.length} habits${done.length ? ` (${done.join(", ")})` : ""}` +
      `${d.energy ? `, energy ${ENERGY[d.energy - 1]}` : ""}${d.mood ? `, mood ${MOOD[d.mood - 1]}` : ""}${d.note ? `, note: "${d.note.slice(0, 200)}"` : ""}`;
  });
  return `Her tiny habits (Tiny Habits page): ${habits.map((h) => h.title).join(", ")}. Last 7 days she tracked:\n${lines.join("\n")}`;
}
