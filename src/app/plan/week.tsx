"use client";

import { useMemo, useState } from "react";

export type Block = { day: string; start: string; end: string; what: string; once?: boolean; remind?: number };

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LONG: Record<string, string> = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
const PARTS = [
  { key: "morning", label: "🌅 Morning", from: 0, to: 11 * 60, at: "07:00", color: "#f28c38" },
  { key: "midday", label: "☀️ Midday", from: 11 * 60, to: 14 * 60, at: "12:00", color: "#d9598a" },
  { key: "afternoon", label: "🌤️ Afternoon", from: 14 * 60, to: 17 * 60, at: "15:00", color: "#b83060" },
  { key: "evening", label: "🌆 Evening", from: 17 * 60, to: 21 * 60, at: "18:30", color: "#e0703a" },
  { key: "bedtime", label: "🌙 Bedtime", from: 21 * 60, to: 24 * 60, at: "21:30", color: "#7d5a69" },
];
const QUICK = ["🏋️‍♀️ Gym", "🚶‍♀️ Walk", "🥗 Prep food", "💧 Water, breathe, my top 3", "🧘‍♀️ Time for me", "📞 Call a friend", "📵 Screens off", "😴 Bed"];
const REMIND: [number, string][] = [[-1, "No reminder"], [0, "🔔 At the time"], [15, "🔔 15 min before"], [60, "🔔 1 hour before"]];

const mins = (t: string) => (/^\d\d:\d\d$/.test(t) ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : -1);
const hhmm = (m: number) => `${String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, "0")}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`;
const pretty = (t: string) => { const m = mins(t); if (m < 0) return ""; const h = Math.floor(m / 60), mm = m % 60; return `${h % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${h < 12 ? "am" : "pm"}`; };
const onDay = (b: Block, d: string) => b.day === d || b.day === "Every day" || (b.day === "Weekdays" && WEEK.indexOf(d) < 5) || (b.day === "Weekend" && WEEK.indexOf(d) >= 5);
const howOften = (b: Block) => b.once ? "Just this week" : b.day === "Every day" || b.day === "Weekdays" || b.day === "Weekend" ? b.day : `Every ${LONG[b.day] ?? b.day}`;

type Sheet =
  | { kind: "add"; part: string; edit?: number }
  | { kind: "copy" }
  | { kind: "help" }
  | null;

/** My week: tap a day, see it from morning to bedtime, add with one tap. Sends the whole schedule as JSON with the form. */
export default function Week({ initial, weekStart, today, ideas, sessions }: { initial: Block[]; weekStart: string; today: string; ideas: string[]; sessions: { label: string; day: string }[] }) {
  const [blocks, setBlocks] = useState<Block[]>(initial);
  const [sel, setSel] = useState(WEEK.includes(today) ? today : "Mon");
  const [sheet, setSheet] = useState<Sheet>(null);
  const [changed, setChanged] = useState(false);
  const update = (f: (b: Block[]) => Block[]) => { setBlocks(f); setChanged(true); };

  const dates = useMemo(() => WEEK.map((_, i) => { const d = new Date(weekStart + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + i); return d.getUTCDate(); }), [weekStart]);
  const dayItems = blocks.map((b, i) => ({ b, i })).filter(({ b }) => onDay(b, sel)).sort((x, y) => (mins(x.b.start) < 0 ? 9999 : mins(x.b.start)) - (mins(y.b.start) < 0 ? 9999 : mins(y.b.start)));
  const noTime = dayItems.filter(({ b }) => mins(b.start) < 0);

  return (
    <div className="wk">
      <input type="hidden" name="schedule_json" value={JSON.stringify(blocks)} />
      <div className="wk-days" role="tablist" aria-label="Pick a day">
        {WEEK.map((d, i) => {
          const n = blocks.filter((b) => onDay(b, d)).length;
          return (
            <button key={d} type="button" role="tab" aria-selected={sel === d} className={sel === d ? "on" : ""} onClick={() => setSel(d)}>
              {d}<b>{dates[i]}</b><i aria-label={`${n} things`}>{"●".repeat(Math.min(n, 4))}</i>
            </button>
          );
        })}
      </div>
      <h3 className="wk-title">{LONG[sel]}{d2(today, sel)}</h3>

      {noTime.length > 0 && (
        <div className="wk-part" style={{ borderLeftColor: "#f28c38" }}>
          <h4 style={{ color: "#f28c38" }}>⏰ Pick a time for these</h4>
          {noTime.map(({ b, i }) => <Item key={i} b={b} onTap={() => setSheet({ kind: "add", part: "morning", edit: i })} />)}
        </div>
      )}
      {PARTS.map((p) => {
        const items = dayItems.filter(({ b }) => { const m = mins(b.start); return m >= p.from && m < p.to; });
        return (
          <div key={p.key} className="wk-part" style={{ borderLeftColor: p.color }}>
            <h4 style={{ color: p.color }}>{p.label}<button type="button" className="wk-plus" aria-label={`Add to ${LONG[sel]} ${p.key}`} onClick={() => setSheet({ kind: "add", part: p.key })}>+</button></h4>
            {items.length ? items.map(({ b, i }) => <Item key={i} b={b} onTap={() => setSheet({ kind: "add", part: p.key, edit: i })} />) : <p className="wk-empty">Nothing yet. Tap + to add.</p>}
          </div>
        );
      })}

      <div className="wk-row">
        <button type="button" className="ghost" onClick={() => setSheet({ kind: "copy" })}>📋 Copy {LONG[sel]} to…</button>
        <button type="button" className="ghost" onClick={() => setSheet({ kind: "help" })}>✨ Help me fill it in</button>
      </div>
      <p className="note wk-foot">“Every week” things stay for next week. “Just this week” things are gone next week.</p>
      {changed && <p className="wk-unsaved" role="status">You have changes. Tap <b>Save my week</b> at the bottom to keep them.</p>}

      {sheet && (
        <div className="wk-back" onClick={(e) => { if (e.target === e.currentTarget) setSheet(null); }}>
          <div className="wk-sheet" role="dialog" aria-modal="true">
            {sheet.kind === "add" && <AddSheet sel={sel} part={sheet.part} existing={sheet.edit !== undefined ? blocks[sheet.edit] : undefined} ideas={ideas}
              onCancel={() => setSheet(null)}
              onDelete={sheet.edit !== undefined ? () => { const at = sheet.edit!; update((bs) => bs.filter((_, j) => j !== at)); setSheet(null); } : undefined}
              onSave={(nb) => { const at = sheet.edit; update((bs) => at !== undefined ? [...bs.slice(0, at), ...nb, ...bs.slice(at + 1)] : [...bs, ...nb]); setSheet(null); }} />}
            {sheet.kind === "copy" && <CopySheet sel={sel} blocks={blocks} onCancel={() => setSheet(null)} onCopy={(nb) => { update((bs) => [...bs, ...nb]); setSheet(null); }} />}
            {sheet.kind === "help" && <HelpSheet sessions={sessions} onCancel={() => setSheet(null)} onDraft={(nb) => {
              update((bs) => [...bs, ...nb.filter((x) => !bs.some((y) => y.day === x.day && y.what === x.what))]); setSheet(null);
            }} />}
          </div>
        </div>
      )}
    </div>
  );
}

function d2(today: string, sel: string) { return today === sel ? " · today" : ""; }

function Item({ b, onTap }: { b: Block; onTap: () => void }) {
  return (
    <button type="button" className="wk-it" onClick={onTap}>
      <span className="t">{pretty(b.start) || "–"}</span>
      <span className="w">{b.what}{b.remind !== undefined && b.remind >= 0 ? " 🔔" : ""}</span>
      <span className={`tag ${b.once ? "jt" : ""}`}>{howOften(b)}</span>
    </button>
  );
}

function AddSheet({ sel, part, existing, ideas, onSave, onCancel, onDelete }: { sel: string; part: string; existing?: Block; ideas: string[]; onSave: (b: Block[]) => void; onCancel: () => void; onDelete?: () => void }) {
  const p = PARTS.find((x) => x.key === part) ?? PARTS[0];
  const startOften = existing ? (existing.once ? "once" : existing.day === sel ? "weekly" : existing.day) : "once";
  const [what, setWhat] = useState(existing?.what ?? "");
  const [start, setStart] = useState(existing?.start || p.at);
  const [end, setEnd] = useState(existing?.end ?? "");
  const [often, setOften] = useState<string>(startOften);
  const [picked, setPicked] = useState<string[]>([sel]);
  const [remind, setRemind] = useState<number>(existing?.remind ?? -1);
  const chips = [...new Set([...ideas, ...QUICK])];
  const ok = what.trim().length > 0;
  const save = () => {
    const base = { start, end: mins(end) > mins(start) ? end : "", what: what.trim().slice(0, 120), ...(remind >= 0 ? { remind } : {}) };
    if (often === "pick") return onSave(picked.map((d) => ({ ...base, day: d })));
    if (often === "once") return onSave([{ ...base, day: existing && existing.day !== sel && WEEK.includes(existing.day) ? existing.day : sel, once: true }]);
    if (often === "weekly") return onSave([{ ...base, day: existing && WEEK.includes(existing.day) ? existing.day : sel }]);
    onSave([{ ...base, day: often }]);
  };
  return (<>
    <h3>{existing ? "Change it" : `Add to ${LONG[sel]} ${p.key}`}</h3>
    <p className="lbl">What?</p>
    <div className="wk-chips">{chips.map((c) => <button key={c} type="button" className={what === c ? "on" : ""} onClick={() => setWhat(c)}>{c}</button>)}</div>
    <input value={what} onChange={(e) => setWhat(e.target.value)} placeholder="Or type my own" maxLength={120} aria-label="What" data-novoice style={{ marginTop: 6 }} />
    <p className="lbl">What time?</p>
    <div className="wk-times"><input type="time" value={start} onChange={(e) => setStart(e.target.value)} aria-label="Start" /><span>to</span><input type="time" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="End (optional)" /></div>
    <p className="lbl">How often?</p>
    <div className="wk-chips">
      {([["once", "Just this week"], ["weekly", `Every ${LONG[existing && WEEK.includes(existing.day) ? existing.day : sel]}`], ["Weekdays", "Weekdays"], ["Every day", "Every day"], ["Weekend", "Weekends"], ["pick", "Pick days…"]] as [string, string][])
        .map(([v, l]) => <button key={v} type="button" className={often === v ? "on" : ""} onClick={() => setOften(v)}>{l}</button>)}
    </div>
    {often === "pick" && <div className="wk-chips" style={{ marginTop: 6 }}>{WEEK.map((d) => <button key={d} type="button" className={picked.includes(d) ? "on" : ""} onClick={() => setPicked((x) => x.includes(d) ? x.filter((y) => y !== d) : [...x, d])}>{d}</button>)}</div>}
    <p className="lbl">Remind me?</p>
    <div className="wk-chips">{REMIND.map(([v, l]) => <button key={v} type="button" className={remind === v ? "on" : ""} onClick={() => setRemind(v)}>{l}</button>)}</div>
    {remind >= 0 && <p className="note" style={{ margin: "4px 0 0" }}>Your phone dings if notifications are on. The ding never shows what you wrote.</p>}
    <div className="wk-row" style={{ marginTop: 14 }}>
      <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
      <button type="button" className="go" disabled={!ok || (often === "pick" && !picked.length)} onClick={save}>{existing ? "Save ✓" : "Add it ✓"}</button>
    </div>
    {onDelete && <button type="button" className="ghost small wk-del" onClick={onDelete}>🗑️ Remove it{existing && !WEEK.includes(existing.day) ? ` (from all ${existing.day === "Every day" ? "days" : existing.day.toLowerCase()})` : ""}</button>}
  </>);
}

function CopySheet({ sel, blocks, onCopy, onCancel }: { sel: string; blocks: Block[]; onCopy: (b: Block[]) => void; onCancel: () => void }) {
  const own = blocks.filter((b) => b.day === sel);
  const [to, setTo] = useState<string[]>([]);
  return (<>
    <h3>Copy {LONG[sel]} to…</h3>
    {own.length ? <p className="note">Copies the {own.length} {own.length === 1 ? "thing" : "things"} you added just for {LONG[sel]}. Things set for every day are already on every day.</p>
      : <p>Nothing to copy yet. Add something just for {LONG[sel]} first.</p>}
    <div className="wk-chips">{WEEK.filter((d) => d !== sel).map((d) => <button key={d} type="button" className={to.includes(d) ? "on" : ""} onClick={() => setTo((x) => x.includes(d) ? x.filter((y) => y !== d) : [...x, d])}>{LONG[d]}</button>)}</div>
    <div className="wk-row" style={{ marginTop: 14 }}>
      <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
      <button type="button" className="go" disabled={!own.length || !to.length} onClick={() => onCopy(to.flatMap((d) => own.filter((b) => !blocks.some((x) => x.day === d && x.what === b.what)).map((b) => ({ ...b, day: d }))))}>Copy ✓</button>
    </div>
  </>);
}

function HelpSheet({ sessions, onDraft, onCancel }: { sessions: { label: string; day: string }[]; onDraft: (b: Block[]) => void; onCancel: () => void }) {
  const [wake, setWake] = useState("06:30");
  const [work, setWork] = useState("9to5");
  const [move, setMove] = useState("lunch");
  const [bed, setBed] = useState("22:00");
  const ask = (q: string, opts: [string, string][], cur: string, set: (v: string) => void) => (
    <div className="wk-q"><b>{q}</b><div className="wk-chips">{opts.map(([v, l]) => <button key={v} type="button" className={cur === v ? "on" : ""} onClick={() => set(v)}>{l}</button>)}</div></div>
  );
  const draft = () => {
    const out: Block[] = [{ day: "Every day", start: wake, end: "", what: "💧 Water, breathe, my top 3" }];
    if (work === "9to5") out.push({ day: "Weekdays", start: "09:00", end: "17:00", what: "💼 Work" });
    const at = move === "early" ? hhmm(mins(wake) + 30) : move === "lunch" ? "12:15" : move === "after" ? (work === "9to5" ? "17:45" : "17:00") : "10:00";
    const days = move === "weekend" ? ["Sat", "Sun"] : ["Mon", "Wed", "Fri"];
    if (sessions.length) sessions.slice(0, 7).forEach((s, i) => out.push({ day: s.day || days[i % days.length], start: at, end: "", what: s.label }));
    else days.forEach((d) => out.push({ day: d, start: at, end: "", what: "🏋️‍♀️ Move my body" }));
    if (move !== "lunch") out.push({ day: "Weekdays", start: "12:30", end: "", what: "🚶‍♀️ Walk after lunch" });
    out.push({ day: "Every day", start: hhmm(mins(bed) - 60), end: "", what: "📵 Screens off, wind down" });
    out.push({ day: "Every day", start: bed, end: "", what: "😴 Bed" });
    onDraft(out);
  };
  return (<>
    <h3>Let’s sketch your week ✨</h3>
    {ask("⏰ When do you usually wake up?", [["05:30", "5:30"], ["06:30", "6:30"], ["07:30", "7:30"], ["08:30", "8:30"]], wake, setWake)}
    {ask("💼 Work or busy hours?", [["9to5", "Weekdays 9 to 5"], ["shifts", "Shifts"], ["home", "At home"]], work, setWork)}
    {ask("🏋️‍♀️ When can you move?", [["early", "Early morning"], ["lunch", "Lunch"], ["after", "After work"], ["weekend", "Weekends"]], move, setMove)}
    {ask("🌙 Bedtime?", [["21:30", "9:30"], ["22:00", "10:00"], ["23:00", "11:00"]], bed, setBed)}
    <p className="wk-ok">✨ I’ll add a simple week{sessions.length ? ", with your program sessions in it" : ""}. Then change anything you like.</p>
    <div className="wk-row">
      <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
      <button type="button" className="go" onClick={draft}>Draft my week</button>
    </div>
  </>);
}
