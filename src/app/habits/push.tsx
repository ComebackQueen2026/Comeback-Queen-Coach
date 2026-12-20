"use client";
import { useEffect, useState } from "react";

const b64 = (s: string) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Turns habit reminders on or off for this phone. */
export default function PushToggle() {
  const [state, setState] = useState<"loading" | "unsupported" | "ios-install" | "off" | "on" | "blocked">("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setState(ios && !standalone ? "ios-install" : "unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  const turnOn = async () => {
    setBusy(true);
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("blocked");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const { publicKey } = await (await fetch("/api/push")).json();
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) });
      await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "on", sub, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }) });
      setState("on");
    } finally { setBusy(false); }
  };
  const turnOff = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "off", sub }) });
        await sub.unsubscribe();
      }
      setState("off");
    } finally { setBusy(false); }
  };

  if (state === "loading") return null;
  return (
    <div className="card">
      <p className="qlabel">🔔 Reminders on this phone: <strong>{state === "on" ? "On" : "Off"}</strong></p>
      {state === "on" && <><p className="note">You’ll get a gentle nudge at the times you set for each habit, only if you haven’t ticked it yet.</p><button className="ghost small" disabled={busy} onClick={turnOff}>Turn reminders off</button></>}
      {state === "off" && <><p className="note">Get a gentle nudge on your phone at the times you choose for each habit. You can turn it off any time.</p><button className="go" disabled={busy} onClick={turnOn}>Turn on reminders</button></>}
      {state === "ios-install" && <p className="note">On iPhone, reminders work once the app is on your home screen. Go back to your coach, tap “📲 Add the app to my phone”, then open the app from its new icon and come back here.</p>}
      {state === "blocked" && <p className="note">Notifications are blocked for this app. To allow them, open your phone’s Settings, find Notifications, then Comeback Queen, and turn them on.</p>}
      {state === "unsupported" && <p className="note">This browser can’t show reminders. Try the app on your phone (Chrome on Android, or the home-screen app on iPhone). You’ll still see reminders here in the app.</p>}
    </div>
  );
}
