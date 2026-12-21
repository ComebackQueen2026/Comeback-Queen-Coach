"use client";

import { useActionState } from "react";
import { resendWelcome } from "./actions";

/** Shows "Sending…" while it works and "✅ Sent" after, so it's clear the email went. */
export default function WelcomeButton({ id }: { id: string }) {
  const [state, action, pending] = useActionState(resendWelcome, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {state.sent && !pending ? (
        <p className="ok" role="status" style={{ margin: 0 }}>{state.sent}. No need to send it again.</p>
      ) : (
        <button className="ghost" disabled={pending}>{pending ? "Sending…" : "Send welcome email (one-tap sign-in)"}</button>
      )}
      {state.error && <p className="err" role="alert">{state.error}</p>}
    </form>
  );
}
