"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentMember, todayToronto } from "@/lib/members";
import { journalStart, saveEntry, type Entry } from "@/lib/dailyjournal";

const s = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? "").trim().slice(0, max);
const num = (f: FormData, k: string, lo: number, hi: number) => { const n = Number(f.get(k)); return Number.isFinite(n) && n >= lo && n <= hi && String(f.get(k)) !== "" ? n : undefined; };

export async function saveJournalDay(form: FormData) {
  revalidatePath("/", "layout");
  const m = await currentMember();
  if (!m) redirect("/");
  const today = todayToronto();
  const { todayN } = await journalStart(m.id, today);
  const day = Math.min(Math.max(1, Number(form.get("day")) || todayN), todayN);
  const moved = s(form, "moved", 4);
  const e: Entry = {
    day, date: s(form, "date", 10) || today,
    hard: form.get("hard") === "1",
    today: s(form, "today", 600),
    grateful: [s(form, "g1", 300), s(form, "g2", 300), s(form, "g3", 300)],
    prompt: s(form, "prompt", 6000),
    action: s(form, "action_own", 200) || s(form, "action", 200),
    actionDone: form.get("actionDone") === "on",
    moved: (["A", "B", "C", "rest"].includes(moved) ? moved : "") as Entry["moved"],
    water: num(form, "water", 0, 20), sleep: num(form, "sleep", 0, 16),
    energy: num(form, "energy", 1, 5), mood: num(form, "mood", 1, 10),
    win: s(form, "win", 600),
    top3: [s(form, "t1", 200), s(form, "t2", 200), s(form, "t3", 200)],
    free: s(form, "free", 8000),
    shared: form.get("shared") === "on",
  };
  const ok = await saveEntry(m.id, e);
  redirect(`/my-journal?d=${day}&saved=${ok ? (e.shared ? "shared" : "private") : "error"}`);
}
