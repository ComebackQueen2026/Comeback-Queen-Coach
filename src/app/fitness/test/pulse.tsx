"use client";

import { useEffect, useRef, useState } from "react";

/** "How to take your pulse" video. Swap in Andrea's own video link when she films it. */
export const PULSE_VIDEO = { url: "https://www.bhf.org.uk/informationsupport/tests/checking-your-pulse", label: "Watch a short video on finding your pulse (British Heart Foundation)" };

/** Step-by-step pulse help with a built-in timer that works out beats per minute and fills the box. */
export default function PulseHelp({ targets, seconds, after }: { targets: string[]; seconds: 15 | 30; after?: boolean }) {
  const [left, setLeft] = useState<number | null>(null);
  const [count, setCount] = useState("");
  const [done, setDone] = useState("");
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const times = 60 / seconds;

  useEffect(() => () => { if (tick.current) clearInterval(tick.current); }, []);

  function start() {
    setDone(""); setCount(""); setLeft(seconds);
    if (tick.current) clearInterval(tick.current);
    tick.current = setInterval(() => setLeft((s) => {
      if (s === null || s <= 1) {
        if (tick.current) clearInterval(tick.current);
        navigator.vibrate?.(400);
        return 0;
      }
      return s - 1;
    }), 1000);
  }

  function fill() {
    const n = parseInt(count, 10);
    if (!n) return;
    const bpm = n * times;
    const boxes = targets.map((n) => document.getElementsByName(n)[0] as HTMLInputElement | undefined).filter(Boolean) as HTMLInputElement[];
    const box = boxes.find((b) => !b.value) ?? boxes[boxes.length - 1];
    if (box) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(box, String(bpm));
      box.dispatchEvent(new Event("input", { bubbles: true }));
    }
    setDone(`${n} × ${times} = ${bpm} beats per minute. I put it in the box for you.`);
    setLeft(null);
  }

  return (
    <details className="pulse">
      <summary>❤️ How do I take my pulse?</summary>
      <ol>
        {!after && <li>Sit down and rest quietly for 5 minutes first.</li>}
        <li>Turn one hand palm up. Put the first two fingers of your other hand (not your thumb) on the inside of your wrist, just below the base of your thumb.</li>
        <li>Press gently until you feel a beat. Can’t find it? Try the side of your neck, just under your jaw, beside your windpipe.</li>
        <li>{after ? "Start right away, as soon as you stop moving: " : ""}tap the timer below and count every beat until it buzzes.</li>
      </ol>
      <p className="note">Have a watch or phone that shows your heart rate? You can type that number instead.</p>
      <p><a href={PULSE_VIDEO.url} target="_blank" rel="noopener noreferrer">▶ {PULSE_VIDEO.label}</a></p>
      {(left === null) && <button type="button" className="ghost small" onClick={start}>Start {seconds}-second timer</button>}
      {left !== null && left > 0 && <p className="timer" role="timer">Counting… <strong>{left}</strong> seconds left</p>}
      {left === 0 && (
        <div className="srow">
          <label htmlFor={`${targets[0]}_count`}>Time’s up! How many beats did you count?</label>
          <input id={`${targets[0]}_count`} inputMode="numeric" data-novoice value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))} />
          <button type="button" className="go small" onClick={fill}>Work it out for me</button>
          <button type="button" className="ghost small" onClick={start}>Try again</button>
        </div>
      )}
      {done && <p className="note" role="status">{done}</p>}
    </details>
  );
}
