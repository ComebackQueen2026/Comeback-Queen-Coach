"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Lets a signed-in member make (or change) a password so she can sign in without an email code. */
export async function setPassword(form: FormData) {
  revalidatePath("/", "layout");
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/");
  const pw = String(form.get("password") ?? "");
  const again = String(form.get("again") ?? "");
  if (pw.length < 8) redirect("/account?pw=short#password");
  if (pw !== again) redirect("/account?pw=match#password");
  const { error } = await supabaseAdmin().auth.admin.updateUserById(data.user.id, { password: pw, user_metadata: { ...data.user.user_metadata, has_password: true } });
  if (error) { console.error("set password error", error.message); redirect("/account?pw=failed#password"); }
  redirect("/account?pw=saved#password");
}

/** "Not now" on the make-a-password card: hide it for 30 days. */
export async function snoozePasswordPrompt() {
  revalidatePath("/", "layout");
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/");
  await supabaseAdmin().auth.admin.updateUserById(data.user.id, {
    user_metadata: { ...data.user.user_metadata, password_prompt_after: Date.now() + 30 * 86_400_000 },
  });
  redirect("/");
}

/** True when she has no password yet and hasn't said "Not now" in the last 30 days. */
export async function shouldAskForPassword(): Promise<boolean> {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  const md = data.user?.user_metadata ?? {};
  if (!data.user || md.has_password) return false;
  return !(Number(md.password_prompt_after) > Date.now());
}
