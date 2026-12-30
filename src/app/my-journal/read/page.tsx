import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember, todayToronto } from "@/lib/members";
import { getEntry, journalStart, pageFor, writtenDays } from "@/lib/dailyjournal";

export const dynamic = "force-dynamic";

const MOVED: Record<string, string> = { A: "💪 Full workout", B: "⏱️ Short version (10 min)", C: "🌱 Just 5 minutes", rest: "😌 Rest day" };
const nice = (d?: string) => d ? new Date(d + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }) : "";

/** Her own journal, as pages to read back (only she can open it). */
export default async function ReadJournal({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const m = await currentMember();
  if (!m) redirect("/");
  const { d } = await searchParams;
  const today = todayToronto();
  const [{ todayN }, written] = await Promise.all([journalStart(m.id, today), writtenDays(m.id)]);
  const days = written.filter((x) => x <= todayN).reverse();

  if (d) {
    const n = Number(d);
    const e = days.includes(n) ? await getEntry(m.id, n) : null;
    if (!e) redirect("/my-journal/read");
    const p = pageFor(n);
    const i = days.indexOf(n);
    const older = days[i + 1], newer = days[i - 1];
    const box = (title: string, body: React.ReactNode, color = "#d9598a") => body ? (
      <div className="card" style={{ borderLeft: `6px solid ${color}` }}><p className="note" style={{ margin: 0, fontWeight: 700, color }}>{title}</p><div style={{ marginTop: 4, whiteSpace: "pre-wrap" }}>{body}</div></div>
    ) : null;
    const list = (xs?: string[]) => xs?.filter(Boolean).length ? <ol style={{ margin: 0, paddingLeft: 20 }}>{xs.filter(Boolean).map((x, j) => <li key={j}>{x}</li>)}</ol> : null;
    const stats = [e.moved && MOVED[e.moved], e.water != null && `💧 ${e.water} glasses`, e.sleep != null && `😴 ${e.sleep} h sleep`, e.energy && `⚡ Energy ${e.energy}/5`, e.mood && `🌤️ Mood ${e.mood}/10`].filter(Boolean) as string[];
    return (
      <main className="narrow">
        <p><Link href="/my-journal/read">← All my pages</Link></p>
        <div className="card" style={{ background: "linear-gradient(135deg,#d9598a,#f28c38)", color: "#fff" }}>
          <p style={{ margin: 0, fontSize: ".85em", letterSpacing: 1 }}>DAY {n} · {nice(e.date).toUpperCase()}</p>
          <h2 style={{ margin: "4px 0 0", color: "#fff" }}>{p.title}</h2>
          <p style={{ margin: "6px 0 0" }}>{e.shared ? "💬 Shared with your Comeback Coach (the app)" : "🔒 Just for you"}{e.hard ? " · 💗 Hard day" : ""}</p>
        </div>
        <div className="card" style={{ background: "#fff4ec", borderLeft: "6px solid #f28c38" }}>
          <p className="note" style={{ margin: 0 }}>👑 Affirmation</p>
          <p style={{ fontFamily: "Georgia, serif", fontSize: "1.15em", margin: "4px 0 0" }}>{e.hard ? p.hardAffirmation : p.affirmation}</p>
        </div>
        {box(e.hard ? "💗 One line about today" : "Today, my comeback looks like…", e.today)}
        {box("🙏 Grateful for", list(e.grateful), "#f28c38")}
        {e.prompt && box(`💭 ${p.prompt}`, e.prompt, "#b83060")}
        {box("⭐ My action", e.action && <>{e.action}{e.actionDone ? " ✅ Done!" : ""}</>, "#f28c38")}
        {stats.length > 0 && <div className="card"><div className="row" style={{ flexWrap: "wrap", gap: 6 }}>{stats.map((s) => <span key={s} style={{ background: "#fbeef3", color: "#b83060", fontWeight: 700, borderRadius: 999, padding: "6px 12px", fontSize: ".9em" }}>{s}</span>)}</div></div>}
        {box("🏆 My win", e.win, "#f28c38")}
        {box("📝 Tomorrow’s top 3", list(e.top3))}
        {box("Also on my mind", e.free, "#b83060")}
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {older && <Link className="btn ghost small" href={`/my-journal/read?d=${older}`}>← Day {older}</Link>}
          {newer && <Link className="btn ghost small" href={`/my-journal/read?d=${newer}`}>Day {newer} →</Link>}
          <Link className="btn ghost small" href={`/my-journal?d=${n}`}>✏️ Change this page</Link>
        </div>
      </main>
    );
  }

  const entries = await Promise.all(days.slice(0, 60).map((n) => getEntry(m.id, n)));
  return (
    <main className="narrow">
      <p><Link href="/my-journal">← Back to my journal</Link></p>
      <h2>📖 Read my journal</h2>
      <p className="note">Your pages, newest first. Only you can read them.</p>
      {!days.length && <div className="card"><p style={{ margin: 0 }}>No pages yet. <Link href="/my-journal">Write today’s page</Link> and it will show up here.</p></div>}
      {days.slice(0, 60).map((n, i) => {
        const e = entries[i];
        if (!e) return null;
        const line = e.today || e.win || e.prompt || e.free || "";
        return (
          <Link key={n} href={`/my-journal/read?d=${n}`} className="card" style={{ display: "block", textDecoration: "none", color: "inherit", borderLeft: `6px solid ${i % 2 ? "#f28c38" : "#d9598a"}` }}>
            <p className="note" style={{ margin: 0 }}>Day {n} · {nice(e.date)}{e.hard ? " · 💗" : ""}{e.mood ? ` · 🌤️ ${e.mood}/10` : ""}</p>
            <p style={{ margin: "4px 0 0", fontWeight: 600 }}>{line ? (line.length > 110 ? line.slice(0, 110) + "…" : line) : pageFor(n).title}</p>
            <p className="note" style={{ margin: "4px 0 0", color: "#b83060" }}>Read this page →</p>
          </Link>
        );
      })}
      {days.length > 60 && <p className="note">Showing your newest 60 pages.</p>}
    </main>
  );
}
