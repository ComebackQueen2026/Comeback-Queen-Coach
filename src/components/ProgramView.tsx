import Link from "next/link";
import { EXERCISES, WORKOUTS } from "@/lib/exercises";

// A custom program shown as coloured blocks (like the Comeback Plan): one card per week with a session per row,
// every Exercise Directory move a tap-able link. Works on any text with '## ' headings and '- ' bullets,
// so programs Andrea wrote or edited by hand look right too.

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Loose matching so "push ups", "Push-ups", "one arm rows" or "bicep curls" still find their Directory page.
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "").replace(/s$/, "");
const KEYS = new Map<string, string>();
const PATTERNS: string[] = [];
for (const e of EXERCISES) {
  const names = [e.name, e.name.replace(/\s*\([^)]*\)\s*/g, " ").trim(), ...(e.name.match(/\(([^)]+)\)/)?.[1] && !/ or /.test(e.name.match(/\(([^)]+)\)/)![1]) ? [e.name.match(/\(([^)]+)\)/)![1]] : [])];
  for (const n of names) {
    if (!n || KEYS.has(norm(n))) continue;
    KEYS.set(norm(n), e.slug);
    const words = n.split(/[\s-]+/).filter(Boolean).map(esc);
    PATTERNS.push(words.join("[\\s-]*") + "(?:e?s)?");
  }
}
PATTERNS.sort((a, b) => b.length - a.length);
const MOVES = new RegExp(`\\b(${PATTERNS.join("|")})\\b`, "gi");
const WORKOUT = /\bworkout\s*#?(\d{1,2})\b/gi;

/** Text with each Exercise Directory move turned into a link to its page. */
function withLinks(text: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MOVES)) {
    const slug = KEYS.get(norm(m[0]));
    if (!slug || m.index === undefined) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(<Link key={m.index} href={`/exercises/${slug}`} className="exlink">{m[0]}</Link>);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out;
}

/** "based on Workout 3": show that workout's moves right there, each a link, so nobody has to go looking. */
function WorkoutMoves({ text }: { text: string }) {
  const nums = [...new Set([...text.matchAll(WORKOUT)].map((m) => Number(m[1])).filter((n) => WORKOUTS[n]))];
  return <>{nums.map((n) => {
    const moves = EXERCISES.filter((e) => e.workouts.includes(n) && e.place !== "gym");
    return moves.length ? (
      <details key={n} className="wmoves"><summary>📋 Workout {n}: {WORKOUTS[n]} moves</summary>
        <ul>{moves.map((e) => <li key={e.slug}><Link href={`/exercises/${e.slug}`} className="exlink">{e.name}</Link></li>)}</ul></details>
    ) : null;
  })}</>;
}

/** "Session 1 (Mon): squats..." -> a label chip and the rest. */
function split(line: string): { label: string; rest: string } | null {
  const m = line.match(/^([^:]{2,40}):\s+(.+)$/);
  return m ? { label: m[1], rest: m[2] } : null;
}

function kindOf(title: string) {
  if (/^week\s*\d/i.test(title)) return "week";
  if (/focus/i.test(title)) return "focus";
  if (/rhythm|schedule/i.test(title)) return "rhythm";
  if (/life gets|plan b|hard days?/i.test(title)) return "planb";
  if (/check.?in/i.test(title)) return "checkin";
  if (/note from/i.test(title)) return "note";
  return "intro";
}
const ICON: Record<string, string> = { focus: "🎯", rhythm: "📅", planb: "🛟", checkin: "✅", note: "💌", intro: "👑", week: "" };

function rowIcon(text: string) {
  if (/^(consistency )?habit/i.test(text)) return "🔁";
  if (/^personal( step)?/i.test(text)) return "💗";
  if (/^(rest|recovery)/i.test(text)) return "😌";
  return "🏋️‍♀️";
}

export default function ProgramView({ text }: { text: string }) {
  const sections: { title: string; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#")) sections.push({ title: line.replace(/^#+\s*/, ""), lines: [] });
    else { if (!sections.length) sections.push({ title: "", lines: [] }); sections[sections.length - 1].lines.push(line); }
  }
  return (
    <div className="plan program">
      {sections.map((s, i) => {
        const kind = kindOf(s.title);
        const items = s.lines.filter((l) => /^[-*] /.test(l)).map((l) => l.slice(2).trim());
        const paras = s.lines.filter((l) => !/^[-*] /.test(l));
        const wk = s.title.match(/^week\s*(\d+)\s*[:.-]?\s*(.*)$/i);
        return (
          <section key={i} className={`plancard pg-${kind}`}>
            {wk ? (
              <h3><span className="badge">{wk[1]}</span>Week {wk[1]}{wk[2] ? <span className="wsub">{wk[2]}</span> : null}</h3>
            ) : s.title ? <h3>{ICON[kind]} {s.title}</h3> : null}
            {kind === "week" || kind === "rhythm" ? <Sessions lines={s.lines} kind={kind} /> : <>
            {paras.map((p, j) => <p key={j}>{withLinks(p)}</p>)}
            {items.length > 0 && (kind === "checkin" ? (
              <ul className="steps">{items.map((x, j) => <li key={j}><span className="box" aria-hidden>☐</span><span>{withLinks(x)}</span></li>)}</ul>
            ) : (
              <ul>{items.map((x, j) => <li key={j}>{withLinks(x)}</li>)}</ul>
            ))}</>}
          </section>
        );
      })}
    </div>
  );
}

/** A week, in the order it was written: each day (or session) is its own block, with its moves listed under it. */
function Sessions({ lines, kind }: { lines: string[]; kind: string }) {
  type G = { head: string; note: string; moves: string[] };
  const groups: G[] = [];
  const isHead = (l: string) => /^(day|session|workout|rest)\b/i.test(l) || /:\s*$/.test(l);
  for (const raw of lines) {
    const bullet = /^[-*] /.test(raw);
    const l = bullet ? raw.slice(2).trim() : raw.trim();
    const sp = split(l);
    if (!bullet && !isHead(l)) { groups.push({ head: "", note: l, moves: [] }); continue; }
    if (!bullet || (sp && /^(day|session|workout|rest|mon|tue|wed|thu|fri|sat|sun)/i.test(sp.label))) {
      // A day line. "Day A, Pull (Mon): Squat 3 x 10, Row 3 x 10, ..." -> one block with a move per line.
      const head = sp ? sp.label : l.replace(/:\s*$/, "");
      const rest = sp ? sp.rest : "";
      const parts = rest.split(/,\s+(?![^()]*\))/).map((x) => x.trim()).filter(Boolean);
      groups.push({ head, note: parts.length >= 3 ? "" : rest, moves: parts.length >= 3 ? parts : [] });
      continue;
    }
    const g = groups[groups.length - 1];
    if (g && g.head && !/^(consistency )?habit|^personal/i.test(sp?.label ?? "")) g.moves.push(l);
    else groups.push({ head: sp?.label ?? "", note: sp ? sp.rest : l, moves: [] });
  }
  return (
    <div className="sessions">
      {groups.map((g, i) => !g.head ? (
        <p key={i} className="wnote">{withLinks(g.note)}<WorkoutMoves text={g.note} /></p>
      ) : (
        <div key={i} className="sess">
          <div className="shead"><span className="ico" aria-hidden>{kind === "rhythm" ? "📅" : rowIcon(g.head)}</span><b className="chip">{g.head}</b>{g.note && <span> {withLinks(g.note)}</span>}</div>
          {g.moves.length > 0 && <ol className="moves">{g.moves.map((m, j) => <li key={j}>{withLinks(m)}</li>)}</ol>}
          <WorkoutMoves text={g.head + " " + g.note + " " + g.moves.join(" ")} />
        </div>
      ))}
    </div>
  );
}
