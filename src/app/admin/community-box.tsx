import Link from "next/link";
import { allPosts, needsAndrea, settings, weeklyQuestion, spaceOf, outsiders, profiles, coachPhoto } from "@/lib/community";
import { avatarVersions } from "@/lib/avatar";
import MyPhoto from "../account/photo";
import { moderateAction, communitySettingsAction, banAction, uploadCoachPhoto, removeCoachPhoto } from "../community/actions";
import { ago } from "../community/ui";

/** Andrea's one-minute box for Our Queens: what needs her, the weekly question, and the on/off switches. */
export default async function CommunityBox() {
  const [s, posts, out, profs] = await Promise.all([settings(), allPosts(), outsiders(), profiles()]);
  const vers = await avatarVersions();
  const cp = await coachPhoto(vers);
  const outJoined = Object.keys(profs).filter((id) => out.has(id));
  const outPosts = posts.filter((p) => out.has(p.by)).length + posts.reduce((n, p) => n + p.replies.filter((r) => out.has(r.by)).length, 0);
  const { held, reported } = needsAndrea(posts);
  const week = posts.filter((p) => p.at >= new Date(Date.now() - 7 * 86_400_000).toISOString() && p.status === "shown").length;
  const Btn = ({ id, d, label, reply, go }: { id: string; d: string; label: string; reply?: string; go?: boolean }) => (
    <form action={moderateAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="do" value={d} />{reply && <input type="hidden" name="reply" value={reply} />}
      <button className={go ? "go small" : "ghost small"}>{label}</button></form>
  );
  return (
    <section className="card" id="community">
      <h3>👑 Our Queens community</h3>
      <p className="note">{s.live ? `Open to Gold and Premium members (Silver never sees it). ${week} ${week === 1 ? "post" : "posts"} this week.` : "Only you can see it right now. Members don’t see it yet."}</p>
      <div className="row"><Link className="btn ghost small" href="/community">Look inside</Link>
        {s.live && <form action={communitySettingsAction}><input type="hidden" name="do" value="live" /><input type="hidden" name="on" value="false" /><button className="ghost small">🔒 Close it to members</button></form>}</div>
      <p className="note">{outJoined.length
        ? `🔒 Locked out (Silver, or removed by you): ${outJoined.length} ${outJoined.length === 1 ? "member who had" : "members who had"} joined (${outJoined.map((id) => profs[id].name).join(", ")}), with ${outPosts} ${outPosts === 1 ? "post or reply" : "posts or replies"}. They’re locked out now, and their posts are hidden from members.`
        : "🔒 No Silver members have joined."}</p>

      {held.map((p) => {
        const rs = p.replies.filter((r) => r.held);
        return (
          <div key={p.id} className="qadm qflag">
            <b>🚩 {p.name} may need you</b> <span className="note">· {ago(p.at)} · held from the group</span>
            {p.status === "held" && <p className="qtext">“{p.text}”</p>}
            {rs.map((r) => (
              <div key={r.id}><p className="qtext">Reply by {r.name}: “{r.text}”</p>
                <div className="row"><Btn id={p.id} reply={r.id} d="show" label="Show reply to the group" /><Btn id={p.id} reply={r.id} d="hide" label="Remove reply" /></div></div>
            ))}
            <p className="note">She sees “Andrea will see this first”. Reach out to her privately, by email or “✉️ Message her” on her card.</p>
            {p.status === "held" && <div className="row"><Btn id={p.id} d="show" label="Show it to the group" /><Btn id={p.id} d="delete" label="Remove it" /></div>}
          </div>
        );
      })}
      {reported.map((p) => (
        <div key={p.id} className="qadm">
          <b>⚑ Reported</b> <span className="note">· {p.name} in {spaceOf(p.space)?.title} · {ago(p.at)}</span>
          <p className="qtext">“{p.text}”</p>
          <div className="row"><Btn id={p.id} d="hide" label="Hide post" go /><Btn id={p.id} d="keep" label="It’s fine, keep it" /></div>
        </div>
      ))}
      {!held.length && !reported.length && <p className="note">✅ Nothing needs you in the community.</p>}

      <details open={!cp}>
        <summary>📷 My photo in Our Queens</summary>
        <MyPhoto url={cp ? `/photo/andrea?v=${cp.v}` : ""} initial="A" upload={uploadCoachPhoto} remove={removeCoachPhoto} canRemove={!!vers.andrea}
          note={cp ? (vers.andrea ? "Shown beside your posts and replies in Our Queens." : "This is the photo on your app account. Add one here to use a different photo in Our Queens.") : "No photo yet, so the Queens see an “A”. Add one and it shows beside your posts and replies."} />
      </details>
      <details>
        <summary>🚫 Remove someone from Our Queens</summary>
        <p className="note">She can’t open Our Queens anymore and her posts are hidden. Her coach, plan and everything else in the app keep working. You can let her back in any time.</p>
        <form action={banAction}>
          <select name="member" required defaultValue=""><option value="" disabled>Pick her name</option>
            {Object.entries(profs).filter(([id]) => !(s.banned ?? []).includes(id)).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([id, p]) => <option key={id} value={id}>{p.name}</option>)}
          </select>
          <label className="check"><input type="checkbox" name="sure" /> Yes, remove her from Our Queens</label>
          <button className="ghost small">Remove from Our Queens</button>
        </form>
        {(s.banned ?? []).length > 0 && <p className="note"><b>Removed:</b></p>}
        {(s.banned ?? []).map((id) => (
          <form key={id} action={banAction} className="row"><input type="hidden" name="member" value={id} /><input type="hidden" name="do" value="unban" />
            <span>{profs[id]?.name ?? "A member"}</span><button className="ghost small">Let her back in</button></form>
        ))}
      </details>
      <details>
        <summary>This week’s question</summary>
        <p className="note">Now showing: “{weeklyQuestion(s)}”. A new one shows by itself every Monday. Type your own to use it this week instead.</p>
        <form action={communitySettingsAction} className="row"><input type="hidden" name="do" value="question" />
          <input name="question" maxLength={200} placeholder="Your question for this week" /><button className="ghost small">Use mine</button></form>
      </details>
      <details>
        <summary>Settings</summary>
        <form action={communitySettingsAction}><input type="hidden" name="do" value="crisisnote" /><input type="hidden" name="on" value={String(!s.crisisNote)} />
          <p className="note">When a post sounds like a crisis, she also sees one private line: “If you’re not safe right now, you can call or text 9-8-8 any time.” Now: <b>{s.crisisNote ? "on" : "off"}</b> <button className="ghost small">{s.crisisNote ? "Turn off" : "Turn on"}</button></p></form>
      </details>
      {!s.live && (
        <form action={communitySettingsAction}><input type="hidden" name="do" value="live" /><input type="hidden" name="on" value="true" />
          <button className="go">Open Our Queens to Gold and Premium members</button>
          <p className="note">A button appears on Gold and Premium home pages. Silver members don’t see it. Nobody is emailed or dinged about it.</p></form>
      )}
    </section>
  );
}
