import PulseHelp from "./pulse";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { MOBILITY, TESTS, fitnessTests, fmt, type Results, type Trio } from "@/lib/fitness";
import { saveFitness } from "../actions";

export const dynamic = "force-dynamic";

const v = (n: number | null | undefined, unit: "time" | "reps") => (n == null ? "" : unit === "time" ? fmt(n, "time") : String(n));

export default async function FitnessTest({ searchParams }: { searchParams: Promise<{ kind?: string; error?: string }> }) {
  const { kind: k, error } = await searchParams;
  const member = await currentMember();
  if (!member) redirect("/");
  const kind = k === "retest" ? "retest" : "start";
  const r: Results = (await fitnessTests(member.id))[kind]?.results ?? {};

  const trio = (key: string, unit: "time" | "reps", values?: Trio) => (
    <div className="trio">
      {[0, 1, 2].map((i) => (
        <input key={i} name={`${key}_${i + 1}`} aria-label={`Trial ${i + 1}`} placeholder={`Trial ${i + 1}${unit === "time" ? " (m:ss)" : ""}`}
          inputMode={unit === "time" ? "decimal" : "numeric"} defaultValue={v(values?.[i], unit)} />
      ))}
    </div>
  );

  return (
    <main className="narrow">
      <p><Link href="/fitness">← Back</Link></p>
      <h2>{kind === "retest" ? "Week 4 retest" : "My starting test"}</h2>
      {error && <p className="err" role="alert">Sorry, that didn’t save. Please try again.</p>}
      <form action={saveFitness} className="card">
        <input type="hidden" name="kind" value={kind} />
        <p><strong>Before you start:</strong> warm up for 5 minutes (marching, arm circles, bodyweight squats). Have a timer, a mat, a sturdy wall, and something to hang from if you have it. Rest 1 to 2 minutes between trials (for the wall sit, just 1 minute). Stop any test that causes pain.</p>
        {member.tier === "gold" && (
          <p className="card warn">💛 <strong>Having a hard time with your fitness test?</strong> You can use one of your two private sessions this month to do it together with Andrea. <Link href="/session">Book a private session</Link></p>
        )}
        {member.tier === "premium" && (
          <p className="card warn">💛 <strong>Finding the fitness test hard?</strong> No worries. Andrea does it with you in your sessions, so just bring your questions.</p>
        )}
        <p className="note">You can save part of it now and come back to add the rest. Times can be typed like 1:30 or 1.30.</p>

        <h3>Resting heart rate</h3>
        <p className="note">This is how many times your heart beats in one minute. Take it twice: once now, before you warm up, and once first thing tomorrow morning while you’re still in bed. Leave the morning box empty for now and come back to fill it in.</p>
        <PulseHelp targets={["rhr_pre", "rhr_true"]} seconds={30} />
        <div className="grid">
          <div><label htmlFor="rhr_pre">Before workout (bpm)</label><input id="rhr_pre" name="rhr_pre" inputMode="numeric" defaultValue={r.rhr_pre ?? ""} /></div>
          <div><label htmlFor="rhr_true">On waking (bpm)</label><input id="rhr_true" name="rhr_true" inputMode="numeric" defaultValue={r.rhr_true ?? ""} /></div>
        </div>

        {TESTS.map((t, i) => (
          <fieldset key={t.key}>
            <legend>{i + 1}. {t.name}{t.unit === "time" ? ", hold as long as you can" : ""} (3 trials)</legend>
            <p className="note">{t.how}</p>
            {trio(t.key, t.unit, r[t.key])}
            {t.key === "pushups" && (
              <><label htmlFor="pushup_version">Which version?</label>
              <select id="pushup_version" name="pushup_version" defaultValue={r.pushup_version ?? ""}>
                <option value="">Choose…</option><option>Wall</option><option>Knee</option><option>Full</option><option>Mixed</option>
              </select></>
            )}
            {t.key === "dead_hang" && (
              <div className="card warn">
                <strong>No pull-up bar? No problem. Just skip this one.</strong>
                <label className="check"><input type="checkbox" name="no_bar" defaultChecked={!!r.no_bar} /> I don’t have a bar, skip this test</label>
                <p className="note"><strong>Why it matters:</strong> holding your own body weight builds grip and shoulder strength. Grip strength is one of the best signs of healthy aging, and it helps you carry groceries and kids and stay steady if you trip.</p>
                <p className="note"><strong>Want to add it later?</strong> A doorway pull-up bar costs about $25 to $40 at stores like Canadian Tire, Walmart or Amazon. Look for one that fits your door frame with no screws. Playground monkey bars work too, for free!</p>
              </div>
            )}
            {t.key === "burpees" && (<><p className="note">Heart rate right after each trial (bpm). Find your pulse as soon as you stop, then use the 15-second timer.</p><PulseHelp targets={["burpee_hr_1", "burpee_hr_2", "burpee_hr_3"]} seconds={15} after />{trio("burpee_hr", "reps", r.burpee_hr)}</>)}
            <input name={`note_${t.key}`} placeholder="Notes (how it felt)" defaultValue={r.notes?.[t.key] ?? ""} />
          </fieldset>
        ))}

        <fieldset>
          <legend>6. Mobility and flexibility screen</legend>
          <p className="note">Do each movement once and be honest about what you notice: tightness, one side different from the other, or pain.</p>
          {MOBILITY.map((m) => (
            <div key={m.key} className="mob">
              <label htmlFor={`mob_${m.key}`}>{m.name}</label>
              <select id={`mob_${m.key}`} name={`mob_${m.key}`} defaultValue={r.mobility?.[m.key]?.result ?? ""}>
                <option value="">Choose…</option><option value="pass">Pass</option><option value="needs work">Needs work</option>
              </select>
              <input name={`mobnote_${m.key}`} placeholder="What I noticed" defaultValue={r.mobility?.[m.key]?.note ?? ""} />
            </div>
          ))}
        </fieldset>

        <label htmlFor="reflection">{kind === "retest" ? "What am I most proud of? What surprised me?" : "What surprised me about my results? Which test do I most want to improve by Week 4?"}</label>
        <textarea id="reflection" name="reflection" rows={4} defaultValue={r.reflection ?? ""} />
        <div className="row"><button className="go">Save my results</button></div>
      </form>
    </main>
  );
}
