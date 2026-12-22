"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { LEVELS, type GoalKind } from "@/lib/goals";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

const KINDS: GoalKind[] = ["physical", "consistency", "personal"];
const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").trim().slice(0, max);

async function me() {
  const m = await currentMember();
  if (!m) redirect("/");
  return m;
}

export async function addGoal(form: FormData) {
  fresh();
  const m = await me();
  const kind = s(form, "kind") as GoalKind;
  const title = s(form, "title", 200);
  const date = s(form, "target_date", 10);
  if (!KINDS.includes(kind) || !title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) redirect("/goals?e=missing");
  await supabaseAdmin().from("goals").insert({
    member_id: m.id, kind, title, measure: s(form, "measure"), why: s(form, "why"),
    target_date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
  });
  redirect(`/goals?saved=added#${kind}`);
}

export async function checkIn(form: FormData) {
  fresh();
  const m = await me();
  const id = Number(form.get("id"));
  const progress = Number(form.get("progress"));
  if (!LEVELS.includes(progress)) redirect("/goals?e=level");
  const db = supabaseAdmin();
  const { data: g } = await db.from("goals").select("id, kind").eq("id", id).eq("member_id", m.id).maybeSingle();
  if (!g) redirect("/goals");
  await db.from("goal_checkins").insert({ goal_id: id, member_id: m.id, progress, note: s(form, "note") });
  // Reaching a physical or personal goal marks it done; consistency goals keep going week to week.
  const done = progress === 100 && g.kind !== "consistency";
  await db.from("goals").update({ updated_at: new Date().toISOString(), ...(done ? { status: "done" } : {}) }).eq("id", id);
  redirect(`/goals?saved=${done ? "reached" : "checked"}#${g.kind}`);
}

export async function setGoalStatus(form: FormData) {
  fresh();
  const m = await me();
  const id = Number(form.get("id"));
  const status = s(form, "status");
  const db = supabaseAdmin().from("goals");
  if (status === "remove") await db.delete().eq("id", id).eq("member_id", m.id);
  else if (["active", "done", "paused"].includes(status)) await db.update({ status, updated_at: new Date().toISOString() }).eq("id", id).eq("member_id", m.id);
  redirect("/goals");
}

export async function setGoalDate(form: FormData) {
  fresh();
  const m = await me();
  const id = Number(form.get("id"));
  const date = s(form, "target_date", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) redirect("/goals");
  const { data: g } = await supabaseAdmin().from("goals").update({ target_date: date, updated_at: new Date().toISOString() }).eq("id", id).eq("member_id", m.id).select("kind").maybeSingle();
  redirect(`/goals?saved=date#${g?.kind ?? ""}`);
}
