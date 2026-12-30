"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { removeMyPhoto, uploadMyPhoto } from "./photoactions";

/** Crops to a square and shrinks to 480 px in the browser, so it's quick on phones. */
async function square(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions).catch(() => null);
  if (!bmp) return file;
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = c.height = Math.min(480, side);
  c.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, c.width, c.height);
  return await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.88));
}

export default function MyPhoto({ url, initial, upload = uploadMyPhoto, remove = removeMyPhoto, note = "Only you and Andrea can see it.", canRemove = true }: { url: string; initial: string; upload?: (f: FormData) => Promise<string>; remove?: () => Promise<void>; note?: string; canRemove?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function pick(files: FileList | null) {
    if (!files?.[0]) return;
    setBusy(true); setMsg("Adding your photo…");
    const fd = new FormData();
    fd.append("photo", new File([await square(files[0])], "me.jpg", { type: "image/jpeg" }));
    const err = await upload(fd).catch(() => "That didn't save. Please try again.");
    setBusy(false); setMsg(err || "✅ Looking great! Your photo is saved.");
    if (input.current) input.current.value = "";
    router.refresh();
  }
  return (
    <div className="myphoto">
      {url ? <img src={url} alt="My photo" className="avatar big" /> : <span className="avatar big empty">{initial}</span>}
      <div>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files)} />
        <button type="button" className="go small" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Adding…" : url ? "📷 Change my photo" : "📷 Add my photo"}</button>
        {url && canRemove && !busy && <button type="button" className="ghost small" onClick={async () => { await remove(); setMsg("Photo removed."); router.refresh(); }}>Remove</button>}
        {msg && <p className="note" role="status">{msg}</p>}
        <p className="note">{note}</p>
      </div>
    </div>
  );
}
