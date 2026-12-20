import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * One-time import of Lifestyle Overviews from Andrea's Google Form, so clients don't have to fill it in again.
 * Locked by a one-time token (only its hash is here). Answers they've already given in the app are kept.
 * Remove this route once the import is done.
 */
const TOKEN_SHA256 = "34b1f54b280f607cb27b88da71767458a83a71eec957a54d6ed77172e5481283";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { token?: string; rows?: { email: string; answers: Record<string, unknown> }[] } | null;
  if (!body?.token || createHash("sha256").update(body.token).digest("hex") !== TOKEN_SHA256) return new Response("Not allowed", { status: 401 });
  const db = supabaseAdmin();
  const out: { email: string; result: string }[] = [];
  for (const r of body.rows ?? []) {
    const { data: m } = await db.from("members").select("id").eq("email", r.email.toLowerCase()).maybeSingle();
    if (!m) { out.push({ email: r.email, result: "no member" }); continue; }
    const { data: ex } = await db.from("lifestyle_overviews").select("answers").eq("member_id", m.id).maybeSingle();
    const kept = Object.fromEntries(Object.entries((ex?.answers ?? {}) as Record<string, unknown>).filter(([, v]) => (Array.isArray(v) ? v.length : typeof v === "string" ? v.trim() : v)));
    const { error } = await db.from("lifestyle_overviews").upsert({ member_id: m.id, answers: { ...r.answers, ...kept }, updated_at: new Date().toISOString() }, { onConflict: "member_id" });
    out.push({ email: r.email, result: error ? `error: ${error.message}` : ex ? "merged" : "imported" });
  }
  return Response.json(out);
}
