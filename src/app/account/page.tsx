import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember } from "@/lib/members";
import { deleteMyAccount } from "./actions";
import { setPassword } from "./security";
import LockSettings from "./lock";
import MyPhoto from "./photo";
import ShowPassword from "@/components/ShowPassword";
import NotifyToggle from "@/components/NotifyToggle";
import { avatarUrl, avatarVersions } from "@/lib/avatar";

export const dynamic = "force-dynamic";

export default async function Account({ searchParams }: { searchParams: Promise<{ e?: string; pw?: string; first?: string }> }) {
  const { e, pw, first } = await searchParams;
  const member = await currentMember();
  if (!member) redirect("/");
  const contact = process.env.CONTACT_EMAIL || "info@comebackqueen.ca";
  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>My account</h2>
      {first && (
        <div className="card newbox">
          <h3>🎉 You’re in!</h3>
          <p>One quick, optional step: make a password below, so next time you just type your email and password. No more waiting for emails.</p>
          <p><Link href="/" className="linkish">Skip for now, take me to my coach →</Link></p>
        </div>
      )}

      <section className="card" id="photo">
        <h3>My photo</h3>
        <MyPhoto url={avatarUrl(member.id, await avatarVersions())} initial={(member.first_name || "Q").slice(0, 1).toUpperCase()} />
      </section>

      <section id="notifications"><NotifyToggle kind="messages" /></section>

      <form action={setPassword} className="card" id="password">
        <h3>My password</h3>
        <p className="note">Make a password so you can sign in without waiting for an email code. You’ll stay signed in on this device anyway, so you’ll only need it if you sign out or use a new phone or computer.</p>
        {pw === "saved" && <p className="ok" role="status">✅ Saved! Next time, type your email and this password to sign in. <Link href="/">Go to my coach →</Link></p>}
        {pw === "short" && <p className="err" role="alert">Please use at least 8 characters.</p>}
        {pw === "match" && <p className="err" role="alert">The two passwords didn’t match. Please try again.</p>}
        {pw === "failed" && <p className="err" role="alert">That didn’t save. Please try a different password.</p>}
        <div className="grid">
          <div><label htmlFor="pw1">New password (8 or more characters)</label><ShowPassword id="pw1" name="password" autoComplete="new-password" minLength={8} required /></div>
          <div><label htmlFor="pw2">Type it again</label><ShowPassword id="pw2" name="again" autoComplete="new-password" minLength={8} required /></div>
        </div>
        <button className="go small">Save my password</button>
      </form>

      <section className="card" id="lock">
        <h3>Lock the app with a PIN</h3>
        <p className="note">For privacy on a shared phone or computer. When you open the app after 5 minutes away, it asks for your 4-digit PIN. This is set separately on each device.</p>
        <LockSettings />
      </section>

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
