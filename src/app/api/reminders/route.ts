import { runReminders } from "@/lib/reminders";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Vercel Cron, every 15 minutes. Safe to repeat: each reminder is sent at most once a day. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const ok = secret ? req.headers.get("authorization") === `Bearer ${secret}` : (req.headers.get("user-agent") ?? "").startsWith("vercel-cron/");
  if (!ok) return new Response("Not allowed", { status: 401 });
  return Response.json({ sent: await runReminders() });
}
