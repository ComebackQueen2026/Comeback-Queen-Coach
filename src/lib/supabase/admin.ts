import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./url";

/** Server-only client with full database access. Never import into client code. */
export function supabaseAdmin() {
  return createClient(
    supabaseUrl(),
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
