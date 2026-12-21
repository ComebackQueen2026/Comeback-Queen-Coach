"use client";
import { useEffect, useState } from "react";

type Prompt = Event & { prompt: () => Promise<void> };

/** "Add to my phone": Android/Chrome gets the real install button; iPhone gets the Share steps. */
export default function InstallApp() {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInstalled(!!standalone);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as Prompt); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (installed) return null;
  if (prompt) return <button className="btn ghost" onClick={() => prompt.prompt().then(() => setPrompt(null))}>📲 Add the app to my phone</button>;
  return (
    <div>
      <button className="btn ghost" onClick={() => setOpen(!open)} aria-expanded={open}>📲 Add the app to my phone</button>
      {open && (
        <div className="note">
          {ios ? [<div key="i"><p><b>🍎 iPhone or iPad</b></p><ol className="note steps">
            <li>Open this page in <b>Safari</b> (the blue compass app).</li>
            <li>Tap the <b>Share</b> button. It’s a little square with an arrow pointing up, at the bottom of the screen.</li>
            <li>Slide your finger up and tap <b>“Add to Home Screen”</b>.</li>
            <li>Tap <b>“Add”</b> at the top right.</li>
          </ol></div>, <div key="a"><p><b>🤖 Android phone (Samsung, Google Pixel and others)</b></p><ol className="note steps">
            <li>Open this page in <b>Chrome</b> (the round red, yellow and green app).</li>
            <li>Tap the <b>three little dots ⋮</b> at the top right corner.</li>
            <li>Tap <b>“Add to Home screen”</b> (it may say <b>“Install app”</b>).</li>
            <li>Tap <b>“Add”</b> or <b>“Install”</b>.</li>
          </ol></div>] : [<div key="a"><p><b>🤖 Android phone (Samsung, Google Pixel and others)</b></p><ol className="note steps">
            <li>Open this page in <b>Chrome</b> (the round red, yellow and green app).</li>
            <li>Tap the <b>three little dots ⋮</b> at the top right corner.</li>
            <li>Tap <b>“Add to Home screen”</b> (it may say <b>“Install app”</b>).</li>
            <li>Tap <b>“Add”</b> or <b>“Install”</b>.</li>
          </ol></div>, <div key="i"><p><b>🍎 iPhone or iPad</b></p><ol className="note steps">
            <li>Open this page in <b>Safari</b> (the blue compass app).</li>
            <li>Tap the <b>Share</b> button. It’s a little square with an arrow pointing up, at the bottom of the screen.</li>
            <li>Slide your finger up and tap <b>“Add to Home Screen”</b>.</li>
            <li>Tap <b>“Add”</b> at the top right.</li>
          </ol></div>]}
          <p>Now look on your phone’s home screen for the pink crown icon. Tap it any time to see your coach. If it asks you to sign in, type your email and password (or ask for a code).</p>
        </div>
      )}
    </div>
  );
}
