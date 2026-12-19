import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requestSession } from "./actions";
import { HOW, TIMES } from "@/lib/sessions";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { requested: "Waiting for Andrea", booked: "Booked", done: "Done", cancelled: "Cancelled" };

export default async function Session({ searchParams }: { searchParams: Promise<{ sent?: string; e?: string }> }) {
  const { sent, e } = await searchParams;
  const member = await currentMember();
  if (!member) redirect("/");
  if (member.tier === "silver") {
    return (
      <main className="narrow">
        <p><Link href="/">← Back to my coach</Link></p>
        <h2>Private sessions with Andrea</h2>
        <div className="card"><p>Private sessions with Andrea are part of Gold and Premium. Ask your coach about Gold if you’d like more of Andrea’s personal support.</p></div>
      </main>
    );
  }
  const { data } = await supabaseAdmin()
    .from("session_requests")
    .select("id, times, when_note, focus, status, created_at")
    .eq("member_id", member.id)
    .order("created_at", { ascending: false })
    .limit(10);
  const past = data ?? [];

  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>Book a private session</h2>
      {sent && <p className="card" role="status">Sent! Andrea will email you to confirm a time.</p>}
      {e === "when" && <p className="err" role="alert">Please tell Andrea when works for you.</p>}
      {e === "save" && <p className="err" role="alert">That didn’t send. Please try again.</p>}
      <p>{member.tier === "gold"
        ? "As a Gold member you have two private 20-minute sessions with Andrea each month. Tell her when works for you and she’ll confirm a time by email."
        : "Tell Andrea when works for you and what you’d like to focus on, and she’ll confirm a time by email."}</p>
      <form action={requestSession} className="card">
        <fieldset><legend>When works for you?</legend><div className="opts">
          {TIMES.map((t) => <label key={t} className="opt"><input type="checkbox" name="times" value={t} /> {t}</label>)}
        </div></fieldset>
        <label htmlFor="when_note">Specific days or times (optional)</label>
        <input id="when_note" name="when_note" placeholder="e.g. Tuesdays after 7 pm, not on my night-shift weeks" />
        <fieldset><legend>Online or in person?</legend><div className="opts">
          {HOW.map((h) => <label key={h} className="opt"><input type="radio" name="how" value={h} defaultChecked={h === "Either"} /> {h}</label>)}
        </div></fieldset>
        <label htmlFor="focus">What would you like to work on? (optional)</label>
        <textarea id="focus" name="focus" rows={3} placeholder="Your coach can help you decide what to bring." />
        <button className="go">Send my request to Andrea</button>
      </form>
      {past.length > 0 && (
        <div className="card">
          <h3>My requests</h3>
          {past.map((r) => (
            <div key={r.id} className="mob">
              <strong>{new Date(r.created_at).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "America/Toronto" })}: {STATUS[r.status]}</strong>
              {r.focus && <span className="note">{r.focus}</span>}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
