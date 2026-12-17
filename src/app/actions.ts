"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { memberByEmail, adminEmails } from "@/lib/members";
import { supabaseServer } from "@/lib/supabase/server";

export type LoginState = { sent?: boolean; error?: string };

export async function sendLoginLink(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Please enter a valid email address." };

  const m = await memberByEmail(email);
  const allowed = (m && m.active) || adminEmails().includes(email);
  // Same answer either way, so the form never reveals who is a member.
  if (!allowed) return { sent: true };

  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const sb = await supabaseServer();
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback`, shouldCreateUser: true },
  });
  if (error) {
    console.error("login link error", error.message);
    return { error: "We couldn't send your link just now. Please try again in a minute." };
  }
  return { sent: true };
}

export async function signOut() {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  redirect("/");
}
