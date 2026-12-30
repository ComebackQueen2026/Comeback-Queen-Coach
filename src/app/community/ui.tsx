import Link from "next/link";
import { cheerAction, reportAction, removeOwnAction, banAction } from "./actions";
import type { Post, Profile } from "@/lib/community";

export function ago(iso: string) {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

const COLOURS = ["#d9598a", "#f28c38", "#b83060", "#e0703a", "#c94a7c"];
export function Face({ id, name, photos, profs }: { id: string; name: string; photos: Record<string, number>; profs: Record<string, Profile> }) {
  const v = photos[id];
  if (v && profs[id]?.photo) return <img className="qface" src={`/photo/${id}?v=${v}`} alt="" />;
  const c = COLOURS[[...id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % COLOURS.length];
  return <span className="qface" style={{ background: id === "andrea" ? "#b83060" : c }} aria-hidden>{(name || "Q").slice(0, 1).toUpperCase()}</span>;
}

/** One post as everyone sees it. No counts on cheers, ever: just whether YOU cheered. */
export function PostCard({ p, me, photos, profs, back, full = false }: { p: Post; me: string; photos: Record<string, number>; profs: Record<string, Profile>; back: string; full?: boolean }) {
  const mine = p.by === me;
  const cheered = p.cheers.includes(me);
  const replies = p.replies.filter((r) => !r.held || r.by === me).length;
  return (
    <article className={`qpost${p.coach ? " qandrea" : ""}`} id={`p-${p.id}`}>
      <div className="qwho"><Face id={p.by} name={p.name} photos={photos} profs={profs} /><b>{p.name}</b>{p.coach && <span className="qtag">Coach</span>}<span className="note">· {ago(p.at)}</span></div>
      {p.status === "held" && <p className="qheld">💗 Only you and Andrea can see this for now.</p>}
      <p className="qtext">{p.text}</p>
      <div className="qacts">
        {p.status === "shown" && (
          <form action={cheerAction}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={back} />
            <button className={cheered ? "qchip on" : "qchip"} aria-pressed={cheered}>{cheered ? "👑 You cheered" : "👑 Cheer"}</button></form>
        )}
        {!full && p.status === "shown" && <Link className="qchip" href={`/community/p/${p.id}`}>💬 {replies ? `${replies} ${replies === 1 ? "reply" : "replies"}` : "Reply"}</Link>}
        {mine ? (
          <form action={removeOwnAction} className="qright"><input type="hidden" name="id" value={p.id} /><button className="qlink">Remove my post</button></form>
        ) : p.status === "shown" && !p.coach ? (
          <details className="qright"><summary className="qlink">⚑ Report</summary>
            <form action={reportAction}><input type="hidden" name="id" value={p.id} /><p className="note">Andrea will look at it privately.</p><button className="ghost small">Yes, report it</button></form>
          </details>
        ) : null}
      </div>
      {me === "andrea" && !p.coach && (
        <details className="qban"><summary className="qlink">🚫 Remove {p.name} from Our Queens</summary>
          <form action={banAction}><input type="hidden" name="member" value={p.by} /><input type="hidden" name="back" value={back} />
            <p className="note">She can’t open Our Queens anymore and her posts are hidden. The rest of her app keeps working. Undo it in Admin › Our Queens.</p>
            <label className="check"><input type="checkbox" name="sure" required /> Yes, remove her</label>
            <button className="ghost small">Remove her</button></form>
        </details>
      )}
    </article>
  );
}
