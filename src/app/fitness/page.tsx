import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember, programWeek, royal } from "@/lib/members";
import { MOBILITY, TESTS, best, fitnessTests, fmt, type Results } from "@/lib/fitness";
import { getOverview, healthFlags } from "@/lib/overview";

export const dynamic = "force-dynamic";

function Change({ a, b, lowerIsBetter }: { a: number | null; b: number | null; lowerIsBetter?: boolean }) {
  if (a == null || b == null || a === b) return <span className="note">–</span>;
  const better = lowerIsBetter ? b < a : b > a;
  const diff = Math.abs(b - a);
  return <span className={better ? "up" : "note"}>{better ? "▲" : "▼"} {diff}</span>;
}

export default async function Fitness({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const member = await currentMember();
  if (!member) redirect("/");
  const [tests, overview] = await Promise.all([fitnessTests(member.id), getOverview(member.id)]);
  const flags = healthFlags(overview?.answers);
  const start = tests.start?.results;
  const retest = tests.retest?.results;
  const week = programWeek(member.program_start);
  const retestOpen = week >= 4 || !!retest;

  const row = (label: string, get: (r: Results) => number | null, unit: "time" | "reps" | "bpm", lowerIsBetter = false) => (
    <tr key={label}>
      <th scope="row">{label}</th>
      <td>{start ? fmt(get(start), unit) : "–"}</td>
      {retestOpen && <td>{retest ? fmt(get(retest), unit) : "–"}</td>}
      {retest && start && <td><Change a={get(start)} b={get(retest)} lowerIsBetter={lowerIsBetter} /></td>}
    </tr>
  );

  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>My Self-Fitness Assessment</h2>
      {saved && <p className="card" role="status">Saved. Well done, {royal(member)}! Your coach can see your results now.</p>}
      <p>The same assessment Andrea uses with her in-person clients, set up for you to do at home. Do it in Week 1, then again at the end of Week 4 to see how far you’ve come.</p>

      {!overview && <p className="card">Please start with your <Link href="/overview">Lifestyle Overview</Link> first. It includes a short health history that helps keep you safe during the test.</p>}
      {flags.length > 0 && (
        <div className="card warn" role="note">
          <strong>Please check with your doctor first.</strong>
          <p>In your health history you mentioned: {flags.join("; ")}. Before you do the fitness test or start new exercise, please check with your doctor or health care provider, and go gently. Skip any test that doesn’t feel right for your body.</p>
        </div>
      )}
      <div className="card">
        <div className="row">
          <Link className="btn go" href="/fitness/test?kind=start">{start ? "Update my starting test" : "Take my starting test"}</Link>
          {retestOpen && <Link className="btn go" href="/fitness/test?kind=retest">{retest ? "Update my Week 4 retest" : "Take my Week 4 retest"}</Link>}
        </div>
        {!retestOpen && <p className="note">Your Week 4 retest opens in Week 4.</p>}
      </div>

      {start && (
        <div className="card scroll">
          <h3>My results</h3>
          <p className="note">Best of your 3 trials.</p>
          <table className="results">
            <thead><tr><th></th><th>Start</th>{retestOpen && <th>Week 4</th>}{retest && <th>Change</th>}</tr></thead>
            <tbody>
              {row("Resting heart rate (before workout)", (r) => r.rhr_pre ?? null, "bpm", true)}
              {row("True resting heart rate (waking)", (r) => r.rhr_true ?? null, "bpm", true)}
              {TESTS.map((t) => row(t.name, (r) => (t.key === "dead_hang" && r.no_bar ? null : best(r[t.key])), t.unit))}
              {row("Heart rate after burpees", (r) => best(r.burpee_hr), "bpm", true)}
            </tbody>
          </table>
          <h3>Mobility</h3>
          <table className="results">
            <thead><tr><th></th><th>Start</th>{retestOpen && <th>Week 4</th>}</tr></thead>
            <tbody>
              {MOBILITY.map((m) => (
                <tr key={m.key}>
                  <th scope="row">{m.name}</th>
                  <td>{start.mobility?.[m.key]?.result || "–"}</td>
                  {retestOpen && <td>{retest?.mobility?.[m.key]?.result || "–"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {start.pushup_version && <p className="note">Starting push-up version: {start.pushup_version}{retest?.pushup_version ? `. Week 4: ${retest.pushup_version}.` : ""}</p>}
        </div>
      )}
      <p className="note">Stop any test that causes pain. If you have a heart condition, are pregnant or recovering from injury or surgery, check with your doctor first.</p>
    </main>
  );
}
