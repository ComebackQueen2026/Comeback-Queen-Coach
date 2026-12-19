"use client";
import { useFormStatus } from "react-dom";

export default function Submit({ label, busy }: { label: string; busy: string }) {
  const { pending } = useFormStatus();
  return <button className="go" disabled={pending}>{pending ? busy : label}</button>;
}
