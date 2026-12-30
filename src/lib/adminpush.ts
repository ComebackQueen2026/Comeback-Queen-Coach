import "server-only";
import * as webpush from "web-push";
import { supabaseAdmin } from "./supabase/admin";
import { vapidKeys } from "./push";

// Dings on Andrea's own phone (Admin), kept apart from member dings. Subscriptions live in app_settings (no SQL).
const KEY = "admin_push";
type Sub = { endpoint: string; keys: { p256dh: string; auth: string }; at: string };

async function subs(): Promise<Sub[]> {
  const { data } = await supabaseAdmin().from("app_settings").select("value").eq("key", KEY).maybeSingle();
  try { return data?.value ? (JSON.parse(data.value) as Sub[]) : []; } catch { return []; }
}
async function save(list: Sub[]) {
  await supabaseAdmin().from("app_settings").upsert({ key: KEY, value: JSON.stringify(list) }, { onConflict: "key" });
}
export async function addAdminSub(s: Omit<Sub, "at">) {
  await save([...(await subs()).filter((x) => x.endpoint !== s.endpoint), { ...s, at: new Date().toISOString() }]);
}
export async function removeAdminSub(endpoint: string) {
  await save((await subs()).filter((x) => x.endpoint !== endpoint));
}
export async function adminSubCount() { return (await subs()).length; }

/** A ding on every phone Andrea turned Admin alerts on for. Tapping it opens `url` in the app. */
export async function pushAdmins(body: string, url = "/admin"): Promise<number> {
  const list = await subs();
  if (!list.length) return 0;
  const k = await vapidKeys();
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || `mailto:${process.env.CONTACT_EMAIL || "info@comebackqueen.ca"}`, k.publicKey, k.privateKey);
  const base = process.env.APP_URL || "https://coach.comebackqueen.ca";
  let sent = 0; const gone: string[] = [];
  for (const s of list) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ title: "Comeback Queen Admin", body, url: base + url }), { TTL: 86400, urgency: "high" }); sent++; }
    catch (err) { const c = (err as { statusCode?: number }).statusCode; if (c === 404 || c === 410) gone.push(s.endpoint); else console.error("admin push", c); }
  }
  if (gone.length) await save(list.filter((x) => !gone.includes(x.endpoint)));
  return sent;
}
