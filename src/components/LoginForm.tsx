"use client";
import ShowPassword from "./ShowPassword";

import { useActionState, useEffect, useState } from "react";
import { sendLoginLink, signInWithCode, type LoginState } from "@/app/actions";

export default function LoginForm({ expired, next = "/" }: { expired: boolean; next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendLoginLink, {});
  const [codeState, codeAction, checking] = useActionState<LoginState, FormData>(signInWithCode, {});
  const [again, setAgain] = useState(false);
  // Remember that a code was sent, so leaving the app to read the email and coming
  // back still shows the code box (phones often reload the page when you switch apps).
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("cq-code-sent") || "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (p && Date.now() - p.t < 60 * 60 * 1000) setSaved(p.email);
    } catch {}
  }, []);
  useEffect(() => {
    if (state.sent && state.email) {
      try { localStorage.setItem("cq-code-sent", JSON.stringify({ email: state.email, t: Date.now() })); } catch {}
    }
  }, [state.sent, state.email]);
  const sentTo = state.sent ? state.email : saved;
  const restart = () => { try { localStorage.removeItem("cq-code-sent"); } catch {} setSaved(null); setAgain(true); };

  if (sentTo && !again) {
    return (
      <form action={codeAction} className="card" data-nosave>
        <h2>Check your email</h2>
        <p>We sent an email to <b>{sentTo}</b> with a <b>sign-in code</b> (6 numbers). It can take a minute, so check your junk folder too.</p>
        <p className="note">It’s fine to leave this screen to read your email. When you come back, this box will still be here.</p>
        <input type="hidden" name="email" value={sentTo ?? ""} />
        <input type="hidden" name="next" value={next} />
        <label htmlFor="code">Type the code from the email here</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={12}
          placeholder="123456" data-novoice style={{ fontSize: 24, letterSpacing: 6, textAlign: "center" }} autoFocus />
        <button className="go" disabled={checking}>{checking ? "Signing you in…" : "Sign me in"}</button>
        {codeState.codeError && <p className="err" role="alert">{codeState.codeError}</p>}
        {codeState.error && <p className="err" role="alert">{codeState.error}</p>}
        <p className="note">Using the app from your home screen? Type the code here instead of tapping the button in the email.</p>
        <button type="button" className="ghost small" onClick={restart}>Send me a new code, or use a different email</button>
      </form>
    );
  }
  return (
    <form action={(f) => { setAgain(false); return action(f); }} className="card" data-nosave>
      <h2>Sign in</h2>
      <input type="hidden" name="next" value={next} />
      {expired && <p className="err">That link has expired or was already used. Send yourself a new one.</p>}
      <label htmlFor="email">Your email</label>
      <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" defaultValue={state.email} data-novoice />
      <label htmlFor="password">Your password <span className="note">(only if you made one)</span></label>
      <ShowPassword id="password" name="password" autoComplete="current-password" />
      <button className="go" disabled={pending}>{pending ? "One moment…" : "Sign in"}</button>
      {state.error && <p className="err" role="alert">{state.error}</p>}
      <p className="note">No password yet? Leave it empty and we’ll email you a sign-in code. Use the email you bought the program with. Once you’re in, you can make a password under My account so you don’t need the email next time.</p>
    </form>
  );
}
