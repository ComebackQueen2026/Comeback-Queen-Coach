"use client";

import { useEffect, useState } from "react";
import { clearLock, getLock, saveLock } from "@/components/AppLock";

/** Turn the PIN lock on or off for this phone or computer. */
export default function LockSettings() {
  const [on, setOn] = useState<boolean | null>(null);
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => setOn(!!getLock()), []);

  async function save() {
    if (pin.length !== 4) return setMsg("Please choose 4 numbers.");
    if (pin !== again) return setMsg("The two PINs don’t match. Please try again.");
    await saveLock(pin); setOn(true); setPin(""); setAgain(""); setMsg("Done! The app will ask for your PIN when you come back after 5 minutes away.");
  }
  if (on === null) return null;
  const box = (id: string, v: string, set: (s: string) => void, label: string) => (
    <div><label htmlFor={id}>{label}</label>
      <input id={id} type="password" inputMode="numeric" maxLength={4} autoComplete="off" data-novoice value={v}
        onChange={(e) => set(e.target.value.replace(/\D/g, "").slice(0, 4))} style={{ letterSpacing: 8 }} /></div>
  );
  return (
    <div>
      {on ? (
        <>
          <p>✅ The PIN lock is <b>on</b> for this device.</p>
          <button type="button" className="ghost small" onClick={() => { clearLock(); setOn(false); setMsg("The PIN lock is off for this device."); }}>Turn the PIN lock off</button>
        </>
      ) : (
        <>
          <div className="grid">{box("pin1", pin, setPin, "Choose a 4-digit PIN")}{box("pin2", again, setAgain, "Type it again")}</div>
          <button type="button" className="go small" onClick={save}>Turn on the PIN lock</button>
        </>
      )}
      {msg && <p className="note" role="status">{msg}</p>}
    </div>
  );
}
