"use client";

import { useEffect, useRef, useState } from "react";
import { BY_ID, MEALS, WEEK, fourDayWeek, groceries, prepList, type DayMeals, type MealWeek, type Slot } from "@/lib/meals";
import { addPrepToWeek, saveMeals } from "./actions";

const SLOTS: { k: Slot; label: string; color: string }[] = [
  { k: "b", label: "BREAKFAST", color: "#f28c38" }, { k: "l", label: "LUNCH", color: "#d9598a" },
  { k: "d", label: "DINNER", color: "#b83060" }, { k: "s", label: "SNACKS", color: "#e0703a" },
];
const blankDay = (): DayMeals => ({ b: "", l: "", d: "", s: [] });

export default function Planner({ initial, today }: { initial: MealWeek; today: string }) {
  const [w, setW] = useState<MealWeek>(initial);
  const [tab, setTab] = useState<"meals" | "shop" | "prep">("meals");
  const [day, setDay] = useState<string>(WEEK.includes(today as typeof WEEK[number]) ? today : "Mon");
  const [pick, setPick] = useState<Slot | null>(null);
  const [status, setStatus] = useState<"" | "saving" | "saved" | "error">("");
  const [own, setOwn] = useState("");
  const [prepMsg, setPrepMsg] = useState("");
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setStatus("saving");
    const t = setTimeout(() => { saveMeals(JSON.stringify(w)).then((ok) => setStatus(ok ? "saved" : "error")).catch(() => setStatus("error")); }, 600);
    return () => clearTimeout(t);
  }, [w]);

  const d = w.days[day] ?? blankDay();
  const setDayMeals = (f: (x: DayMeals) => DayMeals) => setW((x) => ({ ...x, days: { ...x.days, [day]: f(x.days[day] ?? blankDay()) } }));
  const empty = Object.keys(w.days).length === 0;
  const shop = groceries(w);
  const prep = prepList(w);

  return (
    <div>
      <div className="ptabs" role="tablist">
        {([["meals", "My meals"], ["shop", "Grocery list"], ["prep", "Sunday prep"]] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      <p className={`msave ${status}`} role="status" aria-live="polite">{status === "saving" ? "Saving…" : status === "saved" ? "✅ Saved" : status === "error" ? "That didn’t save. Please check your connection and tap again." : " "}</p>

      {tab === "meals" && (<>
        {empty && <div className="wk-ok" style={{ marginBottom: 10 }}>✨ Start with one tap: Andrea’s 4-day plan fills your whole week. Then swap anything you like.</div>}
        <div className="wk-days">{WEEK.map((x) => <button key={x} type="button" className={x === day ? "on" : ""} onClick={() => setDay(x)}>{x}<i>{w.days[x] ? "●" : ""}</i></button>)}</div>
        {SLOTS.map((s) => {
          const ids = s.k === "s" ? d.s : [d[s.k]].filter(Boolean);
          return (
            <div key={s.k} className="mmeal" style={{ borderLeftColor: s.color }}>
              <div className="t"><b style={{ color: s.color }}>{s.label}</b>
                {ids.length ? ids.map((id) => <span key={id}>{BY_ID.get(id)?.emoji} {BY_ID.get(id)?.name}</span>) : <em>Nothing picked yet</em>}
              </div>
              <button type="button" className="sw" onClick={() => setPick(s.k)}>{ids.length ? "⇄ Swap" : "+ Pick"}</button>
            </div>
          );
        })}
        <button type="button" className="go wide" onClick={() => setW((x) => ({ ...x, days: fourDayWeek() }))}>✨ Fill my week from Andrea’s 4-day plan</button>
        <button type="button" className="ghost wide" onClick={() => setW((x) => ({ ...x, days: Object.fromEntries(WEEK.map((k) => [k, { ...d, s: [...d.s] }])) }))}>🔁 Same as {day} for every day</button>
      </>)}

      {tab === "shop" && (<>
        {shop.length === 0 && !w.own.length ? <div className="wk-ok">Pick your meals first, and your grocery list makes itself.</div> : <div className="wk-ok" style={{ marginBottom: 8 }}>🛒 Made from your meals this week. Tick things off in the store.</div>}
        {[...shop, ...(w.own.length ? [{ group: "✏️ My own", items: w.own.map((n) => ({ name: n, n: 0 })) }] : [])].map((g) => (
          <div key={g.group} className="mgrp"><h4>{g.group.toUpperCase()}</h4>
            {g.items.map((it) => {
              const on = w.got.includes(it.name);
              return (
                <label key={it.name} className={`mit ${on ? "done" : ""}`}>
                  <input type="checkbox" checked={on} onChange={() => setW((x) => ({ ...x, got: on ? x.got.filter((y) => y !== it.name) : [...x.got, it.name] }))} />
                  <span>{it.name}</span>{it.n > 1 && <em>{it.n} meals</em>}
                </label>
              );
            })}
          </div>
        ))}
        <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (own.trim()) { setW((x) => ({ ...x, own: [...x.own, own.trim()] })); setOwn(""); } }}>
          <input value={own} onChange={(e) => setOwn(e.target.value)} placeholder="Add my own item" aria-label="Add my own item" maxLength={80} data-novoice />
          <button className="ghost">➕ Add</button>
        </form>
        {w.got.length > 0 && <button type="button" className="ghost small wide" onClick={() => setW((x) => ({ ...x, got: [] }))}>Untick everything</button>}
      </>)}

      {tab === "prep" && (<>
        {prep.length === 0 ? <div className="wk-ok">Pick your meals first, and your Sunday prep list appears here.</div> : <>
          <p className="note">About 45 minutes on Sunday makes the whole week easy.</p>
          {prep.map((p, i) => {
            const on = w.prep.includes(p.id);
            return (
              <label key={p.id} className={`mprep ${on ? "done" : ""}`} style={{ borderLeftColor: ["#d9598a", "#f28c38", "#b83060"][i % 3] }}>
                <span className="e">{p.emoji}</span><span className="t">{p.what}<small>{p.why}</small></span>
                <input type="checkbox" checked={on} onChange={() => setW((x) => ({ ...x, prep: on ? x.prep.filter((y) => y !== p.id) : [...x.prep, p.id] }))} aria-label={`Done: ${p.what}`} />
              </label>
            );
          })}
          <button type="button" className="ghost wide" onClick={async () => { setPrepMsg("Saving…"); setPrepMsg((await addPrepToWeek().catch(() => false)) ? "✅ Added to My week: every Sunday at 3 pm. Change the time in Plan my week." : "That didn’t save. Please try again."); }}>⏰ Put Sunday prep on My week</button>
          {prepMsg && <p className="note" role="status">{prepMsg}</p>}
          <p className="note" style={{ textAlign: "center" }}>Hard week? Do just the eggs. Something always beats nothing.</p>
        </>}
      </>)}

      {pick && (
        <div className="wk-back" onClick={(e) => { if (e.target === e.currentTarget) setPick(null); }}>
          <div className="wk-sheet" role="dialog" aria-modal="true">
            <h3>{pick === "s" ? `Snacks for ${day}` : `Pick ${SLOTS.find((s) => s.k === pick)!.label.toLowerCase()} for ${day}`}</h3>
            {pick === "s" && <p className="note">Tap to add or take off. Up to 4.</p>}
            <div className="mpick">
              {MEALS.filter((x) => x.slot === pick).map((x) => {
                const on = pick === "s" ? d.s.includes(x.id) : d[pick] === x.id;
                return (
                  <button key={x.id} type="button" className={on ? "on" : ""} onClick={() => {
                    if (pick === "s") setDayMeals((y) => ({ ...y, s: on ? y.s.filter((z) => z !== x.id) : [...y.s, x.id].slice(0, 4) }));
                    else { setDayMeals((y) => ({ ...y, [pick]: x.id })); setPick(null); }
                  }}><span>{x.emoji}</span>{x.name}</button>
                );
              })}
            </div>
            <div className="wk-row" style={{ marginTop: 12 }}>
              {pick !== "s" && d[pick] && <button type="button" className="ghost" onClick={() => { setDayMeals((y) => ({ ...y, [pick]: "" })); setPick(null); }}>Leave it empty</button>}
              <button type="button" className="go" onClick={() => setPick(null)}>Done</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
