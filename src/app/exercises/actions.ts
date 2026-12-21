"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");
const s = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);

export async function addMyExercise(form: FormData) {
  fresh();
  const m = await currentMember();
  if (!m) redirect("/");
  const name = s(form, "name", 80);
  const place = s(form, "place", 10) === "gym" ? "gym" : "home";
  if (!name) redirect(`/exercises?where=${place}&mine=missing#mine`);
  let link = s(form, "link", 300);
  if (link && !/^https?:\/\//i.test(link)) link = `https://${link}`;
  const { error } = await supabaseAdmin().from("member_exercises").insert({ member_id: m.id, name, place, how: s(form, "how", 600), link });
  if (error) { console.error("my exercise error", error.message); redirect(`/exercises?where=${place}&mine=error#mine`); }
  redirect(`/exercises?where=${place}&mine=added#mine`);
}

export async function removeMyExercise(form: FormData) {
  fresh();
  const m = await currentMember();
  if (!m) redirect("/");
  await supabaseAdmin().from("member_exercises").delete().eq("id", Number(form.get("id"))).eq("member_id", m.id);
  redirect(`/exercises?where=${s(form, "place", 10) === "gym" ? "gym" : "home"}#mine`);
}
