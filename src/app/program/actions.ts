"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { notifyAndrea } from "@/lib/welcome";
import { getOverview, programPrereqsMissing } from "@/lib/overview";
import { getGoals } from "@/lib/goals";
import { EQUIPMENT, LIKES, requestText, type ProgramRequest } from "@/lib/program";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

export async function requestProgram(form: FormData) {
  fresh();
  const m = await currentMember();
  if (!m || m.tier === "silver") redirect("/");
  const [overview, goals] = await Promise.all([getOverview(m.id), getGoals(m.id)]);
  if (programPrereqsMissing(overview?.answers, goals.filter((g) => g.status === "active").length).length) redirect("/program");
  const s = (k: string) => String(form.get(k) ?? "").trim().slice(0, 1000);
  const request: ProgramRequest = {
    focus: s("focus"),
    days: s("days"),
    minutes: s("minutes"),
    equipment: form.getAll("equipment").map(String).filter((x) => EQUIPMENT.includes(x)),
    likes: form.getAll("likes").map(String).filter((x) => LIKES.includes(x)),
    limits: s("limits"),
  };
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin().from("custom_programs").upsert(
    { member_id: m.id, request, status: "requested", requested_at: now, updated_at: now },
    { onConflict: "member_id" },
  );
  if (error) {
    console.error("program request error", error.message);
    redirect("/program?e=1");
  }
  await notifyAndrea(m.first_name, m.email, `asked for a custom program:\n\n${requestText(request)}\n\nDraft it here: ${process.env.APP_URL || "https://coach.comebackqueen.ca"}/admin/program/${m.id}`, `${m.tier === "premium" ? "PREMIUM " : ""}Custom program request from ${m.first_name || m.email}`, `/admin/program/${m.id}`);
  redirect("/program?asked=1");
}
