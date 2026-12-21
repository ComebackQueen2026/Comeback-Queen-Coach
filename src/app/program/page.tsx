import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { EQUIPMENT, LIKES, getProgram } from "@/lib/program";
import { getOverview, healthHistoryDone, overviewComplete } from "@/lib/overview";
import { getGoals } from "@/lib/goals";
import { requestProgram } from "./actions";
import ProgramText from "./text";

export const dynamic = "force-dynamic";

export default async function Program({ searchParams }: { searchParams: Promise<{ asked?: string; e?: string; again?: string }> }) {
  const { asked, e, again } = await searchParams;
  const member = await currentMember();
  if (!member) redirect("/");
  if (member.tier === "silver") {
    return (
      <main className="narrow">
        <p><Link href="/">← Back to my coach</Link></p>
        <h2>My program</h2>
        <div className="card"><p>Your program is the 4-week Comeback Queen Silver program. Custom programs designed by Andrea around your own goals are part of Gold and Premium.</p></div>
      </main>
    );
  }
  const [p, overview, goals] = await Promise.all([getProgram(member.id), getOverview(member.id), getGoals(member.id)]);
  const steps = [
    { done: overviewComplete(overview?.answers).done, label: "Finish your Lifestyle Overview (every section; “Life experiences” is optional)", href: "/overview" },
    { done: healthHistoryDone(overview?.answers), label: "Answer the Health history questions (in your Lifestyle Overview)", href: "/overview" },
    { done: goals.some((g) => g.status === "active"), label: "Set your goals (physical, consistency and personal)", href: "/goals" },
  ];
  const ready = steps.every((x) => x.done);
  const r = p?.request ?? {};
  const showForm = !p || again;

  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>My custom program</h2>
      {asked && <p className="card" role="status">Thank you! Andrea has your request and will build your program around your goals. You’ll get an email when it’s ready.</p>}
      {e && <p className="err" role="alert">That didn’t save. Please try again.</p>}

      {p?.content && !again && (
        <div className="card">
          <p className="note">From Andrea{p.sent_at ? `, ${new Date(p.sent_at).toLocaleDateString("en-CA", { month: "long", day: "numeric" })}` : ""}. Look up any move in the <Link href="/exercises">Exercise Directory</Link>.</p>
          <ProgramText text={p.content} />
        </div>
      )}
      {p?.status === "requested" && !asked && !again && <p className="card">Andrea is working on {p.content ? "an update to your program" : "your program"}. You’ll get an email when it’s ready.</p>}
      {p && !again && <p><Link className="btn ghost" href="/program?again=1">{p.content ? "Ask Andrea for an update" : "Change my request"}</Link></p>}

      {showForm && !ready && (
        <div className="card">
          <h3>Before Andrea can build your program</h3>
          <p>Your program is made just for you, so these three steps are needed before Andrea can design it: your Lifestyle Overview, your Health history and your goals. You can do them 5 minutes at a time; everything saves as you go. Then come back here to send your request.</p>
          <ul className="exlist">
            {steps.map((x) => (
              <li key={x.label}>{x.done ? <span>✅ {x.label}</span> : <Link href={x.href}>⬜ {x.label}</Link>}</li>
            ))}
          </ul>
        </div>
      )}
      {showForm && ready && (
        <form action={requestProgram} className="card">
          <p>{member.tier === "premium"
            ? <>As a Premium member, Andrea designs your program with you personally, around <Link href="/goals">your goals</Link>, your Lifestyle Overview and your health history, and shapes it with you in your sessions together.</>
            : <>Andrea builds your program for you around <Link href="/goals">your goals</Link> (physical, the habits you want to keep, and personal), your Lifestyle Overview and your health history.</>}
            {" "}Set your goals first, then tell her a bit more here.</p>
          <label htmlFor="focus">What do you want most from your program?</label>
          <textarea id="focus" name="focus" rows={3} defaultValue={r.focus} placeholder="e.g. get stronger for hiking, more energy, feel confident again" />
          <label htmlFor="days">How many days a week can you train?</label>
          <select id="days" name="days" defaultValue={r.days || "3"}>{["2", "3", "4", "5", "6"].map((d) => <option key={d}>{d}</option>)}</select>
          <label htmlFor="minutes">How long for each session?</label>
          <select id="minutes" name="minutes" defaultValue={r.minutes || "30 minutes"}>{["15 minutes", "20 minutes", "30 minutes", "45 minutes", "60 minutes"].map((d) => <option key={d}>{d}</option>)}</select>
          <fieldset><legend>What do you have?</legend><div className="opts">
            {EQUIPMENT.map((x) => <label key={x} className="opt"><input type="checkbox" name="equipment" value={x} defaultChecked={r.equipment?.includes(x)} /> {x}</label>)}
          </div></fieldset>
          <fieldset><legend>What do you enjoy?</legend><div className="opts">
            {LIKES.map((x) => <label key={x} className="opt"><input type="checkbox" name="likes" value={x} defaultChecked={r.likes?.includes(x)} /> {x}</label>)}
          </div></fieldset>
          <label htmlFor="limits">Anything to work around? (injuries, schedule, how you’re feeling)</label>
          <textarea id="limits" name="limits" rows={3} defaultValue={r.limits} />
          <button className="go">Send to Andrea</button>
        </form>
      )}
    </main>
  );
}
