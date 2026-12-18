"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { supabaseUrl } from "@/lib/supabase/url";

// The emailed link lands here with the sign-in in the address (#access_token=...).
// We store it as the member's session cookie and go to the coach.
export default function HashSignIn() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const access_token = params.get("access_token");
    const refresh_token = params.get("refresh_token");
    if (!access_token || !refresh_token) {
      setTimeout(() => setFailed(true), 0);
      return;
    }
    const sb = createBrowserClient(supabaseUrl(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    sb.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      if (error) setFailed(true);
      else window.location.replace("/");
    });
  }, []);

  return (
    <main className="narrow">
      <div className="card">
        {failed ? (
          <>
            <h2>That link didn’t work</h2>
            <p>It may have expired or already been used. <Link href="/">Send yourself a new one.</Link></p>
          </>
        ) : (
          <h2>Signing you in…</h2>
        )}
      </div>
    </main>
  );
}
