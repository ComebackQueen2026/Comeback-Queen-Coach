"use client";

import { useEffect } from "react";

/**
 * Every form that saves something (a server action form) shows it clearly:
 * the tapped button says "Saving…" right away, then she sees "✅ Saved" (or the page's own message is
 * brought into view), or "That didn't save" if the page comes back with an error. Add data-nosave to a form to skip it.
 */
export default function SaveSignal() {
  useEffect(() => {
    const isAction = (f: HTMLFormElement) =>
      !f.hasAttribute("data-nosave") && (!!f.querySelector('input[name^="$ACTION"]') || (f.getAttribute("action") ?? "").startsWith("javascript:"));

    function toast(text: string, bad = false) {
      document.querySelectorAll(".savetoast").forEach((t) => t.remove());
      const t = document.createElement("div");
      t.className = `savetoast${bad ? " bad" : ""}`; t.setAttribute("role", bad ? "alert" : "status"); t.textContent = text;
      document.body.appendChild(t);
      setTimeout(() => t.classList.add("out"), bad ? 6000 : 2600);
      setTimeout(() => t.remove(), bad ? 6600 : 3200);
    }

    function onSubmit(e: SubmitEvent) {
      const form = e.target as HTMLFormElement;
      if (!(form instanceof HTMLFormElement) || !isAction(form)) return;
      const btn = (e.submitter as HTMLElement | null) ?? form.querySelector<HTMLElement>("button:not([type=button])");
      const label = (btn?.textContent ?? "").trim();
      const word = /send/i.test(label) ? "Sent" : /post|share/i.test(label) ? "Posted" : /remove|delete|take .* off/i.test(label) ? "Removed" : "Saved";
      btn?.classList.add("is-saving"); btn?.setAttribute("aria-busy", "true");
      form.setAttribute("aria-busy", "true");
      const href = location.href;
      const errBefore = new Set(document.querySelectorAll("main [role=alert], main .err"));
      const started = Date.now();
      let finished = false;
      const main = document.querySelector("main") ?? document.body;
      const finish = () => {
        if (finished) return; finished = true;
        obs.disconnect(); clearInterval(poll);
        document.querySelectorAll(".is-saving").forEach((b) => { b.classList.remove("is-saving"); b.removeAttribute("aria-busy"); });
        form.removeAttribute("aria-busy");
        setTimeout(() => {
          const err = [...document.querySelectorAll<HTMLElement>("main [role=alert], main .err")].find((x) => !errBefore.has(x) && x.offsetParent !== null);
          if (err) { toast("That didn’t save. Please try again.", true); err.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
          const ok = [...document.querySelectorAll<HTMLElement>("main [role=status]")].find((x) => x.offsetParent !== null && !x.classList.contains("savetoast"));
          toast(`✅ ${word}`);
          if (ok) { ok.classList.add("flash"); setTimeout(() => ok.classList.remove("flash"), 1600); }
        }, 120);
      };
      const obs = new MutationObserver(() => { if (Date.now() - started > 250) finish(); });
      obs.observe(main, { childList: true, subtree: true, characterData: true });
      const poll = setInterval(() => {
        if (location.href !== href || !document.body.contains(form)) finish();
        if (Date.now() - started > 25000) { finished = true; obs.disconnect(); clearInterval(poll); btn?.classList.remove("is-saving"); form.removeAttribute("aria-busy"); }
      }, 200);
    }
    document.addEventListener("submit", onSubmit as EventListener);
    return () => document.removeEventListener("submit", onSubmit as EventListener);
  }, []);
  return null;
}
