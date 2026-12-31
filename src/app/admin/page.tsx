import { redirect } from "next/navigation";
import Link from "next/link";
import { currentEmail, daysAgoIso, isAdmin, kingIds, programWeek, todayToronto, type Member } from "@/lib/members";
import { supabaseAdmin } from "@/lib/supabase/admin";
import ConfirmButton from "./confirm";
import WelcomeButton from "./welcome-button";
import { getGoldPass } from "@/lib/goldpass";
import { avatarUrl, avatarVersions } from "@/lib/avatar";
import { PLAN_TIERS } from "@/lib/comebackplan";
import { pushIds } from "@/lib/push";
import { PUSH_NUDGES, pushNudgesOn } from "@/lib/pushnudge";
import { journalInfo } from "@/lib/journal";
import { AUDIENCES, audienceCounts, sentMessages } from "@/lib/groupmsg";
import SendButton from "./send-button";
import MemberSearch from "./member-search";
import Recipient from "./recipient";
import AdminAlerts from "./admin-alerts";
import CommunityBox from "./community-box";
import MyPhoto from "../account/photo";
import { uploadCoachPhoto, removeCoachPhoto } from "../community/actions";
import { coachPhoto } from "@/lib/community";
import { adminSubCount } from "@/lib/adminpush";
import { getPackages, pkgState, prettyDate } from "@/lib/custompkg";
import { supabaseUrl } from "@/lib/supabase/url";
import JournalUploader from "./journal/uploader";
import { HEALTH_REQUIRED, healthHistoryDone, healthMissing, overviewComplete, type Answers } from "@/lib/overview";
import { groupSendAction, groupTestAction, savePackageAction, packageStepAction, togglePushNudges, testDingAction, saveGoldPassAction, sessionStatus, noteDone, saveMember, setActive, markSeenAction, setKingAction } from "./actions";
import { getSeen, newSince } from "@/lib/adminseen";

export const dynamic = "force-dynamic";

const SORTS = [
  { key: "new", label: "Something new first" },
  { key: "signin", label: "Last signed in" },
  { key: "active", label: "Most active this week" },
  { key: "tier", label: "Tier (Premium first)" },
  { key: "name", label: "Name A to Z" },
  { key: "added", label: "Newest members" },
  { key: "week", label: "Program week" },
];
const TIER_RANK: Record<string, number> = { premium: 0, gold: 1, bronze: 2, silver: 3 };

const DONE: Record<string, string> = {
  added: "Member added.",
  community: "Done. Our Queens is updated.",
  bansure: "Nothing changed. To remove someone from Our Queens, tick “Yes, remove her” first.",
  updated: "Member updated.",
  welcomed: "Done. Their welcome email is on its way.",
  ding: "🔔 Test ding sent. Check that phone!",
  "ding-none": "That phone didn’t get it. Ask her to turn notifications off and on again in the app (My account).",
  goldpass: "✅ Gold pass link saved. Gold and Premium members now get it in their welcome email and see it in their app.",
  "goldpass-bad": "That link didn't look right. It should start with https://comebackqueen.punchpass.com/",
  "added-no-email": "Member added. The welcome email couldn’t be sent yet (the email sender isn’t set up), so send them the link yourself for now.",
  "no-email": "The welcome email couldn’t be sent (the email sender isn’t set up yet).",
};

const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

export const maxDuration = 300; // a message to every member can take a few minutes

export default async function Admin({ searchParams }: { searchParams: Promise<{ done?: string; sort?: string; gm?: string; to?: string }> }) {
  const { done, sort: sortParam, gm, to: gmTo } = await searchParams;
  const [gmCounts, gmSent] = await Promise.all([audienceCounts(), sentMessages()]);
  const gmId = crypto.randomUUID();
  const pkgs = await getPackages();
  const myEmail = await currentEmail();
  const alertCount = await adminSubCount();
  const goldPass = await getGoldPass();
  const avatars = await avatarVersions();
  const coach = await coachPhoto(avatars).catch(() => null);
  const dings = await pushIds();
  const nudgesOn = await pushNudgesOn();
  const journal = await journalInfo();
  const sort = SORTS.some((s) => s.key === sortParam) ? sortParam! : "new";
  if (!(await isAdmin())) redirect("/");
  const db = supabaseAdmin();
  const { data } = await db.from("members").select("*").order("created_at", { ascending: false });
  const members = (data ?? []) as (Member & { created_at: string })[];
  const { data: recent } = await db
    .from("messages")
    .select("member_id, created_at")
    .eq("role", "user")
    .eq("hidden", false)
    .gte("created_at", daysAgoIso(7));
  const activeWeek = new Map<string, number>();
  (recent ?? []).forEach((r) => activeWeek.set(r.member_id, (activeWeek.get(r.member_id) ?? 0) + 1));
  const today = todayToronto();
  const { data: noteRows } = await db
    .from("andrea_notes")
    .select("id, member_id, content, created_at")
    .eq("done", false)
    .order("created_at", { ascending: true });
  const byId = new Map(members.map((m) => [m.id, m]));
  const notes = noteRows ?? [];
  const { data: progRows } = await db.from("custom_programs").select("member_id, status, content, requested_at").eq("status", "requested").order("requested_at", { ascending: true });
  const programAsks = progRows ?? [];
  const { data: sessRows } = await db.from("session_requests").select("*").in("status", ["requested", "booked"]).order("created_at", { ascending: true });
  const sessions = sessRows ?? [];
  const { data: orderRows } = await db.from("store_orders").select("order_number, email, tier, result, created_at").order("created_at", { ascending: false }).limit(8);
  const orders = orderRows ?? [];
  const news = await newSince(members.filter((m) => m.active).map((m) => m.id), await getSeen());
  const kings = await kingIds();
  // Comeback Plan starter: Gold and Premium members, with what they've filled in so far.
  const planMembers = members.filter((m) => m.active && PLAN_TIERS.includes(m.tier));
  const planIds = planMembers.map((m) => m.id);
  const [{ data: ovRows }, { data: goalRows }] = planIds.length
    ? await Promise.all([
        db.from("lifestyle_overviews").select("member_id, answers").in("member_id", planIds),
        db.from("goals").select("member_id").eq("status", "active").in("member_id", planIds),
      ])
    : [{ data: [] }, { data: [] }];
  const ovBy = new Map((ovRows ?? []).map((r) => [r.member_id as string, r.answers as Answers]));
  const hasGoals = new Set((goalRows ?? []).map((r) => r.member_id as string));
  const planReady = (id: string) => {
    const a = ovBy.get(id);
    const miss: string[] = [];
    if (!overviewComplete(a).done) miss.push("Lifestyle Overview");
    if (!healthHistoryDone(a)) { const n = healthMissing(a).length; miss.push(n < HEALTH_REQUIRED.length ? `Health history (${n} yes/no ${n === 1 ? "question" : "questions"} left)` : "Health history"); }
    if (!hasGoals.has(id)) miss.push("goals");
    return miss;
  };
  // Last sign-in time per email, from Supabase Auth.
  const lastIn = new Map<string, string>();
  if (sort === "signin") {
    for (let page = 1; page <= 10; page++) {
      const { data: u } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      (u?.users ?? []).forEach((x) => x.email && x.last_sign_in_at && lastIn.set(x.email.toLowerCase(), x.last_sign_in_at));
      if ((u?.users?.length ?? 0) < 1000) break;
    }
  }
  const fullName = (m: Member) => [m.first_name, m.last_name].filter(Boolean).join(" ").toLowerCase() || m.email;
  const byChoice = (a: Member & { created_at: string }, b: Member & { created_at: string }) => {
    switch (sort) {
      case "signin": return (lastIn.get(b.email) ?? "").localeCompare(lastIn.get(a.email) ?? "");
      case "active": return (activeWeek.get(b.id) ?? 0) - (activeWeek.get(a.id) ?? 0);
      case "tier": return (TIER_RANK[a.tier] ?? 9) - (TIER_RANK[b.tier] ?? 9) || fullName(a).localeCompare(fullName(b));
      case "name": return fullName(a).localeCompare(fullName(b));
      case "added": return b.created_at.localeCompare(a.created_at);
      case "week": return b.program_start.localeCompare(a.program_start) * -1;
      default: return Number(news.has(b.id)) - Number(news.has(a.id));
    }
  };
  const withNews = members.filter((m) => news.has(m.id)).map((m) => m.id);

  return (
    <main className="wide">
      <div>
        <h2>Members</h2>
        <p className="note">{process.env.SQUARESPACE_API_KEY
          ? "Buyers from your Squarespace store are added automatically within 15 minutes and get their welcome email. You can also add someone by hand below."
          : "Add each buyer here so they can sign in. Adding an email that already exists updates that member."}</p>
      </div>
      <nav className="amenu" id="admin-menu" aria-label="Admin menu">
        {([
          ["/admin/briefing", "☀️ Monday briefing"],
          ["#add-member", "➕ Add a member"],
          ["#members", "👥 My members"],
          ...(notes.length ? [["#member-notes", `💌 Member notes (${notes.length})`]] : []),
          ...(sessions.length ? [["#sessions", `📅 Session requests (${sessions.length})`]] : []),
          ...(programAsks.length ? [["#programs", `📋 Program requests (${programAsks.length})`]] : []),
          ["#message", "📣 Message members"],
          ["#community", "👑 Our Queens"],
          ["#plans", "🗺️ Comeback Plans"],
          ["#alerts", "🔔 Ding my phone"],
          ["#myphoto", "📷 My photo"],
          ["#videos", "🎬 Exercise videos"],
          ["#journal", "📔 Journal PDF"],
          ["#dings", "📲 Daily nudges"],
          ["#goldpass", "🎥 Gold pass link"],
        ] as [string, string][]).map(([href, label]) => href.startsWith("/") ? <Link key={href} href={href}>{label}</Link> : <a key={href} href={href}>{label}</a>)}
      </nav>
      <a className="amenu-back" href="#admin-menu" aria-label="Back to the admin menu">☰ Menu</a>
      {done && DONE[done] && <p className="card" role="status">{DONE[done]}</p>}
      <MemberSearch />
      <AdminAlerts count={alertCount} />
      <section className="card" id="myphoto">
        <h3>📷 My photo</h3>
        <MyPhoto url={coach ? `/photo/andrea?v=${coach.v}` : ""} initial="A" upload={uploadCoachPhoto} remove={removeCoachPhoto} canRemove={!!avatars.andrea}
          note={coach ? (avatars.andrea ? "Shown beside your posts and replies in Our Queens." : "Using the photo from your own app account. Tap Change to use a different one.") : "Add a photo and it shows beside your posts and replies in Our Queens."} />
      </section>
      {notes.length > 0 && (
        <div className="card" id="member-notes">
          <h3>💌 Notes from your Gold and Premium members</h3>
          {notes.map((n) => {
            const who = byId.get(n.member_id);
            return (
              <div key={n.id} className="mob">
                <strong>{who?.first_name || who?.email || "Member"}</strong>
                <span className="note">{new Date(n.created_at).toLocaleString("en-CA", { timeZone: "America/Toronto", dateStyle: "medium", timeStyle: "short" })}</span>
                <p className="summary">{n.content}</p>
                <div className="row">
                  {who && <a className="btn ghost" href={`mailto:${who.email}`}>Reply by email</a>}
                  <form action={noteDone}><input type="hidden" name="id" value={n.id} /><button className="ghost">Mark done</button></form>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {sessions.length > 0 && (
        <div className="card" id="sessions">
          <h3>📅 Private session requests</h3>
          <p className="note">Book it with her in PunchPass as usual, then tap <b>Booked</b> here. After the session, tap <b>Done</b>. That’s all this list is for: so nobody gets missed.</p>
          {sessions.map((r) => {
            const who = byId.get(r.member_id);
            return (
              <div key={r.id} className="mob" id={`sess-${r.id}`}>
                <strong>{who?.first_name || who?.email || "Member"}{who?.tier === "premium" ? " (Premium)" : ""} · {r.status === "booked" ? "Booked" : "New request"}</strong>
                <span className="note">Times: {[...(r.times ?? []), r.when_note].filter(Boolean).join("; ")}{r.how ? ` · ${r.how}` : ""}</span>
                {r.focus && <p className="summary">{r.focus}</p>}
                <div className="row">
                  {who && <a className="btn ghost" href={`mailto:${who.email}?subject=Your private session`}>Reply by email</a>}
                  {r.status === "requested" && <form action={sessionStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="booked" /><button className="go">✅ Booked</button></form>}
                  <form action={sessionStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="done" /><button className="ghost">{r.status === "booked" ? "Done (session happened)" : "Done / no longer needed"}</button></form>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <CommunityBox />
      <section className="card" id="message">
        <h3>📣 Message my members</h3>
        <p className="note">One message to everyone, to Silver, Gold or Premium, or to just one member. It arrives as a note from you in her coach chat, with a phone ding if she turned dings on, and/or by email.</p>
        {gm?.startsWith("sent-") && <p className="ok" role="status">✅ Sent to {gm.slice(5)} {gm.slice(5) === "1" ? "member" : "members"}.</p>}
        {gm === "test" && <p className="ok" role="status">✅ The email service accepted your test and sent it to the address in the test box. Nobody else got it. It can take a minute or two. Not there? Look in Junk, and in Outlook’s “Other” tab too.</p>}
        {gm?.startsWith("testfail-") && <p className="err" role="alert">The test didn’t send. The email service said: {decodeURIComponent(gm.slice(9))}</p>}
        {gm === "empty" && <p className="err" role="alert">Please type your message first.</p>}
        {gm === "how" && <p className="err" role="alert">Please tick In the app, By email, or both.</p>}
        {gm === "sure" && <p className="err" role="alert">Please tick the “Yes, send it” box, then tap Send.</p>}
        {gm === "dup" && <p className="note" role="status">That message was already sent, so it didn’t go out twice.</p>}
        {gm === "error" && <p className="err" role="alert">Something went wrong. Please try again.</p>}
        {gm === "who" && <p className="err" role="alert">Please pick the member first: tap “👤 One member” and type her name.</p>}
        {gm?.startsWith("one-") && <p className="ok" role="status">✅ Sent to {decodeURIComponent(gm.slice(4))} only. It’s saved in her coach chat.</p>}
        <form>
          <input type="hidden" name="id" value={gmId} />
          <Recipient audiences={AUDIENCES.map((a) => ({ id: a.id, label: a.label, count: gmCounts[a.id] }))} people={members.filter((m) => m.active).map((m) => ({ id: m.id, name: [m.first_name, m.last_name].filter(Boolean).join(" ") || m.email, email: m.email, tier: m.tier })).sort((a, b) => a.name.localeCompare(b.name))} preset={gmTo}>
          <label>Email subject <input name="subject" placeholder="A note from Andrea 👑" /></label>
          <label>Your message <textarea name="text" rows={6} placeholder="Type or talk your message. Each woman sees “Hi (her name)” in the email." /></label>
          <label className="check"><input type="checkbox" name="app" defaultChecked /> In the app, with a phone ding</label>
          <label className="check"><input type="checkbox" name="email" defaultChecked /> By email (skips women who turned emails off)</label>
          <label>Send the test to <input type="email" name="testto" data-novoice defaultValue={myEmail ?? ""} /></label>
          <p><button className="ghost small" formAction={groupTestAction}>Send me a test email first</button></p>
          </Recipient>
          <SendButton action={groupSendAction} />
        </form>
        {gmSent.length > 0 && <details><summary>Messages you’ve sent ({gmSent.length})</summary>
          {gmSent.map((s) => <div key={s.id} className="summary" style={{ marginTop: 8 }}>
            <p className="note">{new Date(s.at).toLocaleString("en-CA", { timeZone: "America/Toronto", dateStyle: "medium", timeStyle: "short" })} · {AUDIENCES.find((a) => a.id === s.to)?.label} · {s.toName ? `to ${s.toName}` : `${s.count} ${s.count === 1 ? "member" : "members"}`}{s.email ? ` · ${s.emailed} emailed` : ""}</p>
            <div style={{ whiteSpace: "pre-wrap" }}>{s.text}</div></div>)}
        </details>}
      </section>
      <section className="card" id="videos">
        <h3>🎬 Exercise videos</h3>
        <p className="note">Add your own short clips to the Exercise Directory, and new moves too (like combo movements). Hidden from members until you turn them on.</p>
        <Link className="btn go small" href="/admin/videos">Open exercise videos</Link>
      </section>
      <section className="card" id="journal">
        <h3>📔 Digital Comeback Queen Journal</h3>
        {journal ? <p className="note">Uploaded {new Date(journal.uploaded_at).toLocaleDateString("en-CA", { month: "long", day: "numeric", timeZone: "America/Toronto" })} ({Math.round(journal.size / 1048576)} MB). Every member sees “📔 Download my journal” in the app. <a href="/journal">Test the download</a></p>
          : <p className="note">Not uploaded yet. Choose the member-copy PDF. Members get a “📔 Download my journal” button once it’s here.</p>}
        <JournalUploader url={supabaseUrl()} anon={process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!} has={!!journal} />
      </section>
      <details className="card" id="dings">
        <summary><b>🔔 Daily phone nudges: {nudgesOn ? "ON" : "OFF (waiting for your OK)"}</b> · {dings.size} {dings.size === 1 ? "member has" : "members have"} notifications on</summary>
        <p className="note">At most one a day, around noon in her own time, only for members who turned notifications on. Messages from you always ding right away. This is exactly what the phone shows:</p>
        <ul className="planpick">{PUSH_NUDGES.map((n) => <li key={n.key}><b>{n.body}</b><br /><span className="note">When: {n.when}</span></li>)}</ul>
        <form action={togglePushNudges}><input type="hidden" name="on" value={nudgesOn ? "off" : "on"} /><button className={nudgesOn ? "ghost small" : "go small"}>{nudgesOn ? "Turn daily nudges off" : "Looks good: turn daily nudges on"}</button></form>
      </details>
      {(
        <section className="card planbox" id="plans">
          <h3>🗺️ Comeback Plans (Gold and Premium)</h3>
          <p>Tap a name. Claude writes the plan from her Lifestyle Overview, Health history and goals, and you edit it.</p>
          {planMembers.length === 0 && <p className="note">No Gold or Premium members yet. Set a member’s tier to Gold or Premium below and she’ll appear here.</p>}
          <ul className="planpick">
            {planMembers.map((m) => {
              const miss = planReady(m.id);
              return (
                <li key={m.id}>
                  <Link className="btn ghost small" href={`/admin/plan/${m.id}`}>{[m.first_name, m.last_name].filter(Boolean).join(" ") || m.email}</Link>
                  {miss.length ? <span className="note"> ⚠️ Still missing: {miss.join(", ")}</span> : <span className="note"> ✅ Ready: overview, health history and goals all done</span>}
                </li>
              );
            })}
          </ul>
          <p className="note">She sees nothing until you tap Send. Want to practise first? <Link href="/admin/plan/sample">Try a made-up client</Link>.</p>
        </section>
      )}
      <form action={saveGoldPassAction} className="card" id="goldpass">
        <h3>🎥 Gold PunchPass pass (private link)</h3>
        <p className="note">Paste your hidden $0 Gold pass link here once. Only Gold and Premium members see it: in their welcome email and in their app. It never goes on a public page.</p>
        <input name="url" type="url" defaultValue={goldPass} placeholder="https://comebackqueen.punchpass.com/catalogs/purchase/pass/…" data-novoice />
        <button className="go small">Save the link</button>
      </form>
      {programAsks.length > 0 && (
        <div className="card" id="programs">
          <h3>Custom program requests</h3>
          {programAsks.map((r) => {
            const who = byId.get(r.member_id);
            return (
              <div key={r.member_id} className="row">
                <Link className="btn go" href={`/admin/program/${r.member_id}`}>{who?.first_name || who?.email || "Member"}{who?.tier === "premium" ? " (Premium)" : ""}{r.content ? ": update" : ""}</Link>
              </div>
            );
          })}
        </div>
      )}
      <form action={saveMember} className="card" id="add-member">
        <h3>➕ Add a new member</h3>
        <div className="grid">
          <div><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
          <div><label htmlFor="first_name">First name</label><input id="first_name" name="first_name" required /></div>
          <div><label htmlFor="last_name">Last name</label><input id="last_name" name="last_name" required /></div>
          <div>
            <label htmlFor="tier">Tier</label>
            <select id="tier" name="tier" defaultValue="silver">
              <option value="silver">Silver</option><option value="gold">Gold</option><option value="premium">Premium</option>
            </select>
          </div>
          <div><label htmlFor="program_start">Program start</label><input id="program_start" name="program_start" type="date" defaultValue={today} /></div>
        </div>
        <label htmlFor="notes">Notes for the coach (optional, e.g. &quot;recovering from knee surgery&quot;)</label>
        <input id="notes" name="notes" />
        <label className="check"><input type="checkbox" name="welcome" defaultChecked /> Send a welcome email to new members</label>
        <div className="row"><button className="go">Save member</button></div>
      </form>
      {orders.length > 0 && (
        <details className="card">
          <summary className="btn ghost">Recent store orders</summary>
          {orders.map((o, i) => (
            <p key={i} className="note">#{o.order_number} · {o.email} · {o.result} · {new Date(o.created_at).toLocaleString("en-CA", { timeZone: "America/Toronto", dateStyle: "medium", timeStyle: "short" })}</p>
          ))}
        </details>
      )}
      <div className="memhead" id="members">
        <h3>{withNews.length ? `💗 ${withNews.length} ${withNews.length === 1 ? "member has" : "members have"} something new` : "Everyone’s up to date"}</h3>
        {withNews.length > 1 && <form action={markSeenAction}><input type="hidden" name="ids" value={withNews.join(",")} /><button className="ghost small">Mark all as seen</button></form>}
      </div>
      <MemberSearch flat />
      <nav className="sortbar" aria-label="Sort members">
        <span className="note">Sort:</span>
        {SORTS.map((s) => <Link key={s.key} href={`/admin?sort=${s.key}#members`} className={s.key === sort ? "on" : ""}>{s.label}</Link>)}
      </nav>
      <div className="list">
        {[...members].sort((a, b) => Number(b.active) - Number(a.active) || byChoice(a, b)).map((m) => (
          <div key={m.id} id={`m-${m.id}`} data-search={`${m.first_name ?? ""} ${m.last_name ?? ""} ${m.email} ${m.tier}`} data-label={`${[m.first_name, m.last_name].filter(Boolean).join(" ") || m.email} · ${m.tier}${m.active ? "" : " (removed)"}`} className={`mem tier-${m.tier}${news.has(m.id) ? " hasnew" : ""}`}>
            <div className="memtop">
              <span className="hello">{avatarUrl(m.id, avatars) && <img src={avatarUrl(m.id, avatars)} alt="" className="avatar" />}<strong>{[m.first_name, m.last_name].filter(Boolean).join(" ") || "No name"}{!m.active && " (removed)"}</strong></span>
              <span className={`pill tier-${m.tier}`}>{m.tier}{kings.has(m.id) ? " · King 👑" : ""}</span>
              <span className="note" title={dings.has(m.id) ? "Phone notifications on" : "Phone notifications off"}>{dings.has(m.id) ? "🔔" : "🔕"}</span>
            </div>
            <div className="email note">{m.email}</div>
            {news.has(m.id) && (
              <div className="newbox">
                <strong>New since you last looked</strong>
                <ul>{news.get(m.id)!.map((line) => <li key={line}>{line}</li>)}</ul>
                <form action={markSeenAction}><input type="hidden" name="ids" value={m.id} /><button className="ghost small">Seen ✓</button></form>
              </div>
            )}
            <div className="note">
              {programWeek(m.program_start) ? `Week ${Math.min(programWeek(m.program_start), 4)}${programWeek(m.program_start) > 4 ? " (finished)" : ""}` : "Not started"}
              {" · "}{activeWeek.get(m.id) ?? 0} messages this week
              {sort === "signin" && <>{" · "}{lastIn.get(m.email) ? `signed in ${new Date(lastIn.get(m.email)!).toLocaleDateString("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric" })}` : "never signed in"}</>}
            </div>
            {pkgs[m.id] && (() => { const p = pkgs[m.id], st = pkgState(p); return (
              <div className={st.ended || st.soon ? "newbox" : "summary"}>
                <strong>⭐ Custom package</strong>
                <p className="note" style={{ margin: "4px 0" }}>
                  {p.until ? (st.daysLeft! < 0 ? `Access ended ${prettyDate(p.until)}` : `${cap(m.tier)} access until ${prettyDate(p.until)} (${st.daysLeft} ${st.daysLeft === 1 ? "day" : "days"})`) : `${cap(m.tier)} access, no end date`}
                  {p.sessions != null && ` · ${st.left} of ${p.sessions} sessions left`}{p.note ? ` · ${p.note}` : ""}
                </p>
                {(st.ended || st.soon) && <p style={{ margin: "4px 0" }}><strong>{st.ended ? "Her package has ended." : "Her package ends soon."}</strong> Nothing changes until you choose:</p>}
                <form action={packageStepAction} className="pkgbtns">
                  <input type="hidden" name="id" value={m.id} />
                  {p.sessions != null && <button className="go small" name="step" value="used">✅ Session done (−1)</button>}
                  {p.sessions != null && (p.used || 0) > 0 && <button className="ghost small" name="step" value="unused">Undo</button>}
                  <button className="ghost small" name="step" value="month">➕ 1 more month</button>
                  {p.sessions != null && <button className="ghost small" name="step" value="more">➕ 10 more sessions</button>}
                  {(["silver", "gold", "premium"] as const).filter((t) => t !== m.tier).map((t) => <button key={t} className="ghost small" name="step" value={t}>Move to {cap(t)}</button>)}
                  <button className="ghost small" name="step" value="end">End package (keep {cap(m.tier)})</button>
                </form>
              </div>); })()}
            <details>
              <summary className="note">{pkgs[m.id] ? "⭐ Change custom package" : "⭐ Custom package (for a client outside the usual packages)"}</summary>
              <form action={savePackageAction}>
                <input type="hidden" name="id" value={m.id} />
                <label>Access level
                  <select name="tier" defaultValue={m.tier}><option value="silver">Silver</option><option value="gold">Gold</option><option value="premium">Premium</option></select>
                </label>
                <label>Access until (leave empty for no end date) <input type="date" name="until" defaultValue={pkgs[m.id]?.until ?? ""} /></label>
                <label>Private sessions she bought (leave empty if none) <input type="number" min="0" name="sessions" defaultValue={pkgs[m.id]?.sessions ?? ""} /></label>
                <label>Sessions already done <input type="number" min="0" name="used" defaultValue={pkgs[m.id]?.used ?? 0} /></label>
                <label>Note for you (she never sees it) <input name="note" data-novoice placeholder="e.g. bought 10 sessions Dec 28, thinking about Premium" defaultValue={pkgs[m.id]?.note ?? ""} /></label>
                <button className="go small">Save package</button>
              </form>
            </details>
            {m.tier !== "silver" && <Link className="btn go" href={`/admin/log/${m.id}`}>🏋️ Log a workout</Link>}
            {m.active && <Link className="btn ghost" href={`/admin?to=${m.id}#message`}>✉️ Message her</Link>}
            <Link className="btn ghost" href={`/admin/summary/${m.id}`}>{m.tier === "silver" ? "Overview, goals + fitness" : "Weekly summary, overview, goals + fitness"}</Link>
            {m.tier !== "silver" && <Link className="btn ghost" href={`/admin/plan/${m.id}`}>🗺️ Comeback Plan</Link>}
            {m.tier !== "silver" && <Link className="btn ghost" href={`/admin/program/${m.id}`}>Custom program</Link>}
            <form action={setActive}>
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="active" value={String(!m.active)} />
              {m.active
                ? <ConfirmButton label="Remove from app" question={`Remove ${m.first_name || m.email} from the app? She won't be able to sign in or get emails. Her answers and chats are kept, so you can add her back any time.`} />
                : <button className="go">Add her back</button>}
            </form>
            <form action={setKingAction}>
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="king" value={String(!kings.has(m.id))} />
              <button className="ghost small">{kings.has(m.id) ? "Switch to Queen wording" : "He's a King (men's wording)"}</button>
            </form>
            <WelcomeButton id={m.id} />
            {dings.has(m.id) && <form action={testDingAction}><input type="hidden" name="id" value={m.id} /><button className="ghost small">🔔 Send a test ding</button></form>}
          </div>
        ))}
        {members.length === 0 && <p className="note">No members yet. Add yourself first to test the coach.</p>}
      </div>
      <p><Link href="/">Back to the coach</Link></p>
    </main>
  );
}
