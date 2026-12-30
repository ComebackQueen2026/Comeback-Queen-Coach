"use client";
import { useEffect, useRef, useState } from "react";
import { autosaveProgram } from "./actions";

/** The program box. Saves her draft by itself a few seconds after she stops typing (never sends it). */
export default function DraftBox({ id, initial }: { id: string; initial: string }) {
  const [state, setState] = useState<"idle" | "typing" | "saving" | "saved" | "failed">("idle");
  const [at, setAt] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(initial);
  const save = async (v: string) => {
    if (v === last.current) { setState("saved"); return; }
    setState("saving");
    const ok = await autosaveProgram(id, v).catch(() => false);
    if (ok) { last.current = v; setAt(new Date().toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }).replace(/\.$/, "")); setState("saved"); }
    else setState("failed");
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <>
      <textarea id="draft" name="draft" rows={24} defaultValue={initial}
        onChange={(e) => { const v = e.target.value; setState("typing"); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => save(v), 2500); }}
        onBlur={(e) => { if (timer.current) clearTimeout(timer.current); save(e.target.value); }} />
      <p className={state === "failed" ? "err" : "note"} role="status">
        {state === "typing" ? "✏️ Typing…" : state === "saving" ? "Saving…" : state === "saved" ? `✅ Saved as your draft${at ? ` at ${at}` : ""}. She doesn’t see it until you tap Send.` : state === "failed" ? "⚠️ Not saved. Check your connection, then tap Save draft." : "Your changes save by themselves as you type."}
      </p>
    </>
  );
}
