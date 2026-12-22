"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { removeAvatar, saveAvatar } from "@/lib/avatar";

export async function uploadMyPhoto(form: FormData): Promise<string> {
  revalidatePath("/", "layout");
  const m = await currentMember();
  if (!m) redirect("/");
  const file = form.get("photo");
  if (!(file instanceof File) || !file.size) return "That photo didn't come through. Please try again.";
  if (file.size > 3 * 1024 * 1024 || file.type !== "image/jpeg") return "Please choose a photo (JPG or PNG).";
  try { await saveAvatar(m.id, file); } catch (e) { console.error("avatar upload", e); return "That didn't save. Please try again."; }
  return "";
}

export async function removeMyPhoto() {
  revalidatePath("/", "layout");
  const m = await currentMember();
  if (!m) redirect("/");
  await removeAvatar(m.id);
}
