"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin, todayToronto, type Member } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getLogs, suggestNextWorkout, tidyWorkout } from "@/lib/workoutlog";

const fresh = () => revalidatePath("/", "layout");

async function member(id: string): Promise<Member> {
  if (!(await isAdmin())) redirect("/");
  const { data } = await supabaseAdmin().from("members").select("*").eq("id", id).maybeSingle();
  if (!data) redirect("/admin");
  return data as Member;
}

/** Save a new or edited session. "shared" = the client can see it. */
export async function saveLog(form: FormData) {
  fresh();
  const m = await member(String(form.get("member")));
  const id = Number(form.get("id") || 0);
  const date = String(form.get("session_date") ?? "");
  const row = {
    session_date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayToronto(),
    title: String(form.get("title") ?? "").trim().slice(0, 120),
    content: String(form.get("content") ?? "").trim().slice(0, 20000),
    shared: form.get("shared") === "on",
    updated_at: new Date().toISOString(),
  };
  if (!row.content) redirect(`/admin/log/${m.id}?done=empty`);
  const db = supabaseAdmin().from("workout_logs");
  const { error } = id ? await db.update(row).eq("id", id).eq("member_id", m.id) : await db.insert({ ...row, member_id: m.id });
  if (error) { console.error("workout log error", error.message); redirect(`/admin/log/${m.id}?done=error`); }
  redirect(`/admin/log/${m.id}?done=${row.shared ? "saved" : "draft"}`);
}

export async function deleteLog(form: FormData) {
  fresh();
  const m = await member(String(form.get("member")));
  await supabaseAdmin().from("workout_logs").delete().eq("id", Number(form.get("id"))).eq("member_id", m.id);
  redirect(`/admin/log/${m.id}?done=deleted`);
}

/** Claude plans the next session as a gentle step up from the log. Saved as a private draft for Andrea to edit. */
export async function suggestNext(form: FormData) {
  fresh();
  const m = await member(String(form.get("member")));
  const logs = (await getLogs(m.id)) ?? [];
  if (!logs.length) redirect(`/admin/log/${m.id}?done=nolog`);
  const text = await suggestNextWorkout(m, logs);
  if (!text) redirect(`/admin/log/${m.id}?done=nosuggest`);
  await supabaseAdmin().from("workout_logs").insert({ member_id: m.id, session_date: todayToronto(), title: "Next session (suggested draft)", content: text, shared: false });
  redirect(`/admin/log/${m.id}?done=suggested`);
}

/** "Tidy it up with Claude": returns the formatted workout for the box (nothing is saved until Andrea taps Save). */
export async function tidyLog(memberId: string, raw: string, instruction: string): Promise<{ text?: string; error?: string }> {
  if (!(await isAdmin())) return { error: "Please sign in again." };
  if (!raw.trim() && !instruction.trim()) return { error: "Say or type the workout first." };
  const { data } = await supabaseAdmin().from("members").select("first_name").eq("id", memberId).maybeSingle();
  try {
    const text = await tidyWorkout(raw.slice(0, 20000), instruction.slice(0, 2000), data?.first_name ?? "");
    return text ? { text } : { error: "Claude couldn't do that one. Please try again." };
  } catch (err) {
    console.error("tidy log error", err);
    return { error: "That didn't work just now. Please try again." };
  }
}
