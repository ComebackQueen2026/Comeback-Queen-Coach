import { settings as communitySettings } from "@/lib/community";
import Link from "next/link";
import InstallApp from "./install";
import { setNudgeEmails } from "./prefs";
import Chat from "@/components/Chat";
import LoginForm from "@/components/LoginForm";
import { safeNext } from "@/lib/nextpath";
import { currentEmail, currentMember, hoursSince, isAdmin, programWeek, royal } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { signOut } from "./actions";
import { shouldAskForPassword, snoozePasswordPrompt } from "./account/security";
import { sendNoteToAndrea } from "./notes";
import { GOLD_PASS_STEPS, getGoldPass } from "@/lib/goldpass";
import { avatarUrl, avatarVersions } from "@/lib/avatar";
import { clearUnread, unreadCount } from "@/lib/push";
import { PLAN_TIERS } from "@/lib/comebackplan";
import NotifyToggle from "@/components/NotifyToggle";
import { journalInfo } from "@/lib/journal";
import { getOverview, healthDue, healthHistoryDone, overviewProgress } from "@/lib/overview";

/** Andrea's PunchPass (Gold and Premium only). Members sign in there with their PunchPass account. */
const PUNCHPASS = "https://comebackqueen.punchpass.com/classes";

export const dynamic = "force-dynamic";

const TIER = { silver: "Silver", gold: "Gold", premium: "Premium" } as const;

export default async function Home({ searchParams }: { searchParams: Promise<{ link?: string; note?: string; overview?: string; later?: string; left?: string; health?: string; next?: string }> }) {
  const { link, note, overview: ov, later, left, health, next } = await searchParams;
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
        {left && <p className="card" role="status">Your account has been deleted. Thank you for being part of the Comeback Queen Project. You’re always welcome back.</p>}
        <LoginForm expired={link === "expired"} next={safeNext(next)} />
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
  const overview = await getOverview(member.id);

  // New members start with Andrea's Lifestyle Overview (never forced: they can skip to the coach).
  if (!overview && rows.length === 0 && !later) {
    return (
      <main className="narrow">
        <div className="card">
          <h2>Welcome, {member.first_name || royal(member)}</h2>
          <p>Before you meet your coach, Andrea would love you to start with her <strong>Lifestyle Overview and health history</strong>. It helps your coach understand your life, so the support fits you and not a one-size-fits-all plan. <strong>No need to do it all at once:</strong> 5 minutes here, 5 minutes there. Tap “Save my progress” after any section and pick up where you left off.</p>
          <p className="note">Skip anything you’d rather not answer, and save and come back any time.</p>
          <div className="row">
            <Link className="btn go" href="/overview">Start my Lifestyle Overview</Link>
            <Link className="btn ghost" href="/?later=1">Maybe later, take me to my coach</Link>
          </div>
        </div>
      </main>
    );
  }

  const prog = overview ? overviewProgress(overview.answers) : null;
  const healthDone = healthHistoryDone(overview?.answers);
  const journal = await journalInfo().catch(() => null);
  const queens = member.tier !== "silver" && (await communitySettings().catch(() => ({ live: false }))).live;
  const photo = avatarUrl(member.id, await avatarVersions().catch(() => ({})));
  // New messages from Andrea or the coach since she last opened the app (the number on the icon).
  const unread = await unreadCount(member.id).catch(() => 0);
  if (unread) await clearUnread(member.id).catch(() => {});
  const goldPass = member.tier !== "silver" ? await getGoldPass().catch(() => "") : "";
  const askPassword = await shouldAskForPassword();
  return (
    <main className="app">
      {askPassword && (
        <div className="resume pwask">
          <p>🔑 <b>Skip the email next time.</b> Make a password so you can sign in with your email and password. It takes 30 seconds.</p>
          <div className="srow">
            <Link href="/account#password" className="btn go small" style={{ color: "#fff" }}>Make my password</Link>
            <form action={snoozePasswordPrompt}><button className="ghost small">Not now</button></form>
          </div>
        </div>
      )}
      {prog && prog.next !== null && (
        <p className="resume"><Link href={`/overview#s${prog.next}`}>👑 You’ve done {prog.done} of {prog.total} sections of your Lifestyle Overview. <b>Pick up where you left off →</b></Link></p>
      )}
      {unread > 0 && <p className="card newmsg" role="status"><span>💌 You have {unread === 1 ? "something new" : `${unread} new things`} from Andrea or your coach. Look in your chat below{PLAN_TIERS.includes(member.tier) ? <> or <Link href="/my-plan">My Comeback Plan</Link></> : null}.</span></p>}
      <NotifyToggle kind="messages" hideWhenOn />
      {health === "saved" && <p className="card" role="status">Thank you! Your Health history is saved.</p>}
      {!healthDone && (
        <p className="resume"><Link href="/health">🩺 Please answer your <b>Health history</b> (about 3 minutes). It keeps you safe before your fitness test. <b>Start →</b></Link></p>
      )}
      {healthDone && healthDue(overview?.answers, overview?.updated_at) && (
        <p className="resume"><Link href="/health">🩺 It’s been 6 months! Please take 3 minutes to <b>update your Health history</b>, even if nothing has changed. <b>Update →</b></Link></p>
      )}
      <nav className="quick" aria-label="My pages">
        <Link href="/overview">Lifestyle Overview</Link>
        <Link href="/health">Health history</Link>
        <Link href="/fitness">Fitness test</Link>
        <Link href="/goals">My goals</Link>
        {queens && <Link href="/community">👑 Our Queens</Link>}
        {member.tier !== "silver" && <Link href="/my-plan">My Comeback Plan</Link>}
        {member.tier !== "silver" && <Link href="/program">My program</Link>}
        {member.tier !== "silver" && <a href={PUNCHPASS} target="_blank" rel="noopener noreferrer">Workout videos &amp; live classes</a>}
        <Link href="/exercises">Exercises</Link>
        {member.tier !== "silver" && <Link href="/workouts">My workouts</Link>}
        {member.tier !== "silver" && <Link href="/session">Book a session</Link>}
        <a href="/eat-clean" target="_blank" rel="noopener noreferrer">Eat Clean Guide</a>
        {member.tier !== "silver" && <Link href="/meals">My meals</Link>}
        <Link href="/vision">Vision board</Link>
        <Link href="/my-journal">My journal</Link>
        <Link href="/habits">Tiny Habits</Link>
        <Link href="/plan">Plan my week</Link>
        <a href="#more">More ↓</a>
      </nav>
      <aside className="side" id="more">
        <h2 className="hello">{photo ? <Link href="/account#photo"><img src={photo} alt="My photo" className="avatar big" /></Link> : null}Hi {member.first_name || royal(member)}</h2>
        {!photo && <p className="note"><Link href="/account#photo">📷 Add your photo</Link></p>}
        <p className={`pill tier-${member.tier}`}>{TIER[member.tier]} member</p>
        <p>{week === 0 ? "Your program starts soon." : week >= 5 ? "You've finished your 4 weeks. Keep going with your Comeback Plan." : `You're in Week ${week} of 4.`}</p>
        {member.tier !== "silver" && (
          <form action={sendNoteToAndrea} className="card notecard">
            <label htmlFor="note">A note for Andrea</label>
            <textarea id="note" name="note" rows={3} maxLength={2000} placeholder="Something you'd like Andrea to know before your next session" required />
            <button className="go">Send to Andrea</button>
            {note === "sent" && <p className="note" role="status">Sent! Andrea will get back to you.</p>}
            {note === "error" && <p className="err" role="alert">That didn’t send. Please try again.</p>}
            <p className="note">As a {TIER[member.tier]} member, Andrea also gets a short weekly summary of your coach chats so she can support you in your sessions.</p>
          </form>
        )}
        {ov === "saved" && <p className="note" role="status">Thank you for sharing. Your Lifestyle Overview is saved.</p>}
        <h3 className="sidehead">Start here</h3>
        <Link className="btn ghost" href={prog && prog.next !== null ? `/overview#s${prog.next}` : "/overview"}>{!overview ? "Start my Lifestyle Overview" : prog && prog.next !== null ? "Finish my Lifestyle Overview" : "My Lifestyle Overview"}</Link>
        <Link className="btn ghost" href="/health">{healthDone ? "My Health history" : "Answer my Health history"}</Link>
        <Link className="btn ghost" href="/fitness">{week >= 4 ? "My fitness test (Week 4 retest)" : "My fitness test"}</Link>
        <Link className="btn ghost" href="/goals">My goals</Link>
        {member.tier !== "silver" && <Link className="btn ghost" href="/my-plan">🗺️ My Comeback Plan</Link>}

        <h3 className="sidehead">Programming and support</h3>
        {queens && <Link className="btn ghost" href="/community">👑 Our Queens community</Link>}
        {member.tier !== "silver" && <Link className="btn ghost" href="/program">My custom program</Link>}
        {member.tier !== "silver" && <a className="btn ghost" href={PUNCHPASS} target="_blank" rel="noopener noreferrer">🎥 Workout videos and live class access</a>}
        {member.tier !== "silver" && goldPass && (
          <details className="card">
            <summary>🎥 First time? Unlock your workout videos</summary>
            <ol className="note steps">{GOLD_PASS_STEPS.map((x) => <li key={x}>{x}</li>)}</ol>
            <a className="btn go" href={goldPass} target="_blank" rel="noopener noreferrer">Get my Gold pass</a>
          </details>
        )}
        <Link className="btn ghost" href="/exercises">Exercise Directory</Link>
        {member.tier !== "silver" && <Link className="btn ghost" href="/workouts">My workouts with Andrea</Link>}
        {member.tier !== "silver" && <Link className="btn ghost" href="/session">Book a private session</Link>}

        <h3 className="sidehead">Other tools</h3>
        <a className="btn ghost" href="/eat-clean" target="_blank" rel="noopener noreferrer">🥗 My Easy Eat Clean Guide</a>
        {member.tier !== "silver" && <Link className="btn ghost" href="/meals">🛒 My meals and grocery list</Link>}
        <Link className="btn ghost" href="/vision">My vision board</Link>
        <Link className="btn ghost" href="/my-journal">📔 Write in my journal</Link>
        {journal && <a className="btn ghost" href="/journal">📔 Download the printable journal</a>}
        <Link className="btn ghost" href="/habits">Tiny Habits</Link>
        <Link className="btn ghost" href="/plan">Plan my week</Link>

        <hr className="sidebreak" />
        <InstallApp />
        <Link className="btn ghost" href="/account">My account</Link>
        <form action={setNudgeEmails}>
          <input type="hidden" name="on" value={String(member.nudge_emails === false)} />
          <p className="note">Check-in emails when I’ve been away: <strong>{member.nudge_emails === false ? "off" : "on"}</strong>{" "}
            <button className="ghost small">{member.nudge_emails === false ? "Turn on" : "Turn off"}</button></p>
        </form>
        <p className="note">Your coach isn’t a doctor or therapist. In a crisis, call or text 9-8-8, or call 911.</p>
        <div className="row">
          {admin && <Link className="ghost btn" href="/admin">Admin</Link>}
          <form action={signOut}><button className="ghost">Sign out</button></form>
        </div>
      </aside>
      <Chat name={member.first_name} initial={initial} />
    </main>
  );
}
