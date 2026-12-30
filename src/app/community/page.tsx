import Link from "next/link";
import { enter } from "./access";
import { SPACES, allPosts, weeklyQuestion } from "@/lib/community";

export const dynamic = "force-dynamic";

export default async function Community() {
  const { admin, s, me, profs, out } = await enter();
  const posts = await allPosts();
  const day = new Date(Date.now() - 86_400_000).toISOString();
  const fresh = (k: string) => posts.filter((p) => p.space === k && p.status === "shown" && !out.has(p.by) && p.at >= day && p.by !== me).length;
  return (
    <main className="narrow queens">
      <p><Link href={admin ? "/admin" : "/"}>← Back</Link></p>
      <header className="qtop"><small>THE COMEBACK QUEEN</small><h2>Our Queens 👑</h2><p>A calm, private space for Gold and Premium Queens. No ads, no scrolling forever.</p></header>
      {admin && !s.live && <p className="card" role="status">👀 Only you can see this right now. Open it to members in Admin › Our Queens.</p>}
      <Link className="qprompt" href="/community/wins?q=1"><b>THIS WEEK FROM ANDREA</b><span>{weeklyQuestion(s)}</span><em>Answer in Wins →</em></Link>
      {SPACES.map((sp) => (
        <Link key={sp.key} className="qspace" href={`/community/${sp.key}`}>
          <span className="qemoji">{sp.emoji}</span><span><b>{sp.title}</b><small>{sp.blurb}</small></span>
          {fresh(sp.key) > 0 && <span className="qnew">{fresh(sp.key)} new</span>}
        </Link>
      ))}
      <p className="note qrule">Only members can see this. Your Lifestyle Overview, health, journal and coach chats are never shown here.
        {!admin && <> You’re <b>{profs[me]?.name}</b> here. <Link href="/community/join?edit=1">Change my name or photo</Link></>}</p>
    </main>
  );
}
