import "server-only";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { appUrl } from "@/lib/welcome";

/**
 * Sends our own branded sign-in email with BOTH a button and a short code.
 * The code matters for the home-screen app: on iPhone and Mac the installed app keeps its own
 * sign-in, separate from Safari/Chrome, so a link opened from the email signs in the browser,
 * not the app. Typing the code inside the app signs the app itself in.
 * Returns false if this route isn't available, so the caller can fall back to Supabase's email.
 */
export async function sendSignInEmail(email: string, next = "/"): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key || !process.env.SUPABASE_SERVICE_ROLE_KEY) return false;
  const admin = supabaseAdmin().auth.admin;

  let res = await admin.generateLink({ type: "magiclink", email });
  if (res.error) {
    // First sign-in for someone Andrea added: create her login, then try again.
    const created = await admin.createUser({ email, email_confirm: true });
    if (created.error && !/already/i.test(created.error.message)) {
      console.error("sign-in createUser error", created.error.message);
      return false;
    }
    res = await admin.generateLink({ type: "magiclink", email });
  }
  if (res.error || !res.data?.properties) {
    console.error("sign-in generateLink error", res.error?.message);
    return false;
  }
  const { hashed_token, email_otp } = res.data.properties;
  const link = `${appUrl()}/auth/confirm?token_hash=${encodeURIComponent(hashed_token)}&type=email${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}`;
  const code = String(email_otp || "");

  const html = `<div style="background:#fbeef3;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#3a1626">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border-top:6px solid #d9598a">
    <p style="margin:0;font-size:13px;letter-spacing:3px;color:#b83060;text-align:center">THE COMEBACK QUEEN PROJECT</p>
    <h1 style="font-family:Georgia,serif;font-weight:normal;color:#b83060;font-size:26px;text-align:center;margin:12px 0 18px">Your coach is waiting</h1>
    ${code ? `<p style="font-size:16px;line-height:1.5">Your sign-in code is:</p>
    <p style="text-align:center;font-size:34px;letter-spacing:8px;font-weight:bold;color:#b83060;margin:10px 0 6px">${code}</p>
    <p style="font-size:15px;line-height:1.5;color:#7d5a69">Type it into the app where it asks for your code. This is the best way if you use the app from your home screen.</p>
    <p style="font-size:16px;line-height:1.5;margin-top:22px">Or tap the button to sign in here in your browser:</p>` : `<p style="font-size:16px;line-height:1.5">Tap the button below to sign in. No password needed.</p>`}
    <p style="text-align:center;margin:20px 0">
      <a href="${link}" style="background:#b83060;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:999px;display:inline-block">Sign in to my coach</a>
    </p>
    <p style="font-size:14px;color:#7d5a69;line-height:1.5">This code and link work once and expire in an hour. If you didn't ask for them, you can ignore this email.</p>
    <p style="font-size:13px;color:#f28c38;letter-spacing:2px;text-align:center;margin-top:24px">RECOVER · REVIVE · RISE</p>
  </div>
</div>`;
  const text = `Your Comeback Queen sign-in${code ? `\n\nYour code: ${code}\nType it into the app where it asks for your code.` : ""}\n\nOr open this link to sign in: ${link}\n\nThis works once and expires in an hour.`;

  const { error } = await new Resend(key).emails.send({
    from: process.env.EMAIL_FROM || "Comeback Queen <coach@comebackqueen.ca>",
    to: email,
    subject: code ? `Your Comeback Queen sign-in code: ${code}` : "Your Comeback Queen sign-in link",
    html,
    text,
  });
  if (error) {
    console.error("sign-in email error", error.message);
    return false;
  }
  return true;
}
