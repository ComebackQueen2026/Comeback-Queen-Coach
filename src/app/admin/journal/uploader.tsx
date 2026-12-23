"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { journalUploadUrl, journalUploaded } from "./actions";

export default function JournalUploader({ url, anon, has }: { url: string; anon: string; has: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function pick(f: File | undefined) {
    if (!f) return;
    if (f.type !== "application/pdf") { setMsg("Please choose the journal PDF."); return; }
    setBusy(true); setMsg("Uploading… a big file can take a minute or two. Keep this page open.");
    const u = await journalUploadUrl();
    if (!u.token || !u.path) { setBusy(false); setMsg(u.error ?? "Please try again."); return; }
    const sb = createBrowserClient(url, anon);
    const { error } = await sb.storage.from("member-files").uploadToSignedUrl(u.path, u.token, f, { contentType: "application/pdf", upsert: true });
    if (error) { setBusy(false); setMsg("That didn't upload. Please try again."); return; }
    await journalUploaded(f.size);
    setBusy(false); setMsg("✅ Uploaded! Members can download it now.");
    router.refresh();
  }
  return (
    <div>
      <input ref={input} type="file" accept="application/pdf" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <button type="button" className="go small" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Uploading…" : has ? "Replace the journal PDF" : "Upload the journal PDF"}</button>
      {msg && <p className="note" role="status">{msg}</p>}
    </div>
  );
}
