// Turns coach-style text (the same light Markdown the chat shows: [links](/path), **bold**, "- " bullets,
// "1. " steps) into email-safe HTML and plain text. Relative app links get the full app address.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const LINK = /\[([^\]\n]+)\]\(((?:https?:\/\/|\/)[^)\s]*)\)/g;
const abs = (u: string, base: string) => (u.startsWith("/") ? base.replace(/\/$/, "") + u : u);
const P = 'style="font-size:16px;line-height:1.55;margin:0 0 14px"';
const BTN = "background:#b83060;color:#fff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;display:inline-block";

function inline(raw: string, base: string): string {
  const parts: string[] = [];
  let last = 0;
  for (const m of raw.matchAll(LINK)) {
    parts.push(fmt(raw.slice(last, m.index)));
    parts.push(`<a href="${esc(abs(m[2], base))}" style="color:#b83060;font-weight:bold">${fmt(m[1])}</a>`);
    last = m.index! + m[0].length;
  }
  parts.push(fmt(raw.slice(last)));
  return parts.join("");
}
const fmt = (s: string) => esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");

export function mdToEmailHtml(text: string, base: string): string {
  const out: string[] = [];
  let list: { tag: "ul" | "ol"; items: string[] } | null = null;
  const flush = () => { if (list) { out.push(`<${list.tag} style="font-size:16px;line-height:1.55;margin:0 0 14px;padding-left:22px">${list.items.map((i) => `<li style="margin:0 0 6px">${i}</li>`).join("")}</${list.tag}>`); list = null; } };
  for (const rawLine of text.replace(/\r/g, "").split("\n")) {
    const line = rawLine.trim();
    if (!line) { flush(); continue; }
    const b = line.match(/^(?:[-*•])\s+(.*)$/), o = line.match(/^\d+[.)]\s+(.*)$/);
    if (b || o) {
      const tag = b ? "ul" : "ol";
      if (!list || list.tag !== tag) { flush(); list = { tag, items: [] }; }
      list.items.push(inline((b ?? o)![1], base));
      continue;
    }
    flush();
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) { out.push(`<p style="font-size:17px;font-weight:bold;color:#b83060;margin:18px 0 8px">${inline(h[1], base)}</p>`); continue; }
    const only = line.match(/^\[([^\]\n]+)\]\(((?:https?:\/\/|\/)[^)\s]*)\)[.!]?$/);
    if (only) { out.push(`<p style="text-align:center;margin:18px 0"><a href="${esc(abs(only[2], base))}" style="${BTN}">${fmt(only[1])}</a></p>`); continue; }
    out.push(`<p ${P}>${inline(line, base)}</p>`);
  }
  flush();
  return out.join("\n");
}

export function mdToText(text: string, base: string): string {
  return text.replace(LINK, (_, t, u) => `${t}: ${abs(u, base)}`).replace(/\*\*([^*]+)\*\*/g, "$1").replace(/^#{1,4}\s+/gm, "");
}
