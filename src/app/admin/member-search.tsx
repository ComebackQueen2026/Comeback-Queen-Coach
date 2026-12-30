"use client";
import { useEffect, useState } from "react";

/** Type part of a name or email: the member list shows only the women who match, as she types. */
export default function MemberSearch({ flat = false }: { flat?: boolean }) {
  const [q, setQ] = useState("");
  const [shown, setShown] = useState<number | null>(null);
  const [hits, setHits] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    const words = q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(Boolean);
    const cards = Array.from(document.querySelectorAll<HTMLElement>("[data-search]"));
    let n = 0;
    const list: { id: string; name: string }[] = [];
    for (const c of cards) {
      const hay = (c.dataset.search || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const hit = words.every((w) => hay.includes(w));
      c.style.display = hit ? "" : "none";
      if (hit) { n++; if (list.length < 8) list.push({ id: c.id, name: c.dataset.label || "" }); }
    }
    setShown(words.length ? n : null);
    setHits(words.length ? list : []);
  }, [q]);
  return (
    <div className={flat ? "msearch flat" : "msearch"}>
      <input type="search" data-novoice value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Find a client: type a name or email" aria-label="Find a client" />
      {hits.length > 0 && <ul className="mhits">{hits.map((h) => <li key={h.id}><a href={`#${h.id}`}>{h.name}</a></li>)}</ul>}
      {shown !== null && <p className="note" role="status">{shown === 0 ? "No one matches. Check the spelling, or try just the first name." : `${shown} ${shown === 1 ? "match" : "matches"}`}{" "}<button className="ghost small" onClick={() => setQ("")}>Clear</button></p>}
    </div>
  );
}
