import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { pushTo, vapidKeys } from "@/lib/push";

export const runtime = "nodejs";

/** The public key a phone needs to turn reminders on. */
export async function GET() {
  if (!(await currentMember())) return new Response("Please sign in.", { status: 401 });
  return Response.json({ publicKey: (await vapidKeys()).publicKey });
}

/** Turn reminders on (subscribe) or off (unsubscribe) for this phone. */
export async function POST(req: Request) {
  const m = await currentMember();
  if (!m) return new Response("Please sign in.", { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { action?: string; sub?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; tz?: string };
  const endpoint = b.sub?.endpoint;
  if (!endpoint || !/^https:\/\//.test(endpoint)) return new Response("Bad request", { status: 400 });
  const db = supabaseAdmin().from("push_subscriptions");
  if (b.action === "off") {
    await db.delete().eq("endpoint", endpoint).eq("member_id", m.id);
    return Response.json({ ok: true });
  }
  if (!b.sub?.keys?.p256dh || !b.sub.keys.auth) return new Response("Bad request", { status: 400 });
  let tz = "America/Toronto";
  try { if (b.tz) { new Intl.DateTimeFormat("en", { timeZone: b.tz }); tz = b.tz; } } catch {}
  await db.upsert({ endpoint, member_id: m.id, p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth, tz }, { onConflict: "endpoint" });
  if (b.action === "test" || b.action === "on") await pushTo(m.id, "Comeback Queen", "🔔 Notifications are on! This is how a ding from Andrea will look.");
  return Response.json({ ok: true });
}
