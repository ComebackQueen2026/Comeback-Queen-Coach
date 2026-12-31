// Scrapbook-style vision board: torn-paper photos and words that tilt and overlap, on sharp pink and orange.
// Used for the board on the page and for the phone and computer wallpapers (same layout for the same shuffle).

export type Item = { id: number; kind: "photo" | "words"; text: string };
export type Size = "board" | "phone" | "computer";

export const SIZES: Record<Size, { w: number; h: number; top: number; bottom: number }> = {
  board: { w: 1200, h: 1500, top: 0.11, bottom: 0.03 },
  phone: { w: 1170, h: 2532, top: 0.3, bottom: 0.08 }, // leaves the top clear for the clock, bottom for the dock
  computer: { w: 2560, h: 1440, top: 0.14, bottom: 0.04 },
};

const rng = (seed: number) => { let s = (seed % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}

/** A torn-paper outline around a w x h box centred on 0,0. */
function torn(ctx: CanvasRenderingContext2D, w: number, h: number, r: () => number, step: number, amp: number) {
  const x0 = -w / 2, y0 = -h / 2, j = () => r() * amp;
  ctx.beginPath(); ctx.moveTo(x0 + j(), y0 + j());
  for (let x = step; x < w; x += step) ctx.lineTo(x0 + x, y0 + j());
  for (let y = 0; y < h; y += step) ctx.lineTo(x0 + w - j(), y0 + y);
  for (let x = w; x > 0; x -= step) ctx.lineTo(x0 + x, y0 + h - j());
  for (let y = h; y > 0; y -= step) ctx.lineTo(x0 + j(), y0 + y);
  ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = []; let line = "";
  for (const w of text.split(/\s+/)) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}

const WORD_STYLES: [string, string][] = [["#ffffff", "#e8337a"], ["#2b1520", "#ffffff"], ["#ff7a1a", "#ffffff"], ["#ffd84d", "#b83060"], ["#ffffff", "#ff5a1f"], ["#e8337a", "#ffffff"]];

export async function drawScrapbook(items: Item[], title: string, size: Size, seed: number): Promise<HTMLCanvasElement> {
  const S = SIZES[size];
  const c = document.createElement("canvas"); c.width = S.w; c.height = S.h;
  const ctx = c.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const script = css.getPropertyValue("--script").trim() || "cursive";
  const serif = css.getPropertyValue("--serif").trim() || "Georgia, serif";
  await document.fonts.ready;
  const r = rng(seed);
  const unit = Math.min(S.w, S.h);

  // Sharp pink and orange background with a soft dot pattern.
  const g = ctx.createLinearGradient(0, 0, S.w, S.h);
  g.addColorStop(0, "#e8337a"); g.addColorStop(1, "#f47a20");
  ctx.fillStyle = g; ctx.fillRect(0, 0, S.w, S.h);
  for (const [cx, cy, col] of [[0.15, 0.1, "rgba(255,61,139,.9)"], [0.9, 0.85, "rgba(255,122,26,.9)"]] as [number, number, string][]) {
    const rg = ctx.createRadialGradient(S.w * cx, S.h * cy, 0, S.w * cx, S.h * cy, unit * 0.7);
    rg.addColorStop(0, col); rg.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = rg; ctx.fillRect(0, 0, S.w, S.h);
  }
  ctx.fillStyle = "rgba(255,255,255,.16)";
  const dot = Math.round(unit * 0.022);
  for (let y = dot / 2; y < S.h; y += dot) for (let x = dot / 2; x < S.w; x += dot) { ctx.beginPath(); ctx.arc(x, y, unit * 0.0022, 0, 7); ctx.fill(); }

  // Title
  ctx.save(); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.shadowColor = "rgba(60,10,30,.35)"; ctx.shadowBlur = unit * 0.01;
  ctx.font = `${Math.round(unit * (size === "computer" ? 0.075 : 0.1))}px ${script}`;
  ctx.fillText(title || "My Comeback", S.w / 2, S.h * S.top - unit * 0.035);
  ctx.restore();

  const pad = unit * 0.035;
  const X0 = pad, Y0 = S.h * S.top, W = S.w - pad * 2, H = S.h * (1 - S.top - S.bottom);
  const photos = items.filter((i) => i.kind === "photo").sort(() => r() - 0.5);
  const words = items.filter((i) => i.kind === "words").sort(() => r() - 0.5);
  const shadow = (on: boolean) => { ctx.shadowColor = on ? "rgba(60,10,30,.38)" : "transparent"; ctx.shadowBlur = on ? unit * 0.018 : 0; ctx.shadowOffsetY = on ? unit * 0.008 : 0; };

  const boxes: { x: number; y: number; w: number; h: number }[] = []; // where each photo sits, so words stay off them
  // Photos: a loose grid, each piece a bit bigger than its cell so they overlap like a collage.
  if (photos.length) {
    const aspect = W / H;
    const cols = Math.max(1, Math.min(photos.length, Math.round(Math.sqrt(photos.length * aspect * 0.85))));
    const rows = Math.ceil(photos.length / cols);
    const imgs = await Promise.all(photos.map((p) => loadImg(`/vision/img/${p.id}`)));
    for (let i = 0; i < photos.length; i++) {
      const row = Math.floor(i / cols), inRow = Math.min(cols, photos.length - row * cols), col = i % cols;
      const cw = W / inRow, ch = H / rows;
      const grow = photos.length === 1 ? 0.9 : photos.length <= 3 ? 0.98 : 1.03;
      const bw = Math.min(cw, ch * 1.25) * grow * (0.92 + r() * 0.1), bh = Math.min(ch, cw * 1.4) * grow * (0.92 + r() * 0.1);
      const pw = bw, ph = bh;
      const sx = X0 + cw * (col + 0.5) + (r() - 0.5) * (cw - pw * 0.7) * 0.4, sy = Y0 + ch * (row + 0.5) + (r() - 0.5) * (ch - ph * 0.7) * 0.4;
      const cx = Math.min(Math.max(sx, X0 + pw * 0.48), X0 + W - pw * 0.48), cy = Math.min(Math.max(sy, Y0 + ph * 0.5), Y0 + H - ph * 0.48);
      boxes.push({ x: cx, y: cy, w: pw, h: ph });
      const rot = ((r() - 0.5) * 12 * Math.PI) / 180;
      const border = unit * 0.012;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
      shadow(true); torn(ctx, pw, ph, r, unit * 0.012, unit * 0.009); ctx.fillStyle = "#fffaf3"; ctx.fill(); shadow(false);
      const iw = pw - border * 2, ih = ph - border * 2;
      torn(ctx, iw, ih, r, unit * 0.016, unit * 0.005); ctx.save(); ctx.clip();
      const img = imgs[i];
      if (img) { const s = Math.max(iw / img.width, ih / img.height); const w = img.width * s, h = img.height * s; ctx.drawImage(img, -w / 2, -ih / 2 - (h - ih) * 0.3, w, h); }
      else { ctx.fillStyle = "#f7c3d6"; ctx.fillRect(-iw / 2, -ih / 2, iw, ih); }
      ctx.restore();
      if (r() < 0.55) { // a bit of tape
        ctx.save(); ctx.translate((r() - 0.5) * pw * 0.3, -ph / 2); ctx.rotate(((r() - 0.5) * 18 * Math.PI) / 180);
        ctx.fillStyle = "rgba(255,240,200,.78)"; ctx.fillRect(-unit * 0.06, -unit * 0.018, unit * 0.12, unit * 0.036); ctx.restore();
      }
      ctx.restore();
    }
  }

  // Words: torn paper strips pasted on top, spread over the board.
  if (words.length) {
    const cols = Math.max(1, Math.round(Math.sqrt(words.length * (W / H))));
    const rows = Math.ceil(words.length / cols);
    const fsBase = unit * (size === "phone" ? 1.2 : 0.92) * (photos.length ? 0.05 : 0.075) * Math.max(0.55, 1 - words.length * 0.04);
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    for (let k = 0; k < words.length; k++) {
      const [bg, fg] = WORD_STYLES[Math.floor(r() * WORD_STYLES.length)];
      const italic = r() < 0.45;
      const text = italic ? words[k].text : words[k].text.toUpperCase();
      let fs = fsBase * (words[k].text.length < 8 ? 1.35 : 1);
      ctx.font = `${italic ? "italic " : "900 "}${Math.round(fs)}px ${italic ? serif : "Helvetica, Arial, sans-serif"}`;
      let lines = wrap(ctx, text, W * 0.42);
      while (lines.length > 3 && fs > 14) { fs *= 0.9; ctx.font = ctx.font.replace(/\d+px/, `${Math.round(fs)}px`); lines = wrap(ctx, text, W * 0.42); }
      const tw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + fs * 1.1, th = lines.length * fs * 1.2 + fs * 0.7;
      // Try many spots; keep the one that covers the least of any photo's middle (where faces are) and of other words.
      const ov = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) =>
        Math.max(0, Math.min(ax + aw / 2, bx + bw / 2) - Math.max(ax - aw / 2, bx - bw / 2)) * Math.max(0, Math.min(ay + ah / 2, by + bh / 2) - Math.max(ay - ah / 2, by - bh / 2));
      const score = (x: number, y: number) => {
        let sc = 0;
        for (const p of boxes) { sc += ov(x, y, tw, th, p.x, p.y, p.w * 0.62, p.h * 0.62) * 6 + ov(x, y, tw, th, p.x, p.y, p.w, p.h) * 0.6; }
        for (const q of placed) sc += ov(x, y, tw * 1.1, th * 1.2, q.x, q.y, q.w, q.h) * 10;
        return sc / (tw * th);
      };
      const cands: [number, number][] = [];
      for (const p of boxes) for (const [dx, dy] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, -0.5], [0, 0.5], [-0.5, 0], [0.5, 0]]) cands.push([p.x + dx * p.w, p.y + dy * p.h]);
      for (let t = 0; t < 80; t++) cands.push([X0 + r() * W, Y0 + r() * H]);
      if (!boxes.length) { const row = Math.floor(k / cols), col = k % cols; cands.unshift([X0 + (W / cols) * (col + 0.2 + r() * 0.6), Y0 + (H / rows) * (row + 0.25 + r() * 0.5)]); }
      let best = cands[0], bestS = Infinity;
      for (const [x0, y0] of cands) {
        const x = Math.min(Math.max(x0 + (r() - 0.5) * tw * 0.2, X0 + tw / 2), X0 + W - tw / 2), y = Math.min(Math.max(y0, Y0 + th / 2), Y0 + H - th / 2);
        const sc = score(x, y) + r() * 0.05;
        if (sc < bestS) { bestS = sc; best = [x, y]; }
      }
      const [cx, cy] = best;
      placed.push({ x: cx, y: cy, w: tw, h: th });
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(((r() - 0.5) * 18 * Math.PI) / 180);
      shadow(true); torn(ctx, tw, th, r, unit * 0.01, unit * 0.007); ctx.fillStyle = bg; ctx.fill(); shadow(false);
      ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      lines.forEach((l, j) => ctx.fillText(l, 0, (j - (lines.length - 1) / 2) * fs * 1.2));
      ctx.restore();
    }
  }
  return c;
}
