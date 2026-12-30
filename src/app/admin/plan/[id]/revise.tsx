"use client";

import { useState } from "react";
import { revisePlanAction } from "./actions";

/** "Ask Claude to change it": fills the plan box with Claude's revision. Andrea still taps Save. */
export default function Revise({ id }: { id: string }) {
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [undo, setUndo] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const box = () => document.getElementById("draft") as HTMLTextAreaElement | null;
  const put = (v: string) => {
    const b = box(); if (!b) return;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(b, v);
    b.dispatchEvent(new Event("input", { bubbles: true }));
  };
  async function run() {
    const b = box(); if (!b) return;
    setBusy(true); setMsg("");
    const before = b.value;
    const r = await revisePlanAction(id, before, ask).catch(() => ({ error: "The connection dropped (this can happen if the phone locks or you switch apps). Nothing was changed. Keep this screen open and try again." } as { text?: string; error?: string; sent?: boolean }));
    setBusy(false);
    if (r.text) {
      setUndo(before); put(r.text); setAsk(""); setOk(true);
      setMsg(id === "sample" ? "✅ Changed. Read it over in the plan box below." : r.sent
        ? "✅ Changed and saved as your draft. She still sees the OLD plan until you tap “Send” under the plan box below."
        : "✅ Changed and saved as your draft. Read it over below, then tap Send when it’s ready.");
      document.getElementById("draft")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else { setOk(false); setMsg("⚠️ " + (r.error ?? "Please try again.")); }
  }
  return (
    <div className="card tidy">
      <label htmlFor="ask">✨ Ask Claude to change it</label>
      <textarea id="ask" rows={2} value={ask} onChange={(e) => setAsk(e.target.value)}
        placeholder="e.g. add Principle 10 about her sleep · make it softer · she lives in Alberta, not Ontario · shorter please" />
      <div className="row">
        <button type="button" className="go small" disabled={busy} onClick={run}>{busy ? "Claude is working… up to a minute. Keep this screen open." : "✨ Change it with Claude"}</button>
        {undo !== null && !busy && <button type="button" className="ghost small" onClick={() => { put(undo); setUndo(null); setMsg("Back to what you had. Tap Save below to keep it that way."); }}>Undo</button>}
      </div>
      {msg && <p className={ok ? "card ok" : "note"} role="status">{msg}</p>}
    </div>
  );
}
