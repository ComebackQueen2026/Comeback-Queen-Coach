import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember, royal } from "@/lib/members";
import { KINDS, LEVELS, getGoals, levelName, type Goal } from "@/lib/goals";
import { addGoal, checkIn, setGoalStatus, setGoalDate } from "./actions";
import { VoiceTip } from "@/components/Voice";

export const dynamic = "force-dynamic";

const SAVED: Record<string, string> = {
  added: "Goal added. Your coach will help you keep it.",
  checked: "Check-in saved. Every bit of showing up counts.",
  reached: "You reached it! Take a moment to celebrate, Queen.",
  date: "Target date saved. 🎯",
};

/** "3 weeks to go", "5 days to go", "today!" or "date passed". */
function toGo(date: string): string {
  const today = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" }) + "T12:00:00");
  const days = Math.round((new Date(date + "T12:00:00").getTime() - today.getTime()) / 86_400_000);
  if (days < 0) return "date passed. Pick a new one if you need more time, that's OK!";
  if (days === 0) return "that's today!";
  if (days < 14) return `${days} day${days === 1 ? "" : "s"} to go`;
  if (days < 70) return `${Math.round(days / 7)} weeks to go`;
  return `about ${Math.round(days / 30)} months to go`;
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Toronto" });

function GoalCard({ g }: { g: Goal }) {
  const k = KINDS.find((x) => x.key === g.kind)!;
  const last = g.checkins[0];
  const pct = last?.progress ?? 0;
  return (
    <div className="goal">
      <strong>{g.title}</strong>
      {g.measure && <span className="note">How I’ll know: {g.measure}</span>}
      {g.why && <span className="note">Why it matters: {g.why}</span>}
      {g.target_date ? <span className="note">🎯 Target date: <b>{new Date(g.target_date + "T12:00:00").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" })}</b>{g.status === "active" ? ` · ${toGo(g.target_date)}` : ""}</span>
        : g.status === "active" && <span className="note">🎯 No target date yet. Add one below.</span>}
      {g.status === "active" && (
        <details>
          <summary className="linkish">{g.target_date ? "Change my target date" : "Add a target date"}</summary>
          <form action={setGoalDate} className="row">
            <input type="hidden" name="id" value={g.id} />
            <input name="target_date" type="date" required defaultValue={g.target_date ?? ""} aria-label="Target date" />
            <button className="go small">Save date</button>
          </form>
        </details>
      )}
      <div className="bar" role="img" aria-label={`Progress: ${last ? levelName(g.kind, pct) : "no check-ins yet"}`}><span style={{ width: `${Math.max(pct, 4)}%` }} /></div>
      <span className="note">{last ? `${levelName(g.kind, pct)} · ${day(last.created_at)}${last.note ? ` · “${last.note}”` : ""}` : "No check-ins yet"}</span>
      {g.status === "active" && (
        <details>
          <summary className="btn ghost">{g.kind === "consistency" ? "Check in for this week" : "Check in"}</summary>
          <form action={checkIn} className="q">
            <input type="hidden" name="id" value={g.id} />
            <p className="qlabel">{g.kind === "consistency" ? "How did this week go?" : "Where are you now?"}</p>
            <div className="opts">
              {LEVELS.map((v, i) => (
                <label key={v} className="opt"><input type="radio" name="progress" value={v} required defaultChecked={v === pct && !!last} /> {k.scale[i]}</label>
              ))}
            </div>
            <label htmlFor={`n${g.id}`}>A note for yourself (optional)</label>
            <input id={`n${g.id}`} name="note" placeholder="What helped, what got in the way?" />
            <button className="go">Save check-in</button>
          </form>
        </details>
      )}
      <div className="row">
        {g.status === "active" && <form action={setGoalStatus}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="status" value="paused" /><button className="ghost small">Pause</button></form>}
        {g.status !== "active" && <form action={setGoalStatus}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="status" value="active" /><button className="ghost small">{g.status === "done" ? "Keep working on it" : "Resume"}</button></form>}
        {g.status === "active" && g.kind === "consistency" && <form action={setGoalStatus}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="status" value="done" /><button className="ghost small">It’s a habit now</button></form>}
        <form action={setGoalStatus}><input type="hidden" name="id" value={g.id} /><input type="hidden" name="status" value="remove" /><button className="ghost small">Remove</button></form>
      </div>
    </div>
  );
}

export default async function Goals({ searchParams }: { searchParams: Promise<{ saved?: string; e?: string }> }) {
  const { saved, e } = await searchParams;
  const member = await currentMember();
  if (!member) redirect("/");
  const goals = await getGoals(member.id);
  const done = goals.filter((g) => g.status === "done");

  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>My goals</h2>
      {saved && SAVED[saved] && <p className="card" role="status">{SAVED[saved].replace(", Queen.", `, ${royal(member)}.`)}</p>}
      {e && <p className="err" role="alert">Please fill in your goal and its target date.</p>}
      <p>A comeback is more than one number. Set a goal or two in each area, check in once a week, and your coach will cheer you on and help when you get stuck.</p>
      <VoiceTip />

      {KINDS.map((k) => {
        const list = goals.filter((g) => g.kind === k.key && g.status !== "done");
        return (
          <section key={k.key} id={k.key} className="card">
            <h3>{k.name}</h3>
            <p className="note">{k.blurb}</p>
            {list.map((g) => <GoalCard key={g.id} g={g} />)}
            <details open={!list.length}>
              <summary className="btn ghost">+ Add a {k.key} goal</summary>
              <form action={addGoal} className="q">
                <input type="hidden" name="kind" value={k.key} />
                <label htmlFor={`t-${k.key}`}>My goal</label>
                <input id={`t-${k.key}`} name="title" required maxLength={200} placeholder={k.examples} />
                <label htmlFor={`m-${k.key}`}>How I’ll know I’m there (optional)</label>
                <input id={`m-${k.key}`} name="measure" placeholder={k.key === "consistency" ? "e.g. 3 out of 7 days" : "e.g. a number, a feeling, something I can do"} />
                <label htmlFor={`w-${k.key}`}>Why it matters to me (optional)</label>
                <input id={`w-${k.key}`} name="why" />
                <label htmlFor={`d-${k.key}`}>🎯 Target date: when would you like to reach this?</label>
                <p className="note">{k.key === "consistency" ? "Pick a date to check how the habit is going, for example 4 weeks from today." : "Pick a date that feels realistic, not rushed. You can change it any time."}</p>
                <input id={`d-${k.key}`} name="target_date" type="date" required />
                <button className="go">Add goal</button>
              </form>
            </details>
          </section>
        );
      })}

      {done.length > 0 && (
        <section className="card">
          <h3>Goals I’ve reached 👑</h3>
          {done.map((g) => <GoalCard key={g.id} g={g} />)}
        </section>
      )}
    </main>
  );
}
