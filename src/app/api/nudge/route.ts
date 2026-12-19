import { runNudges } from "@/lib/nudge";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Called once a day by Vercel Cron (see vercel.json). Safe to call twice: each member gets at most one check-in per step. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const fromCron = (req.headers.get("user-agent") ?? "").startsWith("vercel-cron/");
  if (secret ? auth !== `Bearer ${secret}` : !fromCron) return new Response("Not allowed", { status: 401 });
  const sent = await runNudges();
  return Response.json({ sent: sent.length });
}
