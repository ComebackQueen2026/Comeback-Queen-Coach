"use client";
import { useEffect, useState } from "react";

/** A little lift right after she posts: fireworks for a win, floating hugs for a hard day.
 *  Phones set to "reduce motion" get a still message instead. Never shown for a held post. */
export default function Celebrate({ kind }: { kind: "win" | "hug" }) {
  const [still, setStill] = useState(false);
  const [on, setOn] = useState(true);
  useEffect(() => {
    setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const t = setTimeout(() => setOn(false), 4200);
    history.replaceState(null, "", location.pathname); // no replay on refresh
    return () => clearTimeout(t);
  }, []);
  const msg = kind === "win" ? "🎉 Yes, Queen! Your win is posted." : "🤗 Sending you hugs. The Queens are here for you.";
  if (still) return <p className="card ok" role="status">{msg}</p>;
  if (!on) return <p className="note" role="status">{msg}</p>;
  const n = kind === "win" ? 14 : 16;
  return (
    <>
      <p className="card ok" role="status">{msg}</p>
      <div className={`fx fx-${kind}`} aria-hidden>
        {Array.from({ length: n }, (_, i) => {
          const left = 6 + ((i * 53) % 88), delay = (i % 7) * 0.22, size = 26 + ((i * 7) % 18);
          const e = kind === "win" ? ["🎆", "🎇", "✨", "🎉", "👑"][i % 5] : ["🤗", "💗", "🫂", "💕"][i % 4];
          return <span key={i} style={{ left: `${left}%`, animationDelay: `${delay}s`, fontSize: size }}>{e}</span>;
        })}
      </div>
    </>
  );
}
