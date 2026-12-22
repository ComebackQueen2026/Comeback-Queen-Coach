/** Sorting rules for Andrea's Monday briefing. Counts and dates only: no chat text, notes, health or life-event answers. */
export type Facts = {
  name: string;
  tier: string;
  joined: string;
  /** Days since her last message, goal check-in, habit day or weekly plan. null = hasn't started yet. */
  quietDays: number | null;
  activeDays: number; // different days with activity, last 7
  activeDaysBefore: number; // the 7 days before that
  messages: number; // last 7 days
  goalsActive: number;
  goalsReached: number; // reached in the last 7 days
  goalsUp: number; // goals whose latest check-in this week is higher than the one before
  plannedThisWeek: boolean;
  weekFeeling: number | null; // 1 to 5, her latest Sunday check-in (last 8 days)
  avgMood: number | null; // 1 to 5, last 7 days
  avgEnergy: number | null;
  notesWaiting: number; // notes to Andrea not marked done
  sessionsWaiting: number; // private session requests not booked yet
  programWaiting: boolean; // custom program asked for, not sent yet
  checkinsUnanswered: number; // automatic coach check-ins sent since she was last active
};

export type Group = "personal" | "quiet" | "thriving" | "steady" | "not_started";
export type Row = Facts & { group: Group; reasons: string[] };

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export function classify(f: Facts): Row {
  // Someone who needs Andrea always comes first, however active she is.
  const personal: string[] = [];
  if (f.notesWaiting) personal.push(`${plural(f.notesWaiting, "note")} waiting for your reply`);
  if (f.sessionsWaiting) personal.push("asked for a private session, not booked yet");
  if (f.programWaiting) personal.push("waiting for a custom program");
  if ((f.weekFeeling !== null && f.weekFeeling <= 2) || (f.avgMood !== null && f.avgMood <= 2)) personal.push("worth a personal check-in");
  if (f.checkinsUnanswered >= 3) personal.push(`quiet for ${f.quietDays} days, and the coach has stopped reaching out`);
  if (personal.length) return { ...f, group: "personal", reasons: personal };

  if (f.quietDays === null) return { ...f, group: "not_started", reasons: ["hasn't started in the app yet"] };
  if (f.quietDays >= 5) return { ...f, group: "quiet", reasons: [`quiet for ${f.quietDays} days`] };

  const good: string[] = [];
  if (f.goalsReached) good.push(`reached ${plural(f.goalsReached, "goal")}`);
  if (f.goalsUp) good.push(`moved ahead on ${plural(f.goalsUp, "goal")}`);
  if (f.activeDays >= 4) good.push(`active ${f.activeDays} of 7 days`);
  if (good.length) return { ...f, group: "thriving", reasons: good };

  return { ...f, group: "steady", reasons: [`active ${f.activeDays} of 7 days`] };
}
