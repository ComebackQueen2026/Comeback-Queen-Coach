// Pulls the training sessions out of a custom program so she can put them on her week (Plan my week).
const DAYMAP: [RegExp, string][] = [[/\bmon/i, "Mon"], [/\btue/i, "Tue"], [/\bwed/i, "Wed"], [/\bthu/i, "Thu"], [/\bfri/i, "Fri"], [/\bsat/i, "Sat"], [/\bsun/i, "Sun"]];
const dayOf = (s: string) => DAYMAP.find(([r]) => r.test(s))?.[1] ?? "";

export type ProgramSession = { label: string; day: string };

/** Sessions from "Your weekly rhythm" if it names days, otherwise from Week 1. Max 7. */
export function programSessions(text: string): ProgramSession[] {
  const sections: { title: string; items: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const l = raw.trim();
    if (l.startsWith("#")) sections.push({ title: l.replace(/^#+\s*/, ""), items: [] });
    else if (/^[-*] /.test(l) && sections.length) sections[sections.length - 1].items.push(l.slice(2).trim());
  }
  const pick = (items: string[]) => items
    .map((x) => { const m = x.match(/^([^:]{2,40}):\s*(.*)$/); return m ? { head: m[1], rest: m[2] } : { head: x, rest: "" }; })
    .filter((x) => !/^(consistency )?habit|^personal|^rest\b|^recovery/i.test(x.head));
  const rhythm = sections.find((s) => /rhythm|schedule/i.test(s.title));
  const rows = rhythm ? pick(rhythm.items).filter((x) => dayOf(x.head)) : [];
  if (rows.length) return rows.slice(0, 7).map((x) => ({ day: dayOf(x.head), label: `💪 ${x.rest || x.head}`.slice(0, 80) }));
  const w1 = sections.find((s) => /^week\s*1\b/i.test(s.title));
  return pick(w1?.items ?? []).slice(0, 7).map((x) => ({ day: dayOf(x.head), label: `💪 My program: ${x.head.replace(/\s*\([^)]*\)\s*/g, "").trim()}`.slice(0, 80) }));
}

/** Quick taps for "What do you think of your program?" */
export const FEEL = ["💗 I love it", "😅 It’s too much", "🙂 It’s too easy", "🤔 I can’t do a move", "📅 The days don’t work for me"];
