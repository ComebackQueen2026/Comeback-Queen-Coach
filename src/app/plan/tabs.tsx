"use client";

import { useState } from "react";

/** Three short steps instead of one long page. All panels stay in the form, so Save keeps everything. */
export default function PlanTabs({ start, children }: { start: number; children: React.ReactNode[] }) {
  const [tab, setTab] = useState(start);
  const names = ["1 Check in", "2 My week", "3 My steps"];
  return (<>
    <div className="ptabs" role="tablist">
      {names.map((n, i) => <button key={n} type="button" role="tab" aria-selected={tab === i} className={tab === i ? "on" : ""} onClick={() => { setTab(i); window.scrollTo({ top: 0 }); }}>{n}</button>)}
    </div>
    {children.map((c, i) => <div key={i} hidden={tab !== i}>{c}</div>)}
    {tab < 2 && <button type="button" className="ghost ptnext" onClick={() => { setTab(tab + 1); window.scrollTo({ top: 0 }); }}>Next: {names[tab + 1].slice(2)} →</button>}
  </>);
}
