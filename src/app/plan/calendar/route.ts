import { currentMember } from "@/lib/members";
import { getPlan, scheduleIcs } from "@/lib/weekplan";

export const dynamic = "force-dynamic";

/** Her micro schedule as a calendar file (each line repeats weekly), to add to Apple, Google or Outlook. */
export async function GET() {
  const m = await currentMember();
  if (!m) return new Response("Please sign in first.", { status: 401 });
  const plan = await getPlan(m.id);
  return new Response(scheduleIcs(plan), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="comeback-queen-week.ics"' },
  });
}
