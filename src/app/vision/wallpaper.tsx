"use client";

import { useState } from "react";

type Item = { id: number; kind: "photo" | "words"; text: string };
type Size = "phone" | "computer";

const SIZES: Record<Size, { w: number; h: number; cols: number; top: number }> = {
  phone: { w: 1170, h: 2532, cols: 2, top: 0.3 }, // leaves the top clear for the clock
  computer: { w: 2560, h: 1440, cols: 4, top: 0.16 },
};

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = []; let line = "";
  for (const w of text.split(/\s+/)) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}

export async function draw(items: Item[], title: string, size: Size): Promise<string> {
  const S = SIZES[size];
  const c = document.createElement("canvas"); c.width = S.w; c.height = S.h;
  const ctx = c.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const script = css.getPropertyValue("--script").trim() || "cursive";
  const serif = css.getPropertyValue("--serif").trim() || "Georgia, serif";
  await document.fonts.ready;

  const g = ctx.createLinearGradient(0, 0, S.w, S.h);
  g.addColorStop(0, "#fbeef3"); g.addColorStop(0.6, "#f7d9e5"); g.addColorStop(1, "#fde3d3");
  ctx.fillStyle = g; ctx.fillRect(0, 0, S.w, S.h);

  const pad = Math.round(S.w * (size === "phone" ? 0.06 : 0.035));
  const titleY = S.h * S.top - pad * 0.6;
  ctx.fillStyle = "#b83060"; ctx.textAlign = "center";
  ctx.font = `${Math.round(S.w * (size === "phone" ? 0.11 : 0.05))}px ${script}`;
  ctx.fillText(title || "My Comeback", S.w / 2, titleY);
  ctx.font = `600 ${Math.round(S.w * (size === "phone" ? 0.026 : 0.011))}px ${serif}`;
  ctx.fillStyle = "#f28c38";
  ctx.fillText("RECOVER · REVIVE · RISE", S.w / 2, titleY + pad * 0.9);

  const n = Math.max(items.length, 1);
  const rows = Math.ceil(n / S.cols);
  const areaTop = S.h * S.top + pad * 0.8;
  const areaH = S.h - areaTop - pad * (size === "phone" ? 2.2 : 1);
  const gap = Math.round(pad * 0.45);
  const cw = (S.w - pad * 2 - gap * (S.cols - 1)) / S.cols;
  const ch = Math.min((areaH - gap * (rows - 1)) / rows, cw * 1.4);
  const startY = areaTop + (areaH - (ch * rows + gap * (rows - 1))) / 2;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const r = Math.floor(i / S.cols), col = i % S.cols;
    const inRow = Math.min(S.cols, items.length - r * S.cols);
    const rowOffset = ((S.cols - inRow) * (cw + gap)) / 2; // centre a short last row
    const x = pad + rowOffset + col * (cw + gap), y = startY + r * (ch + gap);
    ctx.save();
    ctx.shadowColor = "rgba(120,30,70,.18)"; ctx.shadowBlur = pad * 0.4; ctx.shadowOffsetY = pad * 0.1;
    rounded(ctx, x, y, cw, ch, pad * 0.35);
    ctx.fillStyle = "#fff"; ctx.fill();
    ctx.restore();
    ctx.save();
    rounded(ctx, x, y, cw, ch, pad * 0.35); ctx.clip();
    if (it.kind === "photo") {
      const img = await loadImg(`/vision/img/${it.id}`);
      if (img) {
        const s = Math.max(cw / img.width, ch / img.height);
        const w = img.width * s, h = img.height * s;
        ctx.drawImage(img, x + (cw - w) / 2, y + (ch - h) / 2, w, h);
      }
    } else {
      const bg = ctx.createLinearGradient(x, y, x + cw, y + ch);
      bg.addColorStop(0, i % 2 ? "#d9598a" : "#b83060"); bg.addColorStop(1, i % 2 ? "#f28c38" : "#d9598a");
      ctx.fillStyle = bg; ctx.fillRect(x, y, cw, ch);
      ctx.fillStyle = "#fff"; ctx.textAlign = "center";
      let fs = Math.round(cw * 0.16);
      let lines: string[] = [];
      for (; fs > 12; fs -= 2) { ctx.font = `${fs}px ${serif}`; lines = wrap(ctx, it.text, cw * 0.84); if (lines.length * fs * 1.25 < ch * 0.8) break; }
      const top = y + ch / 2 - ((lines.length - 1) * fs * 1.25) / 2 + fs * 0.35;
      lines.forEach((l, k) => ctx.fillText(l, x + cw / 2, top + k * fs * 1.25));
    }
    ctx.restore();
  }
  return c.toDataURL("image/jpeg", 0.92);
}

export default function Wallpaper({ items, name }: { items: Item[]; name: string }) {
  const [title, setTitle] = useState(name ? `${name}'s Comeback` : "My Comeback");
  const [out, setOut] = useState<{ url: string; size: Size } | null>(null);
  const [busy, setBusy] = useState(false);
  async function make(size: Size) { setBusy(true); setOut({ url: await draw(items, title, size), size }); setBusy(false); }
  return (
    <div>
      <label htmlFor="vtitle">Title on my wallpaper</label>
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
