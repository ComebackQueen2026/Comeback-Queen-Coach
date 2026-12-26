"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { memberByEmail, adminEmails } from "@/lib/members";
import { createClient } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseUrl } from "@/lib/supabase/url";
import { sendSignInEmail } from "@/lib/signin";
import { safeNext } from "@/lib/nextpath";

export type LoginState = { sent?: boolean; error?: string; email?: string; codeError?: string };

export async function sendLoginLink(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const next = safeNext(form.get("next"));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Please enter a valid email address." };

  const m = await memberByEmail(email);
  const allowed = (m && m.active) || adminEmails().includes(email);

  // Password typed: sign straight in, no email needed.
  const password = String(form.get("password") ?? "");
  if (password) {
    if (allowed) {
      const sb = await supabaseServer();
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (!error) redirect(next);
    }
    return { email, error: "That password didn't work. Check it, or leave the password box empty and we'll email you a code instead." };
  }

  // Same answer either way, so the form never reveals who is a member.
  if (!allowed) return { sent: true, email };

  // Our own email with a code + button (works inside the home-screen app).
  if (await sendSignInEmail(email, next)) return { sent: true, email };

  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  // Implicit flow: the emailed link carries the session itself, so it works in any
  // browser or email app, not only the one that asked for it.
  const sb = createClient(supabaseUrl(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback`, shouldCreateUser: true },
  });
  if (error) {
    console.error("login link error", error.message);
    return { error: "We couldn't send your link just now. Please try again in a minute." };
  }
  return { sent: true, email };
}

/** Signs in with the code from the email, right here, so the home-screen app itself is signed in. */
export async function signInWithCode(prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const token = String(form.get("code") ?? "").replace(/\D/g, "");
  if (!email) return { error: "Please enter your email again." };
  if (token.length < 6) return { ...prev, sent: true, email, codeError: "Please type the code from the email (6 numbers)." };
  const sb = await supabaseServer();
  const { error } = await sb.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    console.error("code sign-in error", error.message);
    return { ...prev, sent: true, email, codeError: "That code didn't work. Check the newest email, or go back and send a new one." };
  }
  redirect(safeNext(form.get("next")));
}

export async function signOut() {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect("/");
}
