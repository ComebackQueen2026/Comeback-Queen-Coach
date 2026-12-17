"use client";

import { useActionState } from "react";
import { sendLoginLink, type LoginState } from "@/app/actions";

export default function LoginForm({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendLoginLink, {});
  if (state.sent) {
    return (
      <div className="card">
        <h2>Check your email</h2>
        <p>If that email belongs to a Comeback Queen member, a sign-in link is on its way. It can take a minute, so check your junk folder too.</p>
      </div>
    );
  }
  return (
    <form action={action} className="card">
      <h2>Sign in</h2>
      {expired && <p className="err">That link has expired or was already used. Send yourself a new one.</p>}
      <label htmlFor="email">Your email</label>
      <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
      <button className="go" disabled={pending}>{pending ? "Sending…" : "Email me a sign-in link"}</button>
      {state.error && <p className="err">{state.error}</p>}
      <p className="note">No password needed. Use the email you bought the program with.</p>
    </form>
  );
}
