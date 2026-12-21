import "server-only";
import { createHmac, timingSafeEqual } from "crypto";

// A one-tap sign-in link for the welcome email. It lasts 30 days (welcome emails are
// often opened days later), is signed so it can't be forged, and lands on a page that
// waits for a tap, so email link scanners can't use it.
const DAYS = 30;

function key() {
  return "cq-welcome:" + (process.env.SUPABASE_SERVICE_ROLE_KEY || "");
}
const b64 = (s: string) => Buffer.from(s).toString("base64url");
const sign = (body: string) => createHmac("sha256", key()).update(body).digest("base64url");

export function welcomeToken(email: string): string {
  const body = b64(`${email.toLowerCase()}|${Date.now() + DAYS * 86400_000}`);
  return `${body}.${sign(body)}`;
}

/** Returns the email if the token is genuine and not expired. */
export function readWelcomeToken(token: string): string | null {
  const [body, sig] = token.split(".");
  if (!body || !sig || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const good = Buffer.from(sign(body));
  const given = Buffer.from(sig);
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null;
  const [email, exp] = Buffer.from(body, "base64url").toString().split("|");
  if (!email || !(Number(exp) > Date.now())) return null;
  return email;
}
