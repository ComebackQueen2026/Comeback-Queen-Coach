"use server";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { appUrl, notifyAndrea } from "@/lib/welcome";
import { HOW, TIMES } from "@/lib/sessions";


export async function requestSession(form: FormData) {
  const m = await currentMember();
  if (!m || m.tier === "silver") redirect("/");
  const s = (k: string, max = 1000) => String(form.get(k) ?? "").trim().slice(0, max);
  const times = form.getAll("times").map(String).filter((t) => TIMES.includes(t));
  const how = HOW.includes(s("how")) ? s("how") : "";
  const row = { member_id: m.id, times, when_note: s("when_note"), how, focus: s("focus") };
  if (!times.length && !row.when_note) redirect("/session?e=when");
  const { error } = await supabaseAdmin().from("session_requests").insert(row);
  if (error) {
    console.error("session request error", error.message);
    redirect("/session?e=save");
  }
  const text = [
    "would like a private session with you.",
    "",
    `Times that work: ${[...times, row.when_note].filter(Boolean).join("; ")}`,
    how && `How: ${how}`,
    row.focus && `What she'd like to work on: ${row.focus}`,
    "",
    `Reply to this email to book it, then mark it booked at ${appUrl()}/admin`,
  ].filter((x) => typeof x === "string").join("\n");
  await notifyAndrea(m.first_name, m.email, text, `Private session request from ${m.first_name || m.email}${m.tier === "premium" ? " (Premium)" : ""}`);
  redirect("/session?sent=1");
}
