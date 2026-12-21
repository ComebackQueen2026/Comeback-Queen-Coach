import "server-only";
import { supabaseAdmin } from "./supabase/admin";

export type MyExercise = { id: number; name: string; place: "home" | "gym"; how: string; link: string; created_at: string };

/** Her own exercises, newest first. null = the table isn't set up yet. */
export async function getMyExercises(memberId: string): Promise<MyExercise[] | null> {
  const { data, error } = await supabaseAdmin().from("member_exercises").select("id, name, place, how, link, created_at").eq("member_id", memberId).order("created_at", { ascending: false });
  if (error) return null;
  return (data ?? []) as MyExercise[];
}

export function myExercisesText(list: MyExercise[] | null): string {
  if (!list?.length) return "";
  return list.map((e) => `- ${e.name} (${e.place === "gym" ? "gym" : "home or anywhere"})${e.how ? `: ${e.how}` : ""}`).join("\n");
}
