"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";

const TIERS = ["silver", "gold", "premium"];

async function guard() {
  if (!(await isAdmin())) throw new Error("Not allowed");
}

export async function saveMember(form: FormData) {
  await guard();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const tier = String(form.get("tier") ?? "silver");
  if (!email.includes("@") || !TIERS.includes(tier)) return;
  const row = {
    email,
    first_name: String(form.get("first_name") ?? "").trim(),
    tier,
    program_start: String(form.get("program_start") || new Date().toISOString().slice(0, 10)),
    notes: String(form.get("notes") ?? "").trim(),
    active: form.get("active") !== "off",
  };
  const { error } = await supabaseAdmin().from("members").upsert(row, { onConflict: "email" });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

export async function setActive(form: FormData) {
  await guard();
  const id = String(form.get("id"));
  const active = form.get("active") === "true";
  await supabaseAdmin().from("members").update({ active }).eq("id", id);
  revalidatePath("/admin");
}
