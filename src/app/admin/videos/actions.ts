"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { EXERCISES } from "@/lib/exercises";
import { SECTIONS, VIDEO_BUCKET, ensureVideoBucket, freeSlug, getVideos, saveVideos, type Section } from "@/lib/exvideos";

const fresh = () => revalidatePath("/", "layout");
async function admin() { if (!(await isAdmin())) redirect("/"); }
const known = async (slug: string) => EXERCISES.some((e) => e.slug === slug) || (await getVideos()).moves.some((m) => m.slug === slug);

/** A one-time upload link, so the clip goes straight from Andrea's phone to private storage. */
export async function clipUploadUrl(slug: string, ext: string): Promise<{ path?: string; token?: string; error?: string }> {
  await admin();
  if (!(await known(slug))) return { error: "That move isn't in the directory." };
  await ensureVideoBucket();
  const path = `clips/${slug}-${Date.now()}.${ext === "webm" ? "webm" : ext === "mov" ? "mov" : "mp4"}`;
  const { data, error } = await supabaseAdmin().storage.from(VIDEO_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: "Couldn't start the upload. Please try again." };
  return { path: data.path, token: data.token };
}

/** Called after the upload finishes: points the move at the new clip and removes the old one. */
export async function clipUploaded(slug: string, path: string) {
  await admin();
  if (!path.startsWith(`clips/${slug}-`)) return;
  const s = await getVideos();
  const old = s.clips[slug];
  s.clips[slug] = { path, v: Date.now() };
  await saveVideos(s);
  if (old && old.path !== path) await supabaseAdmin().storage.from(VIDEO_BUCKET).remove([old.path]);
  fresh();
}

export async function removeClip(form: FormData) {
  await admin(); fresh();
  const slug = String(form.get("slug"));
  const s = await getVideos();
  const old = s.clips[slug];
  if (old) { delete s.clips[slug]; await saveVideos(s); await supabaseAdmin().storage.from(VIDEO_BUCKET).remove([old.path]); }
  redirect(`/admin/videos?done=removed#m-${slug}`);
}

export async function addMove(form: FormData) {
  await admin(); fresh();
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const group = String(form.get("group") ?? "") as Section;
  if (!name || !SECTIONS.includes(group)) redirect("/admin/videos?done=missing#add");
  const s = await getVideos();
  const slug = freeSlug(name, s);
  s.moves.push({ slug, name, group, place: form.get("place") === "gym" ? "gym" : "home", how: String(form.get("how") ?? "").trim().slice(0, 1500), added: new Date().toISOString() });
  await saveVideos(s);
  redirect(`/admin/videos?done=added&s=${encodeURIComponent(group)}#m-${slug}`);
}

export async function editMove(form: FormData) {
  await admin(); fresh();
  const slug = String(form.get("slug"));
  const s = await getVideos();
  const m = s.moves.find((x) => x.slug === slug);
  if (!m) redirect("/admin/videos");
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const group = String(form.get("group") ?? "") as Section;
  if (name) m.name = name;
  if (SECTIONS.includes(group)) m.group = group;
  m.place = form.get("place") === "gym" ? "gym" : "home";
  m.how = String(form.get("how") ?? "").trim().slice(0, 1500);
  await saveVideos(s);
  redirect(`/admin/videos?done=saved&s=${encodeURIComponent(m.group)}#m-${slug}`);
}

export async function deleteMove(form: FormData) {
  await admin(); fresh();
  const slug = String(form.get("slug"));
  const s = await getVideos();
  const clip = s.clips[slug];
  s.moves = s.moves.filter((m) => m.slug !== slug);
  delete s.clips[slug];
  await saveVideos(s);
  if (clip) await supabaseAdmin().storage.from(VIDEO_BUCKET).remove([clip.path]);
  redirect("/admin/videos?done=deleted");
}

export async function setLive(form: FormData) {
  await admin(); fresh();
  const s = await getVideos();
  s.live = form.get("live") === "true";
  await saveVideos(s);
  redirect(`/admin/videos?done=${s.live ? "live" : "hidden"}`);
}
