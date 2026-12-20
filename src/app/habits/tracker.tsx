"use client";
import { useRef, useState, useTransition } from "react";
import { saveDay } from "./actions";
import { VoiceTip } from "@/components/Voice";

type Habit = { id: number; title: string; detail: string };
type Day = { done: number[]; energy: number | null; mood: number | null; note: string };

export default function Tracker({ day, habits, initial, energy, mood }: { day: string; habits: Habit[]; initial: Day; energy: string[]; mood: string[] }) {
  const [d, setD] = useState<Day>(initial);
  const [saved, setSaved] = useState("");
  const [, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const update = (next: Day, delay = 0) => {
    setD(next);
    setSaved("");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => start(async () => { await saveDay(day, next); setSaved("Saved"); }), delay);
  };
  const toggle = (id: number) => update({ ...d, done: d.done.includes(id) ? d.done.filter((x) => x !== id) : [...d.done, id] });
  const count = habits.filter((h) => d.done.includes(h.id)).length;
  const pct = habits.length ? Math.round((count / habits.length) * 100) : 0;

  return (
    <>
      <div className="card">
        <div className="bar" role="img" aria-label={`${count} of ${habits.length} done`}><span style={{ width: `${Math.max(pct, 3)}%` }} /></div>
        <p className="note"><strong>{count} of {habits.length}</strong> · {count === 0 ? "One tiny thing is enough to start. Momentum follows action." : count === habits.length ? "Every single one. That's a Queen day! 👑" : "Look at you showing up for yourself."}</p>
      </div>
      <div className="habitlist">
        {habits.map((h) => (
          <button key={h.id} type="button" className={`habit ${d.done.includes(h.id) ? "on" : ""}`} aria-pressed={d.done.includes(h.id)} onClick={() => toggle(h.id)}>
            <span className="tick" aria-hidden>{d.done.includes(h.id) ? "✓" : ""}</span>
            <span><strong>{h.title}</strong>{h.detail && <span className="note">{h.detail}</span>}</span>
          </button>
        ))}
      </div>
      <div className="card">
        <p className="qlabel">Energy today</p>
        <div className="opts">{energy.map((e, i) => <button key={e} type="button" className={`chip ${d.energy === i + 1 ? "on" : ""}`} aria-pressed={d.energy === i + 1} onClick={() => update({ ...d, energy: d.energy === i + 1 ? null : i + 1 })}>{e}</button>)}</div>
        <p className="qlabel">Mood today</p>
        <div className="opts">{mood.map((e, i) => <button key={e} type="button" className={`chip ${d.mood === i + 1 ? "on" : ""}`} aria-pressed={d.mood === i + 1} onClick={() => update({ ...d, mood: d.mood === i + 1 ? null : i + 1 })}>{e}</button>)}</div>
        <label htmlFor="note">A win, a struggle, anything</label>
        <VoiceTip />
        <textarea id="note" rows={3} value={d.note} onChange={(e) => update({ ...d, note: e.target.value }, 900)} />
        <p className="note" role="status">{saved}</p>
      </div>
    </>
  );
}
