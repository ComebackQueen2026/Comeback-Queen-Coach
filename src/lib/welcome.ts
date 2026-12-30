import "server-only";
import { mdToEmailHtml, mdToText } from "./emailmd";
import { Resend } from "resend";
import { welcomeToken } from "@/lib/welcomelink";
import { GOLD_PASS_STEPS, getGoldPass } from "@/lib/goldpass";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const CONTACT_EMAIL = process.env.CONTACT_EMAIL || "info@comebackqueen.ca";
const CONTACT_PHONE = process.env.CONTACT_PHONE || "";

export function appUrl(): string {
  return (process.env.APP_URL || "https://coach.comebackqueen.ca").replace(/\/$/, "");
}

export function welcomeEmail(firstName: string, tier: string, king = false, to = "", goldPass = "") {
  const R = king ? "King" : "Queen";
  const name = firstName ? esc(firstName) : R;
  const home = appUrl();
  const url = to && process.env.SUPABASE_SERVICE_ROLE_KEY ? `${home}/start?t=${welcomeToken(to)}` : home;
  const oneTap = url !== home;
  const tierLine =
    tier === "silver"
      ? "Your coach is here every day to help you check in, get unstuck and keep the promises you make to yourself."
      : "Your coach is here every day between your sessions with Andrea, to help you check in, get unstuck and keep the promises you make to yourself.";
  const subject = `Welcome to The Comeback ${R} Project`;
  const html = `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
    <p style="margin:0;font-size:13px;letter-spacing:3px;color:#b83060;text-align:center">THE COMEBACK ${R.toUpperCase()} PROJECT</p>
    <h1 style="font-family:Georgia,serif;font-weight:normal;color:#b83060;font-size:28px;text-align:center;margin:12px 0 18px">Welcome, ${name}</h1>
    <p style="font-size:16px;line-height:1.55">Your comeback starts now, and you don't have to do it alone.</p>
    <p style="font-size:16px;line-height:1.55">${tierLine}</p>
    <p style="font-size:16px;line-height:1.55"><strong>To meet your coach:</strong> ${oneTap ? "tap the pink button below. That's it, you're in. No code and no password needed." : "tap the button, enter this email address, and we'll send you a sign-in code. No password needed."}</p>
    <p style="text-align:center;margin:26px 0">
      <a href="${url}" style="background:#b83060;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Meet my coach</a>
    </p>
    ${oneTap ? `<p style="font-size:14px;color:#7d5a69;line-height:1.5">Keep this email. The button works for 30 days, any time you need to get back in.</p>` : ""}
    <p style="font-size:15px;line-height:1.5;margin-top:20px"><strong>Put your coach on your phone</strong> (so she's one tap away):</p>
    <p style="font-size:14px;color:#7d5a69;line-height:1.55;margin:6px 0"><strong>iPhone:</strong> in the browser you opened the app in, tap the Share button (a little square with an arrow pointing up). Slide up and tap "Add to Home Screen". Tap "Add".</p>
    <p style="font-size:14px;color:#7d5a69;line-height:1.55;margin:6px 0"><strong>Android (Samsung, Pixel and others):</strong> open the app in Chrome. Tap the three little dots at the top right. Tap "Add to Home screen" (or "Install app"). Tap "Add".</p>
    ${(tier === "gold" || tier === "premium") && goldPass ? `<div style="background:#fff6ee;border-radius:12px;padding:16px 18px;margin-top:22px">
      <p style="font-size:16px;line-height:1.5;margin:0 0 8px"><strong>🎥 Unlock your workout videos (one time only)</strong></p>
      <ol style="font-size:15px;line-height:1.55;margin:0 0 12px;padding-left:20px">${GOLD_PASS_STEPS.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
      <p style="text-align:center;margin:12px 0 4px"><a href="${esc(goldPass)}" style="background:#f28c38;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;display:inline-block">Get my Gold pass</a></p>
      <p style="font-size:13px;color:#7d5a69;margin:8px 0 0">This link is just for you, so please don't share it.</p>
    </div>` : ""}
    <div style="background:#fbeef3;border-radius:12px;padding:14px 18px;margin-top:22px">
      <p style="font-size:16px;line-height:1.5;margin:0 0 6px"><strong>🥗 Your Easy Eat Clean Guide</strong></p>
      <p style="font-size:15px;line-height:1.5;margin:0 0 10px">Simple meals, snacks and a grocery list. Take a peek now. We'll go through it together in Week 2.</p>
      <p style="text-align:center;margin:8px 0 0"><a href="${home}/eat-clean" style="background:#ffffff;color:#b83060;border:2px solid #b83060;text-decoration:none;font-weight:bold;padding:10px 20px;border-radius:999px;display:inline-block">Open my Eat Clean Guide</a></p>
      <p style="font-size:13px;color:#7d5a69;margin:8px 0 0">Sign in to your coach first (the pink button above), then this opens.</p>
    </div>
    <div style="background:#fff6ee;border-radius:12px;padding:14px 18px;margin-top:14px">
      <p style="font-size:16px;line-height:1.5;margin:0 0 6px"><strong>📔 Your Comeback Queen Journal</strong></p>
      <p style="font-size:15px;line-height:1.5;margin:0">In your app, tap <strong>"Download my journal"</strong>. You can fill it in on your computer or tablet.</p>
    </div>
    <p style="font-size:16px;line-height:1.55;margin-top:22px">I'm so glad you're here.<br>Andrea</p>
    <p style="font-size:14px;line-height:1.6;color:#7d5a69;border-top:1px solid #f0cfdc;padding-top:14px;margin-top:18px">Questions? Just reply to this email or reach me at<br><a href="mailto:${CONTACT_EMAIL}" style="color:#b83060">${CONTACT_EMAIL}</a>${CONTACT_PHONE ? ` · ${CONTACT_PHONE}` : ""}<br><a href="https://comebackqueen.ca" style="color:#b83060">comebackqueen.ca</a></p>
    <p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:24px">RECOVER · REVIVE · RISE</p>
  </div>
</div>`;
  const text = `Welcome, ${firstName || R}\n\nYour comeback starts now, and you don't have to do it alone.\n\n${tierLine}\n\n${(tier === "gold" || tier === "premium") && goldPass ? `Unlock your workout videos (one time only):\n${GOLD_PASS_STEPS.map((x, i) => `${i + 1}. ${x}`).join("\n")}\nYour Gold pass: ${goldPass}\n\n` : ""}${oneTap ? `To meet your coach, open this link and tap the button. No code and no password needed:\n${url}` : `To meet your coach, go to ${url}, enter this email address, and we'll send you a sign-in code. No password needed.`}\n\nYour Easy Eat Clean Guide (simple meals, snacks and a grocery list; we'll go through it in Week 2): ${home}/eat-clean\n\nYour Comeback Queen Journal: in your app, tap "Download my journal".\n\nI'm so glad you're here.\nAndrea\n\nQuestions? Reply to this email or reach me at ${CONTACT_EMAIL}${CONTACT_PHONE ? ` or ${CONTACT_PHONE}` : ""}. comebackqueen.ca`;
  return { subject, html, text };
}

/** Sends the welcome email. Returns false when no email sender is set up yet. */
export async function sendWelcome(to: string, firstName: string, tier: string, king = false): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const { subject, html, text } = welcomeEmail(firstName, tier, king, to, tier === "gold" || tier === "premium" ? await getGoldPass().catch(() => "") : "");
  const { error } = await new Resend(key).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || CONTACT_EMAIL,
    to,
    subject,
    html,
    text,
  });
  if (error) {
    console.error("welcome email error", error.message);
    return false;
  }
  return true;
}

/** Tells Andrea that a Gold or Premium member sent her a note from the app. */
export async function notifyAndrea(memberName: string, memberEmail: string, note: string, subject?: string, openAt = "/admin#member-notes"): Promise<boolean> {
  // A ding on Andrea's phone too (if she turned Admin alerts on), so she sees it right away.
  try { const { pushAdmins } = await import("./adminpush"); await pushAdmins(subject || `💌 New note from ${memberName || memberEmail}`, openAt); } catch (err) { console.error("admin ding", err); }
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const to = process.env.NOTES_TO || CONTACT_EMAIL;
  const { error } = await new Resend(key).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: memberEmail,
    to,
    subject: subject || `Note from ${memberName || memberEmail} (Comeback Coach)`,
    text: `${memberName || "A member"} (${memberEmail}) ${subject ? "" : "sent you a note from the coach app:\n\n"}${note}\n\nReply to this email to answer her directly, or see all notes at ${appUrl()}/admin`,
  });
  if (error) console.error("note email error", error.message);
  return !error;
}

/** Tells a member that Andrea has sent her custom program. */
export async function sendProgramReady(to: string, firstName: string, king = false): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const name = firstName ? esc(firstName) : king ? "King" : "Queen";
  const url = `${appUrl()}/program`;
  const { error } = await new Resend(key).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || CONTACT_EMAIL,
    to,
    subject: "Your custom program is ready",
    html: `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<h1 style="font-family:Georgia,serif;font-weight:normal;color:#b83060;font-size:26px;margin:0 0 14px">Your program is ready, ${name}</h1>
<p style="font-size:16px;line-height:1.55">I've built your custom program around your goals. It's waiting for you in the app, and your coach knows it too, so you can ask anything as you go.</p>
<p style="text-align:center;margin:24px 0"><a href="${url}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">See my program</a></p>
<p style="font-size:16px;line-height:1.55">Andrea</p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:24px">RECOVER · REVIVE · RISE</p></div></div>`,
    text: `Your program is ready, ${firstName || (king ? "King" : "Queen")}\n\nI've built your custom program around your goals. See it here: ${url}\n\nAndrea`,
  });
  if (error) console.error("program email error", error.message);
  return !error;
}

/**
 * Tells her that her Comeback Plan is in the app. On purpose it says nothing personal
 * (someone else may see her inbox), so the details stay behind her sign-in.
 */
export async function sendPlanReady(to: string, firstName: string, king = false): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const name = firstName ? esc(firstName) : king ? "King" : "Queen";
  const url = `${appUrl()}/my-plan`;
  const { error } = await new Resend(key).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || CONTACT_EMAIL,
    to,
    subject: "Something from Andrea is waiting in your app",
    html: `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<h1 style="font-family:Georgia,serif;font-weight:normal;color:#b83060;font-size:26px;margin:0 0 14px">Hi ${name}</h1>
<p style="font-size:16px;line-height:1.55">I've put something together just for you. It's waiting in your app.</p>
<p style="text-align:center;margin:24px 0"><a href="${url}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Open my app</a></p>
<p style="font-size:16px;line-height:1.55">Andrea</p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:24px">RECOVER · REVIVE · RISE</p></div></div>`,
    text: `Hi ${firstName || (king ? "King" : "Queen")}\n\nI've put something together just for you. It's waiting in your app: ${url}\n\nAndrea`,
  });
  if (error) console.error("plan email error", error.message);
  return !error;
}

/** Starts every personal note from Andrea in the chat, so the app shows it as from her. */
export const ANDREA_NOTE = "💌 A note from Andrea:";

/** Emails a member Andrea's personal note (also saved in her chat). */
export async function sendAndreaNote(to: string, firstName: string, note: string, king = false): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const name = firstName ? esc(firstName) : king ? "King" : "Queen";
  const url = appUrl();
  const body = mdToEmailHtml(note, url);
  const { error } = await new Resend(key).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    replyTo: process.env.EMAIL_REPLY_TO || CONTACT_EMAIL,
    to,
    subject: `A note from Andrea 💌`,
    html: `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
<h1 style="font-family:Georgia,serif;font-weight:normal;color:#b83060;font-size:26px;margin:0 0 14px">Hi ${name},</h1>
${body}
<p style="font-size:16px;line-height:1.55">Andrea</p>
<p style="text-align:center;margin:24px 0"><a href="${url}" style="background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Open my coach</a></p>
<p style="font-size:12px;color:#7d5a69">You can reply to this email to answer Andrea directly.</p>
<p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:24px">RECOVER · REVIVE · RISE</p></div></div>`,
    text: `Hi ${firstName || (king ? "King" : "Queen")},\n\n${mdToText(note, url)}\n\nAndrea\n\nOpen your coach: ${url}\n(Reply to this email to answer Andrea directly.)`,
  });
  if (error) console.error("andrea note email error", error.message);
  return !error;
}
