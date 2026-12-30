"use client";
import { useState } from "react";

/** A password box with a big "👁 Show" button, so she can see what she typed (no stars). */
export default function ShowPassword({ id, name, autoComplete, minLength, required }: { id: string; name: string; autoComplete: string; minLength?: number; required?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <span className="pwbox">
      <input id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} required={required}
        autoCapitalize="none" autoCorrect="off" spellCheck={false} data-novoice />
      <button type="button" className="ghost small" aria-pressed={show} aria-controls={id} onClick={() => setShow((v) => !v)}>{show ? "🙈 Hide" : "👁 Show"}</button>
    </span>
  );
}
