import type { Member } from "../members";
import { programWeek } from "../members";

const TIER_NOTE: Record<Member["tier"], string> = {
  silver: "Silver (the coach and the program; no direct access to Andrea)",
  gold: "Gold (also works with Andrea directly)",
  premium: "Premium (1:1 intensive with Andrea)",
};

/** Per-member facts the coach needs on every turn. Kept out of the cached instructions. */
export function memberContext(m: Member, lastSeen: Date | null): string {
  const week = programWeek(m.program_start);
  const today = new Date().toLocaleDateString("en-CA", {
    weekday: "long", month: "long", day: "numeric", timeZone: "America/Toronto",
  });
  const where =
    week === 0 ? `Her program starts on ${m.program_start}; she hasn't begun Week 1 yet.`
    : week >= 5 ? "She has finished the 4-week Silver program and is living her Comeback Plan."
    : `She is in Week ${week} of the 4-week Silver program (started ${m.program_start}).`;
  const gap = lastSeen
    ? `Her last message to you was ${Math.round((Date.now() - lastSeen.getTime()) / 3_600_000)} hours ago.`
    : "This is her first conversation with you.";
  return [
    "## This member",
    `Name: ${m.first_name || "(not given)"}. Tier: ${TIER_NOTE[m.tier]}.`,
    where,
    gap,
    m.notes ? `Andrea's notes about her: ${m.notes}` : "",
    `Today is ${today}.`,
    "",
    "Reply only with what the coach says to her: plain text in short paragraphs, no headings, no bullet lists unless she asks for steps.",
  ].filter(Boolean).join("\n");
}

export const OPENING_PROMPT =
  "(The member just opened the coach. Greet her and open the conversation. If you've talked before, follow up on her last commitment.)";
