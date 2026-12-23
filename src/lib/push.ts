import "server-only";
import * as webpush from "web-push";
import { supabaseAdmin } from "./supabase/admin";
import { appUrl } from "./welcome";

let keys: { publicKey: string; privateKey: string } | null = null;

/** The app's push keys: from env if set, otherwise made once and kept in app_settings (server-only table). */
export async function vapidKeys() {
  if (keys) return keys;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    keys = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
    return keys;
  }
  const db = supabaseAdmin();
  const { data } = await db.from("app_settings").select("value").eq("key", "vapid").maybeSingle();
  if (data) {
    keys = JSON.parse(data.value);
    return keys!;
  }
  const fresh = webpush.generateVAPIDKeys();
  await db.from("app_settings").upsert({ key: "vapid", value: JSON.stringify(fresh) }, { onConflict: "key", ignoreDuplicates: true });
  const { data: again } = await db.from("app_settings").select("value").eq("key", "vapid").single();
  keys = JSON.parse(again!.value);
  return keys!;
}

/** Sends a notification to every phone she turned reminders on for. Returns how many got it. */
export async function pushTo(memberId: string, title: string, body: string, url = "/habits", badge?: number): Promise<number> {
  const db = supabaseAdmin();
  const { data } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").eq("member_id", memberId);
  if (!data?.length) return 0;
  const k = await vapidKeys();
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || `mailto:${process.env.CONTACT_EMAIL || "info@comebackqueen.ca"}`, k.publicKey, k.privateKey);
  let sent = 0;
  for (const s of data) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, url: appUrl() + url, badge }), { TTL: 3600 });
      sent++;
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      else console.error("push error", code, err);
    }
  }
  return sent;
}

/** Has she turned on notifications on any phone or computer? */
export async function pushIds(): Promise<Set<string>> {
  const { data } = await supabaseAdmin().from("push_subscriptions").select("member_id");
  return new Set((data ?? []).map((r) => r.member_id as string));
}

// Unread count for the number on the app icon (kept in app_settings, so no new table is needed).
const UNREAD = "unread";
async function unreadMap(): Promise<Record<string, number>> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", UNREAD).maybeSingle();
  try { return data?.value ? JSON.parse(data.value) : {}; } catch { return {}; }
}
export async function unreadCount(memberId: string): Promise<number> {
  return (await unreadMap())[memberId] ?? 0;
}
export async function clearUnread(memberId: string) {
  const all = await unreadMap();
  if (!all[memberId]) return;
  delete all[memberId];
  await supabaseAdmin().from("app_settings").upsert({ key: UNREAD, value: JSON.stringify(all) }, { onConflict: "key" });
}

/**
 * A ding on her phone with a number on the app icon. The words are always private
 * ("You have a message from Andrea"), never the message itself, since others may see her phone.
 */
export async function notifyMember(memberId: string, kind: "andrea" | "coach" | "plan" | "program"): Promise<number> {
  const all = await unreadMap();
  all[memberId] = (all[memberId] ?? 0) + 1;
  await supabaseAdmin().from("app_settings").upsert({ key: UNREAD, value: JSON.stringify(all) }, { onConflict: "key" });
  const body = {
    andrea: "💌 You have a message from Andrea",
    coach: "👑 Your coach checked in with you",
    plan: "🗺️ Andrea shared something with you",
    program: "💪 Your custom program is ready",
  }[kind];
  return pushTo(memberId, "Comeback Queen", body, "/", all[memberId]).catch(() => 0);
}
