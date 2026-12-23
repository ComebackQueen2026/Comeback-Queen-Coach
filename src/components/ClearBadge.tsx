"use client";
import { useEffect } from "react";

/** Opening the app clears the number on its icon. */
export default function ClearBadge() {
  useEffect(() => {
    const n = navigator as Navigator & { clearAppBadge?: () => Promise<void> };
    n.clearAppBadge?.().catch(() => {});
  }, []);
  return null;
}
