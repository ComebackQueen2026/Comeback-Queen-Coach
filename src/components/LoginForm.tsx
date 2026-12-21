"use client";

import { useActionState, useState } from "react";
import { sendLoginLink, signInWithCode, type LoginState } from "@/app/actions";

export default function LoginForm({ expired }: { expired: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendLoginLink, {});
  const [codeState, codeAction, checking] = useActionState<LoginState, FormData>(signInWithCode, {});
  const [again, setAgain] = useState(false);

  if (state.sent && !again) {
    return (
      <form action={codeAction} className="card">
        <h2>Check your email</h2>
        <p>We just sent you an email with a <b>sign-in code</b>. It can take a minute, so check your junk folder too.</p>
        <input type="hidden" name="email" value={state.email ?? ""} />
        <label htmlFor="code">Type the code from the email here</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={12}
          placeholder="123456" data-novoice style={{ fontSize: 24, letterSpacing: 6, textAlign: "center" }} autoFocus />
        <button className="go" disabled={checking}>{checking ? "Signing you in…" : "Sign me in"}</button>
        {codeState.codeError && <p className="err" role="alert">{codeState.codeError}</p>}
        {codeState.error && <p className="err" role="alert">{codeState.error}</p>}
        <p className="note">Using the app from your home screen? Type the code here instead of tapping the button in the email.</p>
        <button type="button" className="ghost small" onClick={() => setAgain(true)}>Send me a new code</button>
      </form>
    );
  }
  return (
    <form action={(f) => { setAgain(false); return action(f); }} className="card">
      <h2>Sign in</h2>
      {expired && <p className="err">That link has expired or was already used. Send yourself a new one.</p>}
      <label htmlFor="email">Your email</label>
      <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" defaultValue={state.email} data-novoice />
      <label htmlFor="password">Your password <span className="note">(only if you made one)</span></label>
      <input id="password" name="password" type="password" autoComplete="current-password" data-novoice />
      <button className="go" disabled={pending}>{pending ? "One moment…" : "Sign in"}</button>
      {state.error && <p className="err" role="alert">{state.error}</p>}
      <p className="note">No password yet? Leave it empty and we’ll email you a sign-in code. Use the email you bought the program with. Once you’re in, you can make a password under My account so you don’t need the email next time.</p>
    </form>
  );
}
