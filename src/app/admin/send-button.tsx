"use client";
import { useFormStatus } from "react-dom";

/** Shows "Sending…" and can't be tapped twice. */
export default function SendButton({ action }: { action: (fd: FormData) => Promise<void> }) {
  const { pending } = useFormStatus();
  return <button className="go" formAction={action} disabled={pending}>{pending ? "Sending… please wait" : "📣 Send"}</button>;
}
