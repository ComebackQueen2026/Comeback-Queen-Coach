import Link from "next/link";
import { EXERCISES } from "@/lib/exercises";

// A custom program shown as coloured blocks (like the Comeback Plan): one card per week with a session per row,
// every Exercise Directory move a tap-able link. Works on any text with '## ' headings and '- ' bullets,
// so programs Andrea wrote or edited by hand look right too.

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const BY_NAME = new Map(EXERCISES.map((e) => [e.name.toLowerCase(), e.slug]));
const MOVES = new RegExp(`\\b(${[...BY_NAME.keys()].sort((a, b) => b.length - a.length).map(esc).join("|")})\\b`, "gi");

/** Text with each Exercise Directory move turned into a link to its page. */
function withLinks(text: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MOVES)) {
    const slug = BY_NAME.get(m[0].toLowerCase());
    if (!slug || m.index === undefined) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(<Link key={m.index} href={`/exercises/${slug}`} className="exlink">{m[0]}</Link>);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out;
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
            {paras.map((p, j) => <p key={j}>{withLinks(p)}</p>)}
            {items.length > 0 && (kind === "week" || kind === "rhythm" ? (
              <ul className="sessions">
                {items.map((x, j) => {
                  const sp = split(x);
                  return (
                    <li key={j}>
                      <span className="ico" aria-hidden>{kind === "rhythm" ? "📅" : rowIcon(sp?.label ?? x)}</span>
                      <span>{sp ? <><b className="chip">{sp.label}</b> {withLinks(sp.rest)}</> : withLinks(x)}</span>
                    </li>
                  );
                })}
              </ul>
            ) : kind === "checkin" ? (
              <ul className="steps">{items.map((x, j) => <li key={j}><span className="box" aria-hidden>☐</span><span>{withLinks(x)}</span></li>)}</ul>
            ) : (
              <ul>{items.map((x, j) => <li key={j}>{withLinks(x)}</li>)}</ul>
            ))}
          </section>
        );
      })}
    </div>
  );
}
