"use client";
import { useEffect, useState } from "react";

const b64 = (s: string) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Andrea's own switch: a ding on this phone when a member asks for a session or sends her a note. */
export default function AdminAlerts({ count }: { count: number }) {
  const [state, setState] = useState<"loading" | "on" | "off" | "blocked" | "unsupported">("loading");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setState("unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      if (!sub) return setState("off");
      // Already subscribed (maybe for member dings): make sure Admin alerts know this phone too.
      setState(localStorage.getItem("cq-admin-alerts") === sub.endpoint ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);
  const on = async () => {
    setBusy(true); setMsg("");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("blocked");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const { publicKey } = await (await fetch("/api/admin-push")).json();
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) }));
      const r = await fetch("/api/admin-push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "on", sub }) });
      if (!r.ok) throw new Error();
      localStorage.setItem("cq-admin-alerts", sub.endpoint);
      setState("on");
    } catch { setMsg("That didn’t work. Please try again."); } finally { setBusy(false); }
  };
  const off = async () => {
    setBusy(true);
    try {
      const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
      if (sub) await fetch("/api/admin-push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "off", sub }) });
      localStorage.removeItem("cq-admin-alerts");
      setState("off");
    } finally { setBusy(false); }
  };
  const test = async () => {
    setBusy(true);
    try { const r = await (await fetch("/api/admin-push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "test" }) })).json(); setMsg(r.sent ? "✅ Test sent. Your phone should ding now." : "No phone has alerts on yet."); } finally { setBusy(false); }
  };
  if (state === "loading") return null;
  return (
    <section className="card notify" id="alerts">
      <p className="qlabel">🔔 Ding me on this phone: <strong>{state === "on" ? "On ✅" : "Off"}</strong></p>
      <p className="note">A ding right away when a member asks for a private session, sends you a note, or asks for a custom program. You still get the email too. {count > 0 ? `Alerts are on for ${count} ${count === 1 ? "device" : "devices"}.` : ""}</p>
      {state === "off" && <><button className="go" disabled={busy} onClick={on}>{busy ? "One moment…" : "🔔 Turn on alerts on this phone"}</button><p className="note">Your phone will ask “Allow notifications?” Tap <b>Allow</b>. On iPhone, open the app from its home-screen icon first.</p></>}
      {state === "on" && <div className="pkgbtns"><button className="ghost small" disabled={busy} onClick={test}>Send me a test ding</button><button className="ghost small" disabled={busy} onClick={off}>Turn off on this phone</button></div>}
      {state === "blocked" && <p className="note">Notifications are blocked for this app on this phone. Open your phone’s <b>Settings</b> › <b>Notifications</b>, find the app or your browser, and allow them.</p>}
      {state === "unsupported" && <p className="note">This browser can’t ding. On your phone, open the app from its home-screen icon (iPhone) or in Chrome (Android).</p>}
      {msg && <p className="note" role="status">{msg}</p>}
    </section>
  );
}
