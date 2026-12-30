"use client";
import { useEffect } from "react";

/** Keeps what she typed on this phone until the save is confirmed. If a save fails, her words come back into the boxes. */
export default function JournalKeep({ day, status }: { day: number; status?: string }) {
  useEffect(() => {
    const key = `cq-journal-day-${day}`;
    const form = document.getElementById("jform") as HTMLFormElement | null;
    if (!form) return;
    if (status === "private" || status === "shared") localStorage.removeItem(key);
    if (status === "error") {
      try {
        const saved = JSON.parse(localStorage.getItem(key) || "null") as [string, string][] | null;
        if (saved) {
          const seen: Record<string, number> = {};
          for (const [name, val] of saved) {
            const els = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(`[name="${CSS.escape(name)}"]`));
            const i = seen[name] ?? 0; seen[name] = i + 1;
            const radio = els.find((e) => (e as HTMLInputElement).type === "radio" || (e as HTMLInputElement).type === "checkbox");
            if (radio) { els.forEach((e) => { const r = e as HTMLInputElement; if (r.value === val || (r.type === "checkbox" && val === "on" && r.value === "on")) r.checked = true; }); }
            else if (els[i] && (els[i] as HTMLInputElement).type !== "hidden") els[i].value = val;
          }
        }
      } catch { /* nothing to bring back */ }
    }
    const onSubmit = () => {
      try { localStorage.setItem(key, JSON.stringify(Array.from(new FormData(form).entries()).filter(([, v]) => typeof v === "string") as [string, string][])); } catch { /* storage full */ }
    };
    form.addEventListener("submit", onSubmit);
    return () => form.removeEventListener("submit", onSubmit);
  }, [day, status]);
  return null;
}
