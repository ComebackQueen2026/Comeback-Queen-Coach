import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin, type Member } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getProgram, requestText } from "@/lib/program";
import { getGoals, goalsText } from "@/lib/goals";
import { getOverview, healthFlags, programPrereqsMissing } from "@/lib/overview";
import ProgramView from "@/components/ProgramView";
import DraftBox from "./draftbox";
import Submit from "./submit";
import { makeDraft, saveDraft, previousDraft, restorePrevious } from "./actions";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const DONE: Record<string, string> = {
  drafted: "✅ Claude wrote a new draft. Your old one is kept: tap “Bring back my previous draft” if you want it. Here’s the draft. Read it, change anything you like, then save or send.",
  nodraft: "⚠️ A draft couldn’t be written this time, so nothing was changed. Please try again, or write it yourself below.",
  saved: "Draft saved. She can’t see it until you send it.",
  sent: "Sent! She has an email, and her coach knows the program now.",
  "sent-noemail": "Sent to her app, but the email didn’t go out. Let her know it’s ready.",
  empty: "There’s nothing to send yet.",
  restored: "✅ Your previous draft is back in the box. (The newer one is kept, so you can swap again.)",
};

export default async function AdminProgram({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  if (!(await isAdmin())) redirect("/");
  const { id } = await params;
  const { done } = await searchParams;
  const { data } = await supabaseAdmin().from("members").select("*").eq("id", id).maybeSingle();
  const m = data as Member | null;
  if (!m) redirect("/admin");
  const [p, goals, overview] = await Promise.all([getProgram(m.id), getGoals(m.id), getOverview(m.id)]);
  const flags = healthFlags(overview?.answers);
  const missing = programPrereqsMissing(overview?.answers, goals.filter((g) => g.status === "active").length);
  const text = p?.draft || p?.content || "";
  const prev = await previousDraft(m.id);
  const { data: fbRows } = await supabaseAdmin().from("andrea_notes").select("content, created_at").eq("member_id", m.id).like("content", "📋 About my program%").order("created_at", { ascending: false }).limit(5);
  const feedback = fbRows ?? [];
  const pub = text.split(/\n-{3,}\s*\n/)[0].trim();
  const unseen = p?.status === "sent" && !!p.content && pub !== p.content.trim();
  const name = m.first_name || "her";

  return (
    <main className="narrow">
      <p><Link href="/admin">← Members</Link> · <Link href={`/admin/summary/${m.id}`}>Her overview, goals + fitness</Link></p>
      <h2>Custom program: {m.first_name || m.email}</h2>
      <p className={`pill tier-${m.tier}`} style={{ textTransform: "capitalize" }}>{m.tier}</p>
      {m.tier === "premium" && <p className="card">Premium: you design this with her personally. Use the draft only as a starting point and shape it together in your sessions.</p>}
      {done && DONE[done] && <p className="card" role="status">{DONE[done]}</p>}
      {missing.length > 0 && (
        <div className="card warn">
          <strong>Not ready for program design yet.</strong> She still needs to finish: {missing.join("; ")}. Members can’t request a program until these are done. You can still draft one if you choose, but the draft will be missing that information. Logging her workouts doesn’t need any of this: <Link href={`/admin/log/${m.id}`}>🏋️ Log a workout</Link>.
        </div>
      )}

      <div className="card">
        <h3>What she asked for</h3>
        {p ? <p className="summary">{requestText(p.request) || "No details given."}</p> : <p className="note">She hasn’t asked yet. You can still write one for her.</p>}
        <p className="note">Status: {!p ? "not requested" : p.status === "sent" ? `sent ${p.sent_at?.slice(0, 10) ?? ""}` : p.content ? "she asked for an update" : "waiting for you"}</p>
      </div>
      {feedback.length > 0 && (
        <div className="card">
          <h3>💬 What she thinks of her program</h3>
          {feedback.map((f, i) => <p key={i} className="summary">{new Date(f.created_at).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Toronto" })}: {String(f.content).replace("📋 About my program: ", "")}</p>)}
          <p className="note">Her scheduled sessions are in <Link href={`/admin/summary/${m.id}`}>her weekly summary</Link> under Plan my week.</p>
        </div>
      )}
      <div className="card">
        <h3>Her goals</h3>
        {goals.length ? <p className="summary">{goalsText(goals)}</p> : <p className="note">No goals set yet. The program is better with them, so you could ask her to add some.</p>}
        {!overview && <p className="note">Her Lifestyle Overview isn’t filled in yet.</p>}
        {flags.length > 0 && <p className="err">Health flags: {flags.join("; ")}</p>}
      </div>

      <form action={makeDraft} className="card">
        <input type="hidden" name="id" value={m.id} />
        <p>Claude writes a first draft from her goals, Lifestyle Overview, health history, fitness test and request, using your Exercise Directory. It takes about a minute. {text ? "This replaces the draft below." : ""}</p>
        <Submit label={text ? "Write a new draft" : "Write a first draft"} busy="Writing… about a minute. Keep this screen open." />
      </form>
      {prev && <form action={restorePrevious}><input type="hidden" name="id" value={m.id} /><button className="ghost small">↩️ Bring back my previous draft</button></form>}

      <form action={saveDraft} className="card">
        <input type="hidden" name="id" value={m.id} />
        <label htmlFor="draft">The program (she only sees it after you press Send)</label>
        <p className="note">Use “## ” at the start of a line for a heading and “- ” for a bullet. Anything below a line of only --- stays private to you.</p>
        {unseen && <p className="card warn">✏️ This has changes {name} hasn’t seen yet. Tap <b>Send the update to {name}</b> when it’s ready.</p>}
        <DraftBox id={m.id} initial={text} />
        <div className="row">
          <button className="ghost" name="send" value="no">Save draft</button>
          <button className="go" name="send" value="yes">{p?.status === "sent" ? `Send the update to ${name}` : `Send to ${name}`}</button>
        </div>
      </form>

      {pub && (
        <div className="card">
          <h3>Preview: how {name} will see it</h3>
          <p className="note">This shows your saved draft. Moves from your Exercise Directory become tap-able links.</p>
          <ProgramView text={pub} />
        </div>
      )}
      {unseen && (
        <details className="card">
          <summary>What {name} sees right now (the version you sent)</summary>
          <ProgramView text={p!.content} />
        </details>
      )}
    </main>
  );
}
