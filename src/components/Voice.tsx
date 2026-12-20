"use client";

import { useEffect } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Adds a "🎤 Talk" button next to every writing box in the app (chat, overview, goals, habits…),
 * so a member can say her answer instead of typing it. Uses the browser's own speech-to-text
 * (Chrome, Edge, Safari). Where that isn't available the button simply doesn't appear and the
 * tip about the phone keyboard's microphone still helps.
 */
export default function Voice() {
  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    let active: { rec: any; btn: HTMLButtonElement } | null = null;

    const stop = () => { try { active?.rec.stop(); } catch {} };

    function setValue(el: HTMLInputElement | HTMLTextAreaElement, v: string) {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }

    function listen(el: HTMLInputElement | HTMLTextAreaElement, btn: HTMLButtonElement) {
      if (active) { const same = active.btn === btn; stop(); if (same) return; }
      const rec = new SR();
      rec.lang = navigator.language?.startsWith("fr") ? navigator.language : "en-CA";
      rec.continuous = true;
      rec.interimResults = true;
      const base = el.value && !/\s$/.test(el.value) ? el.value + " " : el.value;
      rec.onresult = (e: any) => {
        let said = "";
        for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
        setValue(el, base + said.trimStart());
      };
      const done = () => {
        btn.classList.remove("on");
        btn.textContent = "🎤 Talk";
        btn.setAttribute("aria-label", "Talk instead of typing");
        if (active?.rec === rec) active = null;
      };
      rec.onend = done;
      rec.onerror = (e: any) => {
        done();
        if (e.error === "not-allowed" || e.error === "service-not-allowed")
          alertOnce("To talk instead of type, allow the microphone when your phone or computer asks. You can also tap the little 🎤 on your keyboard.");
      };
      active = { rec, btn };
      btn.classList.add("on");
      btn.textContent = "⏹ Done talking";
      btn.setAttribute("aria-label", "Stop listening");
      el.focus();
      try { rec.start(); } catch { done(); }
    }

    let warned = false;
    function alertOnce(t: string) { if (!warned) { warned = true; window.alert(t); } }

    function add(el: HTMLInputElement | HTMLTextAreaElement) {
      if (el.dataset.voice) return;
      el.dataset.voice = "1";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mic";
      btn.textContent = "🎤 Talk";
      btn.setAttribute("aria-label", "Talk instead of typing");
      btn.addEventListener("click", () => listen(el, btn));
      el.insertAdjacentElement("afterend", btn);
      el.form?.addEventListener("submit", () => { if (active?.btn === btn) stop(); });
    }

    function scan() {
      document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>(
        'textarea:not([data-voice]), input:not([type]):not([data-voice]), input[type="text"]:not([data-voice])'
      ).forEach((el) => { if (!el.readOnly && !el.disabled && el.dataset.novoice === undefined) add(el); });
    }

    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { mo.disconnect(); stop(); };
  }, []);
  return null;
}

/** One friendly line telling members they can talk instead of type. */
export function VoiceTip() {
  return (
    <p className="voicetip">
      🎤 Don’t feel like typing? Tap <b>Talk</b> and just say it. On your phone you can also tap the little microphone on your keyboard.
    </p>
  );
}
