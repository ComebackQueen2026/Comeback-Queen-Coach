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

    const stop = () => { const a: any = active; a?.quit?.(); try { a?.rec?.stop(); } catch {} if (a) { a.btn.classList.remove("on"); a.btn.textContent = "🎤 Talk"; } active = null; };

    function setValue(el: HTMLInputElement | HTMLTextAreaElement, v: string) {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }

    // iPhone/iPad Safari (and the home-screen app) often never sends words back in "continuous" mode:
    // the mic shows as on, but nothing appears. There we listen one sentence at a time and quietly
    // start again until she taps Done. If nothing comes back at all, we say so and point to the keyboard mic.
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const KEYBOARD = "Talking isn't working on this phone right now. Tap in the box, then tap the little 🎤 on your keyboard and talk. It works the same way.";

    function say(btn: HTMLButtonElement, text: string) {
      let n = btn.nextElementSibling as HTMLElement | null;
      if (!n || !n.classList.contains("mictip")) {
        n = document.createElement("p");
        n.className = "mictip";
        n.setAttribute("role", "status");
        btn.insertAdjacentElement("afterend", n);
      }
      n.textContent = text;
      n.hidden = !text;
    }

    function listen(el: HTMLInputElement | HTMLTextAreaElement, btn: HTMLButtonElement) {
      if (active) { const same = active.btn === btn; stop(); if (same) return; }
      say(btn, "");
      let base = el.value && !/\s$/.test(el.value) ? el.value + " " : el.value;
      let heard = false, wanted = true, rec: any = null;
      const done = () => {
        wanted = false;
        clearTimeout(watch);
        btn.classList.remove("on");
        btn.textContent = "🎤 Talk";
        btn.setAttribute("aria-label", "Talk instead of typing");
        if (active?.btn === btn) active = null;
      };
      // Nothing heard after 8 seconds: stop showing the mic as on, and explain.
      const watch = setTimeout(() => { if (!heard) { try { rec?.abort(); } catch {} done(); say(btn, KEYBOARD); } }, 8000);
      const start = () => {
        rec = new SR();
        rec.lang = navigator.language?.startsWith("fr") ? navigator.language : "en-CA";
        rec.continuous = !ios;
        rec.interimResults = true;
        let said = "";
        rec.onresult = (e: any) => {
          said = "";
          for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
          if (said.trim()) heard = true;
          setValue(el, base + said.trimStart());
        };
        rec.onend = () => {
          if (said.trim()) base = base + said.trimStart() + " ";
          if (wanted && ios && heard) { try { start(); return; } catch {} }
          if (wanted && !heard) return; // the watchdog explains
          done();
        };
        rec.onerror = (e: any) => {
          if (e.error === "no-speech" || e.error === "aborted") return;
          done();
          if (e.error === "not-allowed" || e.error === "service-not-allowed")
            say(btn, "To talk instead of type, allow the microphone when your phone asks (on iPhone, Dictation must be on in Settings > General > Keyboard). Or tap the little 🎤 on your keyboard.");
          else say(btn, KEYBOARD);
        };
        if (active) active.rec = rec;
        rec.start();
      };
      active = { rec: null, btn };
      btn.classList.add("on");
      btn.textContent = "⏹ Done talking";
      btn.setAttribute("aria-label", "Stop listening");
      el.focus();
      try { start(); } catch { done(); say(btn, KEYBOARD); }
      const prevStop = active;
      prevStop.rec = rec;
      (prevStop as any).quit = () => { wanted = false; };
    }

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
