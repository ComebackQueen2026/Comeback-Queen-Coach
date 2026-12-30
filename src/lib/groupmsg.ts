import "server-only";
import { Resend } from "resend";
import { supabaseAdmin } from "./supabase/admin";
import { kingIds, type Member, type Tier } from "./members";
import { ANDREA_NOTE, appUrl } from "./welcome";
import { notifyMember } from "./push";
import { mdToEmailHtml, mdToText } from "./emailmd";
import { broadcastRecipients } from "./broadcast";

// Andrea's "📣 Message my members" box in Admin: one message to everyone, or just Silver, Gold or Premium.
// In the app (note in her coach chat + phone ding) and/or by email. Only Andrea can send; admins never receive.

export type Audience = "all" | Tier;
export const AUDIENCES: { id: Audience; label: string }[] = [
  { id: "all", label: "Everyone" }, { id: "silver", label: "Silver" }, { id: "gold", label: "Gold" }, { id: "premium", label: "Premium" },
];
const KEY = "group_messages";
export type Sent = { id: string; at: string; to: Audience | "one"; toName?: string; subject: string; text: string; app: boolean; email: boolean; count: number; emailed: number };

export async function audienceCounts(): Promise<Record<Audience, number>> {
  const { all } = await broadcastRecipients();
  const c = { all: all.length, silver: 0, gold: 0, premium: 0 } as Record<Audience, number>;
  for (const m of all) if (m.tier in c) c[m.tier as Tier]++;
  return c;
}

export async function sentMessages(): Promise<Sent[]> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", KEY).maybeSingle();
  try { return data?.value ? (JSON.parse(data.value) as Sent[]) : []; } catch { return []; }
}

async function remember(s: Sent) {
  const list = [s, ...(await sentMessages())].slice(0, 30);
  await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: JSON.stringify(list) }, { onConflict: "key" });
}

function emailHtml(m: Pick<Member, "first_name"> & { king?: boolean }, text: string) {
  const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const name = esc(m.first_name || (m.king ? "King" : "Queen"));
  return `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<p style="margin:0 0 14px;font-size:13px;letter-spacing:3px;color:#b83060;text-align:center">A NOTE FROM ANDREA</p>
<h1 style="font-family:Georgia,serif;font-weight:normal;color:#b83060;font-size:26px;margin:0 0 14px">Hi ${name},</h1>
<div style="font-size:16px;line-height:1.55">${mdToEmailHtml(text, appUrl())}</div>
<p style="text-align:center;margin:24px 0"><a href="${appUrl()}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Open my coach</a></p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:18px">RECOVER · REVIVE · RISE</p></div></div>`;
}

async function sendEmail(to: string, m: Pick<Member, "first_name"> & { king?: boolean }, subject: string, text: string): Promise<boolean> {
  return (await sendEmailWhy(to, m, subject, text)) === "";
}

/** "" when the email service accepted it, otherwise the reason. */
async function sendEmailWhy(to: string, m: Pick<Member, "first_name"> & { king?: boolean }, subject: string, text: string): Promise<string> {
  if (!process.env.RESEND_API_KEY) return "The email service isn't set up (no RESEND_API_KEY).";
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || process.env.CONTACT_EMAIL || "info@comebackqueen.ca",
    to, subject, html: emailHtml(m, text),
    text: `Hi ${m.first_name || (m.king ? "King" : "Queen")},\n\n${mdToText(text, appUrl())}\n\nOpen my coach: ${appUrl()}`,
  });
  if (error) console.error("group email error", error.message);
  return error ? error.message || "The email service refused it." : "";
}

/** A test to Andrea only. */
export async function sendGroupTest(to: string, subject: string, text: string): Promise<string> {
  return sendEmailWhy(to, { first_name: "Andrea" }, `TEST: ${subject}`, text);
}

/** Sends to everyone in the audience. The id stops a double tap from sending twice. */
export async function sendGroup(id: string, to: Audience | "one", subject: string, text: string, app: boolean, email: boolean, memberId = ""): Promise<Sent | null> {
  if ((await sentMessages()).some((s) => s.id === id)) return null;
  const { all } = await broadcastRecipients();
  const kings = await kingIds();
  const list = to === "one" ? all.filter((m) => m.id === memberId) : all.filter((m) => to === "all" || m.tier === to);
  if (to === "one" && list.length !== 1) return null;
  const db = supabaseAdmin();
  const s: Sent = { id, at: new Date().toISOString(), to, subject, text, app, email, count: 0, emailed: 0, toName: to === "one" ? [list[0].first_name, list[0].last_name].filter(Boolean).join(" ") || list[0].email : undefined };
  await remember(s); // first, so a second tap is refused while this one runs
  for (const m of list) {
    m.king = kings.has(m.id);
    let reached = false;
    try {
      if (app) {
        const { error } = await db.from("messages").insert({ member_id: m.id, role: "assistant", content: `${ANDREA_NOTE}\n\n${text}` });
        if (!error) { reached = true; try { await notifyMember(m.id, "andrea"); } catch {} }
      }
      if (email && m.nudge_emails !== false) {
        if (await sendEmail(m.email, m, subject, text)) { s.emailed++; reached = true; }
        await new Promise((r) => setTimeout(r, 600)); // stay under the email rate limit
      }
    } catch (err) { console.error("group message", m.id, err); }
    if (reached) s.count++;
  }
  const rest = (await sentMessages()).filter((x) => x.id !== id);
  await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: JSON.stringify([s, ...rest].slice(0, 30)) }, { onConflict: "key" });
  return s;
}

