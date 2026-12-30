"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { appUrl, notifyAndrea } from "@/lib/welcome";
import { TIMES } from "@/lib/sessions";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");


export async function requestSession(form: FormData) {
  fresh();
  const m = await currentMember();
  if (!m || m.tier === "silver") redirect("/");
  const s = (k: string, max = 1000) => String(form.get(k) ?? "").trim().slice(0, max);
  const times = form.getAll("times").map(String).filter((t) => TIMES.includes(t));
  const how = "Online (video)";
  const row = { member_id: m.id, times, when_note: s("when_note"), how, focus: s("focus") };
  if (!times.length && !row.when_note) redirect("/session?e=when");
  const { data: made, error } = await supabaseAdmin().from("session_requests").insert(row).select("id").single();
  if (error) {
    console.error("session request error", error.message);
    redirect("/session?e=save");
  }
  const text = [
    "would like a private session with you.",
    "",
    `Times that work: ${[...times, row.when_note].filter(Boolean).join("; ")}`,
    row.focus && `What she'd like to work on: ${row.focus}`,
    "",
    `Reply to this email to book it (or book it in PunchPass). Then tap "Booked" here:\n${appUrl()}/admin#${made?.id ? `sess-${made.id}` : "sessions"}`,
  ].filter((x) => typeof x === "string").join("\n");
  await notifyAndrea(m.first_name, m.email, text, `Private session request from ${m.first_name || m.email}${m.tier === "premium" ? " (Premium)" : ""}`, `/admin#${made?.id ? `sess-${made.id}` : "sessions"}`);
  redirect("/session?sent=1");
}
