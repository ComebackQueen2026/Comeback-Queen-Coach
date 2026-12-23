"use client";

import { useEffect, useRef, useState } from "react";
import { VoiceTip } from "@/components/Voice";

/** Same text as ANDREA_NOTE in lib/welcome (a server file). */
const ANDREA = "💌 A note from Andrea:";

type Msg = { role: "user" | "assistant"; content: string };

export default function Chat({ name, initial }: { name: string; initial: Msg[] }) {
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const opened = useRef(false);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [msgs]);

  async function ask(body: { message?: string; start?: boolean }) {
    setBusy(true);
    setMsgs((m) => [...m, ...(body.message ? [{ role: "user" as const, content: body.message }] : []), { role: "assistant", content: "" }]);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (res.status === 401) { window.location.reload(); return; }
      if (!res.ok || !res.body) throw new Error(await res.text());
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: acc }]);
      }
    } catch {
      setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: "Sorry, I couldn't connect just now. Please check your internet and try again." }]);
    } finally {
      setBusy(false);
    }
  }

  // A fresh visit (nothing said for a while) opens with the coach saying hello.
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    if (initial.length === 0) setTimeout(() => ask({ start: true }), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function send() {
    const t = text.trim();
    if (!t || busy) return;
    setText("");
    ask({ message: t });
  }

  return (
    <section className="chat" id="chat" aria-label="Chat with your coach">
      <div className="log" ref={log} aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={`msg ${m.role === "user" ? "me" : m.content.startsWith(ANDREA) ? "coach andrea" : "coach"}`}>
            <div className="who">{m.role === "user" ? name || "You" : m.content.startsWith(ANDREA) ? "💌 A note from Andrea" : "Your Comeback Coach"}</div>
            <div className="tx">{m.content ? (m.role === "assistant" ? withLinks(m.content.startsWith(ANDREA) ? m.content.slice(ANDREA.length).trim() : m.content) : m.content) : "…"}</div>
          </div>
        ))}
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea
          id="msg" aria-label="Your message" placeholder="Tell your coach how it's going…" value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
        />
        <button className="go" disabled={busy || !text.trim()}>Send</button>
      </form>
      <VoiceTip />
    </section>
  );
}

/** Turns the coach's [Page name](/path) links into big tap-able buttons. Only pages inside this app. */
function withLinks(text: string) {
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]{1,60})\]\((\/[a-z0-9/?=&#_-]*)\)/gi;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > last) parts.push(text.slice(last, m.index));
    parts.push(<a key={m.index} className="golink" href={m[2]}>{m[1]} →</a>);
    last = m.index! + m[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}
