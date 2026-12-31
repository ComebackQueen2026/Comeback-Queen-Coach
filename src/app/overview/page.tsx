import Link from "next/link";
import { redirect } from "next/navigation";
import { comeback, currentMember } from "@/lib/members";
import { SECTIONS, HEALTH_INDEX, getOverview, healthDue, healthUpdated, OPTIONAL_SECTIONS, noneKey, HEALTH_REQUIRED, healthMissing, LEGACY_FOR } from "@/lib/overview";
import { saveOverview } from "./actions";
import { VoiceTip } from "@/components/Voice";

export const dynamic = "force-dynamic";

const HEALTH = HEALTH_INDEX;

export default async function Overview({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; part?: string; missing?: string }> }) {
  const { error, saved, part, missing } = await searchParams;
  const healthOnly = part === "health";
  const shown = SECTIONS.map((s, i) => ({ s, i })).filter(({ i }) => (healthOnly ? i === HEALTH : i !== HEALTH));
  const member = await currentMember();
  if (!member) redirect("/");
  const existing = await getOverview(member.id);
  const a = existing?.answers ?? {};
  const updated = healthUpdated(a, existing?.updated_at);
  const due = healthDue(a, existing?.updated_at);
  const val = (id: string) => (typeof a[id] === "string" ? (a[id] as string) : "");
  const has = (id: string, o: string) => (Array.isArray(a[id]) ? (a[id] as string[]).includes(o) : a[id] === o);

  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>{healthOnly ? "Your Health history" : "Your Lifestyle Overview"}</h2>
      {healthOnly ? (
        <div className="card">
          <p>These questions keep you safe as you get more active, and every member answers them before their fitness test and custom program. It takes about 3 minutes.</p>
          <p>If you answer <b>Yes</b> to a question, a box opens so you can tell us a little more.</p>
          <p className="note">Your answers are private: only you, Andrea and your coach can see them. Please come back and update this every 6 months, or any time something changes. We’ll remind you.</p>
          {updated && <p className="note">Last updated {updated.toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Toronto" })}.</p>}
          {due && <p className="err" role="status">It’s been 6 months. Please check your answers and tap Save, even if nothing changed.</p>}
        </div>
      ) : (<>
      <div className="card">
        <p>Welcome, {comeback(member)}. This step is huge. Reflecting on where you are right now gives us the information for the path forward.</p>
        <p>There are no right or wrong answers, and this is a judgment-free space. The more honest you can be, the better your coach and Andrea can support you. <strong>Skip any question you’d rather not answer.</strong> If a whole section doesn’t apply to you, just tick <strong>“Nothing to add here”</strong> at the end of it, so it counts as done.</p>
        <p><strong>No need to do it all at once.</strong> 5 minutes here, 5 minutes there is perfect. Tap <strong>Save my progress</strong> at the end of any section, and next time you’ll pick up right where you left off.</p>
        <p className="note">Your answers are private: only you, Andrea and your coach can see them. Your coach uses them to understand your life, and won’t bring up personal details unless you do.</p>
        <p><strong>Your Health history is its own short form</strong> (about 3 minutes). <Link href="/health">Open my Health history</Link>.</p>
      </div></>)}
      {healthOnly && missing && <p className="err" role="alert">Almost done! Your answers are saved, but {missing === "1" ? "1 of the yes/no questions still needs" : `${missing} of the yes/no questions still need`} an answer. They’re marked <b>Please answer</b> below. Tap Yes or No, then Save.</p>}
      {error && <p className="err" role="alert">Sorry, that didn’t save. Please try again.</p>}
      {saved && <p className="card" role="status">Saved! Well done. Keep going with the next section, or come back any time and pick up right here.</p>}
      <form action={saveOverview} className="card">
        <VoiceTip />
        <input type="hidden" name="sections" value={shown.map(({ i }) => i).join(",")} />
        {shown.map(({ s, i: si }) => (
          <fieldset key={s.title} id={`s${si}`}>
            <legend>{s.title}</legend>
            {s.intro && <p className="note">{s.intro}</p>}
            {s.questions.filter((q) => !(member.king && q.id === "h_pregnant")).map((q) => (
              <div key={q.id} className="q">
                {q.kind === "short" || q.kind === "long" ? (
                  <>
                    <label htmlFor={q.id}>{q.label}</label>
                    {"hint" in q && q.hint && <p className="note">{q.hint}</p>}
                    {q.kind === "short"
                      ? <input id={q.id} name={q.id} defaultValue={val(q.id)} />
                      : <textarea id={q.id} name={q.id} rows={3} defaultValue={val(q.id)} />}
                  </>
                ) : q.kind === "scale" ? (
                  <>
                    <label htmlFor={q.id}>{q.label}</label>
                    <select id={q.id} name={q.id} defaultValue={val(q.id)}>
                      <option value="">Choose…</option>
                      {Array.from({ length: 10 }, (_, i) => <option key={i} value={String(i + 1)}>{i + 1}</option>)}
                    </select>
                  </>
                ) : (
                  <div role="group" aria-label={q.label} id={q.id}>
                    <p className="qlabel">{q.label}{healthOnly && HEALTH_REQUIRED.includes(q.id) && (missing && healthMissing(a).includes(q.id) ? <b className="needed"> Please answer</b> : null)}</p>
                    <div className="opts">
                      {("options" in q ? q.options : []).map((o: string) => (
                        <label key={o} className="opt">
                          <input type={q.kind === "one" ? "radio" : "checkbox"} name={q.id} value={o} defaultChecked={has(q.id, o)} required={healthOnly && HEALTH_REQUIRED.includes(q.id)} /> {o}
                        </label>
                      ))}
                    </div>
                    {"more" in q && q.more && (
                      <div className="more">
                        <label htmlFor={`${q.id}_more`}>{q.more}</label>
                        <textarea id={`${q.id}_more`} name={`${q.id}_more`} rows={2} defaultValue={val(`${q.id}_more`) || (LEGACY_FOR[q.id] ? val(LEGACY_FOR[q.id]) : "")} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {!OPTIONAL_SECTIONS.includes(s.title) && (
              <label className="check nothing"><input type="checkbox" name={noneKey(s.title)} value="1" defaultChecked={a[noneKey(s.title)] === "Nothing to add"} /> Nothing to add here</label>
            )}
            {!healthOnly && si < SECTIONS.length - 1 && <button className="ghost small" name="then" value={`s${si}`}>Save my progress</button>}
          </fieldset>
        ))}
        <p>Thank you for sharing. I’m honoured to be part of your journey. <em>Andrea</em></p>
        {healthOnly ? (
          <div className="row">
            <button className="go" name="then" value="health">Save my Health history</button>
            <button className="ghost" name="then" value="fitness">Save and do my fitness test</button>
          </div>
        ) : (
        <div className="row">
          <button className="go" name="then" value="coach">Save and go to my coach</button>
          <button className="ghost" name="then" value="fitness">Save and do my fitness test</button>
        </div>
        )}
      </form>
    </main>
  );
}
