import { isAdmin } from "@/lib/members";
import { vapidKeys } from "@/lib/push";
import { addAdminSub, pushAdmins, removeAdminSub } from "@/lib/adminpush";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdmin())) return new Response("Not allowed", { status: 403 });
  return Response.json({ publicKey: (await vapidKeys()).publicKey });
}

/** Andrea turns Admin alerts on or off for this phone, or sends herself a test. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return new Response("Not allowed", { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { action?: string; sub?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } };
  const endpoint = b.sub?.endpoint;
  if (b.action === "test") return Response.json({ sent: await pushAdmins("🔔 Test: this is how a new session request or note will look.") });
  if (!endpoint || !/^https:\/\//.test(endpoint)) return new Response("Bad request", { status: 400 });
  if (b.action === "off") { await removeAdminSub(endpoint); return Response.json({ ok: true }); }
  if (!b.sub?.keys?.p256dh || !b.sub.keys.auth) return new Response("Bad request", { status: 400 });
  await addAdminSub({ endpoint, keys: { p256dh: b.sub.keys.p256dh, auth: b.sub.keys.auth } });
  await pushAdmins("🔔 Admin alerts are on! You'll get a ding here for new session requests and notes.");
  return Response.json({ ok: true });
}
