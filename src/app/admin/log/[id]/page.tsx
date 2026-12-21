import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin, todayToronto, type Member } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getLogs, logDate } from "@/lib/workoutlog";
import ProgramText from "@/app/program/text";
import Submit from "../../program/[id]/submit";
import ConfirmButton from "../../confirm";
import { deleteLog, saveLog, suggestNext } from "./actions";
import Tidy from "./tidy";

export const dynamic = "force-dynamic";

const DONE: Record<string, string> = {
  saved: "Saved. She can see it on her “My workouts” page.",
  draft: "Saved as a private draft. Only you can see it.",
  deleted: "Deleted.",
  empty: "Please write the workout first.",
  error: "That didn’t save. Please try again.",
  suggested: "Here’s a suggested next session, saved as a private draft below. Edit it, then tick “She can see this” when it’s ready.",
  nolog: "Log at least one session first, then I can suggest the next one.",
  nosuggest: "Couldn’t write a suggestion just now. Please try again.",
};

export default async function WorkoutLog({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; edit?: string }> }) {
  if (!(await isAdmin())) redirect("/");
  const { id } = await params;
  const { done, edit } = await searchParams;
  const { data } = await supabaseAdmin().from("members").select("*").eq("id", id).maybeSingle();
  const m = data as Member | null;
  if (!m) redirect("/admin");
  const logs = await getLogs(m.id);
  const editing = logs?.find((l) => String(l.id) === edit);

  return (
    <main className="narrow">
      <p><Link href="/admin">← Members</Link> · <Link href={`/admin/summary/${m.id}`}>Her overview, goals + fitness</Link></p>
      <h2>Workout log: {m.first_name || m.email}</h2>
      <p className={`pill tier-${m.tier}`} style={{ textTransform: "capitalize" }}>{m.tier}</p>
      {logs === null && <p className="card warn">The workout log needs a one-time setup in Supabase before it can save. Ask Claude for the steps.</p>}
      {done && DONE[done] && <p className="card" role="status">{DONE[done]}</p>}

      {logs !== null && (
        <form action={saveLog} className="card" id="new">
          <h3>{editing ? "Edit this session" : "Record a session"}</h3>
          <input type="hidden" name="member" value={m.id} />
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <div className="grid">
            <div><label htmlFor="session_date">Date</label><input id="session_date" name="session_date" type="date" defaultValue={editing?.session_date ?? todayToronto()} /></div>
            <div><label htmlFor="title">Title (optional)</label><input id="title" name="title" defaultValue={editing?.title ?? ""} placeholder="e.g. Lower body + core" /></div>
          </div>
          <label htmlFor="content">The workout</label>
          <textarea id="content" name="content" rows={12} defaultValue={editing?.content ?? ""} placeholder={"Type it, or tap 🎤 Talk and say it. For example:\nWarm-up: 5 min march + arm circles\nGoblet squat 3 x 10, 15 lb\nOne-arm row 3 x 12, 15 lb\nPlank 3 x 30 sec\nNotes: left knee a bit sore on lunges, swapped to split squat"} />
          <p className="note">Tip: talk naturally, in any order. Then tap “Tidy it up with Claude” and it’s formatted for you, keeping every detail. You can also tell Claude what to change.</p>
          <Tidy memberId={m.id} />
          <label className="check"><input type="checkbox" name="shared" defaultChecked={editing ? editing.shared : true} /> She can see this on her “My workouts” page</label>
          <div className="row">
            <button className="go">{editing ? "Save changes" : "Save this session"}</button>
            {editing && <Link className="btn ghost" href={`/admin/log/${m.id}`}>Cancel</Link>}
          </div>
        </form>
      )}

      {logs && logs.length > 0 && (
        <form action={suggestNext} className="card">
          <input type="hidden" name="member" value={m.id} />
          <p>Want a head start on her next session? Claude reads her log, goals and health history and suggests a gentle step up (a few more reps, a little more weight or a harder version). It’s saved as a private draft for you to edit.</p>
          <Submit label="Suggest her next, harder workout" busy="Writing… about 30 seconds" />
        </form>
      )}

      {logs?.map((l) => (
        <div key={l.id} className={`card${l.shared ? "" : " warn"}`}>
          <h3>{logDate(l.session_date)}{l.title ? ` · ${l.title}` : ""}</h3>
          {!l.shared && <p className="note"><strong>Private draft</strong> (she can’t see this yet)</p>}
          <ProgramText text={l.content} />
          <div className="row">
            <Link className="btn ghost small" href={`/admin/log/${m.id}?edit=${l.id}#new`}>Edit</Link>
            <form action={deleteLog}>
              <input type="hidden" name="member" value={m.id} /><input type="hidden" name="id" value={l.id} />
              <ConfirmButton label="Delete" question="Delete this session from her log? This can't be undone." />
            </form>
          </div>
        </div>
      ))}
      {logs && logs.length === 0 && <p className="note">No sessions logged yet.</p>}
    </main>
  );
}
