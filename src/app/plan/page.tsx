import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { getGoals } from "@/lib/goals";
import { getOverview } from "@/lib/overview";
import { FEELINGS, getPlan, torontoToday, weekLabel } from "@/lib/weekplan";
import { savePlan, setSundayEmails } from "./actions";
import Week from "./week";
import PlanTabs from "./tabs";
import { VoiceTip } from "@/components/Voice";
import { getProgram } from "@/lib/program";
import { programSessions } from "@/lib/programsessions";

export const dynamic = "force-dynamic";

export default async function Plan({ searchParams }: { searchParams: Promise<{ saved?: string; e?: string; from?: string; tab?: string }> }) {
  const { saved, e, from, tab } = await searchParams;
  const member = await currentMember();
  if (!member) redirect("/");
  const [plan, goals, overview] = await Promise.all([getPlan(member.id), getGoals(member.id), getOverview(member.id)]);
  const active = goals.filter((g) => g.status === "active");
  const stepFor = (id: number | null) => plan.steps.find((s) => s.goal_id === id)?.step ?? "";
  const extra = plan.steps.find((s) => !s.goal_id)?.step ?? "";
  const vip = member.tier !== "silver";
  // Her custom program's sessions, ready to place on her days and times.
  const prog = vip ? await getProgram(member.id).catch(() => null) : null;
  const sessions = prog?.content ? programSessions(prog.content) : [];
  const hasProg = plan.schedule.some((b) => b.what.startsWith("💪"));
  const initial = from === "program" && sessions.length && !hasProg
    ? [...plan.schedule.filter((b) => b.what), ...sessions.map((x, i) => ({ day: x.day || ["Mon", "Wed", "Fri", "Tue", "Thu", "Sat", "Sun"][i % 7], start: "", end: "", what: x.label }))]
    : plan.schedule;
  const sundayOn = (member as { sunday_emails?: boolean }).sunday_emails !== false;

  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>Plan my week</h2>
      <p className="note">Week of {weekLabel(plan.week_start)}</p>
      {saved === "1" && <p className="card" role="status">Saved! Planning how you’ll take care of yourself this week is everything. Your coach will cheer you on.</p>}
      {saved === "email" && <p className="card" role="status">Got it. Your Sunday email setting is saved.</p>}
      {e && <p className="err" role="alert">That didn’t save. Please try again.</p>}
      {!overview && (
        <div className="card" role="note">
          <h3>First things first</h3>
          <p>Before you plan your week, let’s lay your foundation. Your Lifestyle Overview helps your coach understand your life, so your plan fits you.</p>
          <Link className="golink" href="/overview">Start my Lifestyle Overview →</Link>
        </div>
      )}
      {overview && active.length === 0 && (
        <div className="card" role="note">
          <h3>First things first</h3>
          <p>Set your goals first, then each week you’ll choose small steps toward them.</p>
          <Link className="golink" href="/goals">Set my goals →</Link>
        </div>
      )}
      <p className="note">Ten minutes on Sunday makes the whole week easier. Three short steps, then tap Save.</p>

      <form action={savePlan}>
        <PlanTabs start={tab === "steps" ? 2 : tab === "checkin" ? 0 : from === "program" || tab === "week" || (plan.saved && torontoToday().dow !== 0) ? 1 : 0}>
        <section className="card">
          <VoiceTip />
          <h3>1. Check in: how are you doing, really?</h3>
          <fieldset><legend>How did last week go?</legend><div className="opts">
            {FEELINGS.map((f, i) => <label key={f} className="opt"><input type="radio" name="feeling" value={i + 1} defaultChecked={plan.feeling === i + 1} /> {f}</label>)}
          </div></fieldset>
          <label htmlFor="wins">A win from last week (big or small)</label>
          <textarea id="wins" name="wins" rows={2} defaultValue={plan.wins} />
          <label htmlFor="struggles">What got in the way?</label>
          <textarea id="struggles" name="struggles" rows={2} defaultValue={plan.struggles} />
          <label htmlFor="help">Do you need help with anything?</label>
          <textarea id="help" name="help" rows={2} defaultValue={plan.help} placeholder="Your coach will see this and help." />
          <p className="note">
            {vip ? <>Want to tell Andrea something? Use <Link href="/#note">A note for Andrea</Link>, or <Link href="/session">book a private session</Link>.</> : <>Anything on your mind? <Link href="/">Tell your coach</Link>.</>}
          </p>
        </section>

        <section id="schedule">
          {plan.carried && <p className="card note"><b>Carried over from last week.</b> Change anything you like, then save.</p>}
          {from === "program" && sessions.length > 0 && <p className="card ok">💪 Your program sessions are on your week. Tap each one to pick the day and time that suit you, then tap Save.</p>}
          <Week initial={initial} weekStart={plan.week_start} today={["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][torontoToday().dow]} ideas={sessions.map((x) => x.label)} sessions={sessions} />
        </section>
        <section className="card">
          <h3>3. My steps for this week</h3>
          <p className="note">One small step for each goal. Small and doable beats big and perfect.</p>
          {active.length === 0 && <p>You haven’t set any goals yet. <Link className="golink" href="/goals">Set my goals →</Link></p>}
          {active.map((g) => (
            <div key={g.id}>
              <input type="hidden" name="goal_id" value={g.id} />
              <input type="hidden" name="goal_label" value={g.title} />
              <label htmlFor={`s${g.id}`}>For “{g.title}”, this week I will…</label>
              <input id={`s${g.id}`} name="step" defaultValue={stepFor(g.id)} placeholder="e.g. walk after dinner Mon, Wed and Fri" />
            </div>
          ))}
          <input type="hidden" name="goal_id" value="" />
          <input type="hidden" name="goal_label" value="" />
          <label htmlFor="s0">Anything else I want to do for me this week</label>
          <input id="s0" name="step" defaultValue={extra} />
        </section>

        </PlanTabs>

        <div className="psave"><button className="go">Save my week</button></div>
      </form>

      {plan.saved && plan.schedule.length > 0 && (
        <section className="card">
          <h3>Add it to my phone’s calendar</h3>
          <p className="note">Puts each line of your micro schedule in your own calendar, repeating every week. If you change your schedule later, add it again and delete the old ones.</p>
          <a className="btn ghost" href="/plan/calendar">📅 Add to my calendar</a>
        </section>
      )}

      <section className="card" id="emails">
        <h3>Sunday reminder email</h3>
        <p className="note">On Sundays around 4 pm we send a short “time for your check-in” email, and one more around 8 pm if you haven’t planned your week yet.</p>
        <form action={setSundayEmails}>
          <input type="hidden" name="on" value={sundayOn ? "0" : "1"} />
          <button className="ghost small">{sundayOn ? "Turn off Sunday emails" : "Turn on Sunday emails"}</button>
        </form>
      </section>
    </main>
  );
}
