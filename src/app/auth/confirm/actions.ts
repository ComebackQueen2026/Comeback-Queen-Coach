"use server";

import { redirect } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";
import { safeNext } from "@/lib/nextpath";

export async function confirmSignIn(form: FormData) {
  const token_hash = String(form.get("token_hash") ?? "");
  const type = (String(form.get("type") || "email")) as EmailOtpType;
  if (token_hash) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.verifyOtp({ token_hash, type });
    if (!error) redirect(safeNext(form.get("next")));
    console.error("confirm sign-in error", error.message);
  }
  redirect("/?link=expired");
}
