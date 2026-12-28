import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { Resend } from "resend";
import { supabaseAdmin } from "./supabase/admin";
import { kingIds, programWeek, royal, type Member } from "./members";
import { COACH_INSTRUCTIONS } from "./coach/instructions.generated";
import { memberContext } from "./coach/context";
import { fitnessTests } from "./fitness";
import { getOverview, overviewProgress, overviewComplete, healthHistoryDone, healthDue, healthUpdated } from "./overview";
import { SECTIONS } from "./overview";
import { getGoals, goalsText } from "./goals";
import { getProgram, programForCoach } from "./program";
import { ANDREA_NOTE, appUrl, notifyAndrea } from "./welcome";
import { notifyMember } from "./push";
import { runPushNudges } from "./pushnudge";
import { runBroadcast } from "./broadcast";
import { getPackage, pkgForCoach, runPackageReminders } from "./custompkg";
import { mdToEmailHtml, mdToText } from "./emailmd";
import { planWeekStart, plannedSince, torontoToday } from "./weekplan";

const anthropic = new Anthropic();
const MODEL = process.env.COACH_MODEL || "claude-opus-5-5";
const DAY = 86_400_000;

/** Days away before the 1st, 2nd and 3rd check-in. After the 3rd, the coach waits for her. */
export const NUDGE_AFTER_DAYS = [2, 5, 10];

/** When she last did something: a message to her coach or a goal check-in. */
async function lastActive(m: Member & { created_at?: string }): Promise<Date> {
  const db = supabaseAdmin();
  const [{ data: msg }, { data: chk }, { data: hab }, { data: wk }] = await Promise.all([
    db.from("messages").select("created_at").eq("member_id", m.id).eq("role", "user").eq("hidden", false).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("goal_checkins").select("created_at").eq("member_id", m.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("habit_days").select("updated_at").eq("member_id", m.id).order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("weekly_plans").select("updated_at").eq("member_id", m.id).order("updated_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const start = new Date(m.program_start + "T09:00:00-05:00");
  const times = [msg?.created_at, chk?.created_at, hab?.updated_at, wk?.updated_at, m.created_at].filter(Boolean).map((t) => new Date(t as string).getTime());
  return new Date(Math.max(start.getTime(), ...times));
}

/** Writes the coach's check-in note in her voice, from what the coach knows about her. */
async function writeNote(m: Member, daysAway: number, n: number): Promise<string> {
  const db = supabaseAdmin();
  const [tests, overview, goals, program, { data: past }] = await Promise.all([
    fitnessTests(m.id), getOverview(m.id), getGoals(m.id),
    m.tier === "silver" ? Promise.resolve(null) : getProgram(m.id),
    db.from("messages").select("role, content").eq("member_id", m.id).eq("hidden", false).order("created_at", { ascending: false }).limit(12),
  ]);
  const recent = (past ?? []).reverse().map((r) => `${r.role === "user" ? "Her" : "You"}: ${r.content.slice(0, 600)}`).join("\n");
  const res = await anthropic.beta.messages.create({
    model: MODEL,
    max_tokens: 1500,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low" },
    system: [
      { type: "text", text: COACH_INSTRUCTIONS, cache_control: { type: "ephemeral", ttl: "1h" } },
      { type: "text", text: memberContext(m, null, { start: tests.start?.results, retest: tests.retest?.results }, overview?.answers ?? null, goalsText(goals), [pkgForCoach(await getPackage(m.id)), programForCoach(program)].filter(Boolean).join("\n")) },
    ],
    messages: [{
      role: "user",
      content: `(Automatic check-in. She hasn't checked in with you, ticked her tiny habits or updated her goals for ${daysAway} days. This is check-in ${n} of 3 while she's away${n === 3 ? "; it's the last one, so tell her you'll be right here whenever she's ready and you won't keep messaging" : ""}. ` +
        `Write a short, warm note inviting her to come back to herself: 2 to 4 sentences, no guilt, no pressure, no "you missed" language. Make it personal: tie it to one thing from her goals, her program, her life or your last conversation, and offer one tiny next step she could do today (even 2 minutes). Don't open with "Hi" plus her name every time. It will be emailed to her and shown in her chat.)\n\nYour recent conversation:\n${recent || "(none yet)"}`,
    }],
  });
  if (res.stop_reason === "refusal") return "";
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
}

async function email(m: Member, note: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key || !m.nudge_emails) return false;
  const url = appUrl();
  const paras = mdToEmailHtml(note, url);
  const { error } = await new Resend(key).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || process.env.CONTACT_EMAIL || "info@comebackqueen.ca",
    to: m.email,
    subject: "A little check-in from your Comeback Coach",
    html: `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<p style="margin:0 0 14px;font-size:13px;letter-spacing:3px;color:#b83060">YOUR COMEBACK COACH</p>${paras}
<p style="text-align:center;margin:24px 0"><a href="${url}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Check in with my coach</a></p>
<p style="font-size:12px;color:#7d5a69">You get these only when you've been away for a few days. You can turn them off in the app.</p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:18px">RECOVER · REVIVE · RISE</p></div></div>`,
    text: `${mdToText(note, url)}\n\nCheck in with your coach: ${url}\n\nYou get these only when you've been away for a few days. You can turn them off in the app.`,
  });
  if (error) console.error("nudge email error", error.message);
  return !error;
}

/** Has she ever opened the app or started anything? */
async function everEngaged(memberId: string): Promise<boolean> {
  const db = supabaseAdmin();
  const [a, b, c] = await Promise.all([
    db.from("messages").select("id", { count: "exact", head: true }).eq("member_id", memberId).not("content", "like", "(Automatic check-in%"),
    db.from("lifestyle_overviews").select("member_id", { count: "exact", head: true }).eq("member_id", memberId),
    db.from("habit_days").select("member_id", { count: "exact", head: true }).eq("member_id", memberId),
  ]);
  return (a.count ?? 0) + (b.count ?? 0) + (c.count ?? 0) > 0;
}

/** "Coach Andrea says: you matter" for members who haven't opened the app 1 day (and again 4 days) after being added. */
async function sendGetStarted(m: Member, second: boolean): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key || m.nudge_emails === false) return false;
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const name = m.first_name ? esc(m.first_name) : royal(m);
  const url = appUrl();
  const paras = second
    ? [`Just a gentle nudge, ${name}. Your coach is still here, waiting to get to know you.`,
       "Coach Andrea says: <strong>you matter</strong>, even (especially) in the busiest season.",
       "Today, give yourself 5 minutes: tap the button, enter your email to get your sign-in link, and answer the first few questions of your Lifestyle Overview. You can finish the rest any time."]
    : [`Hi ${name},`,
       "I added you to my Comeback Coach because I believe in you, and I'd love to hear what you think.",
       "This time of year it's easy to put everyone else first. So here's your reminder: <strong>Coach Andrea says, you matter.</strong> Take one small step to support yourself today.",
       "Tap the button below, enter this email address, and you'll get a sign-in link (no password needed). Then start your Lifestyle Overview. It helps your coach understand your life so the support fits you."];
  const { error } = await new Resend(key).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || process.env.CONTACT_EMAIL || "info@comebackqueen.ca",
    to: m.email,
    subject: second ? "Your coach is still here for you" : "Coach Andrea says: you matter",
    html: `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<p style="margin:0 0 14px;font-size:13px;letter-spacing:3px;color:#b83060;text-align:center">THE COMEBACK ${royal(m).toUpperCase()} PROJECT</p>
${paras.map((p) => `<p style="font-size:16px;line-height:1.55">${p}</p>`).join("")}
<p style="text-align:center;margin:24px 0"><a href="${url}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Sign in to my coach</a></p>
<p style="font-size:16px;line-height:1.55">With love,<br>Andrea</p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:18px">RECOVER · REVIVE · RISE</p></div></div>`,
    text: `${paras.map((p) => p.replace(/<[^>]+>/g, "")).join("\n\n")}\n\nSign in to your coach: ${url}\n\nWith love,\nAndrea`,
  });
  if (error) console.error("get-started email error", error.message);
  return !error;
}

/** What she still needs before weekly planning makes sense: her Lifestyle Overview, then her goals. */
async function missingFoundation(memberId: string): Promise<"overview" | "goals" | null> {
  const db = supabaseAdmin();
  const [o, g] = await Promise.all([
    db.from("lifestyle_overviews").select("member_id", { count: "exact", head: true }).eq("member_id", memberId),
    db.from("goals").select("id", { count: "exact", head: true }).eq("member_id", memberId).eq("status", "active"),
  ]);
  if (!o.error && (o.count ?? 0) === 0) return "overview";
  if (!g.error && (g.count ?? 0) === 0) return "goals";
  return null;
}

/** Sunday check-in email (about 4 pm Toronto) and a follow-up (about 8 pm) if she hasn't planned her week. */
async function sendSunday(m: Member, followUp: boolean, missing: "overview" | "goals" | null): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const name = m.first_name ? esc(m.first_name) : royal(m);
  const url = `${appUrl()}/${missing ?? "plan"}`;
  const vip = m.tier !== "silver";
  const button = missing === "overview" ? "Start my Lifestyle Overview" : missing === "goals" ? "Set my goals" : "Plan my week";
  const paras = missing
    ? (followUp
      ? [`Hi ${name}, there's still time tonight.`,
         missing === "overview" ? "Even 5 minutes on your Lifestyle Overview helps. Do one section, tap Save my progress, and come back for the next one another day." : "Choose just one goal tonight. Small is perfect."]
      : [`It's Sunday, ${name}. Time for your check-in.`,
         "<strong>How are you doing, really?</strong>",
         missing === "overview"
           ? "Before we plan your week, let's lay your foundation. Your <strong>Lifestyle Overview</strong> helps your coach understand your life, so every plan fits you. No need to do it all at once: 5 minutes here, 5 minutes there. Save after any section and pick up where you left off."
           : "Before we plan your week, let's set your foundation: <strong>your goals</strong>. One physical goal, one consistency goal and one personal goal is plenty. Then each week you'll choose small steps toward them.",
         "Taking care of yourself starts with knowing what you're building toward. You're worth 5 minutes today."])
    : followUp
    ? [`Hi ${name}, there's still time tonight.`,
       "Even 5 minutes to check in and choose one goal for this week counts. You deserve a week that has you in it."]
    : [`It's Sunday, ${name}. Time for your weekly check-in.`,
       "<strong>How are you doing, really?</strong>",
       vip ? "Need to send Andrea a message? Need help with anything? Your coach is there, and so is Andrea." : "Need help with anything? Your coach is there for you.",
       "<strong>What are your goals for this week?</strong>",
       "Planning how you'll take care of yourself, and how you'll put yourself first this week, is everything. Ten minutes now makes the whole week easier."];
  const { error } = await new Resend(key).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || process.env.CONTACT_EMAIL || "info@comebackqueen.ca",
    to: m.email,
    subject: followUp ? (missing ? "There's still time tonight" : "There's still time to plan your week") : `It's Sunday, ${royal(m)}. Time for your check-in 👑`,
    html: `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<p style="margin:0 0 14px;font-size:13px;letter-spacing:3px;color:#b83060;text-align:center">SUNDAY CHECK-IN</p>
${paras.map((p) => `<p style="font-size:16px;line-height:1.55">${p}</p>`).join("")}
<p style="text-align:center;margin:24px 0"><a href="${url}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">${button}</a></p>
<p style="font-size:16px;line-height:1.55">${followUp ? "" : "With love,<br>"}Coach Andrea</p>
<p style="font-size:12px;color:#7d5a69">Don't want Sunday emails? Turn them off on the Plan my week page in the app.</p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:18px">RECOVER · REVIVE · RISE</p></div></div>`,
    text: `${paras.map((p) => p.replace(/<[^>]+>/g, "")).join("\n\n")}\n\n${button}: ${url}\n\nCoach Andrea\n\nDon't want Sunday emails? Turn them off on the Plan my week page in the app.`,
  });
  if (error) console.error("sunday email error", error.message);
  return !error;
}

/** Sunday at 4 pm (check-in) and 8 pm (follow-up if not planned yet), Toronto time. Logged in nudges as -10 / -11. */
async function maybeSunday(m: Member, now: Date): Promise<boolean> {
  const t = torontoToday(now);
  if (t.dow !== 0 || (t.hour !== 16 && t.hour !== 20) || m.sunday_emails === false) return false;
  const db = supabaseAdmin();
  // Only once the Plan my week table exists, so the email never points to a page that can't save.
  // (A plain select, not a HEAD request: a HEAD request to a missing table doesn't report the error.)
  const { error: noTable, status } = await db.from("weekly_plans").select("member_id").limit(1);
  if (noTable || status >= 400) return false;
  const followUp = t.hour === 20;
  const since = new Date(now.getTime() - 12 * 3_600_000).toISOString();
  const { data: done } = await db.from("nudges").select("days_away").eq("member_id", m.id).in("days_away", [-10, -11]).gt("sent_at", since);
  const codes = (done ?? []).map((d) => d.days_away);
  if (codes.includes(followUp ? -11 : -10)) return false; // already sent this one
  if ((await basicsToday(m.id, now)).length) return false; // she's getting Andrea's "fill out the basics" reminders today
  const missing = await missingFoundation(m.id);
  if (followUp) {
    if (!codes.includes(-10)) return false; // she didn't get the first one (e.g. turned it on late)
    if (!missing) { try { if (await plannedSince(m.id, planWeekStart(now), new Date(now.getTime() - 5 * 3_600_000))) return false; } catch {} }
  }
  const emailed = await sendSunday(m, followUp, missing);
  await db.from("nudges").insert({ member_id: m.id, days_away: followUp ? -11 : -10, emailed });
  return emailed;
}

/** Days after her last save before each "pick up where you left off" reminder for an unfinished Lifestyle Overview. */
const OVERVIEW_AFTER_DAYS = [2, 5, 10];

/** She started her Lifestyle Overview but hasn't finished: gentle reminders at 10 am, then stop. Logged in nudges as -20, -21, -22. */
async function maybeOverviewReminder(m: Member, now: Date): Promise<boolean> {
  if (m.nudge_emails === false || !process.env.RESEND_API_KEY) return false;
  const ov = await getOverview(m.id);
  if (!ov) return false;
  const p = overviewProgress(ov.answers);
  if (p.next === null) return false;
  const since = new Date(ov.updated_at);
  const days = Math.floor((now.getTime() - since.getTime()) / DAY);
  const db = supabaseAdmin();
  const { data: sent } = await db.from("nudges").select("days_away").eq("member_id", m.id).in("days_away", [-20, -21, -22]).gt("sent_at", since.toISOString());
  const n = (sent?.length ?? 0) + 1;
  if (n > OVERVIEW_AFTER_DAYS.length || days < OVERVIEW_AFTER_DAYS[n - 1]) return false;
  const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const name = m.first_name ? esc(m.first_name) : royal(m);
  const url = `${appUrl()}/overview#s${p.next}`;
  const nextTitle = esc(SECTIONS[p.next].title);
  const paras = [
    `Hi ${name}, you've already done ${p.done} of ${p.total} sections of your Lifestyle Overview. That's real progress.`,
    `Next up: <strong>${nextTitle}</strong>. Just 5 minutes is perfect. Tap the button and you'll pick up right where you left off.`,
    "Every answer helps your coach support you in a way that fits your life.",
  ];
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || process.env.CONTACT_EMAIL || "info@comebackqueen.ca",
    to: m.email,
    subject: "Pick up where you left off 👑",
    html: `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<p style="margin:0 0 14px;font-size:13px;letter-spacing:3px;color:#b83060;text-align:center">YOUR LIFESTYLE OVERVIEW</p>
${paras.map((x) => `<p style="font-size:16px;line-height:1.55">${x}</p>`).join("")}
<p style="text-align:center;margin:24px 0"><a href="${url}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Pick up where I left off</a></p>
<p style="font-size:16px;line-height:1.55">Coach Andrea</p>
<p style="font-size:12px;color:#7d5a69">You can turn off these reminders beside your coach chat in the app.</p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:18px">RECOVER · REVIVE · RISE</p></div></div>`,
    text: `${paras.map((x) => x.replace(/<[^>]+>/g, "")).join("\n\n")}\n\nPick up where you left off: ${url}\n\nCoach Andrea`,
  });
  if (error) console.error("overview reminder error", error.message);
  await db.from("nudges").insert({ member_id: m.id, days_away: -20 - (n - 1), emailed: !error });
  return !error;
}

/** Sunday is planning day (Andrea 12-27): 9 am, 3 pm and 7 pm Toronto, only while she is still missing her Lifestyle Overview,
 *  Health history or goals. Replaces the old Monday email. In the app (note + ding) and by email. Logged in nudges as -30 / -31 / -32. */
const BASICS_SLOTS: Record<number, number> = { 9: 0, 15: 1, 19: 2 };
const BASICS_CATCHUP_DAY = "2026-12-27"; // first Sunday: Andrea asked at 9:30 am, so the first one goes at 10 am

function basicsSlot(now: Date): number | null {
  const t = torontoToday(now);
  if (t.dow !== 0) return null;
  if (t.ymd === BASICS_CATCHUP_DAY && t.hour === 10) return 0;
  if (t.ymd === BASICS_CATCHUP_DAY && t.hour === 9) return null;
  return BASICS_SLOTS[t.hour] ?? null;
}

async function basicsToday(memberId: string, now: Date): Promise<number[]> {
  const { data } = await supabaseAdmin().from("nudges").select("days_away").eq("member_id", memberId).in("days_away", [-30, -31, -32]).gt("sent_at", new Date(now.getTime() - 14 * 3_600_000).toISOString());
  return (data ?? []).map((d) => d.days_away);
}

async function maybeSundayBasics(m: Member, now: Date): Promise<boolean> {
  const slot = basicsSlot(now);
  if (slot === null) return false;
  const code = -30 - slot;
  if ((await basicsToday(m.id, now)).includes(code)) return false;
  const [ov, goals] = await Promise.all([getOverview(m.id), getGoals(m.id)]);
  const todo: { label: string; path: string }[] = [];
  if (!overviewComplete(ov?.answers).done) todo.push({ label: "Your Lifestyle Overview", path: "/overview" });
  if (!healthHistoryDone(ov?.answers)) todo.push({ label: "Your Health history (about 3 minutes)", path: "/health" });
  if (!goals.some((g) => g.status === "active")) todo.push({ label: "Your goals", path: "/goals" });
  if (!todo.length) return false;
  const db = supabaseAdmin();
  // Mark first, so a slow or repeated run never sends twice.
  const { data: mark, error: markErr } = await db.from("nudges").insert({ member_id: m.id, days_away: code, emailed: false }).select("id").single();
  if (markErr) { console.error("basics mark", markErr.message); return false; }
  const list = todo.map((x, i) => `${i + 1}. ${x.label}`).join("\n");
  const lead = [
    "It's Sunday, time to plan your week! In order for me to support you completely, I need you to fill out at least the basics:",
    "Quick Sunday reminder 💛 Before your week starts, please fill out the basics, so I can support you completely:",
    "Last little nudge for today 💛 It's still Sunday, your planning day. Please fill out the basics before tomorrow:",
  ][slot];
  const text = `${lead}\n\n${list}\n\nYou can do it 5 minutes at a time. Everything saves as you go.\n\nLove, Andrea`;
  await db.from("messages").insert({ member_id: m.id, role: "assistant", content: `${ANDREA_NOTE}\n\n${text}` });
  try { await notifyMember(m.id, "andrea"); } catch (err) { console.error("basics ding", err); }
  if (m.nudge_emails === false || !process.env.RESEND_API_KEY) return false;
  const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const name = m.first_name ? esc(m.first_name) : royal(m);
  const url = `${appUrl()}${todo[0].path}`;
  const p = (x: string) => `<p style="font-size:16px;line-height:1.55;margin:0 0 14px">${x}</p>`;
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || process.env.CONTACT_EMAIL || "info@comebackqueen.ca",
    to: m.email,
    subject: slot === 0 ? "It's Sunday. Time to plan your week 👑" : "Your basics, before your week starts 👑",
    html: `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<p style="margin:0 0 14px;font-size:13px;letter-spacing:3px;color:#b83060;text-align:center">SUNDAY · PLAN YOUR WEEK</p>
${p(`Hi ${name},`)}${p(esc(lead))}
<div style="background:#fff4ec;border-left:5px solid #f28c38;border-radius:12px;padding:14px 18px;margin:0 0 14px">
${todo.map((x, i) => `<p style="margin:0 0 6px;font-size:16px;line-height:1.45"><strong style="color:#f28c38">${i + 1}.</strong> ${esc(x.label)}</p>`).join("")}</div>
${p("You can do it 5 minutes at a time. Everything saves as you go.")}
<p style="text-align:center;margin:24px 0"><a href="${url}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Fill out my basics</a></p>
${p("Love, Andrea")}
<p style="font-size:12px;color:#7d5a69">You can turn off these reminders beside your coach chat in the app.</p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:18px">RECOVER · REVIVE · RISE</p></div></div>`,
    text: `Hi ${m.first_name || royal(m)},\n\n${text}\n\nFill out my basics: ${url}\n\nYou can turn off these reminders beside your coach chat in the app.`,
  });
  if (error) { console.error("basics email error", error.message); return false; }
  await db.from("nudges").update({ emailed: true }).eq("id", mark.id);
  return true;
}

/** Every 6 months: invite her to update her Health history (once per 6-month period, 10 am). Logged as -40. */
async function maybeHealthRefresh(m: Member, now: Date): Promise<boolean> {
  if (m.nudge_emails === false || !process.env.RESEND_API_KEY) return false;
  const ov = await getOverview(m.id);
  if (!ov || !healthDue(ov.answers, ov.updated_at, now)) return false;
  const since = healthUpdated(ov.answers, ov.updated_at)!;
  const db = supabaseAdmin();
  const { data: sent } = await db.from("nudges").select("id").eq("member_id", m.id).eq("days_away", -40).gt("sent_at", since.toISOString());
  if (sent?.length) return false;
  const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const name = m.first_name ? esc(m.first_name) : royal(m);
  const url = `${appUrl()}/health`;
  const paras = [
    `Hi ${name},`,
    "It's been 6 months since you filled in your Health history. A lot can change in 6 months, so please take 3 minutes to look it over and tap Save, even if nothing has changed.",
    "It helps your coach and Andrea keep you safe and strong.",
  ];
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || process.env.CONTACT_EMAIL || "info@comebackqueen.ca",
    to: m.email,
    subject: "3 minutes to update your Health history? 🩺",
    html: `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<p style="margin:0 0 14px;font-size:13px;letter-spacing:3px;color:#b83060;text-align:center">THE COMEBACK ${royal(m).toUpperCase()} PROJECT</p>
${paras.map((x) => `<p style="font-size:16px;line-height:1.55">${x}</p>`).join("")}
<p style="text-align:center;margin:24px 0"><a href="${url}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Update my Health history</a></p>
<p style="font-size:16px;line-height:1.55">With love,<br>Coach Andrea</p>
<p style="font-size:12px;color:#7d5a69">You can turn off these reminders beside your coach chat in the app.</p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:18px">RECOVER · REVIVE · RISE</p></div></div>`,
    text: `${paras.join("\n\n")}\n\nUpdate my Health history: ${url}\n\nWith love,\nCoach Andrea`,
  });
  if (error) console.error("health refresh email error", error.message);
  await db.from("nudges").insert({ member_id: m.id, days_away: -40, emailed: !error });
  return !error;
}

export type NudgeResult = { member: string; daysAway: number; n: number; emailed: boolean };

/** Runs once a day: sends a check-in to each active member who has gone quiet. */
export async function runNudges(now = new Date()): Promise<NudgeResult[]> {
  const db = supabaseAdmin();
  const { data } = await db.from("members").select("*").eq("active", true);
  const kings = await kingIds();
  (data ?? []).forEach((x) => { (x as Member).king = kings.has(x.id); });
  const out: NudgeResult[] = [];
  try { await runPushNudges((data ?? []) as Member[], now); } catch (err) { console.error("push nudges", err); }
  try { await runBroadcast(now); } catch (err) { console.error("broadcast", err); }
  try { await runPackageReminders(now); } catch (err) { console.error("package reminders", err); }
  const hourToronto = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "2-digit", hourCycle: "h23" }).format(now));
  for (const m of (data ?? []) as (Member & { created_at: string })[]) {
    try { if (await maybeSunday(m, now)) { out.push({ member: m.first_name || "member", daysAway: 0, n: -10, emailed: true }); continue; } } catch (err) { console.error("sunday error", m.id, err); }
    // Sunday "fill out the basics" reminders (9 am, 3 pm, 7 pm): one message that hour is enough, so skip the others.
    try {
      const slot = basicsSlot(now);
      if (slot !== null) {
        const before = (await basicsToday(m.id, now)).includes(-30 - slot);
        const emailed = await maybeSundayBasics(m, now);
        if (!before && (await basicsToday(m.id, now)).includes(-30 - slot)) { out.push({ member: m.first_name || "member", daysAway: 0, n: -30 - slot, emailed }); continue; }
      }
    } catch (err) { console.error("sunday basics error", m.id, err); }
    // Never opened the app: "you matter" email 1 day after being added, once more at 4 days, then stop.
    if (!(await everEngaged(m.id))) {
      if (hourToronto < 8 || hourToronto > 20) continue; // only send in the daytime
      const hours = (now.getTime() - new Date(m.created_at).getTime()) / 3_600_000;
      const { data: prior } = await db.from("nudges").select("days_away").eq("member_id", m.id).in("days_away", [-1, -2]);
      const n = (prior?.length ?? 0) + 1;
      if (n > 2 || hours < (n === 1 ? 24 : 96)) continue;
      const emailed = await sendGetStarted(m, n === 2);
      await db.from("nudges").insert({ member_id: m.id, days_away: -n, emailed });
      out.push({ member: m.first_name || "member", daysAway: Math.floor(hours / 24), n: -n, emailed });
      continue;
    }
    if (hourToronto === 10) {
      try { if (await maybeHealthRefresh(m, now)) { out.push({ member: m.first_name || "member", daysAway: 0, n: -40, emailed: true }); continue; } } catch (err) { console.error("health refresh", m.id, err); }
      try { if (await maybeOverviewReminder(m, now)) out.push({ member: m.first_name || "member", daysAway: 0, n: -20, emailed: true }); } catch (err) { console.error("overview reminder", m.id, err); }
      continue;
    }
    if (hourToronto !== 9) continue; // coach check-ins go out once a day, at 9 am
    if (programWeek(m.program_start, now) === 0) continue; // not started yet
    const since = await lastActive(m);
    const daysAway = Math.floor((now.getTime() - since.getTime()) / DAY);
    const { data: sent } = await db.from("nudges").select("sent_at").eq("member_id", m.id).gte("days_away", 0).gt("sent_at", since.toISOString());
    const n = (sent?.length ?? 0) + 1;
    if (n > NUDGE_AFTER_DAYS.length || daysAway < NUDGE_AFTER_DAYS[n - 1]) continue;
    try {
      const note = await writeNote(m, daysAway, n);
      if (!note) continue;
      await db.from("messages").insert([
        { member_id: m.id, role: "user", content: `(Automatic check-in: she has been away ${daysAway} days.)`, hidden: true, created_at: new Date(Date.now() - 1000).toISOString() },
        { member_id: m.id, role: "assistant", content: note, created_at: new Date().toISOString() },
      ]);
      await notifyMember(m.id, "coach");
      const emailed = await email(m, note);
      await db.from("nudges").insert({ member_id: m.id, days_away: daysAway, emailed });
      if (n === NUDGE_AFTER_DAYS.length && m.tier !== "silver") {
        await notifyAndrea(m.first_name, m.email, `hasn't checked in with her coach for ${daysAway} days. The coach has sent 3 gentle check-ins and will now wait. You may want to reach out personally.`, `${m.first_name || m.email} has been away ${daysAway} days`);
      }
      out.push({ member: m.first_name || "member", daysAway, n, emailed });
    } catch (err) {
      console.error("nudge error", m.id, err);
    }
  }
  return out;
}
