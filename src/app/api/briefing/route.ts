import { getBriefing, validBriefingKey } from "@/lib/briefing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Read-only weekly facts for Andrea's Monday briefing. Needs the key made at /admin/briefing. */
export async function GET(req: Request) {
  const key = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const headers = { "Cache-Control": "no-store" };
  if (!(await validBriefingKey(key))) return Response.json({ error: "Not allowed" }, { status: 401, headers });
  try {
    return Response.json(await getBriefing(), { headers });
  } catch (err) {
    console.error("briefing error", err);
    return Response.json({ error: "Could not read the briefing" }, { status: 500, headers });
  }
}
