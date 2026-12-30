"use client";
import { useMemo, useState } from "react";

type Opt = { id: string; label: string; count: number };
type Person = { id: string; name: string; email: string; tier: string };

/** "Who gets it?": everyone, a tier, or ONE member found by name. Always says plainly who it goes to. */
export default function Recipient({ audiences, people, preset }: { audiences: Opt[]; people: Person[]; preset?: string }) {
  const presetPerson = people.find((p) => p.id === preset);
  const [to, setTo] = useState(presetPerson ? "one" : "all");
  const [q, setQ] = useState("");
  const [who, setWho] = useState<Person | null>(presetPerson ?? null);
  const hits = useMemo(() => {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!w.length) return [];
    return people.filter((p) => w.every((x) => `${p.name} ${p.email}`.toLowerCase().includes(x))).slice(0, 8);
  }, [q, people]);
  const aud = audiences.find((a) => a.id === to);
  return (
    <div>
      <label>Who gets it?
        <select name="to" value={to} onChange={(e) => setTo(e.target.value)}>
          {audiences.map((a) => <option key={a.id} value={a.id}>{a.label} ({a.count})</option>)}
          <option value="one">Just one member…</option>
        </select>
      </label>
      {to === "one" && (
        <div className="msearch">
          {who ? (
            <p className="onewho">To: <b>{who.name}</b> <span className="note">{who.email} · {who.tier}</span> <button type="button" className="ghost small" onClick={() => setWho(null)}>Change</button></p>
          ) : (<>
            <input type="search" data-novoice value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Type her name or email" aria-label="Find the member" />
            {hits.length > 0 && <ul className="mhits">{hits.map((p) => <li key={p.id}><a href="#message" onClick={(e) => { e.preventDefault(); setWho(p); setQ(""); }}>{p.name} <span className="note">· {p.tier}</span></a></li>)}</ul>}
            {q && !hits.length && <p className="note">No one matches. Try just the first name.</p>}
          </>)}
          <input type="hidden" name="member" value={who?.id ?? ""} />
        </div>
      )}
      <p className="sendto" role="status">{to === "one" ? (who ? <>📨 This goes <b>only to {who.name}</b>. Nobody else sees it.</> : <>Pick the member above.</>) : <>📣 This goes to <b>{aud?.count ?? 0} {aud?.label === "Everyone" ? "members (everyone)" : `${aud?.label} members`}</b>.</>}</p>
      <label className="check"><input type="checkbox" name="sure" /> {to === "one" ? (who ? `Yes, send it to ${who.name}` : "Yes, send it") : `Yes, send it to ${aud?.label === "Everyone" ? "everyone" : `all ${aud?.label} members`}`}</label>
    </div>
  );
}
