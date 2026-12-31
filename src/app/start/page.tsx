import { startSignIn } from "./actions";

export const dynamic = "force-dynamic";

// The welcome email's button lands here. Signing in waits for this one tap, so email
// scanners that open links by themselves can't use it up.
export default async function Start({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  return (
    <main className="narrow">
      <form action={startSignIn} data-nosave className="card" style={{ textAlign: "center" }}>
        <h2>Welcome 👑</h2>
        <p>Tap the button and you’re in. No code, no password.</p>
        <input type="hidden" name="t" value={t ?? ""} />
        <button className="go">Take me to my coach</button>
      </form>
    </main>
  );
}
