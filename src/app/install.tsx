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
        <ol className="note steps">
          {ios ? (
            <>
              <li>Open this page in Safari.</li>
              <li>Tap the Share button (the square with an arrow pointing up).</li>
              <li>Scroll down and tap “Add to Home Screen”, then “Add”.</li>
            </>
          ) : (
            <>
              <li>Open this page in Chrome on your phone.</li>
              <li>Tap the three dots at the top right.</li>
              <li>Tap “Add to Home screen” or “Install app”.</li>
            </>
          )}
          <li>Your Comeback Queen icon is now on your phone. Tap it any time to see your coach.</li>
        </ol>
      )}
    </div>
  );
}
