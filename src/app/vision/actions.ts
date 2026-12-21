"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { BUCKET, MAX_ITEMS, ensureBucket } from "@/lib/vision";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

async function me() {
  const m = await currentMember();
  if (!m) redirect("/");
  return m;
}

async function count(memberId: string) {
  const { count } = await supabaseAdmin().from("vision_items").select("id", { count: "exact", head: true }).eq("member_id", memberId);
  return count ?? 0;
}

/** One photo per call (the browser shrinks it first). Returns an error message or "". */
export async function uploadPhoto(form: FormData): Promise<string> {
  fresh();
  const m = await me();
  const file = form.get("photo");
  if (!(file instanceof File) || !file.size) return "That photo didn't come through. Please try again.";
  if (file.size > 6 * 1024 * 1024) return "That photo is too big. Please choose a smaller one.";
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return "Please choose a photo (JPG or PNG).";
  const n = await count(m.id);
  if (n >= MAX_ITEMS) return `Your board is full (${MAX_ITEMS} pieces). Remove one to add another.`;
  await ensureBucket();
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${m.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const db = supabaseAdmin();
  const up = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) { console.error("vision upload error", up.error.message); return "That photo didn't save. Please try again."; }
  const { error } = await db.from("vision_items").insert({ member_id: m.id, kind: "photo", path, sort: n });
  if (error) { await db.storage.from(BUCKET).remove([path]); return "That photo didn't save. Please try again."; }
  revalidatePath("/vision");
  return "";
}

export async function addWords(form: FormData) {
  fresh();
  const m = await me();
  const text = String(form.get("text") ?? "").trim().slice(0, 80);
  if (text && (await count(m.id)) < MAX_ITEMS) {
    await supabaseAdmin().from("vision_items").insert({ member_id: m.id, kind: "words", text, sort: await count(m.id) });
  }
  redirect("/vision#board");
}

export async function removeItem(form: FormData) {
  fresh();
  const m = await me();
  const id = Number(form.get("id"));
  const db = supabaseAdmin();
  const { data } = await db.from("vision_items").select("path").eq("id", id).eq("member_id", m.id).maybeSingle();
  if (data) {
    if (data.path) await db.storage.from(BUCKET).remove([data.path]);
    await db.from("vision_items").delete().eq("id", id).eq("member_id", m.id);
  }
  redirect("/vision#board");
}
