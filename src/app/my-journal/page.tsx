import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember, todayToronto } from "@/lib/members";
import { getEntry, journalStart, pageFor, writtenDays } from "@/lib/dailyjournal";
import { journalInfo } from "@/lib/journal";
import { saveJournalDay } from "./actions";
import JournalKeep from "./keep";

export const dynamic = "force-dynamic";

const SAVED: Record<string, string> = {
  private: "✅ Saved. Just for you.",
  shared: "✅ Saved and shared with your Comeback Coach in the app. Andrea doesn’t see it.",
  error: "That didn’t save. Your words are back in the boxes below, so nothing is lost. Please tap Save again.",
};

export default async function MyJournal({ searchParams }: { searchParams: Promise<{ d?: string; saved?: string; hard?: string }> }) {
  const m = await currentMember();
  if (!m) redirect("/");
  const { d, saved, hard: hardQ } = await searchParams;
  const today = todayToronto();
  const [{ todayN }, written, pdf] = await Promise.all([journalStart(m.id, today), writtenDays(m.id), journalInfo().catch(() => null)]);
  const n = Math.min(Math.max(1, Number(d) || todayN), todayN);
  const e = await getEntry(m.id, n);
  const p = pageFor(n);
  const hard = hardQ === "1" || (hardQ !== "0" && !!e?.hard);
  const lastWeek = written.filter((x) => x > todayN - 7 && x <= todayN).length;
  const g = e?.grateful ?? [], t = e?.top3 ?? [];
  const radio = (name: string, opts: [string, string][], cur?: string | number) => (
    <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
      {opts.map(([v, label]) => (
        <label key={v} className="check" style={{ margin: 0 }}><input type="radio" name={name} value={v} defaultChecked={String(cur ?? "") === v} /> {label}</label>
      ))}
    </div>
  );
  const action = e?.action ?? "";
  const ownAction = action && !p.actions.includes(action) ? action : "";

  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>📔 My Comeback Queen Journal</h2>
      {saved && SAVED[saved] && <p className={saved === "error" ? "err" : "card"} role="status">{SAVED[saved]}{saved !== "error" && <> <Link href={`/my-journal/read?d=${n}`}>📖 Read this page</Link></>}</p>}
      {written.length > 0 && <p><Link className="btn ghost small" href="/my-journal/read">📖 Read my journal ({written.length} {written.length === 1 ? "page" : "pages"})</Link></p>}

      <div className="card" style={{ borderTop: "6px solid #d9598a" }}>
        <p className="note" style={{ margin: 0 }}>Day {n}{n !== todayN ? ` · today is Day ${todayN}` : " · today"} · Month {p.monthNo}, day {p.dayInMonth}</p>
        <h3 style={{ margin: "4px 0" }}>{p.title}</h3>
        <p className="note" style={{ margin: 0 }}>✍️ {lastWeek} of the last 7 days written. Missed days don’t matter. Just start where you are.</p>
        <div className="row" style={{ marginTop: 8 }}>
          {n > 1 && <Link className="btn ghost small" href={`/my-journal?d=${n - 1}`}>← Day {n - 1}</Link>}
          {n < todayN && <Link className="btn ghost small" href={`/my-journal?d=${n + 1}`}>Day {n + 1} →</Link>}
          {n !== todayN && <Link className="btn ghost small" href="/my-journal">Today</Link>}
        </div>
      </div>

      <div className="card" style={{ background: "#fff4ec", borderLeft: "6px solid #f28c38" }}>
        <p className="note" style={{ margin: 0 }}>👑 Today’s affirmation</p>
        <p style={{ fontSize: "1.2em", fontFamily: "Georgia, serif", margin: "6px 0 0" }}>{hard ? p.hardAffirmation : p.affirmation}</p>
      </div>

      <JournalKeep day={n} status={saved} />
      <form action={saveJournalDay} id="jform">
        <input type="hidden" name="day" value={n} />
        <input type="hidden" name="date" value={e?.date ?? today} />
        <input type="hidden" name="hard" value={hard ? "1" : "0"} />

        {hard ? (
          <div className="card">
            <h3>💗 Hard day</h3>
            <p>On hard days, a single line counts.</p>
            <label htmlFor="today">One line about today</label>
            <textarea id="today" name="today" rows={2} defaultValue={e?.today} />
            <p className="note"><Link href={`/my-journal?d=${n}&hard=0`}>Show the full page instead</Link></p>
          </div>
        ) : (<>
          <div className="card">
            <label htmlFor="today"><strong>Today, my comeback looks like…</strong></label>
            <textarea id="today" name="today" rows={2} defaultValue={e?.today} />
            <p className="note"><Link href={`/my-journal?d=${n}&hard=1`}>💗 Hard day? Just write one line</Link></p>
          </div>

          <div className="card">
            <h3>🙏 3 things I’m grateful for</h3>
            {[0, 1, 2].map((i) => <input key={i} name={`g${i + 1}`} aria-label={`Grateful for ${i + 1}`} defaultValue={g[i]} placeholder={`${i + 1}.`} style={{ marginBottom: 6 }} />)}
          </div>

          <div className="card">
            <h3>💭 Today’s prompt</h3>
            <p style={{ fontWeight: 600 }}>{p.prompt}</p>
            <textarea name="prompt" rows={5} aria-label="My answer" defaultValue={e?.prompt} />
            <p className="note">Skip any prompt that doesn’t feel right today. That’s always okay.</p>
          </div>

          {p.actions.length > 0 && (
            <div className="card">
              <h3>⭐ Choose your action today</h3>
              {p.actions.map((a) => <label key={a} className="check"><input type="radio" name="action" value={a} defaultChecked={action === a} /> {a}</label>)}
              <label htmlFor="action_own">Or my own</label>
              <input id="action_own" name="action_own" defaultValue={ownAction} maxLength={200} />
              <label className="check"><input type="checkbox" name="actionDone" defaultChecked={e?.actionDone} /> Done! ✅</label>
            </div>
          )}

          <div className="card">
            <h3>💪 How I moved</h3>
            {radio("moved", [["A", "💪 Full workout"], ["B", "⏱️ Short version (10 min)"], ["C", "🌱 Just 5 minutes"], ["rest", "😌 Rest day"]], e?.moved)}
            <div className="grid" style={{ marginTop: 10 }}>
              <div><label htmlFor="water">💧 Water (glasses)</label><input id="water" name="water" type="number" inputMode="numeric" min={0} max={20} defaultValue={e?.water} /></div>
              <div><label htmlFor="sleep">😴 Sleep (hours)</label><input id="sleep" name="sleep" type="number" inputMode="decimal" step="0.5" min={0} max={16} defaultValue={e?.sleep} /></div>
            </div>
            <p style={{ margin: "10px 0 4px" }}>⚡ Energy</p>
            {radio("energy", [["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"]], e?.energy)}
            <p style={{ margin: "10px 0 4px" }}>🌤️ Mood (1 = heavy, 10 = great)</p>
            {radio("mood", Array.from({ length: 10 }, (_, i) => [String(i + 1), String(i + 1)] as [string, string]), e?.mood)}
          </div>

          <div className="card">
            <h3>🏆 One win today</h3>
            <input name="win" aria-label="One win today" defaultValue={e?.win} maxLength={600} />
            <h3 style={{ marginTop: 14 }}>📝 Tomorrow’s top 3</h3>
            {[0, 1, 2].map((i) => <input key={i} name={`t${i + 1}`} aria-label={`Tomorrow ${i + 1}`} defaultValue={t[i]} placeholder={`${i + 1}.`} style={{ marginBottom: 6 }} />)}
          </div>

          {p.weekly && (
            <div className="card">
              <h3>📅 Weekly check-in</h3>
              <p>A whole week! Looking back: what went well, what got in the way, and what’s one thing you’ll do differently next week?</p>
              <p className="note">Write it below, or <Link href="/plan">plan my week</Link>.</p>
            </div>
          )}

          <div className="card">
            <label htmlFor="free"><strong>Anything else on my mind</strong> (optional)</label>
            <textarea id="free" name="free" rows={3} defaultValue={e?.free} />
          </div>
        </>)}

        <div className="card">
          <label className="check"><input type="checkbox" name="shared" defaultChecked={e?.shared} /> Share this day with my Comeback Coach (the app)</label>
          <p className="note">Your journal is private. Only days you tick are read by your Comeback Coach in the app, so it can cheer you on. Andrea doesn’t see your entries, even shared ones.</p>
          <button className="go">Save my day</button>
        </div>
      </form>

      {pdf && <p className="note">Prefer pen and paper? <a href="/journal">📔 Download the printable journal</a>.</p>}
    </main>
  );
}
