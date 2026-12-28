import "server-only";
import { Resend } from "resend";
import { supabaseAdmin } from "./supabase/admin";
import { appUrl } from "./welcome";

// Custom packages (Andrea 12-28): a client who bought something outside Silver/Gold/Premium,
// e.g. 10 private sessions with Premium access for a month. Kept in app_settings (no SQL).
// Nobody is ever cut off automatically: Andrea gets a reminder and chooses (extend, change tier, or end).

const KEY = "custom_packages";
export type Pkg = { until?: string; sessions?: number; used: number; note?: string; warned?: boolean };
export type Pkgs = Record<string, Pkg>;

export async function getPackages(): Promise<Pkgs> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", KEY).maybeSingle();
  try { return data?.value ? (JSON.parse(data.value) as Pkgs) : {}; } catch { return {}; }
}

export async function savePackages(p: Pkgs) {
  await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: JSON.stringify(p) }, { onConflict: "key" });
}

export async function getPackage(memberId: string): Promise<Pkg | null> {
  return (await getPackages())[memberId] ?? null;
}

export const torontoYmd = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(d);
const daysBetween = (a: string, b: string) => Math.round((new Date(b + "T12:00:00Z").getTime() - new Date(a + "T12:00:00Z").getTime()) / 86_400_000);

export function pkgState(p: Pkg, today = torontoYmd()) {
  const daysLeft = p.until ? daysBetween(today, p.until) : null;
  const left = p.sessions != null ? Math.max(0, p.sessions - (p.used || 0)) : null;
  const ended = (daysLeft !== null && daysLeft < 0) || left === 0;
  const soon = !ended && ((daysLeft !== null && daysLeft <= 7) || (left !== null && left <= 2));
  return { daysLeft, left, ended, soon };
}

export const prettyDate = (ymd: string) => new Date(ymd + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "UTC" });

/** For the coach: the facts of her package, so nothing promises the standard Premium schedule. */
export function pkgForCoach(p: Pkg | null): string {
  if (!p) return "";
  const s = pkgState(p);
  const bits = [
    p.sessions != null ? `${p.sessions} private sessions with Andrea in total (${s.left} left)` : "",
    p.until ? `access until ${prettyDate(p.until)}` : "",
  ].filter(Boolean).join(", ");
  return `She has a CUSTOM package from Andrea, not the standard tier schedule: ${bits}. Never promise a set number of sessions a week or anything beyond this; for questions about her package, suggest she send Andrea a note.`;
}

/** Hourly from the nudge cron, acts once a day at 9 am Toronto: one email to Andrea when a package is about to end or has ended. */
export async function runPackageReminders(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "2-digit", hourCycle: "h23" }).format(now));
  if (hour !== 9 || !process.env.RESEND_API_KEY) return;
  const pkgs = await getPackages();
  const ids = Object.keys(pkgs).filter((id) => { const s = pkgState(pkgs[id], torontoYmd(now)); return (s.soon || s.ended) && !pkgs[id].warned; });
  if (!ids.length) return;
  const { data } = await supabaseAdmin().from("members").select("id, first_name, last_name, email, tier").in("id", ids);
  const lines = (data ?? []).map((m) => {
    const s = pkgState(pkgs[m.id], torontoYmd(now));
    const name = [m.first_name, m.last_name].filter(Boolean).join(" ") || m.email;
    const parts = [s.daysLeft !== null ? (s.daysLeft < 0 ? "access date has passed" : `${s.daysLeft} days of access left`) : "", s.left !== null ? `${s.left} sessions left` : ""].filter(Boolean).join(", ");
    return `• ${name} (${m.tier}): ${parts}`;
  });
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    to: process.env.NOTES_TO || process.env.CONTACT_EMAIL || "info@comebackqueen.ca",
    subject: "A custom package is ending soon",
    text: `Hi Andrea,\n\n${lines.join("\n")}\n\nNothing changes until you decide. Open Admin to extend it, move her to another tier, or end it:\n${appUrl()}/admin#members\n\nYour Comeback Coach app`,
  });
  if (error) { console.error("package reminder", error.message); return; }
  for (const id of ids) pkgs[id].warned = true;
  await savePackages(pkgs);
}
