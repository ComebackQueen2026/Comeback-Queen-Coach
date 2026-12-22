import "server-only";
import { supabaseAdmin } from "./supabase/admin";

// Andrea's hidden $0 Gold pass on PunchPass. Anyone with the link gets the library free,
// so it lives in the database (set from Admin), never in this public code, and is shown
// only to signed-in Gold members and in Gold welcome emails.
const KEY = "gold_pass";

export async function getGoldPass(): Promise<string> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", KEY).maybeSingle();
  return typeof data?.value === "string" ? data.value : "";
}

export function validGoldPass(url: string): boolean {
  return /^https:\/\/comebackqueen\.punchpass\.com\/\S+$/.test(url);
}

export async function setGoldPass(url: string) {
  await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: url }, { onConflict: "key" });
}

export const GOLD_PASS_STEPS = [
  "Tap the button to open your Gold pass on PunchPass.",
  "It will say $0. That's right! You already paid when you joined.",
  "Sign in to PunchPass, or make your free PunchPass account, then finish the $0 checkout.",
  "That's it. From now on, tap \"Workout videos and live class access\" in your app any time.",
];
