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
};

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
  return (data as Member) ?? null;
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
