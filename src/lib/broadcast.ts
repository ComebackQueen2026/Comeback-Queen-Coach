import "server-only";
import { Resend } from "resend";
import { supabaseAdmin } from "./supabase/admin";
import { adminEmails, kingIds, type Member } from "./members";
import { getOverview, overviewComplete, healthHistoryDone } from "./overview";
import { getGoals } from "./goals";
import { getDays, shiftDay } from "./habits";
import { ANDREA_NOTE, appUrl } from "./welcome";
import { notifyMember } from "./push";
import { torontoToday } from "./weekplan";

// Andrea's one-time Boxing Day message to every member: a note in her coach chat, a private phone ding,
// and a short email with one button. Goes out by itself once APPROVED is true (Andrea's yes), at SEND_AT.
// Each member gets it once (nudges code -60). Andrea's own admin address only ever gets tests.
export const BROADCAST = {
  APPROVED: true, // Andrea said go, 2026-12-25
  SEND_AT: "2026-12-26T16:00:00Z", // 11 AM Toronto, Dec 26
  STOP_AFTER: "2026-12-27T05:00:00Z", // never sends late, after midnight Toronto
  CODE: -60,
  subject: "Now it's your turn 👑",
};

type Step = { label: string; path: string };

/** Her own steps: only what she still needs, so the message makes sense for everyone. */
export async function broadcastFor(m: Member): Promise<{ text: string; html: string; first: string }> {
  const today = torontoToday().ymd;
  const [ov, goals, days] = await Promise.all([getOverview(m.id), getGoals(m.id), getDays(m.id, shiftDay(today, -21), today)]);
  const todo: Step[] = [];
  const done: string[] = [];
  const overview = overviewComplete(ov?.answers).done, health = healthHistoryDone(ov?.answers);
  if (!overview && !health) todo.push({ label: "Fill out your Lifestyle Overview and Health history", path: "/overview" });
  else if (!overview) { todo.push({ label: "Finish your Lifestyle Overview", path: "/overview" }); done.push("Health history"); }
  else if (!health) { todo.push({ label: "Fill out your Health history (about 3 minutes)", path: "/health" }); done.push("Lifestyle Overview"); }
  else done.push("Lifestyle Overview and Health history");
  if (goals.some((g) => g.status === "active")) done.push("goals"); else todo.push({ label: "Set your goals", path: "/goals" });
  if (days.some((d) => d.done.length)) done.push("habits"); else todo.push({ label: "Pick one or two habits to work on", path: "/habits" });
  todo.push({ label: "Look at the other tools there to support you, like your vision board", path: "/vision" });

  const open = "The heavier parts of Christmas are behind us. I know you were in it to win it for everyone else. Now it's time to be in it to win it for you.";
  const already = done.length > 1 ? `You've already done your ${done.slice(0, -1).join(", ")} and ${done.at(-1)}. 🙌` : done.length ? `You've already done your ${done[0]}. 🙌` : "";
  const close = "2027 is the year of the comeback. Or the come up! The best is yet to come.";
  const text = [open, already, `This weekend, log in and:\n${todo.map((s, i) => `${i + 1}. ${s.label}`).join("\n")}`, close, "Love, Andrea"].filter(Boolean).join("\n\n");

  const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const p = (x: string) => `<p style="font-size:16px;line-height:1.55;margin:0 0 14px">${x}</p>`;
  const url = appUrl();
  const name = esc(m.first_name || (m.king ? "King" : "Queen"));
  const html = `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<h1 style="font-family:Georgia,serif;font-weight:normal;color:#b83060;font-size:26px;margin:0 0 14px">Hi ${name},</h1>
${p(esc(open))}
${already ? `<div style="background:#eef8f0;border-radius:12px;padding:12px 16px;margin:0 0 14px;font-size:15px">${esc(already)}</div>` : ""}
<div style="background:#fff4ec;border-left:5px solid #f28c38;border-radius:12px;padding:14px 18px;margin:0 0 14px">
<p style="margin:0 0 8px;font-weight:bold;color:#b83060">This weekend, log in and:</p>
${todo.map((s, i) => `<p style="margin:0 0 6px;font-size:16px;line-height:1.45"><strong style="color:#f28c38">${i + 1}.</strong> ${esc(s.label)}</p>`).join("")}
</div>
${p(`<strong>${esc(close)}</strong>`)}
${p("Love, Andrea")}
<p style="text-align:center;margin:24px 0"><a href="${url}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Open my coach</a></p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:18px">RECOVER · REVIVE · RISE</p></div></div>`;
  return { text, html, first: url };
}

async function email(to: string, m: Member, subject: string): Promise<boolean> {
  if (!process.env.RESEND_API_KEY) return false;
  const b = await broadcastFor(m);
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || process.env.CONTACT_EMAIL || "info@comebackqueen.ca",
    to, subject, html: b.html, text: `${b.text}\n\nOpen my coach: ${b.first}`,
  });
  if (error) console.error("broadcast email error", error.message);
  return !error;
}

/** Who gets it: active members, not Andrea's admin addresses. */
export async function broadcastRecipients(): Promise<{ all: Member[]; emailOff: number }> {
  const { data } = await supabaseAdmin().from("members").select("*").eq("active", true);
  const admins = adminEmails();
  const all = ((data ?? []) as Member[]).filter((m) => !admins.includes(m.email.toLowerCase()));
  return { all, emailOff: all.filter((m) => m.nudge_emails === false).length };
}

/** A test to Andrea only, built from her own member record if she has one. */
export async function sendBroadcastTest(to: string): Promise<boolean> {
  const { data } = await supabaseAdmin().from("members").select("*").eq("email", to).maybeSingle();
  const m = (data as Member | null) ?? ({ id: "00000000-0000-0000-0000-000000000000", email: to, first_name: "Andrea" } as Member);
  return email(to, m, `TEST: ${BROADCAST.subject}`);
}

/** Called from the hourly cron. Does nothing until approved and the time has come. */
export async function runBroadcast(now = new Date()): Promise<number> {
  if (!BROADCAST.APPROVED || now < new Date(BROADCAST.SEND_AT) || now > new Date(BROADCAST.STOP_AFTER)) return 0;
  const db = supabaseAdmin();
  const { all } = await broadcastRecipients();
  const kings = await kingIds();
  const { data: sent } = await db.from("nudges").select("member_id").eq("days_away", BROADCAST.CODE);
  const got = new Set((sent ?? []).map((x) => x.member_id));
  let n = 0;
  for (const m of all) {
    if (got.has(m.id)) continue;
    m.king = kings.has(m.id);
    try {
      // Mark first, so a slow or repeated run never sends twice.
      const { error: mark } = await db.from("nudges").insert({ member_id: m.id, days_away: BROADCAST.CODE, emailed: false });
      if (mark) { console.error("broadcast mark", mark.message); continue; }
      const b = await broadcastFor(m);
      await db.from("messages").insert({ member_id: m.id, role: "assistant", content: `${ANDREA_NOTE}\n\n${b.text}` });
      await notifyMember(m.id, "andrea");
      if (m.nudge_emails !== false && (await email(m.email, m, BROADCAST.subject))) {
        await db.from("nudges").update({ emailed: true }).eq("member_id", m.id).eq("days_away", BROADCAST.CODE);
      }
      n++;
      await new Promise((r) => setTimeout(r, 600)); // stay under the email rate limit
    } catch (err) { console.error("broadcast error", m.id, err); }
  }
  return n;
}
