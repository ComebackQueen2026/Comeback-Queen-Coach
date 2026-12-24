"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { clipUploadUrl, clipUploaded } from "./actions";

const MAX = 50 * 1024 * 1024;

/** Re-records the clip at phone-screen size (about 1-2 MB for 10 seconds), so storage and data stay small. null = this browser can't. */
async function shrink(file: File, onTick: (s: string) => void): Promise<{ blob: Blob; ext: string } | null> {
  if (typeof MediaRecorder === "undefined") return null;
  const mime = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
  if (!mime) return null;
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.src = url; v.muted = true; v.playsInline = true;
  v.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none";
  document.body.appendChild(v);
  try {
    await new Promise<void>((ok, bad) => { v.onloadedmetadata = () => ok(); v.onerror = () => bad(new Error("load")); });
    if (!v.videoWidth || !isFinite(v.duration)) return null;
    if (v.duration > 45) throw new Error("long");
    const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement("canvas");
    c.width = Math.round((v.videoWidth * scale) / 2) * 2;
    c.height = Math.round((v.videoHeight * scale) / 2) * 2;
    const ctx = c.getContext("2d");
    if (!ctx || !("captureStream" in c)) return null;
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: mime, videoBitsPerSecond: 1_400_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise<void>((ok) => { rec.onstop = () => ok(); });
    ctx.drawImage(v, 0, 0, c.width, c.height);
    rec.start(250);
    await v.play();
    await new Promise<void>((ok) => {
      const draw = () => {
        ctx.drawImage(v, 0, 0, c.width, c.height);
        onTick(`Making it smaller… ${Math.max(0, Math.ceil(v.duration - v.currentTime))} seconds left`);
        if (v.ended) ok(); else requestAnimationFrame(draw);
      };
      v.onended = () => ok();
      requestAnimationFrame(draw);
    });
    rec.stop();
    await done;
    const blob = new Blob(chunks, { type: mime.split(";")[0] });
    return blob.size > 10_000 ? { blob, ext: mime.includes("webm") ? "webm" : "mp4" } : null;
  } finally {
    v.remove();
    URL.revokeObjectURL(url);
  }
}

export default function ClipUploader({ slug, url, anon, has }: { slug: string; url: string; anon: string; has: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function pick(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("video/")) { setMsg("Please choose a video."); return; }
    setBusy(true); setMsg("Getting your clip ready…");
    let body: Blob = f;
    let ext = f.type.includes("quicktime") ? "mov" : f.type.includes("webm") ? "webm" : "mp4";
    try {
      const small = await shrink(f, setMsg);
      if (small && small.blob.size < f.size) { body = small.blob; ext = small.ext; }
    } catch (e) {
      if (e instanceof Error && e.message === "long") { setBusy(false); setMsg("That clip is long. Please trim it to about 10 seconds (in Photos, tap Edit), then try again."); return; }
    }
    if (body.size > MAX) { setBusy(false); setMsg("That clip is too big. Please trim it to about 10 seconds, then try again."); return; }
    setMsg("Uploading…");
    const u = await clipUploadUrl(slug, ext);
    if (!u.token || !u.path) { setBusy(false); setMsg(u.error ?? "Please try again."); return; }
    const sb = createBrowserClient(url, anon);
    const { error } = await sb.storage.from("exercise-videos").uploadToSignedUrl(u.path, u.token, body, { contentType: body.type || "video/mp4" });
    if (error) { setBusy(false); setMsg("That didn't upload. Please try again."); return; }
    await clipUploaded(slug, u.path);
    setBusy(false); setMsg(`✅ Saved (${(body.size / 1048576).toFixed(1)} MB).`);
    router.refresh();
  }

  return (
    <div>
      <input ref={input} type="file" accept="video/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      <button type="button" className={has ? "ghost small" : "go small"} disabled={busy} onClick={() => input.current?.click()}>
        {busy ? "Working… keep this page open" : has ? "🎬 Replace clip" : "🎬 Add clip"}
      </button>
      {msg && <p className="note" role="status">{msg}</p>}
    </div>
  );
}
