import Link from "next/link";
import { notFound } from "next/navigation";
import { enter } from "../../access";
import { replyAction } from "../../actions";
import { PostCard, Face, ago } from "../../ui";
import { getPost, spaceOf } from "@/lib/community";

export const dynamic = "force-dynamic";

export default async function PostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ held?: string }> }) {
  const { id } = await params;
  const { held } = await searchParams;
  const { admin, s, me, profs, photos, out } = await enter();
  const p = await getPost(id);
  if (!p || (p.status !== "shown" && !admin && p.by !== me) || (!admin && out.has(p.by))) notFound();
  const sp = spaceOf(p.space)!;
  const replies = p.replies.filter((r) => (!r.held || r.by === me || admin) && (admin || !out.has(r.by)));
  return (
    <main className="narrow queens">
      <p><Link href={`/community/${sp.key}`}>← {sp.emoji} {sp.title}</Link></p>
      <PostCard p={p} me={me} photos={photos} profs={profs} back={`/community/p/${p.id}`} full />
      {held && (
        <div className="qsafe" role="status"><b>💗 Andrea will see this first</b>
          <p>Thank you for sharing. Your reply is held privately for now, and Andrea is reaching out to you personally.</p>
          {s.crisisNote && <p>If you’re not safe right now, you can call or text <b>9-8-8</b> any time.</p>}
        </div>
      )}
      {replies.map((r) => (
        <div key={r.id} id={`r-${r.id}`} className={`qreply${r.coach ? " qandrea" : ""}`}>
          <div className="qwho"><Face id={r.by} name={r.name} photos={photos} profs={profs} /><b>{r.name}</b>{r.coach && <span className="qtag">Coach</span>}<span className="note">· {ago(r.at)}</span></div>
          {r.held && <p className="qheld">💗 Only you and Andrea can see this for now.</p>}
          <p className="qtext">{r.text}</p>
        </div>
      ))}
      {p.status === "shown" && (
        <form action={replyAction} className="qcompose">
          <input type="hidden" name="id" value={p.id} />
          <textarea name="text" rows={2} maxLength={1000} placeholder={`Reply to ${p.name}…`} required />
          <button className="go">Reply</button>
        </form>
      )}
    </main>
  );
}
