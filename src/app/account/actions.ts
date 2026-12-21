"use server";

import { revalidatePath } from "next/cache";

import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { notifyAndrea } from "@/lib/welcome";

/** After any change, refresh every page so she sees it right away (no sign-out needed). */
const fresh = () => revalidatePath("/", "layout");

/** Member deletes her own account: all her answers, chats and plans are erased for good. */
export async function deleteMyAccount(form: FormData) {
  fresh();
  const m = await currentMember();
  if (!m) redirect("/");
  if (form.get("sure") !== "yes") redirect("/account?e=sure");
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  const db = supabaseAdmin();
  // Every table that holds her data is linked to her member row and is erased with it.
  const { error } = await db.from("members").delete().eq("id", m.id);
  if (error) { console.error("delete account error", error.message); redirect("/account?e=failed"); }
  if (data.user?.id) await db.auth.admin.deleteUser(data.user.id).catch(() => {});
  await sb.auth.signOut().catch(() => {});
  const name = [m.first_name, m.last_name].filter(Boolean).join(" ") || m.email;
  await notifyAndrea(name, m.email, `deleted her Comeback Coach account (${m.tier}). Her app data has been erased. If she has a monthly payment, it is NOT cancelled automatically: please cancel her subscription in Squarespace (Commerce > Subscriptions) if she wants to stop paying.`, `${name} deleted her app account`).catch(() => false);
  redirect("/?left=1");
}
