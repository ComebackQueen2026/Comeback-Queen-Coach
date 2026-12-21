"use server";

import { redirect } from "next/navigation";
import { readWelcomeToken } from "@/lib/welcomelink";
import { memberByEmail, adminEmails } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export async function startSignIn(form: FormData) {
  const email = readWelcomeToken(String(form.get("t") ?? ""));
  if (!email) redirect("/?link=expired");
  const m = await memberByEmail(email);
  if (!((m && m.active) || adminEmails().includes(email))) redirect("/?link=expired");

  const admin = supabaseAdmin().auth.admin;
  let res = await admin.generateLink({ type: "magiclink", email });
  if (res.error) {
    await admin.createUser({ email, email_confirm: true });
    res = await admin.generateLink({ type: "magiclink", email });
  }
  const hash = res.data?.properties?.hashed_token;
  if (res.error || !hash) {
    console.error("start sign-in error", res.error?.message);
    redirect("/?link=expired");
  }
  const sb = await supabaseServer();
  const { error } = await sb.auth.verifyOtp({ token_hash: hash, type: "email" });
  if (error) {
    console.error("start verify error", error.message);
    redirect("/?link=expired");
  }
  redirect("/account?first=1#password");
}
