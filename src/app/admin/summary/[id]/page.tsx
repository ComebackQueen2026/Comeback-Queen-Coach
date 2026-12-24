import { markSeen } from "@/lib/adminseen";
import { sendPersonalNote } from "./actions";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin, todayToronto, type Member } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { weeklySummary } from "@/lib/summary";
import { MOBILITY, TESTS, best, fitnessTests, fmt } from "@/lib/fitness";
import { avatarUrl, avatarVersions } from "@/lib/avatar";
import { getOverview, overviewText, healthText, healthFlags, healthUpdated, healthDue } from "@/lib/overview";
import { getGoals, goalsText } from "@/lib/goals";
import { habitsText } from "@/lib/habits";
import { getPlan, planText } from "@/lib/weekplan";
import { getMyExercises, myExercisesText } from "@/lib/myexercises";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function Summary({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ note?: string }> }) {
  if (!(await isAdmin())) redirect("/");
  const { id } = await params;
  const { note } = await searchParams;
  const { data } = await supabaseAdmin().from("members").select("*").eq("id", id).maybeSingle();
  const m = data as Member | null;
  if (!m) redirect("/admin");
  await markSeen([m.id]);
  const [text, tests, overview, goals, habits, plan, myEx] = await Promise.all([m.tier === "silver" ? Promise.resolve("") : weeklySummary(m), fitnessTests(m.id), getOverview(m.id), getGoals(m.id), habitsText(m.id, todayToronto()), getPlan(m.id), getMyExercises(m.id)]);
  const s = tests.start?.results;
  const r = tests.retest?.results;

  const photo = avatarUrl(m.id, await avatarVersions());
  return (
    <main className="narrow">
      <p><Link href="/admin">← Members</Link></p>
      <h2 className="hello">{photo && <img src={photo} alt="" className="avatar big" />}{m.first_name || m.email}</h2>
      <p className={`pill tier-${m.tier}`} style={{ textTransform: "capitalize" }}>{m.tier}</p>
      {m.tier !== "silver" && (
        <div className="card">
          <h3>This week with the coach</h3>
          <p className="note">A summary of her last 7 days of coach chats, written fresh each time you open this page.</p>
          <div className="summary">{text}</div>
        </div>
      )}
      <form action={sendPersonalNote} className="card" id="andrea-note">
        <h3>💌 Send {m.first_name || "her"} a personal note</h3>
        <p className="note">A few words from you mean the world. It appears in {m.first_name || "her"}’s coach chat as “A note from Andrea”, and the coach will see it too. Type it, or tap 🎤 Talk.</p>
        {note === "sent" && <p className="ok" role="status">✅ Sent. It’s in her coach chat now.</p>}
        {note === "sent-emailed" && <p className="ok" role="status">✅ Sent to her coach chat and her email.</p>}
        {note === "empty" && <p className="err" role="alert">Please write your note first.</p>}
        {note === "error" && <p className="err" role="alert">That didn’t send. Please try again.</p>}
        <input type="hidden" name="id" value={m.id} />
        <textarea name="note" rows={4} maxLength={4000} placeholder={`e.g. ${m.first_name || "Julia"}, I’m so grateful you’ve taken this step. I saw how hard you worked this week…`} />
        <label className="check"><input type="checkbox" name="email" defaultChecked /> Also email it to her</label>
        <button className="go small">Send my note</button>
      </form>
      <div className="card">
        <h3>Goals</h3>
        {goals.length ? <div className="summary">{goalsText(goals)}</div> : <p className="note">No goals set yet.</p>}
        {m.tier !== "silver" && <Link className="btn ghost" href={`/admin/plan/${m.id}`}>🗺️ Comeback Plan</Link>}
        {m.tier !== "silver" && <Link className="btn ghost" href={`/admin/program/${m.id}`}>Custom program</Link>}
        {m.tier !== "silver" && <Link className="btn ghost" href={`/admin/log/${m.id}`}>🏋️ Log a workout</Link>}
      </div>
      <div className="card">
        <h3>Tiny habits (last 7 days)</h3>
        {habits ? <div className="summary">{habits}</div> : <p className="note">Not started yet.</p>}
      </div>
      <div className="card">
        <h3>Plan my week</h3>
        {planText(plan) ? <div className="summary">{planText(plan)}</div> : <p className="note">Not planned yet.</p>}
      </div>
      {myEx && myEx.length > 0 && (
        <div className="card">
          <h3>Her own exercises</h3>
          <div className="summary">{myExercisesText(myEx)}</div>
          {myEx.filter((e) => e.link).map((e) => <p key={e.id} className="note"><a href={e.link} target="_blank" rel="noopener noreferrer">{e.name}: video</a></p>)}
          <p className="note">Like one enough to add to the Exercise Directory for everyone? Just ask.</p>
        </div>
      )}
      <div className="card">
        <h3>Health history</h3>
        {overview && healthText(overview.answers) ? (() => {
          const upd = healthUpdated(overview.answers, overview.updated_at);
          const flags = healthFlags(overview.answers);
          return (<>
            {upd && <p className="note">Last updated {upd.toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Toronto" })}{healthDue(overview.answers, overview.updated_at) ? " · due for its 6-month update" : ""}</p>}
            {flags.length > 0 && <p className="err">⚠️ Check with her doctor first: {flags.join("; ")}</p>}
            <div className="summary">{healthText(overview.answers)}</div>
          </>);
        })() : <p className="note">Not filled in yet.</p>}
      </div>
      <div className="card">
        <h3>Lifestyle Overview</h3>
        {overview ? <div className="summary">{overviewText(overview.answers) || "Saved, but left blank."}</div> : <p className="note">Not filled in yet.</p>}
      </div>
      <div className="card scroll">
        <h3>Fitness test</h3>
        {!s ? <p className="note">Not done yet.</p> : (
          <table className="results">
            <thead><tr><th></th><th>Start</th><th>Week 4</th></tr></thead>
            <tbody>
              <tr><th scope="row">Resting HR (before / waking)</th><td>{fmt(s.rhr_pre, "bpm")} / {fmt(s.rhr_true, "bpm")}</td><td>{r ? `${fmt(r.rhr_pre, "bpm")} / ${fmt(r.rhr_true, "bpm")}` : "–"}</td></tr>
              {TESTS.map((t) => (
                <tr key={t.key}><th scope="row">{t.name}</th><td>{fmt(best(s[t.key]), t.unit)}</td><td>{r ? fmt(best(r[t.key]), t.unit) : "–"}</td></tr>
              ))}
              <tr><th scope="row">HR after burpees</th><td>{fmt(best(s.burpee_hr), "bpm")}</td><td>{r ? fmt(best(r.burpee_hr), "bpm") : "–"}</td></tr>
              {MOBILITY.map((mo) => (
                <tr key={mo.key}><th scope="row">{mo.name}</th><td>{s.mobility?.[mo.key]?.result || "–"} {s.mobility?.[mo.key]?.note}</td><td>{r?.mobility?.[mo.key]?.result || "–"}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        {s?.reflection && <p><em>She wrote:</em> {s.reflection}</p>}
      </div>
    </main>
  );
}
