import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { deleteMyAccount } from "./actions";

export const dynamic = "force-dynamic";

export default async function Account({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  const member = await currentMember();
  if (!member) redirect("/");
  const contact = process.env.CONTACT_EMAIL || "info@comebackqueen.ca";
  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>My account</h2>

      <section className="card">
        <h3>Taking a break?</h3>
        <p>You don’t have to delete anything to step back. You can turn off the check-in emails beside your coach chat and the Sunday emails on <Link href="/plan#emails">Plan my week</Link>. Your coach will be here when you’re ready.</p>
      </section>

      <section className="card">
        <h3>Remove the app from my phone</h3>
        <p className="note">Press and hold the Comeback Queen icon, then choose Remove App (iPhone) or Uninstall (Android). This only removes the icon. Your account stays, and you can sign in again any time.</p>
      </section>

      <section className="card">
        <h3>My monthly payment</h3>
        <p className="note">Deleting your account here does <b>not</b> cancel your payment. To stop your membership payments, email <a href={`mailto:${contact}`}>{contact}</a> and Andrea will cancel it for you.</p>
      </section>

      <form action={deleteMyAccount} className="card">
        <h3>Delete my account</h3>
        <p>This permanently erases your account and everything in it: your Lifestyle Overview, health history, goals, habits, plans, fitness results and chats with your coach. It can’t be undone. Andrea will get a note that you’ve left.</p>
        {e === "sure" && <p className="err" role="alert">Please tick the box to confirm.</p>}
        {e === "failed" && <p className="err" role="alert">That didn’t work. Please try again, or email {contact}.</p>}
        <label className="check"><input type="checkbox" name="sure" value="yes" /> I understand. Delete my account and all my information.</label>
        <button className="ghost" style={{ color: "#b3261e", borderColor: "#b3261e" }}>Delete my account for good</button>
      </form>
    </main>
  );
}
