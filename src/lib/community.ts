import "server-only";
import { supabaseAdmin } from "./supabase/admin";

// "Our Queens": the private community inside the app (Andrea 12-30: off social media, into the app).
// No SQL: each post is its own app_settings row "cq_post:<time>-<rand>", so two women posting at once
// never overwrite each other. Settings (live switch, weekly question, crisis note) live in "community".

export const SPACES = [
  { key: "wins", emoji: "🎉", title: "Wins", blurb: "Big or tiny. We cheer every one.", placeholder: "Share a win…" },
  { key: "support", emoji: "🤝", title: "Ask for support", blurb: "Hard day? Say so. Someone gets it.", placeholder: "What’s on your mind?" },
  { key: "intro", emoji: "👋", title: "Introduce yourself", blurb: "New here? Say hi to the Queens.", placeholder: "Hi Queens, I’m…" },
  { key: "tips", emoji: "💡", title: "Tips that worked", blurb: "Meals, routines, little hacks.", placeholder: "Something that helped me…" },
] as const;
export type SpaceKey = (typeof SPACES)[number]["key"];
export const spaceOf = (k: string) => SPACES.find((s) => s.key === k);

export type Reply = { id: string; by: string; name: string; text: string; at: string; coach?: boolean; held?: boolean };
export type Post = {
  id: string; space: SpaceKey; by: string; name: string; text: string; at: string;
  coach?: boolean;          // written by Andrea
  cheers: string[];         // who cheered (never shown as a number)
  replies: Reply[];
  reports: string[];        // who reported it
  status: "shown" | "held" | "hidden"; // held = sounded like a crisis, waiting for Andrea
  flag?: "crisis";
  kept?: boolean;           // Andrea looked at the reports and kept it
};
/** Andrea 12-30: Gold and Premium only (women she knows personally). Checked on the server everywhere. */
export const QUEEN_TIERS = ["gold", "premium"];
export const canJoin = (m: { tier: string; active: boolean } | null | undefined) => !!m && m.active && QUEEN_TIERS.includes(m.tier);
/** Members whose posts must not show (anyone no longer Gold/Premium, or removed). */
export async function outsiders(): Promise<Set<string>> {
  const [{ data }, s] = await Promise.all([db().from("members").select("id, tier, active"), settings()]);
  return new Set([...(data ?? []).filter((m) => !canJoin(m as { tier: string; active: boolean })).map((m) => m.id as string), ...(s.banned ?? [])]);
}
export type Settings = { live: boolean; question: string; questionWeek: string; crisisNote: boolean; reminded?: string; banned?: string[] };
export type Profile = { name: string; photo: boolean; joined: string };

const PREFIX = "cq_post:";
const db = () => supabaseAdmin();

async function getJson<T>(key: string, fallback: T): Promise<T> {
  const { data } = await db().from("app_settings").select("value").eq("key", key).maybeSingle();
  try { return data?.value ? (JSON.parse(data.value) as T) : fallback; } catch { return fallback; }
}
async function putJson(key: string, v: unknown) {
  await db().from("app_settings").upsert({ key, value: JSON.stringify(v) }, { onConflict: "key" });
}

// ---------- settings ----------
const DEFAULTS: Settings = { live: false, question: "", questionWeek: "", crisisNote: true };
export async function settings(): Promise<Settings> { return { ...DEFAULTS, ...(await getJson<Partial<Settings>>("community", {})) }; }
export async function saveSettings(p: Partial<Settings>) { await putJson("community", { ...(await settings()), ...p }); }

/** The Monday this week (Toronto), as YYYY-MM-DD. */
export function weekKey(d = new Date()): string {
  const t = new Date(d.toLocaleString("en-US", { timeZone: "America/Toronto" }));
  t.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}
// Andrea's weekly question posts itself: one from this list each Monday, unless she typed her own for this week.
const QUESTIONS = [
  "What’s one thing you did for YOU this week, even if it was tiny?",
  "What made you smile this week?",
  "What’s one small promise you kept to yourself?",
  "Where did you feel strong this week, in your body or your mind?",
  "What’s one thing you’re letting go of this week?",
  "Who or what are you grateful for today?",
  "What helped you get moving on a hard day?",
  "What’s one healthy meal or snack you loved this week?",
  "How did you rest this week? What would help you rest more?",
  "What would you tell the woman you were a year ago?",
  "What boundary did you hold this week?",
  "What’s one goal you’re working on right now?",
];
export function weeklyQuestion(s: Settings): string {
  const wk = weekKey();
  if (s.question && s.questionWeek === wk) return s.question;
  const n = Math.floor(new Date(wk).getTime() / (7 * 86_400_000));
  return QUESTIONS[n % QUESTIONS.length];
}

// ---------- profiles (the name and photo others see) ----------
export async function profiles(): Promise<Record<string, Profile>> { return getJson("community_names", {}); }
export async function saveProfile(id: string, p: Profile) {
  const all = await profiles(); all[id] = p; await putJson("community_names", all);
}

// ---------- posts ----------
export async function allPosts(): Promise<Post[]> {
  const { data } = await db().from("app_settings").select("key, value").like("key", `${PREFIX}%`).order("key", { ascending: false }).limit(400);
  const out: Post[] = [];
  for (const r of data ?? []) { try { out.push(JSON.parse(r.value) as Post); } catch { /* skip */ } }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
export async function getPost(id: string): Promise<Post | null> { return getJson<Post | null>(PREFIX + id, null); }
export async function savePost(p: Post) { await putJson(PREFIX + p.id, p); }
export async function deletePost(id: string) { await db().from("app_settings").delete().eq("key", PREFIX + id); }
export const newId = () => `${Date.now().toString(36).padStart(9, "0")}-${Math.random().toString(36).slice(2, 7)}`;

/** Posts other women can see in a space: shown, plus her own held ones (marked for her only). Newest first, last 21 days, max 40. */
export function visible(posts: Post[], space: string, me: string, admin: boolean): Post[] {
  const since = new Date(Date.now() - 21 * 86_400_000).toISOString();
  return posts
    .filter((p) => p.space === space && p.at >= since && (p.status === "shown" || admin || (p.by === me && p.status === "held")))
    .slice(0, 40);
}

// ---------- crisis words ----------
// Plain word list on purpose: it always works, costs nothing, and errs on the side of telling Andrea.
const CRISIS = [
  /\bsuicid/i, /\bkill(ing)? my ?self\b/i, /\bend (it all|my life)\b/i, /\bwant(ed)? to die\b/i, /\bdon'?t want to (be here|live|wake up)\b/i,
  /\bno reason to live\b/i, /\bbetter off (dead|without me)\b/i, /\bself[- ]?harm/i, /\bcut(ting)? myself\b/i, /\bhurt(ing)? myself\b/i, /\boverdose\b/i,
  /\b(he|she|they) (hit|hits|beat|beats|choked|chokes|hurt|hurts) me\b/i, /\bafraid (of|to go home)\b/i, /\bnot safe at home\b/i,
  /\b(abus(e|ed|ive|ing))\b/i, /\bthreaten(ed|s|ing)? (to kill|me)\b/i, /\braped?\b/i, /\bassault(ed)?\b/i,
];
export const soundsLikeCrisis = (t: string) => CRISIS.some((r) => r.test(t));

/** How many things wait for Andrea (reported, or held because they sounded like a crisis). */
export function needsAndrea(posts: Post[]) {
  const held = posts.filter((p) => p.status === "held" || p.replies.some((r) => r.held));
  const reported = posts.filter((p) => p.status === "shown" && p.reports.length > 0 && !p.kept);
  return { held, reported };
}

/** Andrea's photo in Our Queens: her own coach photo (avatars/andrea.jpg) or, if none, the photo on her own member account. */
export async function coachPhoto(versions: Record<string, number>): Promise<{ key: string; v: number } | null> {
  if (versions.andrea) return { key: "andrea", v: versions.andrea };
  const { adminEmails } = await import("./members");
  const emails = adminEmails();
  if (!emails.length) return null;
  // Compare emails ignoring capitals and spaces (a stored "Info@…" must still match).
  const { data } = await db().from("members").select("id, email");
  for (const m of data ?? []) {
    const id = m.id as string;
    if (versions[id] && emails.includes(String(m.email ?? "").trim().toLowerCase())) return { key: id, v: versions[id] };
  }
  return null;
}
