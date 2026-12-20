import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember, todayToronto } from "@/lib/members";
import { ENERGY, IDEAS, MOOD, getDays, getHabits, shiftDay } from "@/lib/habits";
import { addHabit, removeHabit, setReminders } from "./actions";
import PushToggle from "./push";
import { dueNow } from "@/lib/reminders";
import { supabaseAdmin } from "@/lib/supabase/admin";
import Tracker from "./tracker";

export const dynamic = "force-dynamic";

const nice = (day: string, o: Intl.DateTimeFormatOptions) => new Date(day + "T12:00:00Z").toLocaleDateString("en-CA", { ...o, timeZone: "UTC" });

export default async function Habits({ searchParams }: { searchParams: Promise<{ tab?: string; day?: string }> }) {
  const { tab = "today", day: dayParam } = await searchParams;
  const member = await currentMember();
  if (!member) redirect("/");
  const today = todayToronto();
  const day = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) && dayParam <= today ? dayParam : today;
  const habits = await getHabits(member.id);
  const weekStart = shiftDay(today, -6);
  const days = await getDays(member.id, tab === "today" ? day : weekStart, today);
  const { data: sub } = await supabaseAdmin().from("push_subscriptions").select("tz").eq("member_id", member.id).limit(1).maybeSingle();
  const due = day === today ? dueNow(habits, days.find((x) => x.day === today)?.done ?? [], sub?.tz) : [];
  const tabs = [["today", "Today"], ["week", "My week"], ["habits", "My habits"]];

  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>Tiny habits, <em className="script">big comeback.</em></h2>
      <nav className="tabs" aria-label="Tiny Habits">
        {tabs.map(([k, label]) => <Link key={k} href={`/habits?tab=${k}`} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined}>{label}</Link>)}
      </nav>

      {tab === "today" && (
        <>
          <div className="daynav">
            <Link className="btn ghost small" href={`/habits?day=${shiftDay(day, -1)}`} aria-label="Previous day">‹</Link>
            <div><p className="note">{day === today ? "TODAY" : nice(day, { weekday: "long" }).toUpperCase()}</p><strong>{nice(day, { month: "long", day: "numeric" })}</strong></div>
            {day < today ? <Link className="btn ghost small" href={`/habits?day=${shiftDay(day, 1)}`} aria-label="Next day">›</Link> : <span className="btn ghost small" aria-hidden style={{ opacity: 0.3 }}>›</span>}
          </div>
          {due.length > 0 && (
            <div className="card warn" role="status">
              <strong>🔔 Gentle reminder</strong>
              <p>{due.map((h) => h.title).join(", ")}: still waiting for you today. One tiny step is enough.</p>
            </div>
          )}
          <Tracker key={day} day={day} habits={habits} energy={ENERGY} mood={MOOD}
            initial={days.find((x) => x.day === day) ?? { done: [], energy: null, mood: null, note: "" }} />
          <p className="note">Your coach sees your habits, energy and mood, so it can cheer you on and notice what helps.</p>
        </>
      )}

      {tab === "week" && (
        <div className="card scroll">
          <table className="results week">
            <thead><tr><th></th>{Array.from({ length: 7 }, (_, i) => shiftDay(weekStart, i)).map((d) => <th key={d}>{nice(d, { weekday: "short" }).slice(0, 2)}</th>)}</tr></thead>
            <tbody>
              {habits.map((h) => (
                <tr key={h.id}><th scope="row">{h.title}</th>
                  {Array.from({ length: 7 }, (_, i) => shiftDay(weekStart, i)).map((d) => {
                    const on = days.find((x) => x.day === d)?.done.includes(h.id);
                    return <td key={d} aria-label={on ? "done" : "not done"}>{on ? "●" : "·"}</td>;
                  })}
                </tr>
              ))}
              <tr><th scope="row">Energy</th>{Array.from({ length: 7 }, (_, i) => shiftDay(weekStart, i)).map((d) => { const e = days.find((x) => x.day === d)?.energy; return <td key={d}>{e ?? "·"}</td>; })}</tr>
              <tr><th scope="row">Mood</th>{Array.from({ length: 7 }, (_, i) => shiftDay(weekStart, i)).map((d) => { const e = days.find((x) => x.day === d)?.mood; return <td key={d}>{e ?? "·"}</td>; })}</tr>
            </tbody>
          </table>
          <p className="note">Energy and mood: 1 = {ENERGY[0]} / {MOOD[0]}, 5 = {ENERGY[4]} / {MOOD[4]}.</p>
        </div>
      )}

      {tab === "habits" && (
        <>
          <div className="card">
            <p>Three to five tiny habits is plenty. Keep them small enough that you can do them on your hardest day.</p>
            {habits.map((h) => (
              <div key={h.id} className="goal">
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <span><strong>{h.title}</strong>{h.detail && <span className="note"> · {h.detail}</span>}</span>
                  <form action={removeHabit}><input type="hidden" name="id" value={h.id} /><button className="ghost small">Remove</button></form>
                </div>
                <details>
                  <summary className="btn ghost small">🔔 {h.remind_times.length ? `Reminders: ${h.remind_times.join(", ")}` : "Add a reminder"}</summary>
                  <form action={setReminders} className="q">
                    <input type="hidden" name="id" value={h.id} />
                    <p className="note">Pick up to 3 times a day (e.g. breathing at 9:00 and 20:00). Clear them all to turn this habit’s reminders off.</p>
                    <div className="row">{[0, 1, 2].map((i) => <input key={i} type="time" name="t" defaultValue={h.remind_times[i] ?? ""} style={{ width: "auto" }} aria-label={`Reminder time ${i + 1}`} />)}</div>
                    <button className="go small">Save reminders</button>
                  </form>
                </details>
              </div>
            ))}
          </div>
          <PushToggle />
          <form action={addHabit} className="card">
            <h3>Add a habit</h3>
            <label htmlFor="title">Habit</label>
            <input id="title" name="title" required maxLength={80} placeholder="e.g. Stretch before bed" />
            <label htmlFor="detail">Make it tiny (optional)</label>
            <input id="detail" name="detail" maxLength={200} placeholder="e.g. 2 minutes, right after brushing my teeth" />
            <button className="go">Add habit</button>
          </form>
          <div className="card">
            <h3>Andrea’s favourites</h3>
            {IDEAS.filter((i) => !habits.some((h) => h.title === i.title)).map((i) => (
              <form key={i.title} action={addHabit} className="row" style={{ justifyContent: "space-between" }}>
                <input type="hidden" name="title" value={i.title} /><input type="hidden" name="detail" value={i.detail} />
                <span><strong>{i.title}</strong><span className="note"> · {i.detail}</span></span>
                <button className="ghost small">Add</button>
              </form>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
