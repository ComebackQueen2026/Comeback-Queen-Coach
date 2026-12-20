"use client";

/** A submit button that asks "are you sure?" first. */
export default function ConfirmButton({ label, question, className = "ghost" }: { label: string; question: string; className?: string }) {
  return <button className={className} onClick={(e) => { if (!window.confirm(question)) e.preventDefault(); }}>{label}</button>;
}
