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

  // Always open at the newest message. Phones finish laying out (fonts, banners) after the first paint,
  // so scroll again a moment later, and stay pinned to the bottom while she hasn't scrolled up herself.
  const pinned = useRef(true);
  const toBottom = () => { const el = log.current; if (el) el.scrollTop = el.scrollHeight; };
  useEffect(() => { if (pinned.current) toBottom(); }, [msgs]);
  useEffect(() => {
    const el = log.current;
    if (!el) return;
    const timers = [50, 300, 1000].map((ms) => setTimeout(() => { if (pinned.current) toBottom(); }, ms));
    const onScroll = () => { pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; };
    el.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(() => { if (pinned.current) toBottom(); });
    ro.observe(el);
    Array.from(el.children).forEach((c) => ro.observe(c));
    return () => { timers.forEach(clearTimeout); el.removeEventListener("scroll", onScroll); ro.disconnect(); };
  }, []);

  // A phone can keep an old copy of this page open for days (switching tabs or apps doesn't reload it).
  // When she comes back after a while, load the page again so she sees the newest messages.
  const busyRef = useRef(false);
  const textRef = useRef("");
  useEffect(() => { busyRef.current = busy; textRef.current = text; }, [busy, text]);
  useEffect(() => {
    let hiddenAt = 0;
    const loadedAt = Date.now();
    const freshen = () => { if (!busyRef.current && !textRef.current.trim()) window.location.reload(); };
    const onVis = () => {
      if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
      if ((hiddenAt && Date.now() - hiddenAt > 5 * 60_000) || Date.now() - loadedAt > 60 * 60_000) freshen();
    };
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) freshen(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pageshow", onShow);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pageshow", onShow); };
  }, []);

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
    pinned.current = true;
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
