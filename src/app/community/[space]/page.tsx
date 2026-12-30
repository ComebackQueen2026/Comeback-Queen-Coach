import Link from "next/link";
import { notFound } from "next/navigation";
import { enter } from "../access";
import { postAction } from "../actions";
import { PostCard } from "../ui";
import Celebrate from "../celebrate";
import { allPosts, spaceOf, visible, weeklyQuestion } from "@/lib/community";

export const dynamic = "force-dynamic";

export default async function Space({ params, searchParams }: { params: Promise<{ space: string }>; searchParams: Promise<{ held?: string; posted?: string; reported?: string; q?: string }> }) {
  const { space } = await params;
  const { held, posted, reported, q } = await searchParams;
  const sp = spaceOf(space);
  if (!sp) notFound();
  const { admin, s, me, profs, photos, out } = await enter();
  const posts = visible(await allPosts(), sp.key, me, false).filter((p) => !out.has(p.by)).map((p) => ({ ...p, replies: p.replies.filter((r) => !out.has(r.by)) }));
  return (
    <main className="narrow queens">
      <p><Link href="/community">← Our Queens</Link></p>
      <header className="qtop"><h2>{sp.emoji} {sp.title}</h2><p>{sp.blurb}</p></header>
      {held && (
        <div className="qsafe" role="status"><b>💗 Andrea will see this first</b>
          <p>Thank you for sharing. Your post is held privately for now, and Andrea is reaching out to you personally.</p>
          {s.crisisNote && <p>If you’re not safe right now, you can call or text <b>9-8-8</b> any time.</p>}
        </div>
      )}
      {posted && !held && (sp.key === "wins" ? <Celebrate kind="win" /> : sp.key === "support" ? <Celebrate kind="hug" /> : <p className="note" role="status">Posted 👑</p>)}
      {reported && <p className="note" role="status">Thank you. Andrea will look at it privately.</p>}
      <form action={postAction} className="qcompose" id="write">
        {q && sp.key === "wins" && <p className="qq"><b>This week:</b> {weeklyQuestion(s)}</p>}
        <input type="hidden" name="space" value={sp.key} />
        <textarea name="text" rows={3} maxLength={1500} placeholder={admin ? "Post as Andrea…" : sp.placeholder} required autoFocus={!!q} />
        <button className="go">Post</button>
      </form>
      {posts.length === 0 && <p className="card">No posts yet. Be the first! 💗</p>}
      {posts.map((p) => <PostCard key={p.id} p={p} me={me} photos={photos} profs={profs} back={`/community/${sp.key}`} />)}
      <p className="qend">🌸 You’re all caught up.</p>
    </main>
  );
}
