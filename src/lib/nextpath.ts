/** Where to go after signing in: only a page inside this app (never another site). */
export function safeNext(v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s.startsWith("/") || s.startsWith("//") || s.includes("\\") || s.length > 300) return "/";
  if (!/^\/[A-Za-z0-9\-_/.?=&#%]*$/.test(s)) return "/";
  if (/^\/(auth|start|api)(\/|$|\?)/.test(s)) return "/";
  return s;
}
