import { confirmSignIn } from "./actions";

export const dynamic = "force-dynamic";

// The emailed link lands here. Signing in waits for a tap, so email scanners that
// open links automatically can't use the link up before the member does.
export default async function Confirm({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const { token_hash, type } = await searchParams;
  return (
    <main className="narrow">
      <form action={confirmSignIn} className="card">
        <h2>Welcome back, Queen</h2>
        <p>Tap below to finish signing in.</p>
        <input type="hidden" name="token_hash" value={token_hash ?? ""} />
        <input type="hidden" name="type" value={type ?? "email"} />
        <button className="go">Sign me in</button>
      </form>
    </main>
  );
}
