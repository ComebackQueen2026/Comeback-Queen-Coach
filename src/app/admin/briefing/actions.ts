"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/members";
import { newBriefingKey, removeBriefingKey } from "@/lib/briefing";

export async function makeKey(): Promise<{ key?: string; error?: string }> {
  if (!(await isAdmin())) return { error: "Not allowed" };
  try {
    return { key: await newBriefingKey() };
  } catch {
    return { error: "That didn't work. Please try again." };
  }
}

export async function turnOff() {
  if (!(await isAdmin())) throw new Error("Not allowed");
  await removeBriefingKey();
  revalidatePath("/", "layout");
}
