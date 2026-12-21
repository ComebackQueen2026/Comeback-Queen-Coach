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
  const { error } = await supabaseAdmin().auth.admin.updateUserById(data.user.id, { password: pw });
  if (error) { console.error("set password error", error.message); redirect("/account?pw=failed#password"); }
  redirect("/account?pw=saved#password");
}
