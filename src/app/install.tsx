"use client";
import { useEffect, useState } from "react";

type Prompt = Event & { prompt: () => Promise<void> };
type Kind = "ios-safari" | "ios-chrome" | "ios-other" | "android-chrome" | "android-samsung" | "android-other" | "computer";

/** Which phone and browser she has open right now, so she only sees the steps for that one (never "switch browser"). */
function detect(): Kind {
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS/.test(ua) ? "ios-chrome" : /FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA\//.test(ua) ? "ios-other" : "ios-safari";
  if (/android/i.test(ua)) return /SamsungBrowser/.test(ua) ? "android-samsung" : /Chrome\//.test(ua) && !/EdgA|OPR|Firefox|DuckDuckGo|wv\)/.test(ua) ? "android-chrome" : "android-other";
  return "computer";
}

const SHARE = <span className="key" aria-label="Share button">⬆︎ Share</span>;
const STEPS: Record<Kind, { title: string; steps: React.ReactNode[] }> = {
  "ios-safari": { title: "On this iPhone", steps: [
    <>Tap {SHARE} (a square with an arrow up) at the bottom of the screen. Don’t see it? Tap <b>⋯</b> first.</>,
    <>Slide up and tap <b>“Add to Home Screen”</b> ⊞.</>,
    <>Tap <b>“Add”</b> at the top right.</>,
  ] },
  "ios-chrome": { title: "On this iPhone (in Chrome)", steps: [
    <>Tap {SHARE} (a square with an arrow up) at the <b>top right</b>, next to the web address.</>,
    <>Slide up and tap <b>“Add to Home Screen”</b> ⊞.</>,
    <>Tap <b>“Add”</b> at the top right.</>,
  ] },
  "ios-other": { title: "On this iPhone", steps: [
    <>Tap {SHARE} (a square with an arrow up). If you don’t see it, tap the menu (<b>⋯</b> or <b>☰</b>) first.</>,
    <>Tap <b>“Add to Home Screen”</b> ⊞.</>,
    <>Tap <b>“Add”</b>.</>,
  ] },
  "android-chrome": { title: "On this phone", steps: [
    <>Tap the <b>three little dots ⋮</b> at the top right.</>,
    <>Tap <b>“Add to Home screen”</b> or <b>“Install app”</b>.</>,
    <>Tap <b>“Add”</b> or <b>“Install”</b>.</>,
  ] },
  "android-samsung": { title: "On this phone", steps: [
    <>Tap the <b>three lines ☰</b> at the bottom right.</>,
    <>Tap <b>“Add page to”</b>, then <b>“Home screen”</b>.</>,
    <>Tap <b>“Add”</b>.</>,
  ] },
  "android-other": { title: "On this phone", steps: [
    <>Tap the menu: <b>three dots ⋮</b> or <b>three lines ☰</b>.</>,
    <>Tap <b>“Add to Home screen”</b> or <b>“Install”</b>.</>,
    <>Tap <b>“Add”</b>.</>,
  ] },
  computer: { title: "On a computer", steps: [
    <>You don’t need to install anything here: just bookmark this page.</>,
    <>To put the app on your phone, open <b>coach.comebackqueen.ca</b> on your phone and tap this button there.</>,
  ] },
};

/** "Add to my phone": the real install button where the browser offers one, otherwise only the steps for her phone and browser. */
export default function InstallApp() {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [kind, setKind] = useState<Kind>("computer");
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInstalled(!!standalone);
    setKind(detect());
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as Prompt); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (installed) return null;
  if (prompt) return <button className="btn ghost" onClick={() => prompt.prompt().then(() => setPrompt(null))}>📲 Add the app to my phone</button>;
  const show = (k: Kind) => (
    <div key={k}><p><b>{STEPS[k].title}</b></p><ol className="note steps">{STEPS[k].steps.map((s, i) => <li key={i}>{s}</li>)}</ol></div>
  );
  return (
    <div>
      <button className="btn ghost" onClick={() => setOpen(!open)} aria-expanded={open}>📲 Add the app to my phone</button>
      {open && (
        <div className="note">
          {show(kind)}
          {kind !== "computer" && <p>Then look on your home screen for the <b>pink crown</b> 👑 and tap it any time. If it asks, sign in with your email.</p>}
          {!all
            ? <p><button className="ghost small" onClick={() => setAll(true)}>Different phone? Show other steps</button></p>
            : (["ios-safari", "ios-chrome", "android-chrome", "android-samsung"] as Kind[]).filter((k) => k !== kind).map((k) => <div key={k}>{show(k)}</div>)}
        </div>
      )}
    </div>
  );
}
