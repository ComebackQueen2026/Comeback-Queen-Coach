"use client";
import { useEffect, useState } from "react";

const b64 = (s: string) => {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Turns phone notifications on or off (habit reminders and messages from Andrea use the same switch). */
export default function PushToggle({ kind = "habits", hideWhenOn = false }: { kind?: "habits" | "messages"; hideWhenOn?: boolean }) {
  const [state, setState] = useState<"loading" | "unsupported" | "ios-install" | "off" | "on" | "blocked">("loading");
  const [busy, setBusy] = useState(false);
  const [android, setAndroid] = useState(false);
  const [snoozed, setSnoozed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setAndroid(/android/i.test(navigator.userAgent));
    try { setSnoozed(Number(localStorage.getItem("cq-notify-snooze") || 0) > Date.now()); } catch {}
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

  if (state === "loading" || (hideWhenOn && (state === "on" || (state === "unsupported" && snoozed)))) return null;
  const snooze = () => { try { localStorage.setItem("cq-notify-snooze", String(Date.now() + 30 * 86_400_000)); } catch {} setSnoozed(true); };
  const copy = async () => { try { await navigator.clipboard.writeText(location.origin); setCopied(true); } catch {} };
  const msgs = kind === "messages";
  return (
    <div className={`card notify ${state}`}>
      <p className="qlabel">🔔 {msgs ? "Phone notifications" : "Reminders on this phone"}: <strong>{state === "on" ? "On ✅" : "Off"}</strong></p>
      {state === "on" && <><p className="note">{msgs ? "Your phone will ding, with a number on the app icon, when Andrea or your coach sends you something. It only ever says who it’s from, never what it says." : "You’ll get a gentle nudge at the times you set for each habit, only if you haven’t ticked it yet."}</p><button className="ghost small" disabled={busy} onClick={turnOff}>Turn notifications off</button></>}
      {state === "off" && <><p className="note">{msgs ? "Get a ding on your phone, and a number on the app icon, when Andrea sends you a message. No more checking your email!" : "Get a gentle nudge on your phone at the times you choose for each habit. You can turn it off any time."}</p><button className="go" disabled={busy} onClick={turnOn}>{busy ? "One moment…" : "🔔 Turn on notifications"}</button><p className="note">Your phone will ask “Allow notifications?” Tap <b>Allow</b>.</p></>}
      {state === "ios-install" && (
        <ol className="note steps">
          <li>On iPhone, first put the app on your home screen: tap the <b>Share</b> button (the square with the arrow up), then <b>“Add to Home Screen”</b>, then <b>“Add”</b>.</li>
          <li>Close the browser. Open the app from the new <b>pink crown icon</b>.</li>
          <li>Come back to this spot and tap <b>“Turn on notifications”</b>.</li>
        </ol>
      )}
      {state === "blocked" && <p className="note">Notifications are blocked for this app. To allow them: open your phone’s <b>Settings</b>, tap <b>Notifications</b>, find <b>Comeback Queen</b> (or your browser), and turn them on.</p>}
      {state === "unsupported" && (<>
        <p className="note">This browser can’t ding you. {android ? "Chrome can. Here’s how, just once:" : "Here’s how to get dings, just once:"}</p>
        {android ? (
          <ol className="note steps">
            <li>Tap <b>Copy the app link</b> below.</li>
            <li>Open <b>Chrome</b> and paste the link in the top bar. Sign in.</li>
            <li>Tap the <b>⋮</b> (top right), then <b>“Add to Home screen”</b> or <b>“Install app”</b>.</li>
            <li>Open the app from the new <b>pink crown icon</b> and tap <b>“Turn on notifications”</b> here.</li>
          </ol>
        ) : (
          <ol className="note steps">
            <li>On Android: open the app in <b>Chrome</b>, tap <b>⋮</b>, then <b>“Add to Home screen”</b>.</li>
            <li>On iPhone: tap <b>Share</b> (a square with an arrow up), then <b>“Add to Home Screen”</b>.</li>
            <li>Open the app from the <b>pink crown icon</b> and tap <b>“Turn on notifications”</b> here.</li>
          </ol>
        )}
        <div className="pkgbtns">
          <button className="go small" onClick={copy}>{copied ? "✅ Copied" : "Copy the app link"}</button>
          {hideWhenOn && <button className="ghost small" onClick={snooze}>Not now</button>}
        </div>
      </>)}
    </div>
  );
}
