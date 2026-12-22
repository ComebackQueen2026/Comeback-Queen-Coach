/** Shows a Comeback Plan visually: a card per section, principle badges, a 3-month timeline and this week's steps. */
export default function PlanView({ text }: { text: string }) {
  const sections: { title: string; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#")) sections.push({ title: line.replace(/^#+\s*/, ""), lines: [] });
    else (sections[sections.length - 1] ?? (sections.push({ title: "", lines: [] }), sections[0])).lines.push(line);
  }
  const isPr = (t: string) => /^(Principle\s+(\d+|Bonus)|Bonus)\s*[:.-]/i.test(t);
  const out: React.ReactNode[] = [];
  let tiles: React.ReactNode[] = [];
  const flush = () => { if (tiles.length) out.push(<div key={`g${out.length}`} className="tiles">{tiles}</div>); tiles = []; };
  sections.forEach((s, i) => {
    const node = card(s, i);
    if (isPr(s.title)) tiles.push(node); else { flush(); out.push(node); }
  });
  flush();
  return <div className="plan">{out}</div>;
}

function card(s: { title: string; lines: string[] }, i: number) {
  return (
    <div key={i} style={{ display: "contents" }}>
      {[s].map(() => {
        const pr = s.title.match(/^Principle\s+(\d+|Bonus)\s*[:.-]\s*(.*)$/i) || s.title.match(/^(Bonus)\s*[:.-]\s*(.*)$/i);
        const kind = pr ? "principle" : /3-month|three.month|big picture/i.test(s.title) ? "macro" : /this week|small steps/i.test(s.title) ? "micro" : /note from/i.test(s.title) ? "note" : /support/i.test(s.title) ? "support" : "intro";
        const items = s.lines.filter((l) => /^[-*] /.test(l)).map((l) => l.slice(2));
        const paras = s.lines.filter((l) => !/^[-*] /.test(l));
        return (
          <section key={i} className={`plancard ${kind}`}>
            {pr ? (
              <h3><span className="badge">{/bonus/i.test(pr[1]) ? "★" : pr[1]}</span>{pr[2]}</h3>
            ) : s.title && <h3>{kind === "macro" ? "🗺️ " : kind === "micro" ? "👣 " : kind === "support" ? "🤝 " : kind === "note" ? "💌 " : "👑 "}{s.title}</h3>}
            {paras.map((p, j) => <p key={j}>{p}</p>)}
            {items.length > 0 && (kind === "macro" ? (
              <ol className="months">{items.map((x, j) => { const m = x.match(/^(Month \d)\s*[:.-]\s*(.*)$/i); return <li key={j}>{m ? <><b>{m[1]}</b><span>{m[2]}</span></> : x}</li>; })}</ol>
            ) : kind === "micro" ? (
              <ul className="steps">{items.map((x, j) => <li key={j}><span className="box" aria-hidden>☐</span>{x}</li>)}</ul>
            ) : (
              <ul>{items.map((x, j) => <li key={j}>{x}</li>)}</ul>
            ))}
          </section>
        );
      })}
    </div>
  );
}
