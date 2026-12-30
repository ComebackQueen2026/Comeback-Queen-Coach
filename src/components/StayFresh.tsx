"use client";
import { useEffect } from "react";

/** Phones (especially iPhone home-screen apps) keep an old copy of a page in memory for days.
 *  When she comes back after 5+ minutes away, or the phone restores a frozen copy, load the page fresh,
 *  so new features and new messages show without closing the app. Never while she has typed something.
 *  The home page has its own version of this inside the chat. */
export default function StayFresh() {
  useEffect(() => {
    if (location.pathname === "/") return;
    let hiddenAt = 0;
    const typing = () => Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("textarea, input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file])"))
      .some((el) => el.value && el.value !== el.defaultValue);
    const reload = () => { if (!typing()) location.reload(); };
    const onVis = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > 5 * 60_000) reload();
    };
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) reload(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pageshow", onShow);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pageshow", onShow); };
  }, []);
  return null;
}
