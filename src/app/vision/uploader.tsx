"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { uploadPhoto } from "./actions";

/** Shrinks a photo in the browser (long side 1600 px, JPEG) so uploads are quick on phones. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise<Blob>((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.85));
}

export default function Uploader({ full }: { full: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    let done = 0;
    for (const f of Array.from(files)) {
      setMsg(`Adding photo ${done + 1} of ${files.length}…`);
      const fd = new FormData();
      fd.append("photo", new File([await shrink(f)], "photo.jpg", { type: "image/jpeg" }));
      const err = await uploadPhoto(fd).catch(() => "That photo didn't save. Please try again.");
      if (err) { setMsg(err); setBusy(false); router.refresh(); return; }
      done++;
    }
    setMsg(done === 1 ? "Photo added!" : `${done} photos added!`);
    setBusy(false);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
      <button type="button" className="go" disabled={busy || full} onClick={() => input.current?.click()}>
        {busy ? "Adding…" : "📷 Add photos"}
      </button>
      {msg && <p className="note" role="status">{msg}</p>}
    </div>
  );
}
