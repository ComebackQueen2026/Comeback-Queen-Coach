"use client";

import { useState } from "react";
import { tidyLog } from "./actions";

/** Ask Claude to format the workout in the box (and follow an instruction). Fills the box; Andrea still taps Save. */
export default function Tidy({ memberId }: { memberId: string }) {
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [undo, setUndo] = useState<string | null>(null);
  const box = () => document.getElementById("content") as HTMLTextAreaElement | null;
  const put = (v: string) => {
    const b = box(); if (!b) return;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(b, v);
    b.dispatchEvent(new Event("input", { bubbles: true }));
  };

  async function run() {
    const b = box(); if (!b) return;
    setBusy(true); setMsg("");
    const before = b.value;
    const r = await tidyLog(memberId, before, ask).catch(() => ({ error: "That didn't work just now. Please try again." } as { text?: string; error?: string }));
    setBusy(false);
    if (r.text) { setUndo(before); put(r.text); setAsk(""); setMsg("Done! Check it over, then tap Save. Want changes? Tell Claude below and tap again."); }
    else setMsg(r.error ?? "Please try again.");
  }

  return (
    <div className="card tidy">
      <label htmlFor="ask">✨ Tell Claude what to do (optional)</label>
      <textarea id="ask" rows={2} value={ask} onChange={(e) => setAsk(e.target.value)}
        placeholder="e.g. tidy this up · add a 5-minute finisher · make the squats harder for next time" />
      <div className="row">
        <button type="button" className="go small" disabled={busy} onClick={run}>{busy ? "Claude is working… about 15 seconds" : "✨ Tidy it up with Claude"}</button>
        {undo !== null && !busy && <button type="button" className="ghost small" onClick={() => { put(undo); setUndo(null); setMsg("Back to what you had."); }}>Undo</button>}
      </div>
      {msg && <p className="note" role="status">{msg}</p>}
    </div>
  );
}
