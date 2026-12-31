"use client";

import { useEffect, useState } from "react";

import { drawScrapbook, type Item, type Size } from "./scrapbook";

export default function Wallpaper({ items, name }: { items: Item[]; name: string }) {
  const [title, setTitle] = useState(name ? `${name}'s Comeback` : "My Comeback");
  const [seed, setSeed] = useState(7);
  const [board, setBoard] = useState<string | null>(null);
  const [out, setOut] = useState<{ url: string; size: Size } | null>(null);
  const [busy, setBusy] = useState(false);
  const key = items.map((i) => i.id).join(",");
  useEffect(() => {
    let live = true;
    drawScrapbook(items, title, "board", seed).then((c) => { if (live) setBoard(c.toDataURL("image/jpeg", 0.85)); });
    return () => { live = false; };
  }, [key, title, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  async function make(size: Size) { setBusy(true); setOut({ url: (await drawScrapbook(items, title, size, seed)).toDataURL("image/jpeg", 0.92), size }); setBusy(false); }
  function shuffle() { setSeed((s) => (s * 48271) % 2147483647 || 11); setOut(null); }
  return (
    <div>
      <div className="vboard">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {board ? <img src={board} alt="My vision board" /> : <div className="vboard-wait">Putting your board together…</div>}
      </div>
      <p style={{ textAlign: "center", margin: "10px 0 16px" }}><button type="button" className="ghost" onClick={shuffle}>🔀 Shuffle my board</button></p>
      <label htmlFor="vtitle">Title on my board</label>
      <input id="vtitle" value={title} maxLength={40} data-novoice onChange={(e) => setTitle(e.target.value)} />
      <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 10 }}>
        <button type="button" className="go" disabled={busy || !items.length} onClick={() => make("phone")}>📱 Make my phone wallpaper</button>
        <button type="button" className="go" disabled={busy || !items.length} onClick={() => make("computer")}>💻 Make my computer wallpaper</button>
      </div>
      {busy && <p className="note">Making your wallpaper…</p>}
      {out && (
        <div style={{ marginTop: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={out.url} alt="My vision board wallpaper" style={{ width: "100%", maxWidth: out.size === "phone" ? 300 : 640, borderRadius: 12, display: "block", margin: "0 auto" }} />
          <p style={{ textAlign: "center", marginTop: 10 }}><a className="btn go" href={out.url} download={`my-vision-board-${out.size}.jpg`}>⬇️ Save the picture</a></p>
          {out.size === "phone"
            ? <p className="note"><b>iPhone:</b> press and hold the picture, tap <b>Save to Photos</b>. Then open Photos, tap the picture, tap the share button and choose <b>Use as Wallpaper</b>. <b>Android:</b> tap Save the picture, open it in Photos, tap ⋮ and <b>Set as wallpaper</b>.</p>
            : <p className="note"><b>Mac:</b> tap Save the picture, then right-click it in Downloads and choose <b>Set Desktop Picture</b>. For a screensaver, add it to a Photos album and pick that album in System Settings, Screen Saver. <b>Windows:</b> right-click the saved picture and choose <b>Set as desktop background</b>.</p>}
        </div>
      )}
    </div>
  );
}
