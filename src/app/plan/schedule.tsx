"use client";

import { useState } from "react";

type Block = { day: string; start: string; end: string; what: string };

/** Micro schedule rows: day, from, to, what. Add as many or as few as she likes. */
export default function Schedule({ initial, days, ideas }: { initial: Block[]; days: string[]; ideas: string[] }) {
  const blank = (what = ""): Block => ({ day: "Every day", start: "", end: "", what });
  const [rows, setRows] = useState<Block[]>(initial.length ? initial : [blank(), blank()]);
  const set = (i: number, k: keyof Block, v: string) => setRows((r) => r.map((b, j) => (j === i ? { ...b, [k]: v } : b)));
  return (
    <div className="sched">
      {rows.map((b, i) => (
        <div key={i} className="srow">
          <select name="b_day" aria-label="Which days" value={b.day} onChange={(e) => set(i, "day", e.target.value)}>
            {days.map((d) => <option key={d}>{d}</option>)}
          </select>
          <input name="b_start" type="time" aria-label="From" value={b.start} onChange={(e) => set(i, "start", e.target.value)} />
          <input name="b_end" type="time" aria-label="To (optional)" value={b.end} onChange={(e) => set(i, "end", e.target.value)} />
          <input name="b_what" aria-label="What" placeholder="What for me?" value={b.what} data-novoice onChange={(e) => set(i, "what", e.target.value)} />
          <button type="button" className="ghost small" aria-label="Remove this line" onClick={() => setRows((r) => r.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <p className="note">Tap an idea to add it, or add your own line:</p>
      <div className="opts">
        {ideas.map((t) => <button key={t} type="button" className="chip" onClick={() => setRows((r) => [...r.filter((x) => x.what || x.start), blank(t)])}>+ {t}</button>)}
        <button type="button" className="chip" onClick={() => setRows((r) => [...r, blank()])}>+ My own</button>
      </div>
    </div>
  );
}
