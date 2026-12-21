import "server-only";
import { supabaseServer } from "./supabase/server";
import { supabaseAdmin } from "./supabase/admin";

export type Tier = "silver" | "gold" | "premium";
export type Member = {
  id: string;
  email: string;
  first_name: string;
  last_name?: string;
  tier: Tier;
  program_start: string;
  active: boolean;
  notes: string;
  sunday_emails?: boolean;
  nudge_emails?: boolean;
  /** A "King": a male client. Same support, men's wording. Set by Andrea on the admin page. */
  king?: boolean;
};

/** "King" or "Queen" for friendly greetings. */
export const royal = (m: { king?: boolean } | null | undefined) => (m?.king ? "King" : "Queen");
/** "Comeback King" or "Comeback Queen". */
export const comeback = (m: { king?: boolean } | null | undefined) => `Comeback ${royal(m)}`;

/** Member ids Andrea has marked as Kings (kept in app_settings, so no new table is needed). */
export async function kingIds(): Promise<Set<string>> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", "kings").maybeSingle();
  try { return new Set<string>(data ? JSON.parse(data.value) : []); } catch { return new Set(); }
}
export async function setKing(id: string, on: boolean) {
  const ids = await kingIds();
  if (on) ids.add(id); else ids.delete(id);
  await supabaseAdmin().from("app_settings").upsert({ key: "kings", value: JSON.stringify([...ids]) }, { onConflict: "key" });
}

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** The signed-in email, or null. */
export async function currentEmail(): Promise<string | null> {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  return data.user?.email?.toLowerCase() ?? null;
}

export async function memberByEmail(email: string): Promise<Member | null> {
  const { data } = await supabaseAdmin()
    .from("members")
    .select("*")
    .eq("email", email.toLowerCase())
    .maybeSingle();
  if (!data) return null;
  return { ...(data as Member), king: (await kingIds()).has(data.id) };
}

/** The signed-in, active member, or null. */
export async function currentMember(): Promise<Member | null> {
  const email = await currentEmail();
  if (!email) return null;
  const m = await memberByEmail(email);
  return m && m.active ? m : null;
}

export async function isAdmin(): Promise<boolean> {
  const email = await currentEmail();
  return !!email && adminEmails().includes(email);
}

/** Program week 1-4 from the start date; 5 means she has finished the 4 weeks. */
export function programWeek(start: string, today = new Date()): number {
  const s = new Date(start + "T00:00:00");
  const days = Math.floor((today.getTime() - s.getTime()) / 86_400_000);
  if (days < 0) return 0;
  return Math.min(5, Math.floor(days / 7) + 1);
}

/** Hours since an ISO timestamp (Infinity when there is none). */
export function hoursSince(iso: string | null): number {
  return iso ? (Date.now() - new Date(iso).getTime()) / 3_600_000 : Infinity;
}

export function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export function todayToronto(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
}
