import Link from "next/link";
import Chat from "@/components/Chat";
import LoginForm from "@/components/LoginForm";
import { currentEmail, currentMember, hoursSince, isAdmin, programWeek } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

const TIER = { silver: "Silver", gold: "Gold", premium: "Premium" } as const;

export default async function Home({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const { link } = await searchParams;
  const email = await currentEmail();
  const member = email ? await currentMember() : null;
  const admin = email ? await isAdmin() : false;

  if (!email) {
    return (
      <>
      <section className="hero" aria-label="The Comeback Queen Project">
        <p className="t1">THE</p>
        <p className="t2">Comeback</p>
        <p className="t3">QUEEN</p>
        <p className="t1">PROJECT</p>
        <p className="t4">Your comeback awaits</p>
        <p className="t5">RECOVER · REVIVE · RISE</p>
      </section>
      <main className="narrow">
        <p className="lead">Your coach for the days between the big moments. Check in, get unstuck, and keep the promises you make to yourself.</p>
        <LoginForm expired={link === "expired"} />
        <p className="note">Not a member yet? Visit <a href="https://comebackqueen.ca">comebackqueen.ca</a>.</p>
      </main>
      </>
    );
  }

  if (!member) {
    return (
      <main className="narrow">
        <div className="card">
          <h2>We can’t find an active membership yet</h2>
          <p>You’re signed in as <strong className="email">{email}</strong>.</p>
          <p>If you’ve just joined, it can take a little while to set up. Otherwise, reply to your welcome email and Andrea’s team will sort it out.</p>
          {admin && <p><Link href="/admin">Go to the admin page</Link></p>}
          <form action={signOut}><button className="ghost">Sign out</button></form>
        </div>
      </main>
    );
  }

  const { data } = await supabaseAdmin()
    .from("messages")
    .select("role, content, created_at, hidden")
    .eq("member_id", member.id)
    .order("created_at", { ascending: false })
    .limit(60);
  const rows = (data ?? []).reverse();
  const stale = hoursSince(rows.length ? rows[rows.length - 1].created_at : null) > 12; // a new day opens with a fresh check-in
  const initial = stale ? [] : rows.filter((r) => !r.hidden).map((r) => ({ role: r.role, content: r.content }));
  const week = programWeek(member.program_start);

  return (
    <main className="app">
      <aside className="side">
        <h2>Hi {member.first_name || "Queen"}</h2>
        <p className="pill">{TIER[member.tier]} member</p>
        <p>{week === 0 ? "Your program starts soon." : week >= 5 ? "You've finished your 4 weeks. Keep going with your Comeback Plan." : `You're in Week ${week} of 4.`}</p>
        {member.tier !== "silver" && <p className="note">Need Andrea? Your Gold and Premium sessions and contact details are in your welcome email.</p>}
        <p className="note">Your coach is an AI built on Andrea’s program. It isn’t a doctor or therapist. In a crisis, call or text 9-8-8, or call 911.</p>
        <div className="row">
          {admin && <Link className="ghost btn" href="/admin">Admin</Link>}
          <form action={signOut}><button className="ghost">Sign out</button></form>
        </div>
      </aside>
      <Chat name={member.first_name} initial={initial} />
    </main>
  );
}
