import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember, isAdmin } from "@/lib/members";
import { EXERCISES, WORKOUTS } from "@/lib/exercises";
import { SECTIONS, canSee, getVideos } from "@/lib/exvideos";
import { getMyExercises } from "@/lib/myexercises";
import { addMyExercise, removeMyExercise } from "./actions";
import ExerciseFinder from "./finder";

export const dynamic = "force-dynamic";

export default async function Exercises({ searchParams }: { searchParams: Promise<{ where?: string; mine?: string }> }) {
  const { where: w, mine: msg } = await searchParams;
  const where = w === "gym" ? "gym" : "home";
  const [member, admin] = await Promise.all([currentMember(), isAdmin()]);
  if (!member && !admin) redirect("/");
  const vids = await getVideos();
  const see = canSee(vids, admin);
  const items = [
    ...EXERCISES.filter((e) => (e.place === "gym") === (where === "gym"))
      .map((e) => ({ slug: e.slug, name: e.name, group: e.group, workouts: e.workouts, benefits: e.benefits, video: see && !!vids.clips[e.slug], art: true })),
    ...(see ? vids.moves.filter((m) => m.place === where)
      .map((m) => ({ slug: m.slug, name: m.name, group: m.group, workouts: [], benefits: m.how.split("\n")[0].slice(0, 140), video: !!vids.clips[m.slug], art: false })) : []),
  ];
  const mine = member ? await getMyExercises(member.id) : null;
  const myHere = (mine ?? []).filter((e) => e.place === where);
  return (
    <main className="narrow">
      <p><Link href="/">← Back to my coach</Link></p>
      <h2>Exercise Directory</h2>
      <nav className="tabs" aria-label="Where you train">
        <Link href="/exercises?where=home" className={where === "home" ? "on" : ""} aria-current={where === "home" ? "page" : undefined}>🏡 At home or anywhere</Link>
        <Link href="/exercises?where=gym" className={where === "gym" ? "on" : ""} aria-current={where === "gym" ? "page" : undefined}>🏋️ At the gym</Link>
      </nav>
      <p>{where === "home"
        ? "Moves you can do at home, at a park or in a hotel room, with little or no equipment: how to do each one, why it helps, and easier or harder options so it fits your body today."
        : "Moves that use gym machines, cables and barbells. New to a machine? Ask the gym staff to show you how to set it up the first time, and start light."}</p>

      {mine !== null && (
        <section className="card" id="mine">
          <h3>My exercises</h3>
          <p className="note">Add your own moves, like one from a class or your physio. Only you, your coach and Andrea can see them.</p>
          {msg === "added" && <p className="ok" role="status">✅ Added to My exercises.</p>}
          {msg === "missing" && <p className="err" role="alert">Please give your exercise a name.</p>}
          {msg === "error" && <p className="err" role="alert">That didn’t save. Please try again.</p>}
          {myHere.length > 0 && (
            <ul className="exlist">
              {myHere.map((e) => (
                <li key={e.id}>
                  <strong>{e.name}</strong>
                  {e.how && <span className="note" style={{ display: "block", whiteSpace: "pre-wrap" }}>{e.how}</span>}
                  {e.link && <a href={e.link} target="_blank" rel="noopener noreferrer">▶ Watch the video</a>}
                  <form action={removeMyExercise} style={{ display: "inline", marginLeft: 8 }}>
                    <input type="hidden" name="id" value={e.id} /><input type="hidden" name="place" value={where} />
                    <button className="ghost small">Remove</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <details>
            <summary className="btn ghost small">➕ Add my own exercise</summary>
            <form action={addMyExercise}>
              <input type="hidden" name="place" value={where} />
              <label htmlFor="my-name">Name</label>
              <input id="my-name" name="name" maxLength={80} required placeholder="e.g. Physio shoulder band stretch" />
              <label htmlFor="my-how">How to do it, or notes (optional)</label>
              <textarea id="my-how" name="how" rows={3} maxLength={600} />
              <label htmlFor="my-link">Video link (optional)</label>
              <input id="my-link" name="link" inputMode="url" maxLength={300} placeholder="https://" data-novoice />
              <button className="go small">Save to My exercises ({where === "gym" ? "gym" : "home or anywhere"})</button>
            </form>
          </details>
        </section>
      )}

      {admin && !vids.live && <p className="card warn">🙈 You’re seeing your hidden videos and new moves. Members don’t see them yet. <Link href="/admin/videos">Exercise videos</Link></p>}
      <ExerciseFinder items={items} groups={[...SECTIONS]} workouts={where === "home" ? WORKOUTS : {}} />
    </main>
  );
}
