"use client";

import { useActionState, useState } from "react";
import { makeKey } from "./actions";

export default function BriefingKey({ exists }: { exists: boolean }) {
  const [state, action, busy] = useActionState(makeKey, {} as { key?: string; error?: string });
  const [copied, setCopied] = useState(false);
  if (state.key) {
    return (
      <div>
        <p className="ok" role="status">✅ Your key is ready. It shows only this once.</p>
        <input readOnly value={state.key} aria-label="Briefing key" data-novoice onFocus={(e) => e.target.select()} />
        <button type="button" className="go" onClick={async () => { await navigator.clipboard.writeText(state.key!); setCopied(true); }}>{copied ? "✅ Copied" : "Copy my key"}</button>
        <p className="note">Paste it only where Claude’s settings ask for it. Please don’t paste it into a chat or an email.</p>
      </div>
    );
  }
  return (
    <form action={action} onSubmit={(e) => { if (exists && !window.confirm("Make a new key? The old one stops working.")) e.preventDefault(); }}>
      {state.error && <p className="err" role="alert">{state.error}</p>}
      <button className="go" disabled={busy}>{busy ? "Making it…" : exists ? "Make a new key" : "Make my key"}</button>
    </form>
  );
}
