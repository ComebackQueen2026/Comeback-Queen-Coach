"use client";

import { useEffect, useState } from "react";
import { signOut } from "@/app/actions";

// A simple privacy lock for this device: a 4-digit PIN asked when the app is opened
// after 5 minutes away. The PIN never leaves the device (only a hash is kept here).
const KEY = "cq_lock";
const SEEN = "cq_lock_seen";
const AWAY_MS = 5 * 60 * 1000;

export async function hashPin(pin: string, salt: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${pin}`));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
type Lock = { salt: string; hash: string };
export function getLock(): Lock | null {
  try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
}
export async function saveLock(pin: string) {
  const salt = crypto.randomUUID();
  localStorage.setItem(KEY, JSON.stringify({ salt, hash: await hashPin(pin, salt) }));
  localStorage.setItem(SEEN, String(Date.now()));
}
export function clearLock() { localStorage.removeItem(KEY); localStorage.removeItem(SEEN); }

export default function AppLock({ signedIn }: { signedIn: boolean }) {
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!signedIn) return;
    const check = () => {
      const lock = getLock();
      if (!lock) return setLocked(false);
      const seen = Number(localStorage.getItem(SEEN) || 0);
      if (Date.now() - seen > AWAY_MS) setLocked(true);
    };
    const mark = () => { if (!document.hidden && getLock()) localStorage.setItem(SEEN, String(Date.now())); };
    check();
    const onVis = () => { if (!document.hidden) check(); else mark(); };
    document.addEventListener("visibilitychange", onVis);
    const t = setInterval(mark, 30_000);
    return () => { document.removeEventListener("visibilitychange", onVis); clearInterval(t); };
  }, [signedIn]);

  async function tryPin(value: string) {
    setPin(value);
    if (value.length < 4) return setErr("");
    const lock = getLock();
    if (lock && (await hashPin(value, lock.salt)) === lock.hash) {
      localStorage.setItem(SEEN, String(Date.now()));
      setLocked(false); setPin(""); setErr("");
    } else { setErr("That PIN didn’t match. Try again."); setPin(""); }
  }

  if (!locked) return null;
  return (
    <div className="applock" role="dialog" aria-modal="true" aria-label="Unlock the app">
      <div className="card">
        <p className="brand">Comeback<b>QUEEN</b></p>
        <h2>Welcome back 💛</h2>
        <label htmlFor="unlock">Type your 4-digit PIN</label>
        <input id="unlock" type="password" inputMode="numeric" autoComplete="off" maxLength={4} data-novoice autoFocus
          value={pin} onChange={(e) => tryPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          style={{ fontSize: 28, letterSpacing: 10, textAlign: "center" }} />
        {err && <p className="err" role="alert">{err}</p>}
        <form action={signOut}>
          <p className="note">Forgot your PIN? <button className="linkish" onClick={() => clearLock()}>Sign out</button> and sign in again with your email or password. Then you can set a new PIN.</p>
        </form>
      </div>
    </div>
  );
}
