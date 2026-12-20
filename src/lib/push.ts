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
export async function pushTo(memberId: string, title: string, body: string, url = "/habits"): Promise<number> {
  const db = supabaseAdmin();
  const { data } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").eq("member_id", memberId);
  if (!data?.length) return 0;
  const k = await vapidKeys();
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || `mailto:${process.env.CONTACT_EMAIL || "info@comebackqueen.ca"}`, k.publicKey, k.privateKey);
  let sent = 0;
  for (const s of data) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, url: appUrl() + url }), { TTL: 3600 });
      sent++;
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      else console.error("push error", code, err);
    }
  }
  return sent;
}
