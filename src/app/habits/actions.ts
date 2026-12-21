"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

async function me() {
  const m = await currentMember();
  if (!m) redirect("/");
  return m;
}

/** Saves one day: habits done, energy, mood and note. */
export async function saveDay(day: string, data: { done: number[]; energy: number | null; mood: number | null; note: string }) {
  fresh();
  const m = await me();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const ok = (v: number | null) => (v && v >= 1 && v <= 5 ? v : null);
  await supabaseAdmin().from("habit_days").upsert({
    member_id: m.id, day, done: data.done.filter(Number.isInteger).slice(0, 20),
    energy: ok(data.energy), mood: ok(data.mood), note: String(data.note ?? "").slice(0, 1000), updated_at: new Date().toISOString(),
  }, { onConflict: "member_id,day" });
}

export async function addHabit(form: FormData) {
  fresh();
  const m = await me();
  const title = String(form.get("title") ?? "").trim().slice(0, 80);
  if (title) {
    await supabaseAdmin().from("habits").insert({ member_id: m.id, title, detail: String(form.get("detail") ?? "").trim().slice(0, 200), sort: 100 });
  }
  revalidatePath("/habits");
  redirect("/habits?tab=habits");
}

export async function removeHabit(form: FormData) {
  fresh();
  const m = await me();
  await supabaseAdmin().from("habits").update({ active: false }).eq("id", Number(form.get("id"))).eq("member_id", m.id);
  revalidatePath("/habits");
  redirect("/habits?tab=habits");
}

/** Up to 3 reminder times (HH:MM) for one habit; empty turns its reminders off. */
export async function setReminders(form: FormData) {
  fresh();
  const m = await me();
  const times = [...new Set(form.getAll("t").map(String).filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort().slice(0, 3);
  await supabaseAdmin().from("habits").update({ remind_times: times }).eq("id", Number(form.get("id"))).eq("member_id", m.id);
  revalidatePath("/habits");
  redirect("/habits?tab=habits&saved=1");
}
