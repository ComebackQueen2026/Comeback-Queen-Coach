import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// The emailed login link lands here and signs the member in.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (code) {
    const sb = await supabaseServer();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/", url.origin));
  }
  return NextResponse.redirect(new URL("/?link=expired", url.origin));
}
