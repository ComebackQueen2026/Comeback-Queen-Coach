import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { FILES_BUCKET, ensureFilesBucket } from "./journal";
import BANK from "./journal-bank.json";

// The in-app Comeback Queen Journal: the same undated 12-month journal as the printed/PDF one
// (31 days per month, one Principle per month), filled in right in the app.
// Each day is a small private JSON file in the private "member-files" bucket (no new table needed).
// Private by default. Only days she ticks "Share with my coach" are read by the coach. Andrea never sees entries.

export type Entry = {
  day: number;           // journal day 1..372 (counted from her own start)
  date: string;          // the date she wrote it (Toronto)
  hard?: boolean;        // "hard day": one line is enough
  today?: string;        // Today, my comeback looks like...
  grateful?: string[];   // three gratitudes
  prompt?: string;       // her answer to the day's prompt
  action?: string;       // the action she chose
  actionDone?: boolean;
  moved?: "A" | "B" | "C" | "rest" | "";
  water?: number;        // glasses
  sleep?: number;        // hours
  energy?: number;       // 1-5
  mood?: number;         // 1-10
  win?: string;
  top3?: string[];
  free?: string;         // anything else
  shared?: boolean;
  saved_at?: string;
};

type Meta = { start: string };

const dir = (id: string) => `entries/${id}`;
const st = () => supabaseAdmin().storage.from(FILES_BUCKET);

// Backup copy in the database (app_settings "jr:<path>"): if file storage ever refuses a save (full, busy, a hiccup),
// her words are still kept, and reading always finds the newest of the two.
const BK = (path: string) => `jr:${path}`;
async function readBackup<T>(path: string): Promise<T | null> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", BK(path)).maybeSingle();
  try { return data?.value ? (JSON.parse(data.value) as T) : null; } catch { return null; }
}
async function readJson<T>(path: string): Promise<T | null> {
  const [{ data }, backup] = await Promise.all([st().download(path), readBackup<T>(path)]);
  let file: T | null = null;
  if (data) { try { file = JSON.parse(await data.text()) as T; } catch { file = null; } }
  if (file && backup) {
    const a = (file as { saved_at?: string }).saved_at ?? "", b = (backup as { saved_at?: string }).saved_at ?? "";
    return b > a ? backup : file;
  }
  return file ?? backup;
}
async function writeJson(path: string, v: unknown) {
  try { await ensureFilesBucket(); } catch (e) { console.error("journal bucket", e); }
  const { error } = await st().upload(path, new Blob([JSON.stringify(v)], { type: "application/json" }), { upsert: true, contentType: "application/json" })
    .catch((e) => ({ error: e as Error }));
  if (!error) return true;
  console.error("journal storage save failed, using database backup:", path.replace(/entries\/[^/]+/, "entries/<id>"), error.message);
  const { error: dbErr } = await supabaseAdmin().from("app_settings").upsert({ key: BK(path), value: JSON.stringify(v) }, { onConflict: "key" });
  if (dbErr) console.error("journal backup save failed", dbErr.message);
  return !dbErr;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 86_400_000);

/** Her journal start date (set the first time she opens it) and today's journal day. */
export async function journalStart(id: string, today: string): Promise<{ start: string; todayN: number }> {
  let meta = await readJson<Meta>(`${dir(id)}/meta.json`);
  if (!meta) { meta = { start: today }; await writeJson(`${dir(id)}/meta.json`, meta); }
  return { start: meta.start, todayN: Math.max(1, daysBetween(meta.start, today) + 1) };
}

/** Day 1..372 -> month, prompt, affirmation and 3 actions (same as the printed journal). After 372 it starts over. */
export function pageFor(n: number) {
  const i = (n - 1) % 372;
  const month = BANK.months[Math.floor(i / 31)];
  const d = (i % 31) + 1;
  const affs = (BANK.affirmations as Record<string, string[]>)[month.key] ?? BANK.affirmations.p1;
  const acts = (BANK.actions as Record<string, string[]>)[month.key] ?? [];
  const k = (d * 3) % 9;
  return {
    monthNo: Math.floor(i / 31) + 1, dayInMonth: d, title: month.title, key: month.key,
    prompt: month.days[d - 1],
    affirmation: affs[(d - 1) % affs.length],
    hardAffirmation: BANK.affirmations.hard_days[(d - 1) % BANK.affirmations.hard_days.length],
    actions: acts.length ? [acts[k % acts.length], acts[(k + 1) % acts.length], acts[(k + 2) % acts.length]] : [],
    weekly: d % 7 === 0,
  };
}

export async function getEntry(id: string, n: number): Promise<Entry | null> {
  return readJson<Entry>(`${dir(id)}/day-${n}.json`);
}

export async function saveEntry(id: string, e: Entry): Promise<boolean> {
  return writeJson(`${dir(id)}/day-${e.day}.json`, { ...e, saved_at: new Date().toISOString() });
}

/** Which days she has written (for the calendar and her kind streak). */
export async function writtenDays(id: string): Promise<number[]> {
  const [{ data }, { data: bk }] = await Promise.all([
    st().list(dir(id), { limit: 1000, sortBy: { column: "name", order: "desc" } }),
    supabaseAdmin().from("app_settings").select("key").like("key", `${BK(dir(id))}/day-%`),
  ]);
  const names = [...(data ?? []).map((f) => f.name), ...(bk ?? []).map((r) => String(r.key).split("/").pop() ?? "")];
  return [...new Set(names.map((n) => n.match(/^day-(\d+)\.json$/)?.[1]).filter(Boolean).map(Number))].sort((a, b) => a - b);
}

/** Days she chose to share with her coach, newest first (last 7 journal days only). */
export async function sharedEntriesText(id: string, today: string): Promise<string> {
  const meta = await readJson<Meta>(`${dir(id)}/meta.json`);
  if (!meta) return "";
  const todayN = daysBetween(meta.start, today) + 1;
  const days = (await writtenDays(id)).filter((n) => n > todayN - 7 && n <= todayN).reverse();
  const entries = (await Promise.all(days.map((n) => getEntry(id, n)))).filter((e): e is Entry => !!e && !!e.shared);
  if (!entries.length) return "";
  return "Her journal days she chose to share with you (her in-app Comeback Queen Journal; everything else she writes is private and you can't see it). Respond to them warmly if relevant, without quoting them back at length:\n" +
    entries.map((e) => {
      const p = pageFor(e.day);
      return [
        `Day ${e.day} (${e.date}, ${p.title})${e.hard ? ", marked a hard day" : ""}:`,
        e.today && `- Today my comeback looks like: ${e.today.slice(0, 400)}`,
        e.grateful?.filter(Boolean).length && `- Grateful for: ${e.grateful.filter(Boolean).join("; ")}`,
        e.prompt && `- Prompt "${p.prompt}": ${e.prompt.slice(0, 1200)}`,
        e.action && `- Action: ${e.action}${e.actionDone ? " (done)" : ""}`,
        e.moved && `- Moved: ${({ A: "full workout", B: "short 10-minute version", C: "just 5 minutes", rest: "rest day" } as Record<string, string>)[e.moved]}`,
        e.mood && `- Mood ${e.mood}/10`, e.energy && `- Energy ${e.energy}/5`, e.sleep && `- Sleep ${e.sleep} h`,
        e.win && `- Win: ${e.win}`,
        e.free && `- Also wrote: ${e.free.slice(0, 600)}`,
      ].filter(Boolean).join("\n");
    }).join("\n\n");
}
